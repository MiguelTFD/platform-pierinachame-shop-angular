import { HttpClient, HttpErrorResponse, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ROLES } from '../data/users.data';
import { KEYCLOAK_CLIENT_ID, KEYCLOAK_TOKEN_URL, apiUrl } from './api.config';
import { AuthTokenService } from './auth-token.service';
import { decodeJwtPayload, extractKeycloakRoles } from './jwt';
import {
  ClientAuthResponse,
  ClientProfile,
  ClientRegisterRequest,
  KeycloakTokenResponse,
  Role,
  RoleConfig,
  Session,
  SpecialistProfile,
  specialistFullName,
} from './models';

const THIRTY_DAYS_SECONDS = 30 * 24 * 60 * 60;
export const CLIENT_REFRESH_AGE_MS = 24 * 60 * 60 * 1000; // Refresh client token once > 1 day old
export const STAFF_REFRESH_WINDOW_MS = 5 * 24 * 60 * 60 * 1000; // Refresh Keycloak token within 5 days of expiry

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly tokenStore = inject(AuthTokenService);
  private inflightRefresh: Promise<Session | null> | null = null;

  readonly session = this.tokenStore.session;
  readonly staffProfile = signal<SpecialistProfile | null>(null);
  readonly clientProfile = signal<ClientProfile | null>(null);

  readonly isStaff = computed(() => this.session()?.kind === 'staff');
  readonly isClient = computed(() => this.session()?.kind === 'client');
  readonly isAdmin = computed(() => this.session()?.roles.includes('ROLE_ADMIN') ?? false);

  readonly displayName = computed(() => {
    const staff = this.staffProfile();
    if (staff) return specialistFullName(staff);
    const client = this.clientProfile();
    if (client) return `${client.firstName} ${client.lastName}`.trim();
    return this.session()?.name ?? '';
  });

  readonly roleConfig = computed<RoleConfig | null>(() => {
    const current = this.session();
    if (!current || current.kind !== 'staff') return null;
    const staffRole: Role = current.staffRole ?? (this.isAdmin() ? 'admin' : 'professional');
    const base = ROLES[staffRole];
    return staffRole === 'professional'
      ? { ...base, label: this.staffProfile()?.specialty || base.label }
      : base;
  });

  /** Authenticates Admin or Specialist via Keycloak Direct Access Grant, then syncs profile. */
  async loginStaff(email: string, password: string, _remember = true): Promise<Session> {
    const body = new HttpParams()
      .set('grant_type', 'password')
      .set('client_id', KEYCLOAK_CLIENT_ID)
      .set('username', email.trim())
      .set('password', password);

    const tokenRes = await firstValueFrom(
      this.http.post<KeycloakTokenResponse>(KEYCLOAK_TOKEN_URL, body.toString(), {
        headers: new HttpHeaders({ 'Content-Type': 'application/x-www-form-urlencoded' }),
      }),
    );

    const session = this.buildStaffSession(tokenRes, email.trim());
    this.clientProfile.set(null);
    this.tokenStore.save(session);

    try {
      const synced = await firstValueFrom(this.http.post<SpecialistProfile>(apiUrl('/api/v1/profiles/sync'), {}));
      if (synced) {
        this.staffProfile.set(synced);
        this.tokenStore.update({
          name: specialistFullName(synced) || session.name,
          specialistId: synced.id || session.specialistId,
        });
      }
    } catch {
      // Sync is best-effort; fallback to loadMyStaffProfile when panel opens
    }

    return this.session() ?? session;
  }

  /** Authenticates a public client via POST /api/v1/auth/login. */
  async loginClient(email: string, password: string, _remember = true): Promise<Session> {
    const response = await firstValueFrom(
      this.http.post<ClientAuthResponse>(apiUrl('/api/v1/auth/login'), {
        email: email.trim().toLowerCase(),
        password,
      }),
    );
    return this.applyClientAuth(response);
  }

  /** Registers a new public client via POST /api/v1/auth/register. */
  async registerClient(payload: ClientRegisterRequest, _remember = true): Promise<Session> {
    const response = await firstValueFrom(
      this.http.post<ClientAuthResponse>(apiUrl('/api/v1/auth/register'), {
        ...payload,
        email: payload.email.trim().toLowerCase(),
      }),
    );
    return this.applyClientAuth(response);
  }

  /**
   * Silently refreshes the active session stored in localStorage when approaching renewal:
   * - Clients: calls POST /api/v1/auth/refresh if the token is > 1 day old (or within 1 day of expiry).
   * - Staff (Keycloak): calls grant_type=refresh_token if approaching day 30 (<= 5 days left) or expired.
   */
  refreshSessionIfNeeded(): Promise<Session | null> {
    if (this.inflightRefresh) return this.inflightRefresh;

    const current = this.session() ?? this.tokenStore.refreshFromStorage();
    if (!current) return Promise.resolve(null);

    const now = Date.now();
    if (current.kind === 'client') {
      const isValid = !current.expiresAt || now < current.expiresAt;
      if (!isValid) {
        this.tokenStore.clear();
        return Promise.resolve(null);
      }
      const ageMs = current.issuedAt ? now - current.issuedAt : CLIENT_REFRESH_AGE_MS;
      const remainingMs = current.expiresAt ? current.expiresAt - now : Number.POSITIVE_INFINITY;
      if (ageMs < CLIENT_REFRESH_AGE_MS && remainingMs > CLIENT_REFRESH_AGE_MS) {
        return Promise.resolve(current);
      }
      return this.runRefresh(() => this.refreshClientSession());
    }

    const remainingMs = current.expiresAt ? current.expiresAt - now : Number.POSITIVE_INFINITY;
    const needsStaffRefresh = remainingMs <= STAFF_REFRESH_WINDOW_MS;
    if (!needsStaffRefresh) {
      return Promise.resolve(current);
    }
    if (!this.tokenStore.hasValidRefreshToken(current)) {
      if (remainingMs <= 0) this.tokenStore.clear();
      return Promise.resolve(remainingMs <= 0 ? null : current);
    }
    return this.runRefresh(() => this.refreshStaffSession(current));
  }

  /** Renews the active client session for 30 more days via POST /api/v1/auth/refresh. */
  async refreshClientSession(): Promise<Session | null> {
    if (!this.tokenStore.accessToken) return null;
    try {
      const response = await firstValueFrom(
        this.http.post<ClientAuthResponse>(apiUrl('/api/v1/auth/refresh'), {}),
      );
      return this.applyClientAuth(response);
    } catch {
      return this.session();
    }
  }

  /** Renews a Keycloak staff session via grant_type=refresh_token. */
  async refreshStaffSession(current: Session): Promise<Session | null> {
    if (!current.refreshToken) return null;
    const body = new HttpParams()
      .set('grant_type', 'refresh_token')
      .set('client_id', KEYCLOAK_CLIENT_ID)
      .set('refresh_token', current.refreshToken);

    try {
      const tokenRes = await firstValueFrom(
        this.http.post<KeycloakTokenResponse>(KEYCLOAK_TOKEN_URL, body.toString(), {
          headers: new HttpHeaders({ 'Content-Type': 'application/x-www-form-urlencoded' }),
        }),
      );
      const updated = this.buildStaffSession(tokenRes, current.email, current);
      this.tokenStore.save(updated);
      return updated;
    } catch (error) {
      if (error instanceof HttpErrorResponse && (error.status === 400 || error.status === 401)) {
        this.tokenStore.clear();
        this.staffProfile.set(null);
        return null;
      }
      return this.tokenStore.accessToken ? current : null;
    }
  }

  /** Fetches the signed-in staff profile from GET /api/v1/profiles/me. */
  async loadMyStaffProfile(): Promise<SpecialistProfile | null> {
    if (!this.isStaff()) return null;
    try {
      const profile = await firstValueFrom(this.http.get<SpecialistProfile>(apiUrl('/api/v1/profiles/me')));
      this.staffProfile.set(profile);
      this.tokenStore.update({
        name: specialistFullName(profile) || this.session()?.name || '',
        specialistId: profile.id || this.session()?.specialistId,
      });
      return profile;
    } catch {
      return null;
    }
  }

  /** Fetches the signed-in client profile from GET /api/v1/clients/me. */
  async loadMyClientProfile(): Promise<ClientProfile | null> {
    if (!this.isClient()) return null;
    try {
      const profile = await firstValueFrom(this.http.get<ClientProfile>(apiUrl('/api/v1/clients/me')));
      this.clientProfile.set(profile);
      this.tokenStore.update({ name: `${profile.firstName} ${profile.lastName}`.trim() });
      return profile;
    } catch {
      return null;
    }
  }

  isLogged(): boolean {
    if (!this.session()) this.tokenStore.refreshFromStorage();
    return this.tokenStore.accessToken !== null;
  }

  isStaffLogged(): boolean {
    return this.isLogged() && this.session()?.kind === 'staff';
  }

  canRefreshStaffSession(): boolean {
    const current = this.session() ?? this.tokenStore.refreshFromStorage();
    return this.tokenStore.hasValidRefreshToken(current);
  }

  logout(redirectTo = '/login'): void {
    this.tokenStore.clear();
    this.staffProfile.set(null);
    this.clientProfile.set(null);
    if (redirectTo) this.router.navigateByUrl(redirectTo);
  }

  private runRefresh(task: () => Promise<Session | null>): Promise<Session | null> {
    this.inflightRefresh = task().finally(() => {
      this.inflightRefresh = null;
    });
    return this.inflightRefresh;
  }

  private buildStaffSession(tokenRes: KeycloakTokenResponse, fallbackEmail: string, previous?: Session): Session {
    const now = Date.now();
    const payload = decodeJwtPayload(tokenRes.access_token);
    const roles = extractKeycloakRoles(payload, KEYCLOAK_CLIENT_ID);
    const resolvedRoles = roles.length
      ? roles
      : (previous?.roles ?? ['ROLE_SPECIALIST', 'ROLE_STAFF']);
    const isAdminRole = resolvedRoles.includes('ROLE_ADMIN');
    const staffRole: Role = isAdminRole ? 'admin' : 'professional';
    const fullName = payload?.name
      || `${payload?.given_name ?? ''} ${payload?.family_name ?? ''}`.trim()
      || payload?.preferred_username
      || previous?.name
      || fallbackEmail;

    return {
      kind: 'staff',
      accessToken: tokenRes.access_token,
      refreshToken: tokenRes.refresh_token ?? previous?.refreshToken,
      issuedAt: now,
      expiresAt: now + (tokenRes.expires_in ?? THIRTY_DAYS_SECONDS) * 1000,
      refreshExpiresAt: tokenRes.refresh_expires_in
        ? now + tokenRes.refresh_expires_in * 1000
        : previous?.refreshExpiresAt,
      email: payload?.email ?? previous?.email ?? fallbackEmail.toLowerCase(),
      name: fullName,
      roles: resolvedRoles,
      staffRole,
      specialistId: payload?.sub ?? previous?.specialistId ?? '',
    };
  }

  private applyClientAuth(response: ClientAuthResponse): Session {
    const now = Date.now();
    const { client, accessToken, expiresIn } = response;
    const session: Session = {
      kind: 'client',
      accessToken,
      issuedAt: now,
      expiresAt: now + (expiresIn ?? THIRTY_DAYS_SECONDS) * 1000,
      email: client.email,
      name: `${client.firstName} ${client.lastName}`.trim(),
      roles: ['ROLE_CLIENT'],
      clientId: client.id,
    };
    this.staffProfile.set(null);
    this.clientProfile.set(client);
    this.tokenStore.save(session);
    return session;
  }
}

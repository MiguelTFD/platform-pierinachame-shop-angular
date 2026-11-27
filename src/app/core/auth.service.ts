import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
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

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly tokenStore = inject(AuthTokenService);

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
  async loginStaff(email: string, password: string, remember: boolean): Promise<Session> {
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

    const payload = decodeJwtPayload(tokenRes.access_token);
    const roles = extractKeycloakRoles(payload, KEYCLOAK_CLIENT_ID);
    const isAdminRole = roles.includes('ROLE_ADMIN');
    const staffRole: Role = isAdminRole ? 'admin' : 'professional';
    const fullName = payload?.name
      || `${payload?.given_name ?? ''} ${payload?.family_name ?? ''}`.trim()
      || payload?.preferred_username
      || email.trim();

    const session: Session = {
      kind: 'staff',
      accessToken: tokenRes.access_token,
      expiresAt: Date.now() + (tokenRes.expires_in ?? 3600) * 1000,
      email: payload?.email ?? email.trim().toLowerCase(),
      name: fullName,
      roles: roles.length ? roles : [isAdminRole ? 'ROLE_ADMIN' : 'ROLE_SPECIALIST', 'ROLE_STAFF'],
      staffRole,
      specialistId: payload?.sub ?? '',
    };

    this.clientProfile.set(null);
    this.tokenStore.save(session, remember);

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
  async loginClient(email: string, password: string, remember: boolean): Promise<Session> {
    const response = await firstValueFrom(
      this.http.post<ClientAuthResponse>(apiUrl('/api/v1/auth/login'), {
        email: email.trim().toLowerCase(),
        password,
      }),
    );
    return this.applyClientAuth(response, remember);
  }

  /** Registers a new public client via POST /api/v1/auth/register. */
  async registerClient(payload: ClientRegisterRequest, remember = true): Promise<Session> {
    const response = await firstValueFrom(
      this.http.post<ClientAuthResponse>(apiUrl('/api/v1/auth/register'), {
        ...payload,
        email: payload.email.trim().toLowerCase(),
      }),
    );
    return this.applyClientAuth(response, remember);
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

  logout(redirectTo = '/login'): void {
    this.tokenStore.clear();
    this.staffProfile.set(null);
    this.clientProfile.set(null);
    if (redirectTo) this.router.navigateByUrl(redirectTo);
  }

  private applyClientAuth(response: ClientAuthResponse, remember: boolean): Session {
    const { client, accessToken, expiresIn } = response;
    const session: Session = {
      kind: 'client',
      accessToken,
      expiresAt: Date.now() + (expiresIn ?? 86400) * 1000,
      email: client.email,
      name: `${client.firstName} ${client.lastName}`.trim(),
      roles: ['ROLE_CLIENT'],
      clientId: client.id,
    };
    this.staffProfile.set(null);
    this.clientProfile.set(client);
    this.tokenStore.save(session, remember);
    return session;
  }
}

import { Injectable, inject, signal } from '@angular/core';
import { User } from './models';
import { StorageService } from './storage.service';
import { DEFAULT_USERS } from '../data/users.data';

@Injectable({ providedIn: 'root' })
export class UsersService {
  private readonly STORAGE_KEY = 'pcUsers.v2';
  private readonly storage = inject(StorageService);

  readonly items = signal<User[]>(this.loadInitial());

  private loadInitial(): User[] {
    const raw = this.storage.read<unknown>(this.STORAGE_KEY);
    return Array.isArray(raw) ? (raw as User[]) : DEFAULT_USERS;
  }

  findByEmail(email: string): User | undefined {
    const normalized = email.trim().toLowerCase();
    return this.items().find((user) => user.email === normalized);
  }

  save(user: User, previousEmail = user.email): void {
    const clean: User = { ...user, email: user.email.trim().toLowerCase() };
    const exists = this.items().some((item) => item.email === previousEmail);
    this.persist(exists
      ? this.items().map((item) => (item.email === previousEmail ? clean : item))
      : [...this.items(), clean]);
  }

  remove(email: string): void {
    this.persist(this.items().filter((user) => user.email !== email));
  }

  changePassword(email: string, password: string): void {
    this.persist(this.items().map((user) => (user.email === email ? { ...user, password } : user)));
  }

  /** Keeps linked user account display name in sync when a professional is renamed */
  renameProfessional(professionalId: string, name: string): void {
    this.persist(this.items().map((user) =>
      user.professionalId === professionalId ? { ...user, name } : user));
  }

  private persist(updated: User[]): void {
    this.items.set(updated);
    this.storage.save(this.STORAGE_KEY, updated);
  }
}

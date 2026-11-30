import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { Client, StompSubscription } from '@stomp/stompjs';
import { firstValueFrom } from 'rxjs';
import { WS_URL, apiUrl } from './api.config';
import {
  CreateSlotInput,
  PageResponse,
  SlotStatusChangedEvent,
  TimeSlot,
  extractList,
} from './models';

export interface ScheduleFilter {
  date?: string;
  serviceId?: number;
  specialistId?: string;
}

/** Pure helper that merges a real-time STOMP slot event into a local TimeSlot list. */
export function applySlotEvent(
  current: TimeSlot[],
  event: SlotStatusChangedEvent,
  filter?: { date?: string; specialistId?: string },
): TimeSlot[] {
  if (filter?.date && event.slotDate !== filter.date) return current;
  if (filter?.specialistId && event.specialistId !== filter.specialistId) return current;

  const existingIndex = current.findIndex((slot) => slot.id === event.slotId);
  if (existingIndex >= 0) {
    return current.map((slot) =>
      slot.id === event.slotId
        ? {
            ...slot,
            status: event.status,
            slotDate: event.slotDate,
            startTime: event.startTime,
            endTime: event.endTime,
            specialistName: event.specialistName || slot.specialistName,
          }
        : slot,
    );
  }

  if (event.eventType === 'CREATED') {
    const created: TimeSlot = {
      id: event.slotId,
      specialistId: event.specialistId,
      specialistName: event.specialistName,
      slotDate: event.slotDate,
      startTime: event.startTime,
      endTime: event.endTime,
      status: event.status,
    };
    return [...current, created].sort((a, b) =>
      (a.slotDate + a.startTime).localeCompare(b.slotDate + b.startTime));
  }

  return current;
}

interface TopicRegistration {
  topic: string;
  callback: (event: SlotStatusChangedEvent) => void;
  stompSub?: StompSubscription;
}

@Injectable({ providedIn: 'root' })
export class SchedulesService {
  private readonly http = inject(HttpClient);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  readonly connected = signal(false);

  private stompClient: Client | null = null;
  private readonly registrations = new Set<TopicRegistration>();

  async loadSchedule(filter: ScheduleFilter = {}): Promise<TimeSlot[]> {
    let params = new HttpParams();
    if (filter.date) params = params.set('date', filter.date);
    if (filter.serviceId !== undefined) params = params.set('serviceId', String(filter.serviceId));
    if (filter.specialistId) params = params.set('specialistId', filter.specialistId);

    const response = await firstValueFrom(
      this.http.get<TimeSlot[] | PageResponse<TimeSlot>>(apiUrl('/api/v1/schedules'), { params }),
    );
    return extractList(response);
  }

  async loadSpecialistSchedule(specialistId: string, date?: string): Promise<TimeSlot[]> {
    let params = new HttpParams();
    if (date) params = params.set('date', date);

    const response = await firstValueFrom(
      this.http.get<TimeSlot[] | PageResponse<TimeSlot>>(
        apiUrl(`/api/v1/schedules/specialists/${specialistId}`),
        { params },
      ),
    );
    return extractList(response);
  }

  getSlot(slotId: number): Promise<TimeSlot> {
    return firstValueFrom(this.http.get<TimeSlot>(apiUrl(`/api/v1/schedules/slots/${slotId}`)));
  }

  async createSlots(specialistId: string, slots: CreateSlotInput[]): Promise<TimeSlot[]> {
    const response = await firstValueFrom(
      this.http.post<TimeSlot[] | PageResponse<TimeSlot>>(
        apiUrl(`/api/v1/schedules/specialists/${specialistId}/slots`),
        { slots },
      ),
    );
    return extractList(response);
  }

  async setSlotStatus(slotId: number, status: 'AVAILABLE' | 'BLOCKED'): Promise<TimeSlot> {
    return firstValueFrom(
      this.http.patch<TimeSlot>(apiUrl(`/api/v1/schedules/slots/${slotId}/status`), { status }),
    );
  }

  /** Subscribes to a STOMP schedule topic in the browser and returns an unsubscribe cleanup callback. */
  subscribeTopic(topic: string, callback: (event: SlotStatusChangedEvent) => void): () => void {
    if (!this.isBrowser) return () => {};

    const registration: TopicRegistration = { topic, callback };
    this.registrations.add(registration);
    this.ensureConnected();

    if (this.stompClient?.connected) {
      this.attachSubscription(registration);
    }

    return () => {
      registration.stompSub?.unsubscribe();
      this.registrations.delete(registration);
    };
  }

  private ensureConnected(): void {
    if (this.stompClient) return;

    const client = new Client({
      brokerURL: WS_URL,
      reconnectDelay: 5000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      onConnect: () => {
        this.connected.set(true);
        for (const registration of this.registrations) {
          this.attachSubscription(registration);
        }
      },
      onDisconnect: () => this.connected.set(false),
      onWebSocketClose: () => this.connected.set(false),
      onStompError: () => this.connected.set(false),
    });

    this.stompClient = client;
    client.activate();
  }

  private attachSubscription(registration: TopicRegistration): void {
    if (!this.stompClient?.connected) return;
    registration.stompSub?.unsubscribe();
    registration.stompSub = this.stompClient.subscribe(registration.topic, (message) => {
      try {
        const event = JSON.parse(message.body) as SlotStatusChangedEvent;
        registration.callback(event);
      } catch {
        // ignore malformed frame
      }
    });
  }
}

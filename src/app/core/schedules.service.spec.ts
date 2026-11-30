import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiUrl } from './api.config';
import { SlotStatusChangedEvent, TimeSlot } from './models';
import { SchedulesService, applySlotEvent } from './schedules.service';

describe('SchedulesService and applySlotEvent', () => {
  let service: SchedulesService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(SchedulesService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('merges CREATED and BOOKED STOMP events into slot list while respecting filters', () => {
    const initial: TimeSlot[] = [
      {
        id: 10,
        specialistId: 'spec-1',
        specialistName: 'Ana Torres',
        slotDate: '2026-12-10',
        startTime: '10:00:00',
        endTime: '11:00:00',
        status: 'AVAILABLE',
      },
    ];

    const bookedEvent: SlotStatusChangedEvent = {
      slotId: 10,
      specialistId: 'spec-1',
      specialistName: 'Ana Torres',
      slotDate: '2026-12-10',
      startTime: '10:00:00',
      endTime: '11:00:00',
      status: 'BOOKED',
      eventType: 'BOOKED',
      occurredAt: '2026-11-27T17:30:00Z',
    };

    const afterBooked = applySlotEvent(initial, bookedEvent, { date: '2026-12-10' });
    expect(afterBooked[0].status).toBe('BOOKED');

    const createdEvent: SlotStatusChangedEvent = {
      ...bookedEvent,
      slotId: 11,
      startTime: '09:00:00',
      endTime: '10:00:00',
      status: 'AVAILABLE',
      eventType: 'CREATED',
    };

    const afterCreated = applySlotEvent(afterBooked, createdEvent, { date: '2026-12-10' });
    expect(afterCreated.map((s) => s.id)).toEqual([11, 10]);

    const otherDay = applySlotEvent(afterCreated, { ...createdEvent, slotId: 99, slotDate: '2026-12-11' }, { date: '2026-12-10' });
    expect(otherDay.length).toBe(2);
  });

  it('calls REST schedule endpoints for batch creation and status updates', async () => {
    const createPromise = service.createSlots('spec-1', [
      { slotDate: '2026-12-10', startTime: '09:00', endTime: '10:00' },
    ]);
    const createReq = httpMock.expectOne(apiUrl('/api/v1/schedules/specialists/spec-1/slots'));
    expect(createReq.request.method).toBe('POST');
    createReq.flush([]);
    await createPromise;

    const patchPromise = service.setSlotStatus(42, 'BLOCKED');
    const patchReq = httpMock.expectOne(apiUrl('/api/v1/schedules/slots/42/status'));
    expect(patchReq.request.method).toBe('PATCH');
    expect(patchReq.request.body).toEqual({ status: 'BLOCKED' });
    patchReq.flush({
      id: 42,
      specialistId: 'spec-1',
      specialistName: 'Ana',
      slotDate: '2026-12-10',
      startTime: '09:00:00',
      endTime: '10:00:00',
      status: 'BLOCKED',
    });
    const updated = await patchPromise;
    expect(updated.status).toBe('BLOCKED');
  });
});

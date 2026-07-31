import { describe, expect, it } from 'vitest';
import { DomainError, createDomainService } from '../src/index';

const shanghai = (date: string, time: string) => `${date}T${time}:00.000+08:00`;

describe('meeting domain engine', () => {
  it('allows adjacent bookings and rejects overlapping bookings', () => {
    const service = createDomainService();

    const first = service.createBooking({
      actorId: 'member-a',
      actorRole: 'member',
      title: '项目讨论 1',
      organizerId: 'member-a',
      attendeeCount: 4,
      startAt: shanghai('2026-08-04', '10:00'),
      endAt: shanghai('2026-08-04', '11:00'),
      targetIds: ['503'],
    });

    const second = service.createBooking({
      actorId: 'member-b',
      actorRole: 'member',
      title: '项目讨论 2',
      organizerId: 'member-b',
      attendeeCount: 4,
      startAt: shanghai('2026-08-04', '11:00'),
      endAt: shanghai('2026-08-04', '12:00'),
      targetIds: ['503'],
    });

    expect(first.id).not.toBe(second.id);

    expect(() =>
      service.createBooking({
        actorId: 'member-c' as any,
        actorRole: 'member',
        title: '冲突会议',
        organizerId: 'member-c' as any,
        attendeeCount: 4,
        startAt: shanghai('2026-08-04', '10:30'),
        endAt: shanghai('2026-08-04', '11:30'),
        targetIds: ['503'],
      }),
    ).toThrow(DomainError);

    try {
      service.createBooking({
        actorId: 'member-b',
        actorRole: 'member',
        title: '冲突会议',
        organizerId: 'member-b',
        attendeeCount: 4,
        startAt: shanghai('2026-08-04', '10:30'),
        endAt: shanghai('2026-08-04', '11:30'),
        targetIds: ['503'],
      });
    } catch (error) {
      expect(error).toBeInstanceOf(DomainError);
      expect((error as DomainError).code).toBe('BOOKING_CONFLICT');
    }
  });

  it('blocks activity room lunch as a protected rule', () => {
    const service = createDomainService();

    expect(() =>
      service.createBooking({
        actorId: 'member-a',
        actorRole: 'member',
        title: '午餐会议',
        organizerId: 'member-a',
        attendeeCount: 4,
        startAt: shanghai('2026-08-04', '12:00'),
        endAt: shanghai('2026-08-04', '13:00'),
        targetIds: ['activity'],
      }),
    ).toThrow(DomainError);

    try {
      service.createBooking({
        actorId: 'member-a',
        actorRole: 'member',
        title: '午餐会议',
        organizerId: 'member-a',
        attendeeCount: 4,
        startAt: shanghai('2026-08-04', '12:00'),
        endAt: shanghai('2026-08-04', '13:00'),
        targetIds: ['activity'],
      });
    } catch (error) {
      expect(error).toBeInstanceOf(DomainError);
      expect((error as DomainError).code).toBe('PROTECTED_RULE_BLOCKED');
    }
  });

  it('blocks room 505 on Tuesday and allows it on non-Tuesday', () => {
    const service = createDomainService();

    expect(() =>
      service.createBooking({
        actorId: 'member-a',
        actorRole: 'member',
        title: '周二 505',
        organizerId: 'member-a',
        attendeeCount: 4,
        startAt: shanghai('2026-08-04', '10:00'),
        endAt: shanghai('2026-08-04', '11:00'),
        targetIds: ['505'],
      }),
    ).toThrow(DomainError);

    try {
      service.createBooking({
        actorId: 'member-a',
        actorRole: 'member',
        title: '周二 505',
        organizerId: 'member-a',
        attendeeCount: 4,
        startAt: shanghai('2026-08-04', '10:00'),
        endAt: shanghai('2026-08-04', '11:00'),
        targetIds: ['505'],
      });
    } catch (error) {
      expect(error).toBeInstanceOf(DomainError);
      expect((error as DomainError).code).toBe('PROTECTED_RULE_BLOCKED');
    }

    const nonTuesday = service.createBooking({
      actorId: 'member-a',
      actorRole: 'member',
      title: '周三 505',
      organizerId: 'member-a',
      attendeeCount: 4,
      startAt: shanghai('2026-08-05', '10:00'),
      endAt: shanghai('2026-08-05', '11:00'),
      targetIds: ['505'],
    });

    expect(nonTuesday.status).toBe('confirmed');
  });

  it('returns small-room availability without 502 and marks 505 blocked on Tuesday', () => {
    const service = createDomainService();
    const results = service.searchAvailability({
      startAt: shanghai('2026-08-04', '10:00'),
      endAt: shanghai('2026-08-04', '11:00'),
      filters: { roomKinds: ['small'], minimumCapacity: 4 },
    });

    const smallIds = results.map((item) => item.targetId).filter((id) => id !== 'meeting-room-1-plus-2');
    expect(new Set(smallIds)).toEqual(new Set(['503', '504', '505', '506']));
    expect(smallIds).not.toContain('502');

    const available = results.filter((item) => item.available).map((item) => item.targetId);
    expect(available).toEqual(['503', '504', '506']);

    const blocked505 = results.find((item) => item.targetId === '505');
    expect(blocked505?.available).toBe(false);
    expect(blocked505?.reasons[0]?.code).toBe('PROTECTED_RULE_BLOCKED');
  });

  it('locks both physical rooms for a bundle booking and releases them on cancel', () => {
    const service = createDomainService();

    const bundleBooking = service.createBooking({
      actorId: 'member-a',
      actorRole: 'member',
      title: '大会议',
      organizerId: 'member-a',
      attendeeCount: 12,
      startAt: shanghai('2026-08-07', '14:00'),
      endAt: shanghai('2026-08-07', '16:00'),
      targetIds: ['meeting-room-1-plus-2'],
    });

    expect(bundleBooking.bundleId).toBe('meeting-room-1-plus-2');

    expect(() =>
      service.createBooking({
        actorId: 'member-b',
        actorRole: 'member',
        title: '会议室一单独预约',
        organizerId: 'member-b',
        attendeeCount: 4,
        startAt: shanghai('2026-08-07', '14:30'),
        endAt: shanghai('2026-08-07', '15:30'),
        targetIds: ['meeting-room-1'],
      }),
    ).toThrow(DomainError);

    expect(() =>
      service.createBooking({
        actorId: 'member-b',
        actorRole: 'member',
        title: '会议室二单独预约',
        organizerId: 'member-b',
        attendeeCount: 4,
        startAt: shanghai('2026-08-07', '14:30'),
        endAt: shanghai('2026-08-07', '15:30'),
        targetIds: ['meeting-room-2'],
      }),
    ).toThrow(DomainError);

    service.cancelBooking({
      actorId: 'member-a',
      actorRole: 'member',
      bookingId: bundleBooking.id,
      reason: '会议取消',
    });

    const afterCancel = service.searchAvailability({
      startAt: shanghai('2026-08-07', '14:30'),
      endAt: shanghai('2026-08-07', '15:30'),
      filters: { roomKinds: ['standard'] },
    });

    expect(afterCancel.find((item) => item.targetId === 'meeting-room-1')?.available).toBe(true);
    expect(afterCancel.find((item) => item.targetId === 'meeting-room-2')?.available).toBe(true);
  });

  it('updates one dynamic rule in place instead of creating a duplicate rule', () => {
    const service = createDomainService();

    const rule = service.createRule({
      actorId: 'admin-a',
      actorRole: 'admin',
      roomId: '504',
      kind: 'maintenance',
      schedule: { date: '2026-08-05', periods: [{ startLocal: '00:00', endLocal: '24:00' }] },
      reason: '504 临时维修',
      source: 'agent',
      correlationKey: '504-maintenance-2026-08-05',
    });

    const updated = service.updateRule({
      actorId: 'admin-a',
      actorRole: 'admin',
      ruleId: rule.id,
      expectedVersion: rule.version,
      patch: {
        schedule: { date: '2026-08-05', periods: [{ startLocal: '13:00', endLocal: '18:00' }] },
        reason: '504 下午临时维修',
      },
    });

    expect(updated.id).toBe(rule.id);
    expect(updated.version).toBe(2);
    expect(service.listRules({ roomId: '504', activeOnly: true })).toHaveLength(1);

    expect(service.searchAvailability({
      startAt: shanghai('2026-08-05', '10:00'),
      endAt: shanghai('2026-08-05', '11:00'),
      filters: { roomKinds: ['small'] },
    }).find((item) => item.targetId === '504')?.available).toBe(true);

    expect(service.searchAvailability({
      startAt: shanghai('2026-08-05', '14:00'),
      endAt: shanghai('2026-08-05', '15:00'),
      filters: { roomKinds: ['small'] },
    }).find((item) => item.targetId === '504')?.available).toBe(false);
  });

  it('enforces member cancellation permission and admin cancellation override', () => {
    const service = createDomainService();

    const booking = service.createBooking({
      actorId: 'member-a',
      actorRole: 'member',
      title: '成员 A 预约',
      organizerId: 'member-a',
      attendeeCount: 4,
      startAt: shanghai('2026-08-04', '10:00'),
      endAt: shanghai('2026-08-04', '11:00'),
      targetIds: ['503'],
    });

    expect(() =>
      service.cancelBooking({
        actorId: 'member-b',
        actorRole: 'member',
        bookingId: booking.id,
      }),
    ).toThrow(DomainError);

    try {
      service.cancelBooking({
        actorId: 'member-b',
        actorRole: 'member',
        bookingId: booking.id,
      });
    } catch (error) {
      expect(error).toBeInstanceOf(DomainError);
      expect((error as DomainError).code).toBe('FORBIDDEN');
    }

    const cancelled = service.cancelBooking({
      actorId: 'admin-a',
      actorRole: 'admin',
      bookingId: booking.id,
      reason: '管理员取消',
    });

    expect(cancelled.status).toBe('cancelled');
  });

  it('allows exactly one concurrent booking for the same room and slot', () => {
    const service = createDomainService();

    const first = service.createBooking({
      actorId: 'member-a',
      actorRole: 'member',
      title: '并发 1',
      organizerId: 'member-a',
      attendeeCount: 4,
      startAt: shanghai('2026-08-04', '10:00'),
      endAt: shanghai('2026-08-04', '11:00'),
      targetIds: ['503'],
    });

    expect(() =>
      service.createBooking({
        actorId: 'member-b',
        actorRole: 'member',
        title: '并发 2',
        organizerId: 'member-b',
        attendeeCount: 4,
        startAt: shanghai('2026-08-04', '10:00'),
        endAt: shanghai('2026-08-04', '11:00'),
        targetIds: ['503'],
      }),
    ).toThrow(DomainError);

    try {
      service.createBooking({
        actorId: 'member-b',
        actorRole: 'member',
        title: '并发 2',
        organizerId: 'member-b',
        attendeeCount: 4,
        startAt: shanghai('2026-08-04', '10:00'),
        endAt: shanghai('2026-08-04', '11:00'),
        targetIds: ['503'],
      });
    } catch (error) {
      expect(error).toBeInstanceOf(DomainError);
      expect((error as DomainError).code).toBe('BOOKING_CONFLICT');
    }

    expect(service.listRooms()).toHaveLength(7);
    expect(service.listBundles()).toHaveLength(1);
  });
});

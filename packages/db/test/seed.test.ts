import { describe, expect, it } from 'vitest';
import { createDemoSeedSnapshot, validateDemoSeedSnapshot } from '../src/index';

describe('db demo seed', () => {
  it('contains the RFC-0001 initial spaces, protected rules, and no 502', () => {
    const snapshot = createDemoSeedSnapshot();

    expect(() => validateDemoSeedSnapshot(snapshot)).not.toThrow();
    expect(snapshot.rooms.map((room) => room.id)).toEqual(['activity', 'meeting-room-1', 'meeting-room-2', '503', '504', '505', '506']);
    expect(snapshot.rooms.some((room) => room.id === '502')).toBe(false);
    expect(snapshot.rules.map((rule) => rule.id)).toEqual(['rule-activity-lunch', 'rule-505-tuesday']);
    expect(snapshot.bundles[0]?.memberRoomIds).toEqual(['meeting-room-1', 'meeting-room-2']);
  });
});

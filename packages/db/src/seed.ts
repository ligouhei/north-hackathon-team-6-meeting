export const DEMO_ACTOR_IDS = {
  memberA: 'member-a',
  memberB: 'member-b',
  adminA: 'admin-a',
} as const;

export const DEMO_ROOM_IDS = {
  activity: 'activity',
  meetingRoom1: 'meeting-room-1',
  meetingRoom2: 'meeting-room-2',
  room503: '503',
  room504: '504',
  room505: '505',
  room506: '506',
} as const;

export const DEMO_BUNDLE_IDS = {
  meetingRoom1Plus2: 'meeting-room-1-plus-2',
} as const;

export const DEMO_RULE_IDS = {
  activityLunch: 'rule-activity-lunch',
  room505Tuesday: 'rule-505-tuesday',
} as const;

export interface DemoActor {
  id: string;
  displayName: string;
  role: 'member' | 'admin';
}

export interface DemoRoom {
  id: string;
  name: string;
  kind: 'activity' | 'standard' | 'small';
  location: string;
  capacity: number;
  equipment: string[];
}

export interface DemoRule {
  id: string;
  roomId: string;
  kind: 'protected_lunch' | 'protected_weekly_closure';
  reason: string;
  schedule: {
    kind: 'daily' | 'weekly';
    weekday?: number;
    periods: Array<{ startLocal: string; endLocal: string }>;
  };
  protected: true;
}

export interface DemoBundle {
  id: string;
  name: string;
  memberRoomIds: string[];
}

export const demoActors: DemoActor[] = [
  { id: DEMO_ACTOR_IDS.memberA, displayName: '成员 A', role: 'member' },
  { id: DEMO_ACTOR_IDS.memberB, displayName: '成员 B', role: 'member' },
  { id: DEMO_ACTOR_IDS.adminA, displayName: '管理员 A', role: 'admin' },
];

export const demoRooms: DemoRoom[] = [
  { id: DEMO_ROOM_IDS.activity, name: '活动室', kind: 'activity', location: '公共区域', capacity: 30, equipment: ['投影', '音响', '白板'] },
  { id: DEMO_ROOM_IDS.meetingRoom1, name: '会议室一', kind: 'standard', location: '会议区', capacity: 10, equipment: ['电视', '视频会议', '白板'] },
  { id: DEMO_ROOM_IDS.meetingRoom2, name: '会议室二', kind: 'standard', location: '会议区', capacity: 10, equipment: ['电视', '视频会议', '白板'] },
  { id: DEMO_ROOM_IDS.room503, name: '503', kind: 'small', location: '5F 小会议室区', capacity: 4, equipment: ['电视', '白板'] },
  { id: DEMO_ROOM_IDS.room504, name: '504', kind: 'small', location: '5F 小会议室区', capacity: 4, equipment: ['白板'] },
  { id: DEMO_ROOM_IDS.room505, name: '505', kind: 'small', location: '5F 小会议室区', capacity: 4, equipment: ['电视'] },
  { id: DEMO_ROOM_IDS.room506, name: '506', kind: 'small', location: '5F 小会议室区', capacity: 6, equipment: ['电视', '视频会议'] },
];

export const demoRules: DemoRule[] = [
  {
    id: DEMO_RULE_IDS.activityLunch,
    roomId: DEMO_ROOM_IDS.activity,
    kind: 'protected_lunch',
    reason: '活动室午餐时段作为餐厅，不允许会议预约',
    schedule: { kind: 'daily', periods: [{ startLocal: '11:30', endLocal: '13:30' }] },
    protected: true,
  },
  {
    id: DEMO_RULE_IDS.room505Tuesday,
    roomId: DEMO_ROOM_IDS.room505,
    kind: 'protected_weekly_closure',
    reason: '505 每周二全天不可预约',
    schedule: { kind: 'weekly', weekday: 2, periods: [{ startLocal: '00:00', endLocal: '24:00' }] },
    protected: true,
  },
];

export const demoBundles: DemoBundle[] = [
  { id: DEMO_BUNDLE_IDS.meetingRoom1Plus2, name: '会议室一 + 会议室二', memberRoomIds: [DEMO_ROOM_IDS.meetingRoom1, DEMO_ROOM_IDS.meetingRoom2] },
];

export function assertDemoSeedInvariants(seed: {
  actors: DemoActor[];
  rooms: DemoRoom[];
  rules: DemoRule[];
  bundles: DemoBundle[];
}): void {
  if (seed.actors.length !== 3) {
    throw new Error('Demo seed must contain exactly three actors');
  }
  if (seed.rooms.some((room) => room.id === '502')) {
    throw new Error('Demo seed must not create room 502');
  }
  if (seed.rooms.length !== 7) {
    throw new Error('Demo seed must contain exactly seven rooms');
  }
  if (!seed.rules.some((rule) => rule.id === DEMO_RULE_IDS.room505Tuesday && rule.schedule.weekday === 2)) {
    throw new Error('Demo seed must contain the protected Tuesday closure for 505');
  }
  const bundle = seed.bundles.find((item) => item.id === DEMO_BUNDLE_IDS.meetingRoom1Plus2);
  if (!bundle || bundle.memberRoomIds.join('+') !== `${DEMO_ROOM_IDS.meetingRoom1}+${DEMO_ROOM_IDS.meetingRoom2}`) {
    throw new Error('Demo seed bundle must be exactly meeting-room-1 + meeting-room-2');
  }
}

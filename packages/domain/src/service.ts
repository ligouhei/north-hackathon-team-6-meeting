import {
  intervalMinutes,
  isSameShanghaiDate,
  isValidInterval,
  overlaps,
  parseInstant,
  parseShanghaiDate,
  scheduleOverlaps,
  toShanghaiDate,
} from './time';
import { DomainError } from './errors';
import type {
  Actor,
  ActorRole,
  AuditEvent,
  AvailabilityBlockReason,
  AvailabilityResult,
  AvailabilityRule,
  Booking,
  BookingResource,
  CancelBookingCommand,
  CreateBookingCommand,
  CreateRuleCommand,
  ListRulesQuery,
  Room,
  RoomBundle,
  SearchAvailabilityQuery,
  UpdateRuleCommand,
} from './models';

interface State {
  rooms: Room[];
  bundles: RoomBundle[];
  rules: AvailabilityRule[];
  bookings: Booking[];
  bookingResources: BookingResource[];
  actors: Actor[];
  auditEvents: AuditEvent[];
  counters: Record<string, number>;
}

interface AvailabilityCheckInput {
  startAt: string;
  endAt: string;
  target: Room | RoomBundle;
  roomIds: string[];
  filters?: SearchAvailabilityQuery['filters'];
}

function nextId(counters: Record<string, number>, prefix: string): string {
  counters[prefix] ??= 0;
  counters[prefix] += 1;
  return `${prefix}-${String(counters[prefix]).padStart(4, '0')}`;
}

function requireActor(state: State, actorId: string, role?: ActorRole): Actor {
  const actor = state.actors.find((item) => item.id === actorId);
  if (!actor) {
    throw new DomainError('FORBIDDEN', `Actor not found: ${actorId}`);
  }
  if (role && actor.role !== role) {
    throw new DomainError('FORBIDDEN', `${actorId} is not ${role}`);
  }
  return actor;
}

function findRoom(state: State, roomId: string): Room {
  const room = state.rooms.find((item) => item.id === roomId);
  if (!room || !room.active) {
    throw new DomainError('ROOM_NOT_FOUND', `Room not found: ${roomId}`);
  }
  return room;
}

function findBundle(state: State, bundleId: string): RoomBundle {
  const bundle = state.bundles.find((item) => item.id === bundleId);
  if (!bundle || !bundle.active) {
    throw new DomainError('ROOM_NOT_FOUND', `Bundle not found: ${bundleId}`);
  }
  return bundle;
}

function findTarget(state: State, targetId: string): { kind: 'room' | 'bundle'; target: Room | RoomBundle; roomIds: string[] } {
  const room = state.rooms.find((item) => item.id === targetId && item.active);
  if (room) {
    return { kind: 'room', target: room, roomIds: [room.id] };
  }

  const candidateBundle = state.bundles.find(
    (item): item is RoomBundle => item.id === targetId && item.memberRoomIds.every((roomId) => state.rooms.some((room) => room.id === roomId && room.active)),
  );
  if (candidateBundle) {
    return { kind: 'bundle', target: candidateBundle, roomIds: candidateBundle.memberRoomIds };
  }

  throw new DomainError('ROOM_NOT_FOUND', `Target not found: ${targetId}`);
}

function bundleMemberRooms(state: State, bundle: RoomBundle): Room[] {
  return bundle.memberRoomIds.map((roomId) => findRoom(state, roomId));
}

function bundleCapacity(state: State, bundle: RoomBundle): number {
  const members = bundleMemberRooms(state, bundle);
  if (bundle.capacityPolicy.mode === 'sum') {
    return members.reduce((sum, room) => sum + room.capacity, 0);
  }
  if (bundle.capacityPolicy.mode === 'min') {
    return Math.min(...members.map((room) => room.capacity));
  }
  return Math.max(...members.map((room) => room.capacity));
}

function bundleEquipment(state: State, bundle: RoomBundle): string[] {
  const members = bundleMemberRooms(state, bundle);
  if (bundle.equipmentPolicy.mode === 'intersection') {
    const sets = members.map((room) => new Set(room.equipment));
    return members[0].equipment.filter((equipment) => sets.every((set) => set.has(equipment)));
  }
  return Array.from(new Set(members.flatMap((room) => room.equipment)));
}

function stableRoomKey(room: Room): string {
  return `${room.id}:${room.version}`;
}

function targetMatchesFilters(state: State, roomIds: string[], filters: SearchAvailabilityQuery['filters']): boolean {
  const rooms = roomIds.map((roomId) => findRoom(state, roomId));
  if (filters?.roomKinds && rooms.some((room) => !filters.roomKinds!.includes(room.kind))) {
    return false;
  }
  if (filters?.minimumCapacity !== undefined && bundleCapacity(state, {
    id: 'filter',
    name: 'filter',
    memberRoomIds: roomIds,
    capacityPolicy: { mode: 'sum' },
    equipmentPolicy: { mode: 'union' },
    active: true,
    version: 0,
  }) < filters.minimumCapacity) {
    return false;
  }
  const requiredEquipment = filters?.requiredEquipment ?? [];
  if (requiredEquipment.length > 0) {
    const equipment = bundleEquipment(state, {
      id: 'filter',
      name: 'filter',
      memberRoomIds: roomIds,
      capacityPolicy: { mode: 'sum' },
      equipmentPolicy: { mode: 'union' },
      active: true,
      version: 0,
    });
    if (!requiredEquipment.every((item) => equipment.includes(item))) {
      return false;
    }
  }
  return true;
}

function validateInterval(startAt: string, endAt: string): void {
  if (!isValidInterval(startAt, endAt)) {
    throw new DomainError('VALIDATION_ERROR', 'endAt must be strictly after startAt');
  }
  if (intervalMinutes(startAt, endAt) > 12 * 60) {
    throw new DomainError('VALIDATION_ERROR', 'Single booking cannot exceed 12 hours');
  }
  if (!isSameShanghaiDate(startAt, endAt)) {
    throw new DomainError('VALIDATION_ERROR', 'Single booking cannot cross business day');
  }
}

function openingWindow(startAt: string, endAt: string): AvailabilityBlockReason | undefined {
  const start = parseInstant(startAt);
  const shanghaiStart = parseShanghaiDate(toShanghaiDate(start));
  const businessStart = new Date(shanghaiStart.getTime() + 8 * 60 * 60 * 1000).toISOString();
  const businessEnd = new Date(shanghaiStart.getTime() + 22 * 60 * 60 * 1000).toISOString();
  if (startAt < businessStart || endAt > businessEnd) {
    return {
      code: 'OUTSIDE_OPEN_HOURS',
      message: '预约必须在每日 08:00–22:00 开放窗口内',
      details: { businessStart, businessEnd },
    };
  }
  return undefined;
}

function ruleReasonsForTarget(
  state: State,
  startAt: string,
  endAt: string,
  roomIds: string[],
): AvailabilityBlockReason[] {
  const date = parseInstant(startAt);
  const reasons: AvailabilityBlockReason[] = [];

  for (const roomId of roomIds) {
    for (const rule of state.rules.filter((item) => item.roomId === roomId && item.active && item.effect === 'block')) {
      if (scheduleOverlaps(date, startAt, endAt, rule.schedule)) {
        reasons.push({
          code: rule.protected ? 'PROTECTED_RULE_BLOCKED' : 'DYNAMIC_RULE_BLOCKED',
          message: rule.protected ? `${findRoom(state, roomId).name} 命中固定不可预约规则：${rule.reason}` : `${findRoom(state, roomId).name} 命中动态规则：${rule.reason}`,
          details: { ruleId: rule.id, roomId, version: rule.version },
        });
      }
    }
  }

  return reasons;
}

function bookingConflictReasons(
  state: State,
  startAt: string,
  endAt: string,
  roomIds: string[],
): AvailabilityBlockReason[] {
  const reasons: AvailabilityBlockReason[] = [];
  const activeBookings = state.bookings.filter((booking) => booking.status === 'confirmed');

  for (const roomId of roomIds) {
    const lockedBookingIds = new Set(
      state.bookingResources
        .filter((resource) => resource.roomId === roomId)
        .map((resource) => resource.bookingId),
    );

    for (const booking of activeBookings) {
      if (!lockedBookingIds.has(booking.id)) {
        continue;
      }
      if (overlaps(startAt, endAt, booking.startAt, booking.endAt)) {
        reasons.push({
          code: 'BOOKING_CONFLICT',
          message: `${findRoom(state, roomId).name} 在请求时段已有预约：${booking.title}`,
          details: { roomId, bookingId: booking.id },
        });
      }
    }
  }

  return reasons;
}

function checkAvailability(state: State, input: AvailabilityCheckInput): AvailabilityResult {
  validateInterval(input.startAt, input.endAt);

  const reasons: AvailabilityBlockReason[] = [];
  const outside = openingWindow(input.startAt, input.endAt);
  if (outside) {
    reasons.push(outside);
  }

  reasons.push(...ruleReasonsForTarget(state, input.startAt, input.endAt, input.roomIds));
  reasons.push(...bookingConflictReasons(state, input.startAt, input.endAt, input.roomIds));

  return {
    startAt: input.startAt,
    endAt: input.endAt,
    targetId: input.target.id,
    targetType: input.target.id in Object.fromEntries(state.rooms.map((room) => [room.id, room])) ? 'room' : 'bundle',
    name: input.target.name,
    available: reasons.length === 0,
    reasons,
  };
}

function addAudit(
  state: State,
  actor: Actor,
  action: string,
  entityType: AuditEvent['entityType'],
  entityId: string,
  summary: string,
): AuditEvent {
  const event: AuditEvent = {
    id: nextId(state.counters, 'audit'),
    actorId: actor.id,
    actorRole: actor.role,
    action,
    entityType,
    entityId,
    summary,
    createdAt: new Date().toISOString(),
  };
  state.auditEvents.push(event);
  return event;
}

function createBookingResources(state: State, booking: Booking, roomIds: string[]): BookingResource[] {
  return roomIds.map((roomId) => {
    const resource: BookingResource = {
      id: nextId(state.counters, 'booking_resource'),
      bookingId: booking.id,
      roomId,
    };
    state.bookingResources.push(resource);
    return resource;
  });
}

export function seedDemoState(): State {
  const state: State = {
    rooms: [],
    bundles: [],
    rules: [],
    bookings: [],
    bookingResources: [],
    actors: [
      { id: 'member-a', displayName: '成员 A', role: 'member' },
      { id: 'member-b', displayName: '成员 B', role: 'member' },
      { id: 'admin-a', displayName: '管理员 A', role: 'admin' },
    ],
    auditEvents: [],
    counters: {},
  };

  const rooms: Room[] = [
    { id: 'activity', name: '活动室', kind: 'activity', location: '公共区域', capacity: 30, equipment: ['投影', '音响', '白板'], active: true, version: 1 },
    { id: 'meeting-room-1', name: '会议室一', kind: 'standard', location: '会议区', capacity: 10, equipment: ['电视', '视频会议', '白板'], active: true, version: 1 },
    { id: 'meeting-room-2', name: '会议室二', kind: 'standard', location: '会议区', capacity: 10, equipment: ['电视', '视频会议', '白板'], active: true, version: 1 },
    { id: '503', name: '503', kind: 'small', location: '5F 小会议室区', capacity: 4, equipment: ['电视', '白板'], active: true, version: 1 },
    { id: '504', name: '504', kind: 'small', location: '5F 小会议室区', capacity: 4, equipment: ['白板'], active: true, version: 1 },
    { id: '505', name: '505', kind: 'small', location: '5F 小会议室区', capacity: 4, equipment: ['电视'], active: true, version: 1 },
    { id: '506', name: '506', kind: 'small', location: '5F 小会议室区', capacity: 6, equipment: ['电视', '视频会议'], active: true, version: 1 },
  ];

  const rules: AvailabilityRule[] = [
    {
      id: 'rule-activity-lunch',
      roomId: 'activity',
      kind: 'custom',
      effect: 'block',
      schedule: { kind: 'daily', periods: [{ startLocal: '11:30', endLocal: '13:30' }] },
      reason: '活动室午餐时段作为餐厅，不允许会议预约',
      protected: true,
      active: true,
      source: 'system',
      correlationKey: 'activity-lunch',
      version: 1,
    },
    {
      id: 'rule-505-tuesday',
      roomId: '505',
      kind: 'custom',
      effect: 'block',
      schedule: { weekday: 2, periods: [{ startLocal: '00:00', endLocal: '24:00' }] },
      reason: '505 每周二全天不可预约',
      protected: true,
      active: true,
      source: 'system',
      correlationKey: '505-tuesday',
      version: 1,
    },
  ];

  state.rooms.push(...rooms);
  state.rules.push(...rules);
  state.bundles.push({
    id: 'meeting-room-1-plus-2',
    name: '会议室一 + 会议室二',
    memberRoomIds: ['meeting-room-1', 'meeting-room-2'],
    capacityPolicy: { mode: 'sum' },
    equipmentPolicy: { mode: 'union' },
    active: true,
    version: 1,
  });

  return state;
}

export function createDomainService(initialState: State = seedDemoState()) {
  const state = structuredClone(initialState);

  return {
    getState(): State {
      return structuredClone(state);
    },

    listRooms(): Room[] {
      return state.rooms.filter((room) => room.active);
    },

    listBundles(): RoomBundle[] {
      return state.bundles.filter((bundle) => bundle.active);
    },

    listActors(): Actor[] {
      return [...state.actors];
    },

    searchAvailability(query: SearchAvailabilityQuery): AvailabilityResult[] {
      validateInterval(query.startAt, query.endAt);
      const outside = openingWindow(query.startAt, query.endAt);

      const roomTargets = state.rooms
        .filter((room) => room.active)
        .filter((room) => !query.filters?.roomKinds || query.filters.roomKinds.includes(room.kind))
        .map((room) => ({ kind: 'room' as const, target: room, roomIds: [room.id] }));

      const bundleTargets = query.filters?.includeBundles
        ? state.bundles.filter((bundle) => bundle.active).map((bundle) => ({ kind: 'bundle' as const, target: bundle, roomIds: bundle.memberRoomIds }))
        : [];

      const results = [...roomTargets, ...bundleTargets]
        .filter((entry) => targetMatchesFilters(state, entry.roomIds, query.filters))
        .map((entry) => {
          const reasons = outside ? [outside] : [];
          reasons.push(...ruleReasonsForTarget(state, query.startAt, query.endAt, entry.roomIds));
          reasons.push(...bookingConflictReasons(state, query.startAt, query.endAt, entry.roomIds));
          return {
            startAt: query.startAt,
            endAt: query.endAt,
            targetId: entry.target.id,
            targetType: entry.kind,
            name: entry.target.name,
            available: reasons.length === 0,
            reasons,
          } satisfies AvailabilityResult;
        });

      return results.sort((a, b) => Number(a.available) - Number(b.available) || a.name.localeCompare(b.name, 'zh-Hans-CN'));
    },

    createBooking(command: CreateBookingCommand): Booking {
      const actor = requireActor(state, command.actorId);
      validateInterval(command.startAt, command.endAt);

      if (command.attendeeCount <= 0) {
        throw new DomainError('VALIDATION_ERROR', 'attendeeCount must be positive');
      }

      if (command.targetIds.length === 0) {
        throw new DomainError('VALIDATION_ERROR', 'targetIds must not be empty');
      }

      const targets = command.targetIds.map((targetId) => findTarget(state, targetId));
      const roomIds = Array.from(new Set(targets.flatMap((entry) => entry.roomIds)));

      if (targets.some((entry) => entry.kind === 'bundle')) {
        for (const target of targets.filter((entry) => entry.kind === 'bundle')) {
          if (target.target.id !== 'meeting-room-1-plus-2') {
            throw new DomainError('VALIDATION_ERROR', `Unsupported bundle: ${target.target.id}`);
          }
        }
      }

      const check = checkAvailability(state, {
        startAt: command.startAt,
        endAt: command.endAt,
        target: targets.length === 1 ? targets[0].target : {
          id: targets.map((entry) => entry.target.id).join('+'),
          name: targets.map((entry) => entry.target.name).join('+'),
          memberRoomIds: roomIds,
          capacityPolicy: { mode: 'sum' },
          equipmentPolicy: { mode: 'union' },
          active: true,
          version: 0,
        },
        roomIds,
        filters: { minimumCapacity: command.attendeeCount },
      });

      if (!check.available) {
        throw new DomainError(check.reasons[0]?.code ?? 'BOOKING_CONFLICT', 'Cannot create booking', {
          availability: check,
        });
      }

      const booking: Booking = {
        id: nextId(state.counters, 'booking'),
        title: command.title,
        purpose: command.purpose,
        organizerId: command.organizerId,
        attendeeCount: command.attendeeCount,
        startAt: command.startAt,
        endAt: command.endAt,
        status: 'confirmed',
        bundleId: targets.length === 1 && targets[0].kind === 'bundle' ? targets[0].target.id : undefined,
        version: 1,
      };
      state.bookings.push(booking);
      createBookingResources(state, booking, roomIds);
      addAudit(state, actor, 'create_booking', 'booking', booking.id, `创建预约：${command.title}`);
      return structuredClone(booking);
    },

    cancelBooking(command: CancelBookingCommand): Booking {
      const actor = requireActor(state, command.actorId);
      const booking = state.bookings.find((item) => item.id === command.bookingId);
      if (!booking) {
        throw new DomainError('ROOM_NOT_FOUND', `Booking not found: ${command.bookingId}`);
      }
      if (booking.status === 'cancelled') {
        return structuredClone(booking);
      }
      if (actor.role === 'member' && booking.organizerId !== actor.id) {
        throw new DomainError('FORBIDDEN', 'Member can only cancel own booking');
      }

      booking.status = 'cancelled';
      booking.version += 1;
      addAudit(state, actor, 'cancel_booking', 'booking', booking.id, command.reason ?? '取消预约');
      return structuredClone(booking);
    },

    createRule(command: CreateRuleCommand): AvailabilityRule {
      const actor = requireActor(state, command.actorId, 'admin');
      findRoom(state, command.roomId);
      if (command.protected) {
        throw new DomainError('FORBIDDEN', 'Protected rules cannot be created or modified');
      }

      const rule: AvailabilityRule = {
        id: nextId(state.counters, 'rule'),
        roomId: command.roomId,
        kind: command.kind,
        effect: 'block',
        schedule: command.schedule,
        reason: command.reason,
        protected: false,
        active: true,
        source: command.source ?? 'admin',
        correlationKey: command.correlationKey,
        version: 1,
      };
      state.rules.push(rule);
      addAudit(state, actor, 'create_rule', 'rule', rule.id, `创建规则：${command.roomId} ${command.reason}`);
      return structuredClone(rule);
    },

    updateRule(command: UpdateRuleCommand): AvailabilityRule {
      const actor = requireActor(state, command.actorId, 'admin');
      const rule = state.rules.find((item) => item.id === command.ruleId);
      if (!rule) {
        throw new DomainError('ROOM_NOT_FOUND', `Rule not found: ${command.ruleId}`);
      }
      if (rule.protected) {
        throw new DomainError('FORBIDDEN', 'Protected rules cannot be updated');
      }
      if (command.expectedVersion !== undefined && rule.version !== command.expectedVersion) {
        throw new DomainError('STALE_VERSION', `Rule version mismatch: ${command.ruleId}`, { expectedVersion: rule.version });
      }

      Object.assign(rule, command.patch, { version: rule.version + 1 });
      addAudit(state, actor, 'update_rule', 'rule', rule.id, `更新规则：${rule.roomId} ${rule.reason}`);
      return structuredClone(rule);
    },

    listRules(query: ListRulesQuery = {}): AvailabilityRule[] {
      return state.rules
        .filter((rule) => !query.activeOnly || rule.active)
        .filter((rule) => !query.roomId || rule.roomId === query.roomId)
        .map((rule) => structuredClone(rule));
    },

    listAuditEvents(): AuditEvent[] {
      return state.auditEvents.map((event) => structuredClone(event));
    },
  };
}

export type DomainService = ReturnType<typeof createDomainService>;

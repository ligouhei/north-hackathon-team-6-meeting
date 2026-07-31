export type RoomKind = 'activity' | 'standard' | 'small';
export type ActorRole = 'member' | 'admin';
export type BookingStatus = 'confirmed' | 'cancelled';
export type RuleKind = 'maintenance' | 'event' | 'custom';
export type RuleEffect = 'block';
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface Actor {
  id: string;
  displayName: string;
  role: ActorRole;
}

export interface Room {
  id: string;
  name: string;
  kind: RoomKind;
  location: string;
  capacity: number;
  equipment: string[];
  active: boolean;
  version: number;
}

export interface RoomBundle {
  id: string;
  name: string;
  memberRoomIds: string[];
  capacityPolicy: { mode: 'sum' | 'min' | 'max' };
  equipmentPolicy: { mode: 'union' | 'intersection' };
  active: boolean;
  version: number;
}

export interface OpeningSchedule {
  id: string;
  roomId: string;
  weekday: Weekday | 'all';
  startLocal: string;
  endLocal: string;
  version: number;
}

export interface LocalPeriod {
  startLocal: string;
  endLocal: string;
}

export interface DateRuleSchedule {
  date: string;
  periods: LocalPeriod[];
  allDay?: boolean;
}

export interface WeeklyRuleSchedule {
  weekday: Weekday;
  periods: LocalPeriod[];
  allDay?: boolean;
}

export interface DailyRuleSchedule {
  kind: 'daily';
  periods: LocalPeriod[];
  allDay?: boolean;
}

export type AvailabilityRuleSchedule = DateRuleSchedule | WeeklyRuleSchedule | DailyRuleSchedule;

export interface AvailabilityRule {
  id: string;
  roomId: string;
  kind: RuleKind;
  effect: RuleEffect;
  schedule: AvailabilityRuleSchedule;
  reason: string;
  protected: boolean;
  active: boolean;
  source: 'system' | 'admin' | 'agent';
  correlationKey?: string;
  version: number;
}

export interface BookingPolicy {
  id: string;
  roomId: string;
  maxDurationMinutes: number;
  approvalRequired: boolean;
  checkInEnabled: boolean;
  version: number;
}

export interface Booking {
  id: string;
  title: string;
  purpose?: string;
  organizerId: string;
  attendeeCount: number;
  startAt: string;
  endAt: string;
  status: BookingStatus;
  bundleId?: string;
  version: number;
}

export interface BookingResource {
  id: string;
  bookingId: string;
  roomId: string;
}

export interface AuditEvent {
  id: string;
  actorId: string;
  actorRole: ActorRole;
  action: string;
  entityType: 'room' | 'bundle' | 'rule' | 'booking' | 'booking_resource';
  entityId: string;
  summary: string;
  createdAt: string;
}

export interface CandidateTarget {
  kind: 'room' | 'bundle';
  id: string;
  name: string;
  roomIds: string[];
  capacity: number;
  equipment: string[];
}

export interface AvailabilityBlockReason {
  code: import('./errors').StableErrorCode;
  message: string;
  details?: Record<string, unknown>;
}

export interface AvailabilityResult {
  startAt: string;
  endAt: string;
  targetId: string;
  targetType: 'room' | 'bundle';
  name: string;
  available: boolean;
  reasons: AvailabilityBlockReason[];
}

export interface SearchAvailabilityQuery {
  startAt: string;
  endAt: string;
  filters?: {
    roomKinds?: RoomKind[];
    minimumCapacity?: number;
    requiredEquipment?: string[];
    includeBundles?: boolean;
  };
}

export interface CreateBookingCommand {
  actorId: string;
  actorRole: ActorRole;
  title: string;
  purpose?: string;
  organizerId: string;
  attendeeCount: number;
  startAt: string;
  endAt: string;
  targetIds: string[];
}

export interface CancelBookingCommand {
  actorId: string;
  actorRole: ActorRole;
  bookingId: string;
  reason?: string;
}

export interface CreateRuleCommand {
  actorId: string;
  actorRole: ActorRole;
  roomId: string;
  kind: RuleKind;
  schedule: AvailabilityRuleSchedule;
  reason: string;
  source?: 'admin' | 'agent';
  protected?: boolean;
  correlationKey?: string;
}

export interface UpdateRuleCommand {
  actorId: string;
  actorRole: ActorRole;
  ruleId: string;
  patch: Partial<Pick<AvailabilityRule, 'kind' | 'schedule' | 'reason' | 'active'>>;
  expectedVersion?: number;
}

export interface ListRulesQuery {
  roomId?: string;
  activeOnly?: boolean;
  startAt?: string;
  endAt?: string;
}

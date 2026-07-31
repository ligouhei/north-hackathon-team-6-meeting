import { z } from 'zod';

export const actorSchema = z.object({
  id: z.string(),
  displayName: z.string(),
  role: z.enum(['member', 'admin']),
});

export const roomKindSchema = z.enum(['activity', 'standard', 'small']);
export const ruleKindSchema = z.enum(['protected_lunch', 'protected_weekly_closure', 'maintenance', 'event', 'temporary_closure', 'custom']);
export const ruleEffectSchema = z.enum(['block']);
export const ruleSourceSchema = z.enum(['system', 'admin', 'agent']);

export const localPeriodSchema = z.object({
  startLocal: z.string().regex(/^\d{2}:\d{2}$/),
  endLocal: z.string().regex(/^\d{2}:\d{2}$/),
});

export const dateRuleScheduleSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  periods: z.array(localPeriodSchema).min(1),
  allDay: z.boolean().optional(),
});

export const weeklyRuleScheduleSchema = z.object({
  weekday: z.number().int().min(0).max(6),
  periods: z.array(localPeriodSchema).min(1),
  allDay: z.boolean().optional(),
});

export const dailyRuleScheduleSchema = z.object({
  kind: z.literal('daily'),
  periods: z.array(localPeriodSchema).min(1),
  allDay: z.boolean().optional(),
});

export const availabilityRuleScheduleSchema = z.union([
  dailyRuleScheduleSchema,
  dateRuleScheduleSchema.transform((value) => ({ ...value, kind: 'date' as const })),
  weeklyRuleScheduleSchema.transform((value) => ({ ...value, kind: 'weekly' as const })),
]);

export const roomSchema = z.object({
  id: z.string(),
  name: z.string(),
  kind: roomKindSchema,
  location: z.string(),
  capacity: z.number().int().positive(),
  equipment: z.array(z.string()),
  active: z.boolean(),
  version: z.number().int().nonnegative(),
});

export const roomBundleSchema = z.object({
  id: z.string(),
  name: z.string(),
  memberRoomIds: z.array(z.string()).min(2),
  capacityPolicy: z.object({ mode: z.enum(['sum', 'min', 'max']) }),
  equipmentPolicy: z.object({ mode: z.enum(['union', 'intersection']) }),
  active: z.boolean(),
  version: z.number().int().nonnegative(),
});

export const availabilityRuleSchema = z.object({
  id: z.string(),
  roomId: z.string(),
  kind: ruleKindSchema,
  effect: ruleEffectSchema,
  schedule: availabilityRuleScheduleSchema,
  reason: z.string(),
  protected: z.boolean(),
  active: z.boolean(),
  source: ruleSourceSchema,
  correlationKey: z.string().optional(),
  version: z.number().int().nonnegative(),
});

export const bookingPolicySchema = z.object({
  id: z.string(),
  roomId: z.string(),
  maxAdvanceDays: z.number().int().nonnegative().default(90),
  bookingReleaseTime: z.string().regex(/^\d{2}:\d{2}$/).default('00:00'),
  maxDurationMinutes: z.number().int().positive().default(720),
  minimumNoticeMinutes: z.number().int().nonnegative().default(0),
  approvalRequired: z.boolean().default(false),
  approverIds: z.array(z.string()).default([]),
  checkInRequired: z.boolean().default(false),
  checkInOpensBeforeMinutes: z.number().int().nonnegative().default(15),
  checkInClosesAfterMinutes: z.number().int().nonnegative().default(10),
  version: z.number().int().nonnegative(),
});

export const bookingSchema = z.object({
  id: z.string(),
  title: z.string(),
  purpose: z.string().optional(),
  organizerId: z.string(),
  attendeeCount: z.number().int().positive(),
  startAt: z.string(),
  endAt: z.string(),
  status: z.enum(['confirmed', 'updated', 'checked_in', 'cancelled', 'displaced', 'no_show_released', 'completed']),
  bundleId: z.string().optional(),
  version: z.number().int().nonnegative(),
});

export const bookingResourceSchema = z.object({
  id: z.string(),
  bookingId: z.string(),
  roomId: z.string(),
});

export const auditEventSchema = z.object({
  id: z.string(),
  actorId: z.string(),
  actorRole: z.enum(['member', 'admin']),
  action: z.string(),
  entityType: z.enum(['room', 'bundle', 'rule', 'booking', 'booking_resource', 'booking_application', 'waitlist_entry', 'waitlist_offer', 'booking_policy', 'audit_event']),
  entityId: z.string(),
  before: z.record(z.unknown()).optional(),
  after: z.record(z.unknown()).optional(),
  summary: z.string(),
  createdAt: z.string(),
});

export const availabilityBlockReasonSchema = z.object({
  code: z.enum([
    'VALIDATION_ERROR',
    'FORBIDDEN',
    'ROOM_NOT_FOUND',
    'OUTSIDE_OPEN_HOURS',
    'PROTECTED_RULE_BLOCKED',
    'DYNAMIC_RULE_BLOCKED',
    'BOOKING_POLICY_BLOCKED',
    'BOOKING_CONFLICT',
    'BUNDLE_MEMBER_UNAVAILABLE',
    'APPROVAL_REQUIRED',
    'APPLICATION_CONFLICT',
    'WAITLIST_NOT_ELIGIBLE',
    'WAITLIST_PRIORITY',
    'WAITLIST_OFFER_EXPIRED',
    'CHECK_IN_WINDOW_CLOSED',
    'STALE_VERSION',
    'STALE_ACTION',
    'AGENT_UNAVAILABLE',
    'AGENT_SCHEMA_ERROR',
    'AGENT_STEP_LIMIT',
  ]),
  message: z.string(),
  details: z.record(z.unknown()).optional(),
});

export const availabilityResultSchema = z.object({
  startAt: z.string(),
  endAt: z.string(),
  targetId: z.string(),
  targetType: z.enum(['room', 'bundle']),
  name: z.string(),
  available: z.boolean(),
  reasons: z.array(availabilityBlockReasonSchema),
});

export const searchAvailabilityQuerySchema = z.object({
  startAt: z.string(),
  endAt: z.string(),
  filters: z.object({
    roomKinds: z.array(roomKindSchema).optional(),
    minimumCapacity: z.number().int().positive().optional(),
    requiredEquipment: z.array(z.string()).optional(),
    includeBundles: z.boolean().optional(),
  }).optional(),
});

export type Actor = z.infer<typeof actorSchema>;
export type RoomKind = z.infer<typeof roomKindSchema>;
export type RuleKind = z.infer<typeof ruleKindSchema>;
export type RuleEffect = z.infer<typeof ruleEffectSchema>;
export type RuleSource = z.infer<typeof ruleSourceSchema>;
export type LocalPeriod = z.infer<typeof localPeriodSchema>;
export type AvailabilityRuleSchedule = z.infer<typeof availabilityRuleScheduleSchema>;
export type Room = z.infer<typeof roomSchema>;
export type RoomBundle = z.infer<typeof roomBundleSchema>;
export type AvailabilityRule = z.infer<typeof availabilityRuleSchema>;
export type BookingPolicy = z.infer<typeof bookingPolicySchema>;
export type Booking = z.infer<typeof bookingSchema>;
export type BookingResource = z.infer<typeof bookingResourceSchema>;
export type AuditEvent = z.infer<typeof auditEventSchema>;
export type AvailabilityBlockReason = z.infer<typeof availabilityBlockReasonSchema>;
export type AvailabilityResult = z.infer<typeof availabilityResultSchema>;
export type SearchAvailabilityQuery = z.infer<typeof searchAvailabilityQuerySchema>;

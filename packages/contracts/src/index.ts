import { z } from 'zod';
export {
  actorSchema,
  roomKindSchema,
  ruleKindSchema,
  ruleEffectSchema,
  ruleSourceSchema,
  localPeriodSchema,
  dateRuleScheduleSchema,
  weeklyRuleScheduleSchema,
  dailyRuleScheduleSchema,
  availabilityRuleScheduleSchema,
  roomSchema,
  roomBundleSchema,
  availabilityRuleSchema,
  bookingPolicySchema,
  bookingSchema,
  bookingResourceSchema,
  auditEventSchema,
  availabilityBlockReasonSchema,
  availabilityResultSchema,
  searchAvailabilityQuerySchema,
} from './domain';
export type {
  Actor,
  RoomKind,
  RuleKind,
  RuleEffect,
  RuleSource,
  LocalPeriod,
  AvailabilityRuleSchedule,
  Room,
  RoomBundle,
  AvailabilityRule,
  BookingPolicy,
  Booking,
  BookingResource,
  AuditEvent,
  AvailabilityBlockReason,
  AvailabilityResult,
  SearchAvailabilityQuery,
} from './domain';

export const APP_MODE_DEMO = 'demo';

export const actorRoleSchema = z.enum(['member', 'admin']);
export const bookingStatusSchema = z.enum([
  'confirmed',
  'updated',
  'checked_in',
  'cancelled',
  'displaced',
  'no_show_released',
  'completed',
]);
export const agentActionStatusSchema = z.enum(['pending', 'confirmed', 'rejected', 'expired', 'failed']);
export const agentToolNameSchema = z.enum([
  'list_rooms',
  'get_room',
  'search_availability',
  'list_bookings',
  'get_booking',
  'list_rules',
  'get_booking_policy',
  'list_waitlist_entries',
  'list_booking_applications',
  'propose_create_booking',
  'propose_update_booking',
  'propose_cancel_booking',
  'propose_join_waitlist',
  'propose_cancel_waitlist',
  'propose_accept_waitlist_offer',
  'propose_check_in',
  'propose_review_application',
  'propose_upsert_room',
  'propose_upsert_schedule',
  'propose_upsert_booking_policy',
  'propose_create_rule',
  'propose_update_rule',
  'propose_admin_adjustment',
]);

export const stableErrorCodeSchema = z.enum([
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
]);

export const requestMetaSchema = z.object({
  requestId: z.string(),
});

export const apiSuccessEnvelopeSchema = z.object({
  data: z.unknown(),
  meta: requestMetaSchema,
});

export const apiErrorEnvelopeSchema = z.object({
  error: z.object({
    code: stableErrorCodeSchema,
    message: z.string(),
    details: z.record(z.unknown()).default({}),
  }),
  meta: requestMetaSchema,
});

export const agentRunStartedEventSchema = z.object({
  type: z.literal('run.started'),
  runId: z.string(),
  sessionId: z.string(),
  createdAt: z.string(),
});

export const agentAssistantDeltaEventSchema = z.object({
  type: z.literal('assistant.delta'),
  text: z.string(),
});

export const agentToolStartedEventSchema = z.object({
  type: z.literal('tool.started'),
  toolName: agentToolNameSchema,
  label: z.string(),
});

export const agentToolCompletedEventSchema = z.object({
  type: z.literal('tool.completed'),
  toolName: agentToolNameSchema,
  summary: z.string(),
});

export const agentClarificationRequiredEventSchema = z.object({
  type: z.literal('clarification.required'),
  question: z.string(),
  missingFields: z.array(z.string()),
});

export const agentActionEffectSchema = z.object({
  entityType: z.enum(['room', 'bundle', 'rule', 'booking', 'booking_application', 'waitlist_entry', 'waitlist_offer', 'booking_policy', 'audit_event']),
  entityId: z.string(),
  operation: z.enum(['create', 'update', 'cancel', 'delete', 'approve', 'reject', 'promote', 'release']),
  summary: z.string(),
});

export const agentActionProposalSchema = z.object({
  id: z.string(),
  kind: agentToolNameSchema.refine((value) => value.startsWith('propose_'), {
    message: 'Agent action kind must be a mutation proposal tool',
  }),
  status: agentActionStatusSchema,
  summary: z.string(),
  resolvedInput: z.record(z.unknown()),
  effects: z.array(agentActionEffectSchema),
  warnings: z.array(z.string()),
  blockingIssues: z.array(z.string()),
  expectedVersions: z.record(z.number()).default({}),
  expiresAt: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const agentActionProposedEventSchema = z.object({
  type: z.literal('action.proposed'),
  action: agentActionProposalSchema,
});

export const agentActionExecutedEventSchema = z.object({
  type: z.literal('action.executed'),
  result: z.unknown(),
  affectedEntities: z.array(z.string()),
});

export const agentRunFailedEventSchema = z.object({
  type: z.literal('run.failed'),
  error: apiErrorEnvelopeSchema.shape.error,
});

export const agentRunCompletedEventSchema = z.object({
  type: z.literal('run.completed'),
  runId: z.string(),
});

export const agentEventSchema = z.discriminatedUnion('type', [
  agentRunStartedEventSchema,
  agentAssistantDeltaEventSchema,
  agentToolStartedEventSchema,
  agentToolCompletedEventSchema,
  agentClarificationRequiredEventSchema,
  agentActionProposedEventSchema,
  agentActionExecutedEventSchema,
  agentRunFailedEventSchema,
  agentRunCompletedEventSchema,
]);

export type ActorRole = z.infer<typeof actorRoleSchema>;
export type BookingStatus = z.infer<typeof bookingStatusSchema>;
export type AgentActionStatus = z.infer<typeof agentActionStatusSchema>;
export type AgentToolName = z.infer<typeof agentToolNameSchema>;
export type StableErrorCode = z.infer<typeof stableErrorCodeSchema>;
export type RequestMeta = z.infer<typeof requestMetaSchema>;
export type ApiSuccessEnvelope = z.infer<typeof apiSuccessEnvelopeSchema>;
export type ApiErrorEnvelope = z.infer<typeof apiErrorEnvelopeSchema>;
export type AgentActionEffect = z.infer<typeof agentActionEffectSchema>;
export type AgentActionProposal = z.infer<typeof agentActionProposalSchema>;
export type AgentEvent = z.infer<typeof agentEventSchema>;

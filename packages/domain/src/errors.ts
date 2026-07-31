export type StableErrorCode =
  | 'VALIDATION_ERROR'
  | 'FORBIDDEN'
  | 'ROOM_NOT_FOUND'
  | 'OUTSIDE_OPEN_HOURS'
  | 'PROTECTED_RULE_BLOCKED'
  | 'DYNAMIC_RULE_BLOCKED'
  | 'BOOKING_CONFLICT'
  | 'BUNDLE_MEMBER_UNAVAILABLE'
  | 'STALE_VERSION';

export class DomainError extends Error {
  readonly code: StableErrorCode;
  readonly details: Record<string, unknown>;

  constructor(code: StableErrorCode, message: string, details: Record<string, unknown> = {}) {
    super(message);
    this.name = 'DomainError';
    this.code = code;
    this.details = details;
  }
}

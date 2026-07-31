import { describe, expect, it } from 'vitest';
import {
  agentActionProposalSchema,
  agentEventSchema,
  apiErrorEnvelopeSchema,
  apiSuccessEnvelopeSchema,
} from '../src/index';

describe('contracts', () => {
  it('accepts the RFC-0001 API success and error envelopes', () => {
    expect(apiSuccessEnvelopeSchema.parse({ data: { ok: true }, meta: { requestId: 'req_1' } })).toEqual({
      data: { ok: true },
      meta: { requestId: 'req_1' },
    });

    expect(
      apiErrorEnvelopeSchema.parse({
        error: { code: 'BOOKING_CONFLICT', message: '物理资源重叠', details: { roomId: '503' } },
        meta: { requestId: 'req_2' },
      }),
    ).toEqual({
      error: { code: 'BOOKING_CONFLICT', message: '物理资源重叠', details: { roomId: '503' } },
      meta: { requestId: 'req_2' },
    });
  });

  it('rejects unknown error codes', () => {
    expect(() =>
      apiErrorEnvelopeSchema.parse({
        error: { code: 'SOMETHING_ELSE', message: 'bad', details: {} },
        meta: { requestId: 'req_3' },
      }),
    ).toThrow();
  });

  it('parses action proposal and SSE events with strict tool names', () => {
    const action = agentActionProposalSchema.parse({
      id: 'action_1',
      kind: 'propose_create_booking',
      status: 'pending',
      summary: '创建预约',
      resolvedInput: { startAt: '2026-08-04T10:00:00+08:00' },
      effects: [{ entityType: 'booking', entityId: 'booking_1', operation: 'create', summary: '创建预约' }],
      warnings: [],
      blockingIssues: [],
      expectedVersions: {},
      expiresAt: '2026-07-31T10:10:00+08:00',
      createdAt: '2026-07-31T10:00:00+08:00',
      updatedAt: '2026-07-31T10:00:00+08:00',
    });

    expect(agentEventSchema.parse({ type: 'action.proposed', action })).toMatchObject({
      type: 'action.proposed',
      action: { id: 'action_1' },
    });

    expect(() =>
      agentActionProposalSchema.parse({
        ...action,
        kind: 'list_rooms',
      }),
    ).toThrow();
  });
});

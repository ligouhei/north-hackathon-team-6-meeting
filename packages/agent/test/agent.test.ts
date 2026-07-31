import { describe, expect, it } from 'vitest';
import {
  AgentProviderUnavailableError,
  assertProviderConfigured,
  createMockAgentEvents,
  resolveAgentProviderConfig,
} from '../src/index';

describe('agent mock provider', () => {
  it('defaults to mock mode when no Nex API key is configured', () => {
    const config = resolveAgentProviderConfig({});
    expect(config.mode).toBe('mock');
    expect(config.model).toBe('nex-agi/Nex-N2-Pro');
  });

  it('requires base URL and API key for real mode', () => {
    expect(() => assertProviderConfigured({ mode: 'real', model: 'nex-agi/Nex-N2-Pro' })).toThrow(AgentProviderUnavailableError);
    expect(() => assertProviderConfigured({ mode: 'real', baseUrl: 'https://example.invalid', apiKey: 'test-key' })).not.toThrow();
  });

  it('emits RFC-0001 mock SSE events without real provider calls', () => {
    const events = createMockAgentEvents({
      runId: 'run_1',
      sessionId: 'session_1',
      actorId: 'member-a',
      actorRole: 'member',
    });

    expect(events.map((event) => event.type)).toEqual([
      'run.started',
      'assistant.delta',
      'tool.started',
      'tool.completed',
      'clarification.required',
      'run.completed',
    ]);
  });
});

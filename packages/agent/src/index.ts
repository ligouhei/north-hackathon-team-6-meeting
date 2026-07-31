import type { AgentEvent } from '@hui-xu/contracts';

export interface AgentRunContext {
  runId: string;
  sessionId: string;
  actorId: string;
  actorRole: 'member' | 'admin';
}

export interface AgentProviderConfig {
  baseUrl?: string;
  apiKey?: string;
  model?: string;
  mode?: 'mock' | 'real';
}

export interface MockAgentProvider {
  configured: boolean;
  streamRun(context: AgentRunContext): AsyncIterable<AgentEvent>;
}

export class AgentProviderUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AgentProviderUnavailableError';
  }
}

export function resolveAgentProviderConfig(env: NodeJS.ProcessEnv, overrides: AgentProviderConfig = {}): AgentProviderConfig {
  return {
    baseUrl: overrides.baseUrl ?? env.NEX_API_BASE_URL,
    apiKey: overrides.apiKey ?? env.NEX_API_KEY,
    model: overrides.model ?? env.NEX_MODEL ?? 'nex-agi/Nex-N2-Pro',
    mode: overrides.mode ?? (env.NEX_API_KEY ? 'real' : 'mock'),
  };
}

export function createMockAgentEvents(context: AgentRunContext): AgentEvent[] {
  const now = new Date().toISOString();
  return [
    { type: 'run.started', runId: context.runId, sessionId: context.sessionId, createdAt: now },
    { type: 'assistant.delta', text: '我可以使用 mock provider 展示 Agent 工作流；当前未调用真实 Nex API。' },
    { type: 'tool.started', toolName: 'search_availability', label: '正在检查可用空间' },
    { type: 'tool.completed', toolName: 'search_availability', summary: 'mock provider 返回示例查询结果' },
    { type: 'clarification.required', question: '请确认目标房间和时段', missingFields: ['targetId', 'startAt', 'endAt'] },
    { type: 'run.completed', runId: context.runId },
  ];
}

export function createMockAgentProvider(config: AgentProviderConfig = resolveAgentProviderConfig(process.env)): MockAgentProvider {
  return {
    configured: config.mode === 'mock' || Boolean(config.baseUrl && config.apiKey),
    async *streamRun(context: AgentRunContext) {
      for (const event of createMockAgentEvents(context)) {
        yield event;
      }
    },
  };
}

export function createUnconfiguredAgentResponse(): { status: 503; body: unknown } {
  return {
    status: 503,
    body: {
      error: {
        code: 'AGENT_UNAVAILABLE',
        message: 'Nex API key is not configured; mock-only mode is enabled.',
        details: {},
      },
      meta: {
        requestId: crypto.randomUUID(),
      },
    },
  };
}

export function assertProviderConfigured(config: AgentProviderConfig): void {
  if (config.mode === 'real' && (!config.baseUrl || !config.apiKey)) {
    throw new AgentProviderUnavailableError('Nex API base URL and API key are required for real Agent runs');
  }
}

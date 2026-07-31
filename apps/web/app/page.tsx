import { resolveAgentProviderConfig } from '@hui-xu/agent';

export default function HomePage() {
  const config = resolveAgentProviderConfig(process.env);
  const configured = config.mode === 'real' && Boolean(config.baseUrl && config.apiKey);

  return (
    <main style={{ padding: '32px', fontFamily: 'system-ui, sans-serif' }}>
      <h1>会序</h1>
      <p>会议空间预约平台的工程基线。</p>
      <section>
        <h2>Agent 状态</h2>
        {configured ? <p>已配置真实 Nex API，可在 RFC-0004 中接入。</p> : <p>Agent 未配置：当前只展示 mock provider，不会伪造真实 Agent 成功。</p>}
      </section>
    </main>
  );
}

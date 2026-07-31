import { resolveAgentProviderConfig } from '@hui-xu/agent';
import { NextResponse } from 'next/server';

export function GET() {
  const config = resolveAgentProviderConfig(process.env);

  return NextResponse.json({
    configured: config.mode === 'real' && Boolean(config.baseUrl && config.apiKey),
    mode: config.mode,
    model: config.model,
  });
}

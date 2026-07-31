import type { Metadata } from 'next';
import { tokens } from '@hui-xu/ui';

export const metadata: Metadata = {
  title: '会序',
  description: 'RFC-0001 会序会议空间预约平台',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const variables = Object.entries(tokens.colors)
    .map(([name, value]) => `${name.replace(/([A-Z])/g, '-$1').toLowerCase()}: ${value.light}`)
    .join(';');

  return (
    <html lang="zh-CN">
      <body style={{ '--hui-xu-tokens': variables } as React.CSSProperties}>{children}</body>
    </html>
  );
}

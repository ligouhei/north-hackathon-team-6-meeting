import { describe, expect, it } from 'vitest';
import { cssVariableName, tokens } from '../src/index';

describe('ui tokens', () => {
  it('exposes the RFC-0001 visual baseline tokens', () => {
    expect(tokens.colors.accent.light).toBe('#D26F4F');
    expect(cssVariableName('accent')).toBe('--hui-xu-accent');
  });
});

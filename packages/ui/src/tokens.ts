export const tokens = {
  colors: {
    canvas: { light: '#F5F6F7', dark: '#111313' },
    surface: { light: '#FFFFFF', dark: '#191B1B' },
    surfaceSubtle: { light: '#ECEEEF', dark: '#222525' },
    ink: { light: '#171918', dark: '#F4F5F3' },
    muted: { light: '#6B706D', dark: '#A9AFAB' },
    border: { light: '#DDE1DF', dark: '#343938' },
    accent: { light: '#D26F4F', dark: '#E58A69' },
    available: { light: '#3E7C64', dark: '#63A98A' },
    occupied: { light: '#4D6F91', dark: '#789BC0' },
    warning: { light: '#B47B22', dark: '#D6A654' },
    danger: { light: '#B64F4F', dark: '#E07979' },
  },
  radius: {
    sm: '4px',
    md: '8px',
  },
  font: {
    sans: 'SF Pro, Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  },
} as const;

export type ThemeColorName = keyof typeof tokens.colors;

export function cssVariableName(colorName: ThemeColorName): string {
  return `--hui-xu-${colorName.replace(/([A-Z])/g, '-$1').toLowerCase()}`;
}

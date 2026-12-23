import type { CSSProperties } from 'react';
// Inline styles shared by the original theme and data-dependent controls.
export function css(declarations: string): CSSProperties {
  const result: Record<string, string> = {};
  for (const line of declarations.split(';')) {
    const colon = line.indexOf(':');
    if (colon < 0) continue;
    const key = line
      .slice(0, colon)
      .trim()
      .replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
    result[key] = line.slice(colon + 1).trim();
  }
  return result;
}

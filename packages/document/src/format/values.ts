/**
 * Valores nos arquivos (19.7, regra 3): números com ponto e cultura
 * invariante, booleanos true/false (aceitando True/False na leitura) e cores
 * ARGB "#AARRGGBB".
 */

export function formatNumber(n: number): string {
  if (!Number.isFinite(n)) throw new Error(`número não finito: ${n}`);
  return Object.is(n, -0) ? '0' : String(n);
}

export function parseNumber(s: string | undefined): number | undefined {
  if (s === undefined) return undefined;
  const t = s.trim();
  if (t === '') return undefined;
  const v = Number(t);
  return Number.isFinite(v) ? v : undefined;
}

export function formatBool(b: boolean): string {
  return b ? 'true' : 'false';
}

export function parseBool(s: string | undefined): boolean | undefined {
  switch (s?.trim()) {
    case 'true':
    case 'True':
    case 'TRUE':
    case '1':
      return true;
    case 'false':
    case 'False':
    case 'FALSE':
    case '0':
      return false;
    default:
      return undefined;
  }
}

export interface Argb {
  a: number;
  r: number;
  g: number;
  b: number;
}

export function parseColor(s: string | undefined): Argb | undefined {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(s?.trim() ?? '');
  if (!m) return undefined;
  const h = (i: number) => parseInt(m[i] ?? '0', 16);
  return { a: h(1), r: h(2), g: h(3), b: h(4) };
}

export function formatColor(c: Argb): string {
  const h = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).toUpperCase().padStart(2, '0');
  return `#${h(c.a)}${h(c.r)}${h(c.g)}${h(c.b)}`;
}

/** "x,y x,y ..." */
export function parsePoints(s: string | undefined): { x: number; y: number }[] {
  if (!s || !s.trim()) return [];
  return s
    .trim()
    .split(/\s+/)
    .map((pair) => {
      const [x, y] = pair.split(',');
      return { x: Number(x), y: Number(y) };
    });
}

export function formatPoints(points: readonly { x: number; y: number }[]): string {
  return points.map((p) => `${formatNumber(p.x)},${formatNumber(p.y)}`).join(' ');
}

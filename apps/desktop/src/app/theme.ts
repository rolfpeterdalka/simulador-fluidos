/**
 * Tema da interface (D165): claro, escuro ou o do sistema. No escuro, a
 * interface usa o tema escuro do Fluent UI, e as telas desenhadas em canvas
 * passam por `themedContext`, que troca cada cor na hora de pintar: o
 * tom (matiz) fica, o claro vira escuro e o escuro vira claro. Só a tela muda:
 * as cores gravadas, a impressão e a exportação continuam as de papel branco.
 */
import { Store } from './store.ts';
import type { ThemeChoice } from '../settings/appearance.ts';

export type Theme = 'light' | 'dark';

const media = (): MediaQueryList | undefined =>
  typeof matchMedia === 'undefined' ? undefined : matchMedia('(prefers-color-scheme: dark)');

export const resolveTheme = (choice: ThemeChoice | undefined, systemDark: boolean): Theme =>
  choice === 'dark' || (choice !== 'light' && systemDark) ? 'dark' : 'light';

/** Tema em vigor: segue a escolha das opções e, em "Sistema", o do sistema. */
export function themeStore(choice: () => ThemeChoice | undefined, onChoice: (f: () => void) => void): Store<Theme> {
  const m = media();
  const store = new Store<Theme>(resolveTheme(choice(), m?.matches ?? false));
  const update = () => store.set(resolveTheme(choice(), m?.matches ?? false));
  m?.addEventListener('change', update);
  onChoice(update);
  const apply = () => {
    if (typeof document !== 'undefined') document.documentElement.style.colorScheme = store.state;
  };
  apply();
  store.subscribe(apply);
  return store;
}

// --- Cores do canvas no tema escuro ------------------------------------------

/** Claridade (OKLab) do papel e do traço mais claro no escuro: o papel fica em torno de #1f1f1f. */
const PAPER = 0.24;
const INK = 0.95;

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGamma = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

function toOklab(r: number, g: number, b: number): [number, number, number] {
  const [R, G, B] = [toLinear(r), toLinear(g), toLinear(b)];
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}

function fromOklab(L: number, a: number, b: number): [number, number, number] {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    toGamma(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    toGamma(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    toGamma(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

const inGamut = (c: number[]) => c.every((x) => x >= -1e-4 && x <= 1 + 1e-4);

/** A cor (r, g, b de 0 a 1) no tema escuro: mesma matiz, claridade invertida entre o papel e o traço. */
export function darkRgb(r: number, g: number, b: number): [number, number, number] {
  const [L, A, B] = toOklab(r, g, b);
  const L2 = INK - (INK - PAPER) * L;
  // Fora da gama: reduz a saturação até caber, mantendo a matiz e a claridade.
  let out = fromOklab(L2, A, B);
  if (!inGamut(out)) {
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 16; i++) {
      const k = (lo + hi) / 2;
      if (inGamut(fromOklab(L2, A * k, B * k))) lo = k;
      else hi = k;
    }
    out = fromOklab(L2, A * lo, B * lo);
  }
  return out.map((x) => Math.min(1, Math.max(0, x))) as [number, number, number];
}

const hex2 = (x: number) => Math.round(x * 255).toString(16).padStart(2, '0');

/** Converte uma cor como o canvas a devolve ("#rrggbb" ou "rgba(r, g, b, a)"); outras formas voltam iguais. */
export function darkCss(css: string): string {
  let m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(css);
  if (m) {
    const [r, g, b] = darkRgb(parseInt(m[1] as string, 16) / 255, parseInt(m[2] as string, 16) / 255, parseInt(m[3] as string, 16) / 255);
    return `#${hex2(r)}${hex2(g)}${hex2(b)}`;
  }
  m = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/i.exec(css);
  if (m) {
    const [r, g, b] = darkRgb(Number(m[1]) / 255, Number(m[2]) / 255, Number(m[3]) / 255);
    const a = m[4] === undefined ? 1 : Number(m[4]);
    return `rgba(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)}, ${a})`;
  }
  return css;
}

const STYLES = new Set(['fillStyle', 'strokeStyle', 'shadowColor']);
const cache = new Map<string, string>();
const original = new Map<string, string>();

function mapped(css: string): string {
  let out = cache.get(css);
  if (out === undefined) {
    out = darkCss(css);
    if (cache.size > 4096) cache.clear();
    cache.set(css, out);
    original.set(out, css);
  }
  return out;
}

const proxies = new WeakMap<CanvasRenderingContext2D, CanvasRenderingContext2D>();

/**
 * O contexto como está (tema claro) ou um que troca as cores ao pintar (tema
 * escuro). Imagens não mudam. Ler `fillStyle` devolve a cor que foi pedida,
 * para que guardar e repor uma cor não a converta duas vezes.
 */
export function themedContext(g: CanvasRenderingContext2D, theme: Theme): CanvasRenderingContext2D {
  if (theme === 'light') return g;
  let p = proxies.get(g);
  if (p) return p;
  const bound = new Map<PropertyKey, unknown>();
  p = new Proxy(g, {
    get(t, k) {
      const v = Reflect.get(t, k, t) as unknown;
      if (typeof v === 'function') {
        let f = bound.get(k);
        if (!f) bound.set(k, (f = (v as (...a: unknown[]) => unknown).bind(t)));
        return f;
      }
      if (typeof k === 'string' && STYLES.has(k) && typeof v === 'string') return original.get(v) ?? v;
      return v;
    },
    set(t, k, v) {
      if (typeof k === 'string' && STYLES.has(k) && typeof v === 'string') {
        // O próprio canvas normaliza a cor (nomes, hsl, #rgb) antes da troca;
        // cor inválida: o canvas mantém a anterior, que já está trocada.
        const before = Reflect.get(t, k, t) as unknown;
        Reflect.set(t, k, v, t);
        const norm = Reflect.get(t, k, t) as unknown;
        if (typeof norm !== 'string' || (norm === before && original.has(norm))) return true;
        return Reflect.set(t, k, mapped(norm), t);
      }
      return Reflect.set(t, k, v, t);
    },
  });
  proxies.set(g, p);
  return p;
}

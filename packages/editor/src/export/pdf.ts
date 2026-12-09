/**
 * Exportação e impressão em arquivo PDF (6.10, 6.11), escrita do zero: uma
 * página PDF por desenho gravado, no tamanho físico dele. Os textos usam as
 * fontes padrão do formato (Helvetica, Times, Courier e Symbol, que todo
 * leitor tem), com a codificação WinAnsi; letras gregas e sinais de
 * matemática saem pela Symbol e o que nenhuma das duas tem vira "?". As
 * imagens vão como pixels RGB comprimidos, com máscara de opacidade quando
 * precisam.
 */
import { zlibSync } from 'fflate';
import { clipChain, type Drawing, type DrawOp, type FontInfo, type Matrix, matrixScale, multiply, num, type Rgba, type Segment, type StrokeInfo, transformXY } from './recorder.ts';

export interface PdfImage {
  width: number;
  height: number;
  /** RGBA, 4 bytes por pixel, sem pré-multiplicar. */
  rgba: Uint8Array | Uint8ClampedArray;
}

export interface PdfPage {
  drawing: Drawing;
  widthMm: number;
  heightMm: number;
}

export interface PdfOptions {
  title?: string;
  /** Programa que criou o documento. */
  creator?: string;
  /** Pixels de cada imagem gravada; ausente, a imagem fica de fora. */
  image?: (src: string) => PdfImage | undefined;
  /** Comprimir os fluxos (padrão sim). */
  compress?: boolean;
  date?: Date;
}

export const PT_PER_MM = 72 / 25.4;

// ── Fontes e codificação ────────────────────────────────────────────

export type Family = 'Helvetica' | 'Times' | 'Courier';

const FONT_NAMES: Record<Family, readonly [string, string, string, string]> = {
  Helvetica: ['Helvetica', 'Helvetica-Bold', 'Helvetica-Oblique', 'Helvetica-BoldOblique'],
  Times: ['Times-Roman', 'Times-Bold', 'Times-Italic', 'Times-BoldItalic'],
  Courier: ['Courier', 'Courier-Bold', 'Courier-Oblique', 'Courier-BoldOblique'],
};

export function familyOf(family: string): Family {
  for (const raw of family.split(',')) {
    const name = raw.trim().replace(/^["']|["']$/g, '').toLowerCase();
    if (/sans|arial|helvetica|segoe|verdana|tahoma|calibri|system-ui/.test(name)) return 'Helvetica';
    if (/courier|mono|consola|console|menlo/.test(name)) return 'Courier';
    if (/times|georgia|garamond|cambria|serif/.test(name)) return 'Times';
  }
  return 'Helvetica';
}

/** Fonte padrão do PDF equivalente à fonte do Canvas (métricas compatíveis com Arial, Times New Roman e Courier New). */
export function pdfFontName(f: FontInfo): string {
  return FONT_NAMES[familyOf(f.family)][(f.bold ? 1 : 0) + (f.italic ? 2 : 0)] as string;
}

const CP1252: Record<number, number> = {
  0x20ac: 0x80, 0x201a: 0x82, 0x0192: 0x83, 0x201e: 0x84, 0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87, 0x02c6: 0x88, 0x2030: 0x89, 0x0160: 0x8a, 0x2039: 0x8b, 0x0152: 0x8c, 0x017d: 0x8e,
  0x2018: 0x91, 0x2019: 0x92, 0x201c: 0x93, 0x201d: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97, 0x02dc: 0x98, 0x2122: 0x99, 0x0161: 0x9a, 0x203a: 0x9b, 0x0153: 0x9c, 0x017e: 0x9e, 0x0178: 0x9f,
};

function winAnsi(cp: number): number | undefined {
  if ((cp >= 0x20 && cp <= 0x7e) || (cp >= 0xa0 && cp <= 0xff)) return cp;
  return CP1252[cp];
}

/** Código na fonte Symbol: grego na ordem dela (A–Z, a–z) e sinais de matemática e setas. */
const SYMBOL = new Map<number, number>();
[...'ΑΒΧΔΕΦΓΗΙϑΚΛΜΝΟΠΘΡΣΤΥςΩΞΨΖ'].forEach((c, i) => SYMBOL.set(c.codePointAt(0) as number, 0x41 + i));
[...'αβχδεφγηιϕκλμνοπθρστυϖωξψζ'].forEach((c, i) => SYMBOL.set(c.codePointAt(0) as number, 0x61 + i));
for (const [cp, code] of [
  [0x2200, 0x22], [0x2203, 0x24], [0x220b, 0x27], [0x2217, 0x2a], [0x2212, 0x2d], [0x2245, 0x40], [0x22a5, 0x5e], [0x223c, 0x7e], [0x03d2, 0xa1], [0x2032, 0xa2], [0x2264, 0xa3],
  [0x2044, 0xa4], [0x221e, 0xa5], [0x2663, 0xa7], [0x2666, 0xa8], [0x2665, 0xa9], [0x2660, 0xaa], [0x2194, 0xab], [0x2190, 0xac], [0x2191, 0xad], [0x2192, 0xae], [0x2193, 0xaf],
  [0x2033, 0xb2], [0x2265, 0xb3], [0x221d, 0xb5], [0x2202, 0xb6], [0x2219, 0xb7], [0x2260, 0xb9], [0x2261, 0xba], [0x2248, 0xbb], [0x21b5, 0xbf], [0x2135, 0xc0], [0x2111, 0xc1],
  [0x211c, 0xc2], [0x2118, 0xc3], [0x2297, 0xc4], [0x2295, 0xc5], [0x2205, 0xc6], [0x2229, 0xc7], [0x222a, 0xc8], [0x2283, 0xc9], [0x2287, 0xca], [0x2284, 0xcb], [0x2282, 0xcc],
  [0x2286, 0xcd], [0x2208, 0xce], [0x2209, 0xcf], [0x2220, 0xd0], [0x2207, 0xd1], [0x220f, 0xd5], [0x221a, 0xd6], [0x22c5, 0xd7], [0x2227, 0xd9], [0x2228, 0xda], [0x21d4, 0xdb],
  [0x21d0, 0xdc], [0x21d1, 0xdd], [0x21d2, 0xde], [0x21d3, 0xdf], [0x25ca, 0xe0], [0x2329, 0xe1], [0x2211, 0xe5], [0x232a, 0xf1], [0x222b, 0xf2], [0x2126, 0x57], [0x2206, 0x44],
] as const)
  SYMBOL.set(cp, code);

/** Troca de caracteres que nenhuma das fontes tem por um parecido. */
function substitute(cp: number): number {
  if (cp >= 0x2080 && cp <= 0x2089) return 0x30 + cp - 0x2080; // índices
  if (cp === 0x2070 || (cp >= 0x2074 && cp <= 0x2079)) return cp === 0x2070 ? 0x30 : 0x30 + cp - 0x2070; // expoentes
  if (cp === 0x207a || cp === 0x208a) return 0x2b;
  if (cp === 0x207b || cp === 0x208b || cp === 0x2010 || cp === 0x2011) return 0x2d;
  if (cp === 0x09 || cp === 0x0a || cp === 0x0d || cp === 0x2009 || cp === 0x202f || cp === 0x200a) return 0x20;
  return cp;
}

export interface TextRun {
  symbol: boolean;
  bytes: number[];
  /** O trecho original, para medir. */
  text: string;
}

/** O texto em trechos na fonte do texto (WinAnsi) e na Symbol. */
export function encodeText(text: string): TextRun[] {
  const runs: TextRun[] = [];
  for (const ch of text) {
    const cp = substitute(ch.codePointAt(0) as number);
    const ansi = winAnsi(cp);
    const sym = ansi === undefined ? SYMBOL.get(cp) : undefined;
    const symbol = sym !== undefined;
    const code = ansi ?? sym ?? 0x3f;
    const last = runs[runs.length - 1];
    if (last && last.symbol === symbol) {
      last.bytes.push(code);
      last.text += ch;
    } else runs.push({ symbol, bytes: [code], text: ch });
  }
  return runs;
}

/** Cadeia literal do PDF, só com ASCII (bytes altos em octal). */
export function pdfString(bytes: readonly number[]): string {
  let s = '(';
  for (const b of bytes) {
    if (b === 0x28 || b === 0x29 || b === 0x5c) s += `\\${String.fromCharCode(b)}`;
    else if (b < 0x20 || b > 0x7e) s += `\\${b.toString(8).padStart(3, '0')}`;
    else s += String.fromCharCode(b);
  }
  return `${s})`;
}

/** Texto de metadados em UTF-16BE com marca de ordem. */
function pdfUnicode(text: string): string {
  let hex = 'FEFF';
  for (let i = 0; i < text.length; i++) hex += text.charCodeAt(i).toString(16).padStart(4, '0').toUpperCase();
  return `<${hex}>`;
}

// ── Conteúdo das páginas ────────────────────────────────────────────

interface Resources {
  fonts: Map<string, string>;
  alphas: Map<string, string>;
  images: Map<string, { name: string; image: PdfImage }>;
}

const color = (c: Rgba) => `${num(c.r)} ${num(c.g)} ${num(c.b)}`;

function pathOps(segments: readonly Segment[]): string {
  const out: string[] = [];
  for (const s of segments) {
    if (s.op === 'M') out.push(`${num(s.x)} ${num(s.y)} m`);
    else if (s.op === 'L') out.push(`${num(s.x)} ${num(s.y)} l`);
    else if (s.op === 'C') out.push(`${num(s.x1)} ${num(s.y1)} ${num(s.x2)} ${num(s.y2)} ${num(s.x)} ${num(s.y)} c`);
    else out.push('h');
  }
  return out.join('\n');
}

const CAP: Record<CanvasLineCap, number> = { butt: 0, round: 1, square: 2 };
const JOIN: Record<CanvasLineJoin, number> = { miter: 0, round: 1, bevel: 2 };

/** Estado gráfico já escrito no fluxo, para não repetir operadores. */
interface Written {
  fill?: string;
  stroke?: string;
  width?: string;
  cap?: number;
  join?: number;
  miter?: string;
  dash?: string;
  alpha?: string;
}

class ContentWriter {
  readonly out: string[] = [];
  #state: Written = {};
  readonly #saved: Written[] = [];
  #open: number[] = [];
  readonly d: Drawing;
  readonly res: Resources;
  readonly image: (src: string) => PdfImage | undefined;

  constructor(d: Drawing, res: Resources, image: (src: string) => PdfImage | undefined) {
    this.d = d;
    this.res = res;
    this.image = image;
  }

  #alpha(a: number): void {
    const key = num(a);
    if (this.#state.alpha === key) return;
    let name = this.res.alphas.get(key);
    if (!name) {
      name = `GS${this.res.alphas.size}`;
      this.res.alphas.set(key, name);
    }
    this.out.push(`/${name} gs`);
    this.#state.alpha = key;
  }

  #clipTo(index: number): void {
    const chain = clipChain(this.d.clips, index);
    let same = 0;
    while (same < this.#open.length && same < chain.length && this.#open[same] === chain[same]) same++;
    for (let i = this.#open.length; i > same; i--) {
      this.out.push('Q');
      this.#state = this.#saved.pop() ?? {};
    }
    for (let i = same; i < chain.length; i++) {
      const c = this.d.clips[chain[i] as number];
      if (!c) continue;
      this.#saved.push({ ...this.#state });
      this.out.push('q', pathOps(c.segments), c.rule === 'evenodd' ? 'W* n' : 'W n');
    }
    this.#open = chain;
  }

  #strokeState(s: StrokeInfo, k: number): void {
    const set = <K extends keyof Written>(key: K, value: Written[K], op: string) => {
      if (this.#state[key] === value) return;
      this.#state[key] = value;
      this.out.push(op);
    };
    const width = num(s.width * k);
    set('width', width, `${width} w`);
    set('cap', CAP[s.cap], `${CAP[s.cap]} J`);
    set('join', JOIN[s.join], `${JOIN[s.join]} j`);
    const miter = num(s.miter);
    set('miter', miter, `${miter} M`);
    const dash = `[${s.dash.map((v) => num(v * k)).join(' ')}] 0`;
    set('dash', dash, `${dash} d`);
    const c = color(s.color);
    set('stroke', c, `${c} RG`);
  }

  #fillColor(c: Rgba): void {
    const v = color(c);
    if (this.#state.fill === v) return;
    this.#state.fill = v;
    this.out.push(`${v} rg`);
  }

  op(op: DrawOp): void {
    this.#clipTo(op.clip);
    if (op.kind === 'path') {
      if (op.fill) {
        this.#alpha(op.fill.color.a);
        this.#fillColor(op.fill.color);
        this.out.push(pathOps(op.segments), op.fill.rule === 'evenodd' ? 'f*' : 'f');
      } else if (op.stroke) {
        this.#alpha(op.stroke.color.a);
        this.#strokeState(op.stroke, matrixScale(op.m));
        this.out.push(pathOps(op.segments), 'S');
      }
      return;
    }
    if (op.kind === 'text') {
      this.#alpha(op.color.a);
      this.#fillColor(op.color);
      const tm = multiply(op.m, [op.hscale, 0, 0, -1, op.x, op.y]);
      const runs = encodeText(op.text);
      const parts = [`BT`, `${tm.map(num).join(' ')} Tm`];
      for (const r of runs) {
        const base = r.symbol ? 'Symbol' : pdfFontName(op.font);
        let name = this.res.fonts.get(base);
        if (!name) {
          name = `F${this.res.fonts.size + 1}`;
          this.res.fonts.set(base, name);
        }
        parts.push(`/${name} ${num(op.font.size)} Tf`, `${pdfString(r.bytes)} Tj`);
      }
      parts.push('ET');
      this.out.push(parts.join('\n'));
      return;
    }
    let entry = this.res.images.get(op.src);
    if (!entry) {
      const image = this.image(op.src);
      if (!image || !image.width || !image.height) return;
      entry = { name: `Im${this.res.images.size + 1}`, image };
      this.res.images.set(op.src, entry);
    }
    const body: string[] = ['q'];
    let x = op.x;
    let y = op.y;
    let w = op.w;
    let h = op.h;
    if (op.source) {
      // Recorta o retângulo de destino e põe a imagem inteira de modo que a parte pedida caia nele.
      const corners = [transformXY(op.m, op.x, op.y), transformXY(op.m, op.x + op.w, op.y), transformXY(op.m, op.x + op.w, op.y + op.h), transformXY(op.m, op.x, op.y + op.h)];
      body.push(`${corners.map(([px, py], i) => `${num(px)} ${num(py)} ${i ? 'l' : 'm'}`).join('\n')}\nh W n`);
      const sx = op.w / op.source.w;
      const sy = op.h / op.source.h;
      x = op.x - op.source.x * sx;
      y = op.y - op.source.y * sy;
      w = op.natural.w * sx;
      h = op.natural.h * sy;
    }
    // A imagem ocupa o quadrado unitário com a primeira linha em cima.
    const m: Matrix = multiply(op.m, [w, 0, 0, -h, x, y + h]);
    this.#alpha(op.alpha);
    body.push(`${m.map(num).join(' ')} cm`, `/${entry.name} Do`, 'Q');
    this.out.push(body.join('\n'));
  }

  finish(): string {
    this.#clipTo(-1);
    return this.out.join('\n');
  }
}

// ── Arquivo ─────────────────────────────────────────────────────────

function pdfDate(d: Date): string {
  const p = (v: number) => String(v).padStart(2, '0');
  return `(D:${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}Z)`;
}

/** Monta um PDF com uma página por desenho. */
export function drawingsToPdf(pages: readonly PdfPage[], opts: PdfOptions = {}): Uint8Array {
  const compress = opts.compress !== false;
  const res: Resources = { fonts: new Map(), alphas: new Map(), images: new Map() };
  const image = opts.image ?? (() => undefined);
  const contents = pages.map((p) => {
    const W = p.widthMm * PT_PER_MM;
    const H = p.heightMm * PT_PER_MM;
    const w = new ContentWriter(p.drawing, res, image);
    w.out.push('q', `${num(W / (p.drawing.width || 1))} 0 0 ${num(-H / (p.drawing.height || 1))} 0 ${num(H)} cm`);
    for (const op of p.drawing.ops) w.op(op);
    return { W, H, content: `${w.finish()}\nQ` };
  });

  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  let length = 0;
  const offsets: number[] = [];
  const write = (data: string | Uint8Array) => {
    const bytes = typeof data === 'string' ? enc.encode(data) : data;
    chunks.push(bytes);
    length += bytes.length;
  };
  let next = 1;
  const reserve = () => next++;
  const object = (n: number, dict: string, stream?: Uint8Array) => {
    offsets[n] = length;
    if (!stream) {
      write(`${n} 0 obj\n${dict}\nendobj\n`);
      return;
    }
    const data = compress ? zlibSync(stream, { level: 6 }) : stream;
    const filter = compress ? ' /Filter /FlateDecode' : '';
    write(`${n} 0 obj\n<<${dict.replace(/^<<|>>$/g, '')}${filter} /Length ${data.length} >>\nstream\n`);
    write(data);
    write('\nendstream\nendobj\n');
  };

  write(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a])); // %PDF-1.4 e comentário binário
  const catalog = reserve();
  const pagesRef = reserve();
  const resources = reserve();
  const info = reserve();
  const pageRefs = contents.map(() => ({ page: reserve(), content: reserve() }));

  object(catalog, `<< /Type /Catalog /Pages ${pagesRef} 0 R >>`);
  object(pagesRef, `<< /Type /Pages /Kids [${pageRefs.map((r) => `${r.page} 0 R`).join(' ')}] /Count ${pageRefs.length} >>`);
  contents.forEach((c, i) => {
    const r = pageRefs[i] as { page: number; content: number };
    object(r.page, `<< /Type /Page /Parent ${pagesRef} 0 R /MediaBox [0 0 ${num(c.W)} ${num(c.H)}] /Resources ${resources} 0 R /Contents ${r.content} 0 R >>`);
    object(r.content, '<< >>', enc.encode(c.content));
  });

  const fontRefs: string[] = [];
  for (const [base, name] of res.fonts) {
    const n = reserve();
    object(n, base === 'Symbol' ? `<< /Type /Font /Subtype /Type1 /BaseFont /Symbol >>` : `<< /Type /Font /Subtype /Type1 /BaseFont /${base} /Encoding /WinAnsiEncoding >>`);
    fontRefs.push(`/${name} ${n} 0 R`);
  }
  const gsRefs: string[] = [];
  for (const [alpha, name] of res.alphas) {
    const n = reserve();
    object(n, `<< /Type /ExtGState /ca ${alpha} /CA ${alpha} >>`);
    gsRefs.push(`/${name} ${n} 0 R`);
  }
  const imageRefs: string[] = [];
  for (const { name, image: im } of res.images.values()) {
    const count = im.width * im.height;
    const rgb = new Uint8Array(count * 3);
    const alpha = new Uint8Array(count);
    let translucent = false;
    for (let i = 0; i < count; i++) {
      rgb[i * 3] = im.rgba[i * 4] as number;
      rgb[i * 3 + 1] = im.rgba[i * 4 + 1] as number;
      rgb[i * 3 + 2] = im.rgba[i * 4 + 2] as number;
      const a = im.rgba[i * 4 + 3] as number;
      alpha[i] = a;
      if (a < 255) translucent = true;
    }
    let smask = '';
    if (translucent) {
      const m = reserve();
      object(m, `<< /Type /XObject /Subtype /Image /Width ${im.width} /Height ${im.height} /ColorSpace /DeviceGray /BitsPerComponent 8 >>`, alpha);
      smask = ` /SMask ${m} 0 R`;
    }
    const n = reserve();
    object(n, `<< /Type /XObject /Subtype /Image /Width ${im.width} /Height ${im.height} /ColorSpace /DeviceRGB /BitsPerComponent 8${smask} >>`, rgb);
    imageRefs.push(`/${name} ${n} 0 R`);
  }
  const dicts = [`/ProcSet [/PDF /Text /ImageC]`];
  if (fontRefs.length) dicts.push(`/Font << ${fontRefs.join(' ')} >>`);
  if (gsRefs.length) dicts.push(`/ExtGState << ${gsRefs.join(' ')} >>`);
  if (imageRefs.length) dicts.push(`/XObject << ${imageRefs.join(' ')} >>`);
  object(resources, `<< ${dicts.join(' ')} >>`);
  const meta = [`/CreationDate ${pdfDate(opts.date ?? new Date())}`];
  if (opts.title) meta.push(`/Title ${pdfUnicode(opts.title)}`);
  if (opts.creator) meta.push(`/Creator ${pdfUnicode(opts.creator)}`, `/Producer ${pdfUnicode(opts.creator)}`);
  object(info, `<< ${meta.join(' ')} >>`);

  const xref = length;
  const rows = ['xref', `0 ${next}`, '0000000000 65535 f '];
  for (let n = 1; n < next; n++) rows.push(`${String(offsets[n] ?? 0).padStart(10, '0')} 00000 n `);
  write(`${rows.join('\n')}\ntrailer\n<< /Size ${next} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`);

  const out = new Uint8Array(length);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}

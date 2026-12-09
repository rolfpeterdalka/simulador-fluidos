/**
 * Codificadores de imagem da exportação (6.11), escritos do zero: PNG, BMP,
 * TIFF e GIF recebem as linhas da página em faixas, de cima para baixo,
 * para a imagem grande não precisar caber inteira na memória nem num
 * Canvas. A profundidade de cor escolhe entre RGBA (com transparência),
 * RGB, 256 cores (paleta fixa: cubo 6×6×6 e tons de cinza), 256 tons de
 * cinza e preto e branco (1 bit). O que não tem transparência fica sobre
 * fundo branco.
 */
import { zlibSync } from 'fflate';

export type RasterFormat = 'png' | 'bmp' | 'tiff' | 'gif';
export type ColorDepth = 'rgba' | 'rgb' | 'palette' | 'gray' | 'mono';

/** Profundidades de cada formato, a primeira é a padrão. */
export const FORMAT_DEPTHS: Record<RasterFormat | 'jpeg', readonly ColorDepth[]> = {
  png: ['rgba', 'rgb', 'palette', 'gray', 'mono'],
  tiff: ['rgba', 'rgb', 'palette', 'gray', 'mono'],
  bmp: ['rgb', 'palette', 'gray', 'mono'],
  gif: ['palette', 'gray', 'mono'],
  jpeg: ['rgb'],
};

export interface RowEncoder {
  /** `count` linhas RGBA (4 bytes por pixel, sem pré-multiplicar), de cima para baixo; esperar antes da próxima faixa. */
  rows(rgba: Uint8Array | Uint8ClampedArray, count: number): void | Promise<void>;
  /** As partes do arquivo, depois da última linha. */
  finish(): Promise<Uint8Array[]>;
}

export interface EncoderOptions {
  /** Pontos por polegada gravados no arquivo. */
  dpi: number;
  /** Guardar a transparência quando a profundidade permite (RGBA; índice transparente na paleta do GIF e do PNG). */
  transparent?: boolean;
}

// ── Cores ───────────────────────────────────────────────────────────

/** Índice transparente da paleta fixa. */
const CLEAR = 255;
const GRAY_STEPS = 40;

/** Paleta fixa de 256 cores: cubo 6×6×6, 39 cinzas entre os do cubo e o índice transparente (ou branco). */
export function fixedPalette(): Uint8Array {
  const p = new Uint8Array(256 * 3);
  for (let i = 0; i < 216; i++) {
    p[i * 3] = Math.floor(i / 36) * 51;
    p[i * 3 + 1] = (Math.floor(i / 6) % 6) * 51;
    p[i * 3 + 2] = (i % 6) * 51;
  }
  for (let j = 1; j < GRAY_STEPS; j++) p.fill(Math.round((j * 255) / GRAY_STEPS), (215 + j) * 3, (216 + j) * 3);
  p.fill(255, CLEAR * 3, CLEAR * 3 + 3);
  return p;
}

/** Componente sobre fundo branco. */
const over = (c: number, a: number) => Math.round((c * a + 255 * (255 - a)) / 255);

/** Índice na paleta fixa de uma cor opaca. */
export function paletteIndex(r: number, g: number, b: number): number {
  const hi = Math.max(r, g, b);
  const lo = Math.min(r, g, b);
  if (hi - lo < 12) {
    const j = Math.round((((r + g + b) / 3) * GRAY_STEPS) / 255);
    return j === 0 ? 0 : j === GRAY_STEPS ? 215 : 215 + j;
  }
  return Math.round(r / 51) * 36 + Math.round(g / 51) * 6 + Math.round(b / 51);
}

/** Uma linha na profundidade pedida: bytes por pixel (ou bits, no preto e branco) na ordem RGB. */
export function convertRow(src: Uint8Array | Uint8ClampedArray, at: number, width: number, depth: ColorDepth, transparent = false): Uint8Array {
  if (depth === 'rgba') return Uint8Array.from(src.subarray(at, at + width * 4));
  const out = new Uint8Array(depth === 'rgb' ? width * 3 : depth === 'mono' ? Math.ceil(width / 8) : width);
  for (let x = 0; x < width; x++) {
    const i = at + x * 4;
    const a = src[i + 3] as number;
    const r = over(src[i] as number, a);
    const g = over(src[i + 1] as number, a);
    const b = over(src[i + 2] as number, a);
    if (depth === 'rgb') {
      out[x * 3] = r;
      out[x * 3 + 1] = g;
      out[x * 3 + 2] = b;
    } else if (depth === 'palette') out[x] = transparent && a < 128 ? CLEAR : paletteIndex(r, g, b);
    else {
      const y = 0.299 * r + 0.587 * g + 0.114 * b;
      if (depth === 'gray') out[x] = Math.round(y);
      else if (y >= 128) out[x >> 3] = (out[x >> 3] as number) | (0x80 >> (x & 7));
    }
  }
  return out;
}

// ── Utilidades binárias ─────────────────────────────────────────────

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(data: Uint8Array, crc = 0xffffffff): number {
  let c = crc;
  for (let i = 0; i < data.length; i++) c = (CRC_TABLE[(c ^ (data[i] as number)) & 0xff] as number) ^ (c >>> 8);
  return c;
}

class Bytes {
  readonly data: Uint8Array;
  readonly view: DataView;
  constructor(size: number) {
    this.data = new Uint8Array(size);
    this.view = new DataView(this.data.buffer);
  }
}

function concat(parts: readonly Uint8Array[]): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

const ascii = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0));

// ── PNG ─────────────────────────────────────────────────────────────

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const b = new Bytes(12 + data.length);
  b.view.setUint32(0, data.length);
  b.data.set(ascii(type), 4);
  b.data.set(data, 8);
  b.view.setUint32(8 + data.length, (crc32(b.data.subarray(4, 8 + data.length)) ^ 0xffffffff) >>> 0);
  return b.data;
}

/** Filtro por linha (nenhum, à esquerda ou acima), o de menor soma absoluta. */
function filterRow(row: Uint8Array, prev: Uint8Array | undefined, bpp: number): Uint8Array {
  const n = row.length;
  const sub = new Uint8Array(n + 1);
  const up = new Uint8Array(n + 1);
  sub[0] = 1;
  up[0] = 2;
  let sNone = 0;
  let sSub = 0;
  let sUp = 0;
  for (let i = 0; i < n; i++) {
    const v = row[i] as number;
    const s = (v - (i >= bpp ? (row[i - bpp] as number) : 0)) & 0xff;
    const u = (v - (prev ? (prev[i] as number) : 0)) & 0xff;
    sub[i + 1] = s;
    up[i + 1] = u;
    sNone += v < 128 ? v : 256 - v;
    sSub += s < 128 ? s : 256 - s;
    sUp += u < 128 ? u : 256 - u;
  }
  if (sNone <= sSub && sNone <= sUp) {
    const none = new Uint8Array(n + 1);
    none.set(row, 1);
    return none;
  }
  return sSub <= sUp ? sub : up;
}

/**
 * Compressão zlib em fluxo, a nativa do ambiente (o PNG precisa de um só
 * fluxo para todas as faixas).
 */
class ZlibStream {
  readonly #writer: ReturnType<CompressionStream['writable']['getWriter']>;
  readonly #output: Promise<Uint8Array[]>;

  constructor() {
    const cs = new CompressionStream('deflate');
    this.#writer = cs.writable.getWriter();
    this.#output = (async () => {
      const parts: Uint8Array[] = [];
      const reader = cs.readable.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) return parts;
        parts.push(value);
      }
    })();
  }

  async push(data: Uint8Array<ArrayBuffer>): Promise<void> {
    await this.#writer.ready;
    this.#writer.write(data).catch(() => undefined);
  }

  async finish(): Promise<Uint8Array[]> {
    await this.#writer.close();
    return this.#output;
  }
}

class PngEncoder implements RowEncoder {
  readonly #out: Uint8Array[] = [];
  readonly #z = new ZlibStream();
  readonly #width: number;
  readonly #depth: ColorDepth;
  readonly #transparent: boolean;
  #prev: Uint8Array | undefined;

  constructor(width: number, height: number, depth: ColorDepth, opts: EncoderOptions) {
    this.#width = width;
    this.#depth = depth;
    this.#transparent = !!opts.transparent;
    this.#out.push(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    const ihdr = new Bytes(13);
    ihdr.view.setUint32(0, width);
    ihdr.view.setUint32(4, height);
    ihdr.data[8] = depth === 'mono' ? 1 : 8;
    ihdr.data[9] = { rgba: 6, rgb: 2, palette: 3, gray: 0, mono: 0 }[depth];
    this.#out.push(pngChunk('IHDR', ihdr.data));
    const phys = new Bytes(9);
    const ppm = Math.round(opts.dpi / 0.0254);
    phys.view.setUint32(0, ppm);
    phys.view.setUint32(4, ppm);
    phys.data[8] = 1;
    this.#out.push(pngChunk('pHYs', phys.data));
    if (depth === 'palette') {
      this.#out.push(pngChunk('PLTE', fixedPalette()));
      if (this.#transparent) {
        const trns = new Uint8Array(256).fill(255);
        trns[CLEAR] = 0;
        this.#out.push(pngChunk('tRNS', trns));
      }
    }
  }

  rows(rgba: Uint8Array | Uint8ClampedArray, count: number): Promise<void> {
    const bpp = { rgba: 4, rgb: 3, palette: 1, gray: 1, mono: 1 }[this.#depth];
    const filtered: Uint8Array[] = [];
    for (let y = 0; y < count; y++) {
      const row = convertRow(rgba, y * this.#width * 4, this.#width, this.#depth, this.#transparent);
      const usable = this.#depth === 'rgb' || this.#depth === 'rgba' || this.#depth === 'gray';
      if (usable) filtered.push(filterRow(row, this.#prev, bpp));
      else {
        const none = new Uint8Array(row.length + 1);
        none.set(row, 1);
        filtered.push(none);
      }
      this.#prev = row;
    }
    return this.#z.push(concat(filtered));
  }

  async finish(): Promise<Uint8Array[]> {
    const data = concat(await this.#z.finish());
    // IDAT de até 1 MiB.
    for (let at = 0; at < data.length; at += 1 << 20) this.#out.push(pngChunk('IDAT', data.subarray(at, at + (1 << 20))));
    this.#out.push(pngChunk('IEND', new Uint8Array(0)));
    return this.#out;
  }
}

// ── BMP ─────────────────────────────────────────────────────────────

class BmpEncoder implements RowEncoder {
  readonly #rows: Uint8Array[] = [];
  readonly #width: number;
  readonly #height: number;
  readonly #depth: ColorDepth;
  readonly #dpi: number;
  readonly #stride: number;

  constructor(width: number, height: number, depth: ColorDepth, opts: EncoderOptions) {
    this.#width = width;
    this.#height = height;
    this.#depth = depth === 'rgba' ? 'rgb' : depth;
    this.#dpi = opts.dpi;
    const bits = this.#depth === 'rgb' ? 24 : this.#depth === 'mono' ? 1 : 8;
    this.#stride = Math.ceil((width * bits) / 32) * 4;
  }

  rows(rgba: Uint8Array | Uint8ClampedArray, count: number): void {
    for (let y = 0; y < count; y++) {
      const row = convertRow(rgba, y * this.#width * 4, this.#width, this.#depth);
      const out = new Uint8Array(this.#stride);
      if (this.#depth === 'rgb')
        for (let x = 0; x < this.#width; x++) {
          out[x * 3] = row[x * 3 + 2] as number;
          out[x * 3 + 1] = row[x * 3 + 1] as number;
          out[x * 3 + 2] = row[x * 3] as number;
        }
      else out.set(row);
      this.#rows.push(out);
    }
  }

  async finish(): Promise<Uint8Array[]> {
    const colors = this.#depth === 'rgb' ? 0 : this.#depth === 'mono' ? 2 : 256;
    const head = new Bytes(54 + colors * 4);
    const v = head.view;
    const size = head.data.length + this.#stride * this.#height;
    head.data.set(ascii('BM'));
    v.setUint32(2, size, true);
    v.setUint32(10, head.data.length, true);
    v.setUint32(14, 40, true);
    v.setInt32(18, this.#width, true);
    v.setInt32(22, this.#height, true);
    v.setUint16(26, 1, true);
    v.setUint16(28, this.#depth === 'rgb' ? 24 : this.#depth === 'mono' ? 1 : 8, true);
    v.setUint32(34, this.#stride * this.#height, true);
    const ppm = Math.round(this.#dpi / 0.0254);
    v.setInt32(38, ppm, true);
    v.setInt32(42, ppm, true);
    v.setUint32(46, colors, true);
    const palette = this.#depth === 'palette' ? fixedPalette() : undefined;
    for (let i = 0; i < colors; i++) {
      const at = 54 + i * 4;
      const [r, g, b] = palette ? [palette[i * 3], palette[i * 3 + 1], palette[i * 3 + 2]] : this.#depth === 'mono' ? [i * 255, i * 255, i * 255] : [i, i, i];
      head.data[at] = b as number;
      head.data[at + 1] = g as number;
      head.data[at + 2] = r as number;
    }
    // BMP guarda as linhas de baixo para cima.
    return [head.data, ...this.#rows.reverse()];
  }
}

// ── TIFF ────────────────────────────────────────────────────────────

const TIFF_ROWS_PER_STRIP = 64;

class TiffEncoder implements RowEncoder {
  readonly #parts: Uint8Array[] = [new Uint8Array(8)];
  readonly #strips: { offset: number; length: number }[] = [];
  #offset = 8;
  #pending: Uint8Array[] = [];
  readonly #width: number;
  readonly #height: number;
  readonly #depth: ColorDepth;
  readonly #dpi: number;

  constructor(width: number, height: number, depth: ColorDepth, opts: EncoderOptions) {
    this.#width = width;
    this.#height = height;
    this.#depth = depth;
    this.#dpi = opts.dpi;
  }

  #flush(): void {
    if (!this.#pending.length) return;
    const data = zlibSync(concat(this.#pending), { level: 6 });
    this.#pending = [];
    this.#strips.push({ offset: this.#offset, length: data.length });
    this.#parts.push(data);
    this.#offset += data.length;
    if (data.length % 2) {
      this.#parts.push(new Uint8Array(1));
      this.#offset += 1;
    }
  }

  rows(rgba: Uint8Array | Uint8ClampedArray, count: number): void {
    for (let y = 0; y < count; y++) {
      this.#pending.push(convertRow(rgba, y * this.#width * 4, this.#width, this.#depth));
      if (this.#pending.length === TIFF_ROWS_PER_STRIP) this.#flush();
    }
  }

  async finish(): Promise<Uint8Array[]> {
    this.#flush();
    const d = this.#depth;
    const spp = d === 'rgba' ? 4 : d === 'rgb' ? 3 : 1;
    const strips = this.#strips.length;
    // Dados fora das entradas: bits por amostra, posições e tamanhos das faixas, resoluções, paleta.
    const extra: Uint8Array[] = [];
    let at = this.#offset;
    const u16 = (values: readonly number[]) => {
      const b = new Bytes(values.length * 2);
      values.forEach((v, i) => b.view.setUint16(i * 2, v, true));
      return b.data;
    };
    const u32 = (values: readonly number[]) => {
      const b = new Bytes(values.length * 4);
      values.forEach((v, i) => b.view.setUint32(i * 4, v, true));
      return b.data;
    };
    type Entry = [tag: number, type: 3 | 4 | 5, count: number, value: number | Uint8Array];
    const entries: Entry[] = [
      [256, 4, 1, this.#width],
      [257, 4, 1, this.#height],
      [258, 3, spp, spp > 2 ? u16(new Array<number>(spp).fill(8)) : d === 'mono' ? 1 : 8],
      [259, 3, 1, 8],
      [262, 3, 1, d === 'palette' ? 3 : d === 'rgb' || d === 'rgba' ? 2 : 1],
      [273, 4, strips, strips > 1 ? u32(this.#strips.map((s) => s.offset)) : (this.#strips[0]?.offset ?? 0)],
      [277, 3, 1, spp],
      [278, 4, 1, TIFF_ROWS_PER_STRIP],
      [279, 4, strips, strips > 1 ? u32(this.#strips.map((s) => s.length)) : (this.#strips[0]?.length ?? 0)],
      [282, 5, 1, u32([Math.round(this.#dpi), 1])],
      [283, 5, 1, u32([Math.round(this.#dpi), 1])],
      [284, 3, 1, 1],
      [296, 3, 1, 2],
    ];
    if (d === 'palette') {
      const p = fixedPalette();
      const map: number[] = [];
      for (let c = 0; c < 3; c++) for (let i = 0; i < 256; i++) map.push((p[i * 3 + c] as number) * 257);
      entries.push([320, 3, 768, u16(map)]);
    }
    if (d === 'rgba') entries.push([338, 3, 1, 2]);
    const ifd = new Bytes(2 + entries.length * 12 + 4);
    const ifdAt = at;
    at += ifd.data.length;
    ifd.view.setUint16(0, entries.length, true);
    entries.forEach(([tag, type, count, value], i) => {
      const o = 2 + i * 12;
      ifd.view.setUint16(o, tag, true);
      ifd.view.setUint16(o + 2, type, true);
      ifd.view.setUint32(o + 4, count, true);
      if (typeof value !== 'number') {
        ifd.view.setUint32(o + 8, at, true);
        extra.push(value);
        at += value.length;
      } else if (type === 3) ifd.view.setUint16(o + 8, value, true);
      else ifd.view.setUint32(o + 8, value, true);
    });
    const head = this.#parts[0] as Uint8Array;
    head.set(ascii('II'));
    const hv = new DataView(head.buffer);
    hv.setUint16(2, 42, true);
    hv.setUint32(4, ifdAt, true);
    return [...this.#parts, ifd.data, ...extra];
  }
}

// ── GIF ─────────────────────────────────────────────────────────────

/** LZW do GIF com códigos de tamanho variável (até 12 bits) e limpeza quando a tabela enche. */
class GifLzw {
  readonly #min = 8;
  readonly #clear = 256;
  readonly #eoi = 257;
  #size = 9;
  #next = 258;
  readonly #table = new Int16Array(4096 * 256).fill(-1);
  #prefix = -1;
  #bits = 0;
  #count = 0;
  #out: number[] = [];
  readonly blocks: Uint8Array[] = [];

  constructor() {
    this.#emit(this.#clear);
  }

  #emit(code: number): void {
    this.#bits |= code << this.#count;
    this.#count += this.#size;
    while (this.#count >= 8) {
      this.#out.push(this.#bits & 0xff);
      this.#bits >>>= 8;
      this.#count -= 8;
    }
    if (this.#out.length >= 255 * 64) this.#drain(false);
  }

  /** Bytes em sub-blocos de até 255. */
  #drain(all: boolean): void {
    const n = all ? this.#out.length : this.#out.length - (this.#out.length % 255);
    for (let i = 0; i < n; i += 255) {
      const len = Math.min(255, n - i);
      const block = new Uint8Array(len + 1);
      block[0] = len;
      block.set(this.#out.slice(i, i + len), 1);
      this.blocks.push(block);
    }
    this.#out = this.#out.slice(n);
  }

  push(indices: Uint8Array): void {
    for (let i = 0; i < indices.length; i++) {
      const k = indices[i] as number;
      if (this.#prefix < 0) {
        this.#prefix = k;
        continue;
      }
      const key = (this.#prefix << 8) | k;
      const code = this.#table[key] as number;
      if (code >= 0) {
        this.#prefix = code;
        continue;
      }
      this.#emit(this.#prefix);
      if (this.#next === 4096) {
        this.#emit(this.#clear);
        this.#table.fill(-1);
        this.#next = this.#eoi + 1;
        this.#size = this.#min + 1;
      } else {
        if (this.#next >= 1 << this.#size) this.#size++;
        this.#table[key] = this.#next++;
      }
      this.#prefix = k;
    }
  }

  finish(): Uint8Array[] {
    if (this.#prefix >= 0) this.#emit(this.#prefix);
    this.#emit(this.#eoi);
    if (this.#count > 0) this.#out.push(this.#bits & 0xff);
    this.#count = 0;
    this.#drain(true);
    this.blocks.push(new Uint8Array([0]));
    return this.blocks;
  }
}

class GifEncoder implements RowEncoder {
  readonly #head: Uint8Array;
  readonly #lzw = new GifLzw();
  readonly #width: number;
  readonly #depth: ColorDepth;
  readonly #transparent: boolean;

  constructor(width: number, height: number, depth: ColorDepth, opts: EncoderOptions) {
    this.#width = width;
    this.#depth = depth === 'gray' || depth === 'mono' ? depth : 'palette';
    this.#transparent = !!opts.transparent && this.#depth === 'palette';
    const palette = this.#depth === 'palette' ? fixedPalette() : new Uint8Array(768);
    if (this.#depth === 'gray') for (let i = 0; i < 256; i++) palette.fill(i, i * 3, i * 3 + 3);
    if (this.#depth === 'mono') palette.fill(255, 3, 6);
    const parts: Uint8Array[] = [ascii('GIF89a')];
    const lsd = new Bytes(7);
    lsd.view.setUint16(0, width, true);
    lsd.view.setUint16(2, height, true);
    lsd.data[4] = 0xf7;
    parts.push(lsd.data, palette);
    if (this.#transparent) parts.push(new Uint8Array([0x21, 0xf9, 0x04, 0x01, 0, 0, CLEAR, 0]));
    const desc = new Bytes(10);
    desc.data[0] = 0x2c;
    desc.view.setUint16(5, width, true);
    desc.view.setUint16(7, height, true);
    parts.push(desc.data, new Uint8Array([8]));
    this.#head = concat(parts);
  }

  rows(rgba: Uint8Array | Uint8ClampedArray, count: number): void {
    for (let y = 0; y < count; y++) {
      const row = convertRow(rgba, y * this.#width * 4, this.#width, this.#depth, this.#transparent);
      if (this.#depth !== 'mono') this.#lzw.push(row);
      else {
        const idx = new Uint8Array(this.#width);
        for (let x = 0; x < this.#width; x++) idx[x] = ((row[x >> 3] as number) >> (7 - (x & 7))) & 1;
        this.#lzw.push(idx);
      }
    }
  }

  async finish(): Promise<Uint8Array[]> {
    return [this.#head, ...this.#lzw.finish(), new Uint8Array([0x3b])];
  }
}

export function createEncoder(format: RasterFormat, width: number, height: number, depth: ColorDepth, opts: EncoderOptions): RowEncoder {
  const allowed = FORMAT_DEPTHS[format];
  const d = allowed.includes(depth) ? depth : (allowed[0] as ColorDepth);
  if (format === 'png') return new PngEncoder(width, height, d, opts);
  if (format === 'bmp') return new BmpEncoder(width, height, d, opts);
  if (format === 'tiff') return new TiffEncoder(width, height, d, opts);
  return new GifEncoder(width, height, d, opts);
}

/** Codifica uma imagem inteira de uma vez (testes e imagens pequenas). */
export async function encodeImage(format: RasterFormat, rgba: Uint8Array | Uint8ClampedArray, width: number, height: number, depth: ColorDepth, opts: EncoderOptions): Promise<Uint8Array> {
  const enc = createEncoder(format, width, height, depth, opts);
  await enc.rows(rgba, height);
  return concat(await enc.finish());
}

export { concat as concatBytes };

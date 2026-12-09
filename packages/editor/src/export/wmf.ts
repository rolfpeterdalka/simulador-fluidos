/**
 * Exportação em WMF (6.11), escrita do zero a partir da lista gravada: o
 * metarquivo de 16 bits com cabeçalho posicionável, em 1/600 de polegada.
 * O formato não tem curvas, transparência nem recortes livres: as curvas
 * viram polilinhas, os tracejados viram trechos, a transparência é
 * misturada ao branco e cada recorte vale pelo retângulo que o envolve.
 * Textos em fontes do sistema (Arial, Times New Roman, Courier New e
 * Symbol), na linha de base; imagens como DIB de 24 bits.
 */
import { clipChain, type Drawing, type DrawOp, type Matrix, matrixScale, measureText, type Rgba, type Segment, transformXY } from './recorder.ts';
import { encodeText, familyOf, type PdfImage } from './pdf.ts';

export interface WmfOptions {
  widthMm: number;
  heightMm: number;
  /** Pixels de cada imagem gravada; ausente, a imagem fica de fora. */
  image?: (src: string) => PdfImage | undefined;
}

/** Unidades lógicas por polegada. */
const INCH = 600;

type Pt = [number, number];

const FACE = { Helvetica: 'Arial', Times: 'Times New Roman', Courier: 'Courier New' } as const;

/** Cor sobre fundo branco (o formato não tem transparência). */
function opaque(c: Rgba): [number, number, number] {
  const mix = (v: number) => Math.round((v * c.a + (1 - c.a)) * 255);
  return [mix(c.r), mix(c.g), mix(c.b)];
}

const clamp16 = (v: number) => Math.max(-32768, Math.min(32767, Math.round(v)));

/** Subcaminhos como polilinhas (curvas em trechos retos), no espaço lógico. */
export function flatten(segments: readonly Segment[], k: number): { points: Pt[]; closed: boolean }[] {
  const out: { points: Pt[]; closed: boolean }[] = [];
  let cur: { points: Pt[]; closed: boolean } | undefined;
  let at: Pt = [0, 0];
  for (const s of segments) {
    if (s.op === 'M') {
      cur = { points: [[s.x * k, s.y * k]], closed: false };
      out.push(cur);
      at = [s.x * k, s.y * k];
    } else if (s.op === 'L') {
      if (!cur) out.push((cur = { points: [at], closed: false }));
      at = [s.x * k, s.y * k];
      cur.points.push(at);
    } else if (s.op === 'C') {
      if (!cur) out.push((cur = { points: [at], closed: false }));
      const p0 = at;
      const p1: Pt = [s.x1 * k, s.y1 * k];
      const p2: Pt = [s.x2 * k, s.y2 * k];
      const p3: Pt = [s.x * k, s.y * k];
      const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) + Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) + Math.hypot(p3[0] - p2[0], p3[1] - p2[1]);
      const n = Math.max(4, Math.min(64, Math.ceil(len / 8)));
      for (let i = 1; i <= n; i++) {
        const t = i / n;
        const u = 1 - t;
        const a = u * u * u;
        const b = 3 * u * u * t;
        const c = 3 * u * t * t;
        const d = t * t * t;
        cur.points.push([a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]]);
      }
      at = p3;
    } else if (cur) {
      cur.closed = true;
      at = cur.points[0] as Pt;
      cur = undefined;
    }
  }
  return out.filter((p) => p.points.length > 1);
}

/** Uma polilinha cortada pelo tracejado (comprimentos no mesmo espaço). */
export function dashPolyline(points: readonly Pt[], dash: readonly number[]): Pt[][] {
  const total = dash.reduce((a, b) => a + b, 0);
  if (!dash.length || total <= 0) return [points.slice()];
  const out: Pt[][] = [];
  let i = 0;
  let left = dash[0] as number;
  let on = true;
  let piece: Pt[] = [points[0] as Pt];
  for (let s = 1; s < points.length; s++) {
    let a = points[s - 1] as Pt;
    const b = points[s] as Pt;
    let len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    while (len > left) {
      const t = left / len;
      const m: Pt = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      if (on) {
        piece.push(m);
        if (piece.length > 1) out.push(piece);
      }
      piece = [m];
      on = !on;
      len -= left;
      a = m;
      i = (i + 1) % dash.length;
      left = dash[i] as number;
    }
    left -= len;
    if (on) piece.push(b);
    else piece = [b];
  }
  if (on && piece.length > 1) out.push(piece);
  return out;
}

class Records {
  readonly parts: Uint8Array[] = [];
  words = 0;
  maxRecord = 0;

  record(fn: number, params: readonly number[], tail?: Uint8Array): void {
    const extra = tail ? Math.ceil(tail.length / 2) : 0;
    const size = 3 + params.length + extra;
    const b = new Uint8Array(size * 2);
    const v = new DataView(b.buffer);
    v.setUint32(0, size, true);
    v.setUint16(4, fn, true);
    params.forEach((p, i) => v.setUint16(6 + i * 2, p & 0xffff, true));
    if (tail) b.set(tail, 6 + params.length * 2);
    this.parts.push(b);
    this.words += size;
    this.maxRecord = Math.max(this.maxRecord, size);
  }
}

/** Tabela de objetos do tocador: o criado vai para a primeira posição livre. */
class Objects {
  readonly #used: boolean[] = [];
  peak = 0;
  create(): number {
    let i = this.#used.indexOf(false);
    if (i < 0) i = this.#used.length;
    this.#used[i] = true;
    this.peak = Math.max(this.peak, this.#used.filter(Boolean).length, i + 1);
    return i;
  }
  free(i: number): void {
    this.#used[i] = false;
  }
}

const colorRef = (c: [number, number, number]) => [c[0] | (c[1] << 8), c[2]];

export function drawingToWmf(d: Drawing, opts: WmfOptions): Uint8Array {
  const W = Math.round((opts.widthMm / 25.4) * INCH);
  const H = Math.round((opts.heightMm / 25.4) * INCH);
  const kx = W / (d.width || 1);
  const ky = H / (d.height || 1);
  const k = Math.min(kx, ky);
  const r = new Records();
  const objects = new Objects();
  const image = opts.image ?? (() => undefined);
  r.record(0x0103, [8]); // SETMAPMODE anisotrópico
  r.record(0x020b, [0, 0]); // SETWINDOWORG
  r.record(0x020c, [H, W]); // SETWINDOWEXT (y, x)
  r.record(0x0102, [1]); // SETBKMODE transparente
  r.record(0x012e, [24]); // SETTEXTALIGN linha de base, à esquerda

  type Selected = { key: string; slot: number };
  type DcState = { pen?: Selected; brush?: Selected; font?: Selected; fill?: number; text?: string };
  let current: DcState = {};
  /** Estados guardados por SAVEDC: os objetos deles não podem ser apagados antes do RESTOREDC. */
  const saved: DcState[] = [];
  const alive = new Set<number>();
  const selectedIn = (st: DcState, slot: number) => st.pen?.slot === slot || st.brush?.slot === slot || st.font?.slot === slot;
  const remove = (slot: number) => {
    r.record(0x01f0, [slot]); // DELETEOBJECT
    objects.free(slot);
    alive.delete(slot);
  };
  const swap = (kind: 'pen' | 'brush' | 'font', key: string, create: () => void) => {
    const was = current[kind];
    if (was?.key === key) return;
    create();
    const slot = objects.create();
    alive.add(slot);
    r.record(0x012d, [slot]); // SELECTOBJECT
    current = { ...current, [kind]: { key, slot } };
    if (was && !saved.some((st) => selectedIn(st, was.slot))) remove(was.slot);
  };
  const pen = (style: number, width: number, c: [number, number, number]) =>
    swap('pen', `${style}.${width}.${c.join(',')}`, () => r.record(0x02fa, [style, width, 0, ...colorRef(c)]));
  const brush = (style: number, c: [number, number, number]) => swap('brush', `${style}.${c.join(',')}`, () => r.record(0x02fc, [style, ...colorRef(c), 0]));
  const point = (p: Pt) => [clamp16(p[0]), clamp16(p[1])];

  // Recortes pelo retângulo envolvente, com SAVEDC/RESTOREDC.
  let open: number[] = [];
  const clipTo = (index: number) => {
    const chain = clipChain(d.clips, index);
    let same = 0;
    while (same < open.length && same < chain.length && open[same] === chain[same]) same++;
    for (let i = open.length; i > same; i--) {
      r.record(0x0127, [0xffff]); // RESTOREDC -1
      // Voltam os objetos e o estado de antes; os criados no meio, já sem uso, são apagados.
      current = saved.pop() ?? {};
      for (const slot of [...alive]) if (!selectedIn(current, slot) && !saved.some((st) => selectedIn(st, slot))) remove(slot);
    }
    for (let i = same; i < chain.length; i++) {
      const c = d.clips[chain[i] as number];
      if (!c) continue;
      const pts = flatten(c.segments, 1).flatMap((p) => p.points);
      const xs = pts.map((p) => p[0]);
      const ys = pts.map((p) => p[1]);
      r.record(0x001e, []); // SAVEDC
      saved.push({ ...current });
      if (xs.length) r.record(0x0416, [clamp16(Math.max(...ys) * ky), clamp16(Math.max(...xs) * kx), clamp16(Math.min(...ys) * ky), clamp16(Math.min(...xs) * kx)]); // INTERSECTCLIPRECT b, r, t, l
    }
    open = chain;
  };

  const drawPath = (op: Extract<DrawOp, { kind: 'path' }>) => {
    const paths = flatten(op.segments, 1).map((p) => ({ ...p, points: p.points.map(([x, y]) => [x * kx, y * ky] as Pt) }));
    if (!paths.length) return;
    if (op.fill) {
      const c = opaque(op.fill.color);
      pen(5, 0, c); // PS_NULL
      brush(0, c);
      const rule = op.fill.rule === 'evenodd' ? 1 : 2;
      if (current.fill !== rule) {
        r.record(0x0106, [rule]);
        current.fill = rule;
      }
      const polys = paths.filter((p) => p.points.length > 2);
      if (polys.length === 1) {
        const pts = (polys[0] as { points: Pt[] }).points;
        r.record(0x0324, [pts.length, ...pts.flatMap(point)]);
      } else if (polys.length > 1) r.record(0x0538, [polys.length, ...polys.map((p) => p.points.length), ...polys.flatMap((p) => p.points.flatMap(point))]);
      return;
    }
    const s = op.stroke;
    if (!s) return;
    const scale = matrixScale(op.m) * k;
    const width = Math.max(1, Math.round(s.width * scale));
    const cap = s.cap === 'round' ? 0 : s.cap === 'square' ? 0x100 : 0x200;
    const join = s.join === 'round' ? 0 : s.join === 'bevel' ? 0x1000 : 0x2000;
    pen(cap | join, width, opaque(s.color));
    brush(1, [0, 0, 0]); // BS_NULL
    const dash = s.dash.map((v) => v * scale);
    for (const p of paths) {
      const line = p.closed ? [...p.points, p.points[0] as Pt] : p.points;
      for (const piece of dash.length ? dashPolyline(line, dash) : [line]) r.record(0x0325, [piece.length, ...piece.flatMap(point)]);
    }
  };

  const drawText = (op: Extract<DrawOp, { kind: 'text' }>) => {
    const size = op.font.size * matrixScale(op.m) * k;
    if (size < 1) return;
    const angle = Math.atan2(op.m[1], op.m[0]);
    const escapement = Math.round((-angle * 180 * 10) / Math.PI);
    const c = opaque(op.color);
    const key = c.join(',');
    if (current.text !== key) {
      r.record(0x0209, colorRef(c)); // SETTEXTCOLOR
      current.text = key;
    }
    let [x, y] = transformXY(op.m, op.x, op.y);
    x *= kx;
    y *= ky;
    const familyName = FACE[familyOf(op.font.family)];
    const cssFont = `${op.font.italic ? 'italic ' : ''}${op.font.bold ? 'bold ' : ''}${op.font.size}px ${op.font.family}`;
    for (const run of encodeText(op.text)) {
      const face = run.symbol ? 'Symbol' : familyName;
      const fontKey = `${face}.${Math.round(size)}.${escapement}.${op.font.bold}.${op.font.italic}`;
      swap('font', fontKey, () => {
        const name = new Uint8Array(32);
        for (let i = 0; i < Math.min(31, face.length); i++) name[i] = face.charCodeAt(i);
        // Altura (negativa: do caractere), largura, inclinação, orientação, peso; itálico, sublinhado, riscado, conjunto (2: símbolos), precisões, qualidade e família.
        const head = [-Math.round(size) & 0xffff, 0, escapement & 0xffff, escapement & 0xffff, op.font.bold ? 700 : 400, op.font.italic ? 1 : 0, (run.symbol ? 2 : 0) << 8, 0, 0];
        r.record(0x02fb, head, name);
      });
      const bytes = Uint8Array.from(run.bytes);
      r.record(0x0a32, [clamp16(y), clamp16(x), bytes.length, 0], bytes);
      // O próximo trecho começa onde este termina, na direção do texto.
      const advance = measureText(run.text, cssFont, 'alphabetic').width * op.hscale * matrixScale(op.m) * k;
      x += Math.cos(angle) * advance;
      y += Math.sin(angle) * advance;
    }
  };

  const drawImage = (op: Extract<DrawOp, { kind: 'image' }>) => {
    const im = image(op.src);
    if (!im) return;
    const src = op.source ?? { x: 0, y: 0, w: op.natural.w, h: op.natural.h };
    const fx = im.width / (op.natural.w || 1);
    const fy = im.height / (op.natural.h || 1);
    const sx = Math.max(0, Math.round(src.x * fx));
    const sy = Math.max(0, Math.round(src.y * fy));
    const w = Math.max(1, Math.min(im.width - sx, Math.round(src.w * fx)));
    const h = Math.max(1, Math.min(im.height - sy, Math.round(src.h * fy)));
    const m: Matrix = op.m;
    const corners = [transformXY(m, op.x, op.y), transformXY(m, op.x + op.w, op.y), transformXY(m, op.x + op.w, op.y + op.h), transformXY(m, op.x, op.y + op.h)];
    const xs = corners.map((p) => p[0] * kx);
    const ys = corners.map((p) => p[1] * ky);
    const stride = Math.ceil((w * 3) / 4) * 4;
    const dib = new Uint8Array(40 + stride * h);
    const v = new DataView(dib.buffer);
    v.setUint32(0, 40, true);
    v.setInt32(4, w, true);
    v.setInt32(8, h, true);
    v.setUint16(12, 1, true);
    v.setUint16(14, 24, true);
    v.setUint32(20, stride * h, true);
    for (let row = 0; row < h; row++) {
      const at = 40 + (h - 1 - row) * stride;
      for (let col = 0; col < w; col++) {
        const i = ((sy + row) * im.width + sx + col) * 4;
        const a = ((im.rgba[i + 3] as number) / 255) * op.alpha;
        const mix = (c: number) => Math.round(c * a + 255 * (1 - a));
        dib[at + col * 3] = mix(im.rgba[i + 2] as number);
        dib[at + col * 3 + 1] = mix(im.rgba[i + 1] as number);
        dib[at + col * 3 + 2] = mix(im.rgba[i] as number);
      }
    }
    const left = Math.min(...xs);
    const top = Math.min(...ys);
    // STRETCHDIB: operação SRCCOPY, cores RGB, origem e destino.
    r.record(0x0f43, [0x0020, 0x00cc, 0, h, w, 0, 0, clamp16(Math.max(...ys) - top), clamp16(Math.max(...xs) - left), clamp16(top), clamp16(left)], dib);
  };

  for (const op of d.ops) {
    clipTo(op.clip);
    if (op.kind === 'path') drawPath(op);
    else if (op.kind === 'text') drawText(op);
    else drawImage(op);
  }
  clipTo(-1);
  for (const slot of [...alive]) remove(slot);
  r.record(0x0000, []); // EOF

  const placeable = new Uint8Array(22);
  const pv = new DataView(placeable.buffer);
  pv.setUint32(0, 0x9ac6cdd7, true);
  pv.setInt16(6, 0, true);
  pv.setInt16(8, 0, true);
  pv.setInt16(10, W, true);
  pv.setInt16(12, H, true);
  pv.setUint16(14, INCH, true);
  let sum = 0;
  for (let i = 0; i < 10; i++) sum ^= pv.getUint16(i * 2, true);
  pv.setUint16(20, sum, true);
  const header = new Uint8Array(18);
  const hv = new DataView(header.buffer);
  hv.setUint16(0, 1, true);
  hv.setUint16(2, 9, true);
  hv.setUint16(4, 0x0300, true);
  hv.setUint32(6, 9 + r.words, true);
  hv.setUint16(10, Math.max(1, objects.peak), true);
  hv.setUint32(12, r.maxRecord, true);
  hv.setUint16(16, 0, true);
  const out = new Uint8Array(22 + 18 + r.words * 2);
  out.set(placeable, 0);
  out.set(header, 22);
  let at = 40;
  for (const p of r.parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

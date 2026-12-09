/**
 * Exportação da página em SVG (6.11): a lista gravada vira caminhos, textos
 * e imagens no espaço do dispositivo, com o tamanho físico em milímetros.
 * Os recortes viram grupos aninhados, na ordem em que o desenho os abriu.
 */
import { clipChain, type Drawing, type DrawOp, matrixScale, multiply, num, type Rgba, type Segment } from './recorder.ts';

export interface SvgOptions {
  widthMm: number;
  heightMm: number;
  /** Endereço a embutir para cada imagem gravada (data:); ausente, o próprio endereço. */
  image?: (src: string) => string | undefined;
  title?: string;
  /** Prefixo dos ids dos recortes, para vários desenhos no mesmo documento HTML (padrão "c"). */
  ids?: string;
  /** Com a declaração XML (padrão sim; sem ela para pôr o SVG dentro de HTML). */
  declaration?: boolean;
}

export function pathData(segments: readonly Segment[]): string {
  let d = '';
  for (const s of segments) {
    if (s.op === 'Z') d += 'Z';
    else if (s.op === 'C') d += `C${num(s.x1)} ${num(s.y1)} ${num(s.x2)} ${num(s.y2)} ${num(s.x)} ${num(s.y)}`;
    else d += `${s.op}${num(s.x)} ${num(s.y)}`;
  }
  return d;
}

export function hexColor(c: Rgba): string {
  const h = (v: number) =>
    Math.round(Math.max(0, Math.min(1, v)) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${h(c.r)}${h(c.g)}${h(c.b)}`;
}

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };

/** Texto seguro em XML: sem caracteres de controle, com as entidades básicas. */
export function xmlText(s: string): string {
  return s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, '').replace(/[&<>"]/g, (c) => ENTITIES[c] as string);
}

const matrixAttr = (m: readonly number[]) => `matrix(${m.map(num).join(' ')})`;
const opacity = (name: string, a: number) => (a < 1 ? ` ${name}="${num(a)}"` : '');

function opSvg(op: DrawOp, image: (src: string) => string | undefined): string {
  if (op.kind === 'path') {
    const d = pathData(op.segments);
    if (op.fill) return `<path d="${d}" fill="${hexColor(op.fill.color)}"${opacity('fill-opacity', op.fill.color.a)}${op.fill.rule === 'evenodd' ? ' fill-rule="evenodd"' : ''}/>`;
    const s = op.stroke;
    if (!s) return '';
    const k = matrixScale(op.m);
    const dash = s.dash.length ? ` stroke-dasharray="${s.dash.map((v) => num(v * k)).join(' ')}"` : '';
    const cap = s.cap !== 'butt' ? ` stroke-linecap="${s.cap}"` : '';
    const join = s.join !== 'miter' ? ` stroke-linejoin="${s.join}"` : ` stroke-miterlimit="${num(s.miter)}"`;
    return `<path d="${d}" fill="none" stroke="${hexColor(s.color)}"${opacity('stroke-opacity', s.color.a)} stroke-width="${num(s.width * k)}"${dash}${cap}${join}/>`;
  }
  if (op.kind === 'text') {
    const t = multiply(op.m, [op.hscale, 0, 0, 1, op.x, op.y]);
    const f = op.font;
    return `<text transform="${matrixAttr(t)}" font-family="${xmlText(f.family)}" font-size="${num(f.size)}"${f.bold ? ' font-weight="bold"' : ''}${f.italic ? ' font-style="italic"' : ''} fill="${hexColor(op.color)}"${opacity('fill-opacity', op.color.a)}>${xmlText(op.text)}</text>`;
  }
  const href = xmlText(image(op.src) ?? op.src);
  const alpha = opacity('opacity', op.alpha);
  if (!op.source) return `<image xlink:href="${href}" x="${num(op.x)}" y="${num(op.y)}" width="${num(op.w)}" height="${num(op.h)}" preserveAspectRatio="none" transform="${matrixAttr(op.m)}"${alpha}/>`;
  const s = op.source;
  return `<g transform="${matrixAttr(op.m)}"${alpha}><svg x="${num(op.x)}" y="${num(op.y)}" width="${num(op.w)}" height="${num(op.h)}" viewBox="${num(s.x)} ${num(s.y)} ${num(s.w)} ${num(s.h)}" preserveAspectRatio="none"><image xlink:href="${href}" width="${op.natural.w}" height="${op.natural.h}"/></svg></g>`;
}

export function drawingToSvg(d: Drawing, opts: SvgOptions): string {
  const image = opts.image ?? (() => undefined);
  const id = opts.ids ?? 'c';
  const out: string[] = [
    ...(opts.declaration === false ? [] : ['<?xml version="1.0" encoding="UTF-8"?>']),
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" version="1.1" width="${num(opts.widthMm)}mm" height="${num(opts.heightMm)}mm" viewBox="0 0 ${num(d.width)} ${num(d.height)}" xml:space="preserve">`,
  ];
  if (opts.title) out.push(`<title>${xmlText(opts.title)}</title>`);
  if (d.clips.length) {
    out.push('<defs>');
    d.clips.forEach((c, i) => out.push(`<clipPath id="${id}${i}" clipPathUnits="userSpaceOnUse"><path d="${pathData(c.segments)}"${c.rule === 'evenodd' ? ' clip-rule="evenodd"' : ''}/></clipPath>`));
    out.push('</defs>');
  }
  let open: number[] = [];
  for (const op of d.ops) {
    const chain = clipChain(d.clips, op.clip);
    let same = 0;
    while (same < open.length && same < chain.length && open[same] === chain[same]) same++;
    for (let i = open.length; i > same; i--) out.push('</g>');
    for (let i = same; i < chain.length; i++) out.push(`<g clip-path="url(#${id}${chain[i]})">`);
    open = chain;
    const svg = opSvg(op, image);
    if (svg) out.push(svg);
  }
  for (let i = open.length; i > 0; i--) out.push('</g>');
  out.push('</svg>');
  return out.join('\n');
}

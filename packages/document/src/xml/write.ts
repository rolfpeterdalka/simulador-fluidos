import { isElement, type XmlElement } from './tree.ts';

/** Caracteres proibidos no XML 1.0 (controle, exceto tab, LF e CR). */
// eslint-disable-next-line no-control-regex
const INVALID = /[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g;

export function escapeAttr(v: string): string {
  return v
    .replace(INVALID, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\t/g, '&#9;')
    .replace(/\n/g, '&#10;')
    .replace(/\r/g, '&#13;');
}

export function escapeText(v: string): string {
  return v.replace(INVALID, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\r/g, '&#13;');
}

export interface WriteOptions {
  /** Comentário logo após a declaração XML. */
  comment?: string;
  indent?: string;
}

/** Grava a árvore como texto XML com declaração UTF-8. */
export function writeXml(root: XmlElement, options: WriteOptions = {}): string {
  const indent = options.indent ?? '  ';
  const out: string[] = ['<?xml version="1.0" encoding="utf-8"?>\n'];
  if (options.comment) out.push(`<!-- ${options.comment.replace(/--/g, '- -')} -->\n`);
  writeElement(root, 0, indent, out);
  return out.join('');
}

function writeElement(e: XmlElement, depth: number, indent: string, out: string[]): void {
  const pad = indent.repeat(depth);
  out.push(pad, '<', e.name);
  for (const [k, v] of e.attrs) out.push(' ', k, '="', escapeAttr(v), '"');
  if (e.children.length === 0) {
    out.push('/>\n');
    return;
  }
  if (e.children.some((c) => !isElement(c))) {
    // Conteúdo com texto: sem quebras nem recuo, para o texto voltar idêntico.
    out.push('>');
    for (const c of e.children) writeInline(c, out);
    out.push('</', e.name, '>\n');
    return;
  }
  out.push('>\n');
  for (const c of e.children) if (isElement(c)) writeElement(c, depth + 1, indent, out);
  out.push(pad, '</', e.name, '>\n');
}

function writeInline(n: XmlElement | { text: string }, out: string[]): void {
  if (!isElement(n)) {
    out.push(escapeText(n.text));
    return;
  }
  out.push('<', n.name);
  for (const [k, v] of n.attrs) out.push(' ', k, '="', escapeAttr(v), '"');
  if (n.children.length === 0) {
    out.push('/>');
    return;
  }
  out.push('>');
  for (const c of n.children) writeInline(c, out);
  out.push('</', n.name, '>');
}

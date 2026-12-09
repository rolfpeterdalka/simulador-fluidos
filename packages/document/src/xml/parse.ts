import { SaxesParser } from 'saxes';
import type { XmlElement } from './tree.ts';

export class XmlSyntaxError extends Error {}

/**
 * Lê um texto XML para a árvore sem perdas. Comentários e instruções de
 * processamento são ignorados (19.2); textos só com espaços entre elementos
 * também. Nenhuma entidade externa é resolvida (19.7, regra 7).
 */
export function parseXml(text: string): XmlElement {
  const parser = new SaxesParser({ xmlns: false });
  const stack: XmlElement[] = [];
  let root: XmlElement | undefined;
  let failure: Error | undefined;

  const addText = (t: string) => {
    const top = stack[stack.length - 1];
    if (!top || t.trim() === '') return;
    const last = top.children[top.children.length - 1];
    if (last && !('name' in last)) last.text += t;
    else top.children.push({ text: t });
  };

  parser.on('opentag', (node) => {
    const e: XmlElement = {
      name: node.name,
      attrs: Object.entries(node.attributes as Record<string, string>),
      children: [],
    };
    const top = stack[stack.length - 1];
    if (top) top.children.push(e);
    else root = e;
    if (!node.isSelfClosing) stack.push(e);
  });
  parser.on('closetag', (node) => {
    if (!node.isSelfClosing) stack.pop();
  });
  parser.on('text', addText);
  parser.on('cdata', addText);
  parser.on('error', (err) => {
    failure ??= err;
  });

  parser.write(text).close();
  if (failure) throw new XmlSyntaxError(`XML inválido: ${failure.message}`);
  if (!root) throw new XmlSyntaxError('XML sem elemento raiz');
  return root;
}

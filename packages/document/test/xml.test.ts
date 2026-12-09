import { describe, expect, it } from 'vitest';
import { parseXml, XmlSyntaxError } from '../src/xml/parse.ts';
import { el } from '../src/xml/tree.ts';
import { writeXml } from '../src/xml/write.ts';

describe('XML sem perdas', () => {
  it('ida e volta preserva ordem de atributos, escapes e texto', () => {
    const root = el('r', [['b', '2'], ['a', 'x & <y> "z"\n\tfim']], [
      el('t', [], [{ text: 'linha 1\nlinha 2 & <3>' }]),
      el('vazio'),
      el('misto', [], [{ text: 'a' }, el('i', [['k', 'v']]), { text: 'b' }]),
    ]);
    expect(parseXml(writeXml(root, { comment: 'nota -- com traços' }))).toEqual(root);
  });

  it('ignora comentários e instruções de processamento (19.2)', () => {
    const r = parseXml('<?xml version="1.0"?><!-- c --><r><?pi x?><a/><!-- d --></r>');
    expect(r).toEqual(el('r', [], [el('a')]));
  });

  it('XML malformado gera XmlSyntaxError', () => {
    expect(() => parseXml('<r><a></r>')).toThrow(XmlSyntaxError);
  });
});

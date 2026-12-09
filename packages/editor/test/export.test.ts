import { commands, createComponent, createPage, nextIdent } from '@sf/document';
import { unzlibSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { convertRow, crc32, drawingsToPdf, drawingToSvg, encodeImage, encodeText, fixedPalette, PageEditor, paletteIndex, parseColor, parseFont, pdfFontName, rasterProblem, rasterSize, recordPage, RecordingContext } from '../src/index.ts';

const record = (fn: (g: CanvasRenderingContext2D) => void, w = 100, h = 100) => {
  const r = new RecordingContext(w, h);
  fn(r.context);
  return r.drawing();
};

describe('gravador do Canvas', () => {
  it('guarda caminhos no espaço do dispositivo, com a matriz do traço', () => {
    const d = record((g) => {
      g.setTransform(2, 0, 0, 2, 10, 0);
      g.beginPath();
      g.moveTo(1, 1);
      g.lineTo(5, 1);
      g.lineWidth = 0.5;
      g.strokeStyle = 'rgb(255, 0, 0)';
      g.stroke();
    });
    expect(d.ops).toHaveLength(1);
    const op = d.ops[0];
    expect(op?.kind).toBe('path');
    if (op?.kind !== 'path') return;
    expect(op.segments).toEqual([
      { op: 'M', x: 12, y: 2 },
      { op: 'L', x: 20, y: 2 },
    ]);
    expect(op.stroke?.width).toBe(0.5);
    expect(op.stroke?.color).toEqual({ r: 1, g: 0, b: 0, a: 1 });
    expect(op.m).toEqual([2, 0, 0, 2, 10, 0]);
  });

  it('transforma arcos em curvas e respeita save/restore, alfa e recortes', () => {
    const d = record((g) => {
      g.save();
      g.beginPath();
      g.rect(0, 0, 50, 50);
      g.clip();
      g.globalAlpha = 0.5;
      g.fillStyle = '#00f';
      g.beginPath();
      g.arc(25, 25, 10, 0, Math.PI * 2);
      g.fill();
      g.restore();
      g.fillRect(60, 60, 10, 10);
    });
    expect(d.clips).toHaveLength(1);
    const [circle, square] = d.ops;
    if (circle?.kind !== 'path' || square?.kind !== 'path') throw new Error('caminhos');
    expect(circle.clip).toBe(0);
    expect(circle.segments.filter((s) => s.op === 'C')).toHaveLength(4);
    expect(circle.fill?.color.a).toBe(0.5);
    const last = circle.segments.at(-1);
    expect(last?.op === 'C' && Math.abs(last.x - 35) < 1e-9 && Math.abs(last.y - 25) < 1e-9).toBe(true);
    expect(square.clip).toBe(-1);
    expect(square.fill?.color).toEqual({ r: 0, g: 0, b: 0, a: 1 });
  });

  it('alinha o texto à esquerda na linha de base', () => {
    const d = record((g) => {
      g.font = 'bold 10px Arial, sans-serif';
      g.textAlign = 'right';
      g.textBaseline = 'top';
      g.fillText('AB', 50, 20);
    });
    const op = d.ops[0];
    if (op?.kind !== 'text') throw new Error('texto');
    expect(op.font).toEqual({ family: 'Arial, sans-serif', size: 10, bold: true, italic: false });
    expect(op.x).toBeCloseTo(50 - 2 * 10 * 0.55);
    expect(op.y).toBeGreaterThan(20);
  });

  it('lê cores e fontes do CSS', () => {
    expect(parseColor('#80808080')).toEqual({ r: 128 / 255, g: 128 / 255, b: 128 / 255, a: 128 / 255 });
    expect(parseColor('rgba(0, 99, 177, 0.08)').a).toBe(0.08);
    expect(parseColor('transparent').a).toBe(0);
    expect(parseColor('hsl(120, 100%, 50%)')).toMatchObject({ r: 0, g: 1, b: 0 });
    expect(parseFont('italic 12px "Segoe UI", sans-serif')).toEqual({ family: '"Segoe UI", sans-serif', size: 12, bold: false, italic: true });
  });
});

describe('SVG', () => {
  it('escreve caminhos, textos e grupos de recorte com o tamanho em mm', () => {
    const d = record((g) => {
      g.beginPath();
      g.rect(0, 0, 10, 10);
      g.clip();
      g.strokeStyle = '#000';
      g.setLineDash([2, 1]);
      g.strokeRect(1, 1, 5, 5);
      g.fillText('a < b & "c"', 2, 8);
    }, 40, 20);
    const svg = drawingToSvg(d, { widthMm: 10, heightMm: 5, title: 'Página 1' });
    expect(svg).toContain('width="10mm" height="5mm" viewBox="0 0 40 20"');
    expect(svg).toContain('<clipPath id="c0"');
    expect(svg).toContain('<g clip-path="url(#c0)">');
    expect(svg).toContain('stroke-dasharray="2 1"');
    expect(svg).toContain('>a &lt; b &amp; &quot;c&quot;</text>');
    expect(svg).toContain('<title>Página 1</title>');
    expect(svg.match(/<g /g)?.length).toBe(svg.match(/<\/g>/g)?.length);
  });
});

/** Objetos do PDF pelas posições da tabela de referências: cada uma tem de apontar para "n 0 obj". */
function checkXref(bytes: Uint8Array): string {
  const text = new TextDecoder('latin1').decode(bytes);
  const start = Number(/startxref\n(\d+)/.exec(text)?.[1]);
  expect(text.slice(start, start + 4)).toBe('xref');
  const rows = text.slice(start).split('\n');
  const count = Number(rows[1]?.split(' ')[1]);
  for (let n = 1; n < count; n++) {
    const offset = Number(rows[2 + n]?.slice(0, 10));
    expect(text.slice(offset, offset + `${n} 0 obj`.length)).toBe(`${n} 0 obj`);
  }
  return text;
}

describe('PDF', () => {
  it('monta páginas com fontes padrão, transparência e referências certas', () => {
    const page = record((g) => {
      g.fillStyle = 'rgba(255, 0, 0, 0.5)';
      g.fillRect(0, 0, 20, 10);
      g.font = '10px Arial';
      g.fillStyle = '#000';
      g.fillText('U = 5 Ω (Ç)', 2, 8);
    }, 40, 20);
    const pdf = drawingsToPdf(
      [
        { drawing: page, widthMm: 10, heightMm: 5 },
        { drawing: page, widthMm: 10, heightMm: 5 },
      ],
      { compress: false, title: 'Teste', creator: 'Simulador', date: new Date(0) },
    );
    const text = checkXref(pdf);
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text).toContain('/Count 2');
    expect(text).toContain('/BaseFont /Helvetica /Encoding /WinAnsiEncoding');
    expect(text).toContain('/BaseFont /Symbol');
    expect(text).toContain('/ca 0.5');
    expect(text).toContain('(U = 5 ) Tj');
    expect(text).toContain('(W) Tj');
    expect(text).toContain('( \\(\\307\\)) Tj');
    expect(text).toContain('/MediaBox [0 0 28.346 14.173]');
  });

  it('comprime os fluxos e embute imagens com máscara', () => {
    const page = record((g) => g.drawImage({ src: 'data:x', naturalWidth: 2, naturalHeight: 1 } as unknown as CanvasImageSource, 0, 0, 4, 2));
    const rgba = new Uint8Array([255, 0, 0, 255, 0, 0, 255, 128]);
    const pdf = drawingsToPdf([{ drawing: page, widthMm: 25, heightMm: 25 }], { image: () => ({ width: 2, height: 1, rgba }) });
    const text = checkXref(pdf);
    expect(text).toContain('/Filter /FlateDecode');
    expect(text).toContain('/SMask');
    expect(text).toContain('/XObject << /Im1');
  });

  it('codifica o texto em WinAnsi e Symbol', () => {
    expect(encodeText('€ x²')).toEqual([{ symbol: false, bytes: [0x80, 0x20, 0x78, 0xb2], text: '€ x²' }]);
    expect(encodeText('Δp≥0')).toEqual([
      { symbol: true, bytes: [0x44], text: 'Δ' },
      { symbol: false, bytes: [0x70], text: 'p' },
      { symbol: true, bytes: [0xb3], text: '≥' },
      { symbol: false, bytes: [0x30], text: '0' },
    ]);
    expect(encodeText('H₂中')).toEqual([{ symbol: false, bytes: [0x48, 0x32, 0x3f], text: 'H₂中' }]);
    expect(pdfFontName({ family: '"Times New Roman", serif', size: 10, bold: true, italic: true })).toBe('Times-BoldItalic');
    expect(pdfFontName({ family: 'Consolas, monospace', size: 10, bold: false, italic: false })).toBe('Courier');
    expect(pdfFontName({ family: 'sans-serif', size: 10, bold: false, italic: false })).toBe('Helvetica');
  });
});

/** Imagem 3 × 2: vermelho, verde, azul / branco, preto, transparente. */
const PIXELS = new Uint8Array([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 255, 255, 255, 255, 0, 0, 0, 255, 0, 0, 0, 0]);

function pngChunks(bytes: Uint8Array): Map<string, Uint8Array[]> {
  const v = new DataView(bytes.buffer, bytes.byteOffset);
  const out = new Map<string, Uint8Array[]>();
  for (let at = 8; at < bytes.length; ) {
    const len = v.getUint32(at);
    const type = String.fromCharCode(...bytes.subarray(at + 4, at + 8));
    const data = bytes.subarray(at + 8, at + 8 + len);
    expect((crc32(bytes.subarray(at + 4, at + 8 + len)) ^ 0xffffffff) >>> 0).toBe(v.getUint32(at + 8 + len));
    out.set(type, [...(out.get(type) ?? []), data]);
    at += 12 + len;
  }
  return out;
}

function unfilter(raw: Uint8Array, stride: number, bpp: number, rows: number): Uint8Array[] {
  const out: Uint8Array[] = [];
  for (let y = 0; y < rows; y++) {
    const type = raw[y * (stride + 1)];
    const line = raw.slice(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let i = 0; i < stride; i++) {
      const left = i >= bpp ? (line[i - bpp] as number) : 0;
      const up = y > 0 ? ((out[y - 1] as Uint8Array)[i] as number) : 0;
      if (type === 1) line[i] = ((line[i] as number) + left) & 0xff;
      if (type === 2) line[i] = ((line[i] as number) + up) & 0xff;
    }
    out.push(line);
  }
  return out;
}

describe('imagens', () => {
  it('PNG RGBA e preto e branco voltam iguais', async () => {
    const png = await encodeImage('png', PIXELS, 3, 2, 'rgba', { dpi: 254 });
    const chunks = pngChunks(png);
    expect(chunks.get('pHYs')?.[0]?.subarray(0, 4)).toEqual(new Uint8Array([0, 0, 0x27, 0x10]));
    const raw = unzlibSync(new Uint8Array((chunks.get('IDAT') ?? []).flatMap((c) => [...c])));
    expect(unfilter(raw, 12, 4, 2).flatMap((r) => [...r])).toEqual([...PIXELS]);
    const mono = pngChunks(await encodeImage('png', PIXELS, 3, 2, 'mono', { dpi: 96 }));
    expect(mono.get('IHDR')?.[0]?.[8]).toBe(1);
    const bits = unzlibSync(new Uint8Array((mono.get('IDAT') ?? []).flatMap((c) => [...c])));
    // Vermelho e azul escuros, verde claro; branco, preto e o transparente (sobre branco).
    expect([...bits]).toEqual([0, 0b01000000, 0, 0b10100000]);
  });

  it('paleta fixa: cores do cubo, cinzas e índice transparente', () => {
    const p = fixedPalette();
    expect(paletteIndex(255, 0, 0)).toBe(180);
    expect([...p.subarray(180 * 3, 181 * 3)]).toEqual([255, 0, 0]);
    expect(paletteIndex(0, 0, 0)).toBe(0);
    expect(paletteIndex(255, 255, 255)).toBe(215);
    const gray = paletteIndex(100, 100, 100);
    expect(Math.abs((p[gray * 3] as number) - 100)).toBeLessThanOrEqual(4);
    expect([...convertRow(PIXELS, 12, 3, 'palette', true)]).toEqual([215, 0, 255]);
    expect([...convertRow(PIXELS, 0, 3, 'gray')]).toEqual([76, 150, 29]);
  });

  it('BMP de baixo para cima, com linhas múltiplas de 4 bytes', async () => {
    const bmp = await encodeImage('bmp', PIXELS, 3, 2, 'rgb', { dpi: 96 });
    const v = new DataView(bmp.buffer);
    expect(String.fromCharCode(bmp[0] as number, bmp[1] as number)).toBe('BM');
    expect(v.getUint32(2, true)).toBe(bmp.length);
    expect(v.getUint16(28, true)).toBe(24);
    const data = v.getUint32(10, true);
    // Primeira linha gravada é a de baixo: branco, preto, branco (o transparente sobre branco).
    expect([...bmp.subarray(data, data + 12)]).toEqual([255, 255, 255, 0, 0, 0, 255, 255, 255, 0, 0, 0]);
    expect([...bmp.subarray(data + 12, data + 21)]).toEqual([0, 0, 255, 0, 255, 0, 255, 0, 0]);
  });

  it('TIFF com faixas comprimidas e diretório válido', async () => {
    const tif = await encodeImage('tiff', PIXELS, 3, 2, 'rgb', { dpi: 300 });
    const v = new DataView(tif.buffer);
    expect(String.fromCharCode(tif[0] as number, tif[1] as number)).toBe('II');
    expect(v.getUint16(2, true)).toBe(42);
    const ifd = v.getUint32(4, true);
    const n = v.getUint16(ifd, true);
    const tags = new Map<number, number>();
    for (let i = 0; i < n; i++) tags.set(v.getUint16(ifd + 2 + i * 12, true), v.getUint32(ifd + 2 + i * 12 + 8, true));
    expect(tags.get(256)).toBe(3);
    expect(tags.get(259) && tags.get(259)! & 0xffff).toBe(8);
    const offset = tags.get(273) as number;
    const length = tags.get(279) as number;
    expect([...unzlibSync(tif.subarray(offset, offset + length))]).toEqual([255, 0, 0, 0, 255, 0, 0, 0, 255, 255, 255, 255, 0, 0, 0, 255, 255, 255]);
  });

  it('GIF: o LZW volta aos mesmos índices', async () => {
    const width = 300;
    const height = 40;
    const rgba = new Uint8Array(width * height * 4);
    for (let i = 0; i < width * height; i++) rgba.set([(i * 7) % 256, (i * 13) % 256, (i >> 3) % 256, 255], i * 4);
    const gif = await encodeImage('gif', rgba, width, height, 'palette', { dpi: 96 });
    expect(String.fromCharCode(...gif.subarray(0, 6))).toBe('GIF89a');
    expect(gif.at(-1)).toBe(0x3b);
    let at = 13 + 768 + 10;
    expect(gif[at++]).toBe(8);
    const data: number[] = [];
    for (let len = gif[at] as number; len; len = gif[at] as number) {
      data.push(...gif.subarray(at + 1, at + 1 + len));
      at += len + 1;
    }
    // Decodificador LZW de referência.
    const out: number[] = [];
    let size = 9;
    let dict: number[][] = [];
    const reset = () => {
      dict = Array.from({ length: 258 }, (_, i) => [i]);
      size = 9;
    };
    reset();
    let bit = 0;
    let prev: number[] | undefined;
    for (;;) {
      let code = 0;
      for (let i = 0; i < size; i++, bit++) code |= (((data[bit >> 3] as number) >> (bit & 7)) & 1) << i;
      if (code === 256) {
        reset();
        prev = undefined;
        continue;
      }
      if (code === 257) break;
      const entry = dict[code] ?? (prev ? [...prev, prev[0] as number] : []);
      out.push(...entry);
      if (prev) dict.push([...prev, entry[0] as number]);
      prev = entry;
      if (dict.length === 1 << size && size < 12) size++;
    }
    const expected: number[] = [];
    for (let y = 0; y < height; y++) expected.push(...convertRow(rgba, y * width * 4, width, 'palette'));
    expect(out).toEqual(expected);
  });
});

describe('página exportada', () => {
  it('grava a página sem seleção e mede a imagem pela resolução', () => {
    const ed = new PageEditor(createPage());
    const ident = nextIdent(ed.state.page.objects, 'O');
    ed.apply('Inserir', (p) => commands.addObject(p, createComponent('Pneu.Supply.AirFilter', { ident, x1: 60, y1: 60 })));
    ed.setSelection([ident]);
    const d = recordPage(ed.state);
    const sheet = ed.state.sheet;
    expect([d.width, d.height]).toEqual([sheet.w, sheet.h]);
    expect(d.ops.length).toBeGreaterThan(3);
    // Nada na cor da seleção.
    expect(d.ops.some((op) => op.kind === 'path' && op.stroke && Math.round(op.stroke.color.b * 255) === 177)).toBe(false);
    expect(rasterSize({ x: 0, y: 0, w: 840, h: 1188 }, 101.6)).toEqual({ width: 840, height: 1188 });
    expect(rasterProblem('jpeg', { width: 20000, height: 100 })).toMatch(/grande demais/);
  });
});

describe('WMF', () => {
  it('cabeçalho posicionável, registros encadeados e tabela de objetos coerente', async () => {
    const { drawingToWmf, dashPolyline, flatten } = await import('../src/index.ts');
    const d = record((g) => {
      g.beginPath();
      g.rect(0, 0, 50, 50);
      g.clip();
      g.fillStyle = '#ff0000';
      g.fillRect(5, 5, 20, 10);
      g.strokeStyle = '#0000ff';
      g.setLineDash([4, 2]);
      g.beginPath();
      g.arc(25, 25, 10, 0, Math.PI);
      g.stroke();
      g.setLineDash([]);
      g.font = 'bold 8px Arial';
      g.fillStyle = '#000';
      g.fillText('Ω 5 V', 10, 40);
    }, 80, 60);
    const wmf = drawingToWmf(d, { widthMm: 20, heightMm: 15 });
    const v = new DataView(wmf.buffer);
    expect(v.getUint32(0, true)).toBe(0x9ac6cdd7);
    let sum = 0;
    for (let i = 0; i < 10; i++) sum ^= v.getUint16(i * 2, true);
    expect(v.getUint16(20, true)).toBe(sum);
    expect(v.getUint16(22 + 4, true)).toBe(0x0300);
    expect(v.getUint32(22 + 6, true) * 2).toBe(wmf.length - 22);
    const slots: boolean[] = [];
    const functions: number[] = [];
    let depth = 0;
    let at = 40;
    for (;;) {
      const size = v.getUint32(at, true);
      const fn = v.getUint16(at + 4, true);
      functions.push(fn);
      if ([0x02fa, 0x02fc, 0x02fb].includes(fn)) {
        const i = slots.indexOf(false) < 0 ? slots.length : slots.indexOf(false);
        slots[i] = true;
      }
      if (fn === 0x012d) expect(slots[v.getUint16(at + 6, true)]).toBe(true);
      if (fn === 0x01f0) {
        const i = v.getUint16(at + 6, true);
        expect(slots[i]).toBe(true);
        slots[i] = false;
      }
      if (fn === 0x001e) depth++;
      if (fn === 0x0127) depth--;
      at += size * 2;
      if (fn === 0) break;
    }
    expect(at).toBe(wmf.length);
    expect(depth).toBe(0);
    expect(slots.every((s) => !s)).toBe(true);
    expect(functions).toContain(0x0416);
    expect(functions).toContain(0x0324);
    expect(functions.filter((f) => f === 0x0325).length).toBeGreaterThan(2);
    expect(functions.filter((f) => f === 0x0a32)).toHaveLength(2);
    expect(flatten([{ op: 'M', x: 0, y: 0 }, { op: 'C', x1: 0, y1: 10, x2: 10, y2: 10, x: 10, y: 0 }, { op: 'Z' }], 10)[0]?.closed).toBe(true);
    expect(dashPolyline([[0, 0], [10, 0]], [3, 2])).toEqual([[[0, 0], [3, 0]], [[5, 0], [8, 0]]]);
  });
});

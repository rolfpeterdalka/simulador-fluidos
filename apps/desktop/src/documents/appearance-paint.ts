/**
 * Opções de desenho que vêm das páginas Aparência, Aparência do projeto e
 * Textos (4.8): estilo e passo da grade, fonte dos símbolos, fontes das
 * identificações, molduras de identificação, numeração das portas a partir
 * de 1 e saltos de linha.
 */
import type { ComponentItem, PaintOptions } from '@sf/editor';
import { gridUnits } from '../settings/appearance.ts';
import type { Settings } from '../settings/settings.ts';

/** Textos de porta: I0, Q0, AI0, AQ0... */
const PORT = /^(I|Q|AI|AQ|AO)(\d+)$/;
const plusOne = (t: string) => t.replace(PORT, (_, p: string, n: string) => `${p}${Number(n) + 1}`);

/** Portas digitais (módulos lógicos, CLP) e do módulo de E/S, cada uma com a sua opção. */
const isIoModule = (classId: string) => classId.startsWith('ET.PLC.GrafcetIO');
const isDigital = (classId: string) => classId.startsWith('Digital.') || (classId.startsWith('ET.PLC.') && !isIoModule(classId));

export type AppearancePaint = Pick<PaintOptions, 'gridStyle' | 'font' | 'connectorFont' | 'linkFont' | 'designationFrames' | 'relabel' | 'lineJumps' | 'contactNumbers'> & { gridStep: number };

let memo: { a: Settings['appearance']; p: Settings['projectAppearance']; t: Settings['texts']; out: AppearancePaint } | undefined;

export function appearancePaint(s: Settings): AppearancePaint {
  const { appearance: a, projectAppearance: p, texts: t } = s;
  if (memo && memo.a === a && memo.p === p && memo.t === t) return memo.out;
  const relabel =
    p.digitalFromOne || p.ioModuleFromOne
      ? (item: ComponentItem) => {
          const id = item.object.objectRef ?? '';
          return (isIoModule(id) ? p.ioModuleFromOne : isDigital(id) && p.digitalFromOne) ? plusOne : undefined;
        }
      : undefined;
  const out: AppearancePaint = {
    gridStep: gridUnits(a),
    gridStyle: a.gridStyle,
    font: `${a.font}, sans-serif`,
    connectorFont: { font: t.connector.font || a.font, height: t.connector.size * 4 },
    linkFont: t.line.font || a.font,
    ...(a.fluidFrame || a.electricFrame ? { designationFrames: { fluid: a.fluidFrame, electric: a.electricFrame } } : {}),
    ...(relabel ? { relabel } : {}),
    ...(p.lineJumps ? { lineJumps: true } : {}),
    ...(a.contactNumbers ? {} : { contactNumbers: false }),
    ...(a.openAsClosed ? { openAsClosed: true } : {}),
  };
  memo = { a, p, t, out };
  return out;
}

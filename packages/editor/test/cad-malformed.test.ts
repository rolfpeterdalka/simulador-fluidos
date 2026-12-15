/** Modelos de relatório, tabela e diagrama funcional gravados com forma errada no arquivo (D169). */
import { describe, expect, it } from 'vitest';
import { FUNCTION_DIAGRAM_KEY, functionDiagramObjects, readFunctionDiagram, readReport, readTable, reportColumnTexts, reportObjects, reportTable, TABLE_KEY, tableObjects } from '../src/index.ts';

const cases = ['{}', '1', 'null', '[]', '{"scope":"page"}', '{"filters":5,"columns":"x","rows":5}', '{"columns":[5,{"fn":"sum"}],"sort":[{"column":99}],"filters":[{}],"grouped":true,"logic":"1 AND (","rows":[{"points":[{}]}],"steps":1e9}'];
const data = (name: string, value: string) => ({ userData: [{ name, value }] }) as never;
const idents = () => {
  let n = 0;
  return () => `o${n++}`;
};

describe('modelo gravado com forma errada', () => {
  for (const raw of cases) {
    it(raw, () => {
      const r = readReport(data('@relatorio', raw));
      if (r) expect(() => reportColumnTexts(r, reportTable(r, reportObjects(r.objects, [], {})))).not.toThrow();
      const t = readTable(data(TABLE_KEY, raw));
      if (t) expect(() => tableObjects(t, { x: 0, y: 0 }, idents())).not.toThrow();
      const f = readFunctionDiagram(data(FUNCTION_DIAGRAM_KEY, raw));
      if (f) {
        expect(f.steps).toBeLessThanOrEqual(60);
        expect(() => functionDiagramObjects(f, idents())).not.toThrow();
      }
    });
  }
});

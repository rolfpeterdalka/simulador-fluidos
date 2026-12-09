/**
 * Gera catalog/classes.json a partir de docs/spec/anexo-a-catalogo-componentes.md.
 * Uso: npm run catalog
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { CatalogFile } from '@sf/catalog/types';
import { parseAnnex } from './parse.ts';
import { addSiValues, type SiReport } from './si.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const sourceName = 'anexo-a-catalogo-componentes.md';
const source = resolve(root, 'docs/spec', sourceName);
const target = resolve(root, 'catalog/classes.json');

const parsed = parseAnnex(readFileSync(source, 'utf8'));
const report: SiReport = { unknownUnits: new Map(), incompatible: [] };
for (const cls of parsed.classes) addSiValues(cls, report);

const file: CatalogFile = {
  format: 1,
  source: sourceName,
  sourceVersion: parsed.sourceVersion,
  enumerations: parsed.enumerations,
  classes: parsed.classes,
};
writeFileSync(target, JSON.stringify(file, null, 1) + '\n', 'utf8');

const ids = new Set(parsed.classes.map((c) => c.id));
console.log(`catalog/classes.json: ${parsed.classes.length} entradas, ${ids.size} classes, ${parsed.enumerations.length} enumerações`);
if (parsed.warnings.length) {
  console.log(`${parsed.warnings.length} avisos de leitura:`);
  for (const w of parsed.warnings) console.log(`  ${w}`);
}
if (report.unknownUnits.size) {
  console.log('unidades sem conversão para SI:');
  for (const [u, n] of report.unknownUnits) console.log(`  ${u} (${n} parâmetros)`);
}
if (report.incompatible.length) {
  console.log(`${report.incompatible.length} parâmetros com unidade de tela e de modelo de grandezas diferentes:`);
  for (const s of report.incompatible) console.log(`  ${s}`);
}

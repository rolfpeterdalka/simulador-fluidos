/**
 * Mostra entradas do catálogo de forma compacta (consulta durante o desenvolvimento).
 * Uso: node tools/extract-catalog/src/show.ts <prefixo ou regex> [--full]
 */
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { CatalogFile } from '@sf/catalog/types';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const file = JSON.parse(readFileSync(resolve(root, 'catalog/classes.json'), 'utf8')) as CatalogFile;
const [pattern = '', flag] = process.argv.slice(2);
const re = new RegExp(pattern);
const full = flag === '--full';

for (const c of file.classes.filter((c) => re.test(c.id))) {
  const variant = c.variant ? ` [variante ${c.variant}]` : '';
  console.log(`${c.id}${variant} — ${c.title}${c.englishName ? ` (${c.englishName})` : ''}`);
  if (!full) continue;
  console.log(`  conectores: ${c.connectors.map((k) => `${k.ident}=${k.label}`).join(' ')}`);
  for (const p of c.parameters) {
    const range = p.min !== undefined || p.max !== undefined ? ` [${p.min ?? ''}..${p.max ?? ''}]` : '';
    const si = p.si?.default !== undefined ? ` → ${p.si.default} SI` : '';
    const flags = [p.simParam && 'sim', p.slider && 'slider', p.externalInput && 'ext', p.editOnly && 'edit'].filter(Boolean).join(',');
    console.log(`  p ${p.ident} (${p.type}) = ${p.default} ${p.unit ?? ''}${range}${si}${flags ? ` {${flags}}` : ''} — ${p.label}`);
  }
  if (c.outputs.length) console.log(`  saídas: ${c.outputs.map((o) => `${o.ident}${o.unit ? ` [${o.unit}]` : ''}`).join(', ')}`);
}

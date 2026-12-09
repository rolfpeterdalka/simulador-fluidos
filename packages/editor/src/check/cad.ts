/**
 * Verificações do CAD elétrico (5.14, D143), no projeto inteiro: nº 2,
 * rótulos de referência cruzada usados por mais de duas referências em par;
 * nº 14, 15 e 17, réguas de bornes; nº 16, fios dos cabos.
 */
import { referenceEntries } from '../cad/references.ts';
import { cableEntries, cableIssues } from '../cad/cables.ts';
import { stripIssues, terminalEntries } from '../cad/strips.ts';
import type { Check, CheckMessage } from './types.ts';

export const crossRefChecks: Check = ({ page, project }) => {
  const sources = project?.sources ?? [{ fileId: page.fileId, page }];
  const index = project?.index ?? 0;
  const by = new Map<string, { page: number; ident: string }[]>();
  for (const e of referenceEntries(sources)) {
    if (e.kind !== 'crossref' || e.target || !e.label) continue;
    by.set(e.label, [...(by.get(e.label) ?? []), e]);
  }
  const out: CheckMessage[] = [];
  for (const [label, list] of by) {
    if (list.length <= 2) continue;
    const here = list.filter((e) => e.page === index).map((e) => e.ident);
    if (here.length) out.push({ code: 'duplicate-label', text: `O rótulo de referência cruzada ${label} aparece ${list.length} vezes no projeto (um par tem duas).`, objects: here });
  }
  return out;
};

export const stripChecks: Check = ({ page, project }) => {
  const sources = project?.sources ?? [{ fileId: page.fileId, page }];
  const index = project?.index ?? 0;
  const out: CheckMessage[] = [];
  for (const issue of stripIssues(terminalEntries(sources), project?.strips ?? [])) {
    const here = issue.entries.filter((e) => e.page === index).map((e) => e.ident);
    if (here.length) out.push({ code: issue.code, text: issue.text, objects: here });
  }
  return out;
};

export const cableChecks: Check = ({ page, scene, project }) => {
  const sources = (project?.sources ?? [{ fileId: page.fileId, page }]).map((s, i) => (i === (project?.index ?? 0) ? { ...s, scene } : s));
  const index = project?.index ?? 0;
  const out: CheckMessage[] = [];
  for (const issue of cableIssues(cableEntries(sources), project?.cables ?? [])) {
    const here = issue.entries.filter((e) => e.page === index).map((e) => e.ident);
    if (here.length) out.push({ code: 'unassigned-wire', text: issue.text, objects: here });
  }
  return out;
};

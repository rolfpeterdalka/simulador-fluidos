/**
 * Leitura do Anexo A (Markdown) para a estrutura de catalog/classes.json.
 *
 * Cada tipo de linha tem a sua função de leitura; para aceitar um formato novo
 * de linha basta acrescentar um caso em `readListLine`.
 */
import type {
  ClassInfo,
  Domain,
  EnumerationInfo,
  FailureParameterInfo,
  OutputInfo,
  ParameterInfo,
  SoundInfo,
} from '@sf/catalog/types';

export interface ParsedAnnex {
  sourceVersion: string;
  enumerations: EnumerationInfo[];
  classes: ClassInfo[];
  warnings: string[];
}

const DOMAIN_NAMES: Record<string, Domain> = {
  'pneumático': 'pneumatic',
  'hidráulico': 'hydraulic',
  'elétrico': 'electric',
  'digital': 'digital',
  'mecânico': 'mechanical',
  'rotacional': 'mechanical',
  'translacional': 'mechanical',
  'grafcet': 'grafcet',
};

/** Normaliza um nome de domínio do Anexo A. Desconhecidos viram 'other'. */
export function normalizeDomain(raw: string): Domain {
  return DOMAIN_NAMES[raw.trim().toLowerCase()] ?? 'other';
}

export function parseAnnex(text: string): ParsedAnnex {
  const lines = text.split(/\r?\n/);
  const warnings: string[] = [];
  const enumerations: EnumerationInfo[] = [];
  const classes: ClassInfo[] = [];
  const variants = new Map<string, number>();
  let sourceVersion = '';
  let section: 'none' | 'enums' | 'classes' = 'none';
  let group = '';
  let current: ClassInfo | null = null;

  const finish = () => {
    if (current) classes.push(current);
    current = null;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    const where = `linha ${i + 1}`;

    if (!sourceVersion) {
      const v = /^Versão ([\d.]+)/.exec(line);
      if (v) sourceVersion = v[1] ?? '';
    }

    if (line.startsWith('## ')) {
      finish();
      if (line.startsWith('## Enumerações')) {
        section = 'enums';
        continue;
      }
      const g = /^## Grupo de classes `([^`]+)`/.exec(line);
      section = g ? 'classes' : 'none';
      group = g?.[1] ?? '';
      continue;
    }

    if (section === 'enums') {
      if (line.startsWith('- `')) enumerations.push(readEnumeration(line, where, warnings));
      continue;
    }
    if (section !== 'classes') continue;

    if (line.startsWith('### ')) {
      finish();
      const c = readClassHeader(line, group, where, warnings);
      if (c) {
        const n = variants.get(c.id) ?? 0;
        c.variant = n;
        variants.set(c.id, n + 1);
      }
      current = c;
      continue;
    }
    const cls: ClassInfo | null = current;
    if (!cls) continue;

    if (line.startsWith('|')) {
      readTableLine(line, cls, where, warnings);
      continue;
    }
    if (line.startsWith('- ')) {
      readListLine(line.slice(2).trim(), cls, where, warnings);
      continue;
    }
    const t = line.trim();
    if (t === '' || t === '---') continue;
    cls.notes.push(t);
    warnings.push(`${where}: linha não reconhecida em ${cls.id}: ${t}`);
  }
  finish();
  return { sourceVersion, enumerations, classes, warnings };
}

function stripDot(s: string): string {
  return s.endsWith('.') ? s.slice(0, -1) : s;
}

function unquote(s: string): string {
  const m = /^`(.*)`$/.exec(s.trim());
  return m ? (m[1] ?? '') : s.trim();
}

function readEnumeration(line: string, where: string, warnings: string[]): EnumerationInfo {
  const m = /^- `([^`]+)`: (.*)$/.exec(line);
  if (!m) {
    warnings.push(`${where}: enumeração ilegível: ${line}`);
    return { name: line, members: [], raw: line };
  }
  const name = m[1] ?? '';
  const raw = stripDot(m[2] ?? '');
  const members = raw.split('; ').flatMap((part) => {
    const kv = /^(.+?) = (.+)$/.exec(part.trim());
    return kv ? [{ name: kv[1] ?? '', value: kv[2] ?? '' }] : [];
  });
  return { name, members, raw };
}

function readClassHeader(
  line: string,
  group: string,
  where: string,
  warnings: string[],
): ClassInfo | null {
  const m = /^### (.*?)\s*`([^`]+)`\s*$/.exec(line);
  if (!m) {
    warnings.push(`${where}: título de classe ilegível: ${line}`);
    return null;
  }
  const id = m[2] ?? '';
  return {
    id,
    group,
    title: (m[1] ?? '').trim(),
    domains: [],
    domainsRaw: [],
    profiles: [],
    symbols: [],
    connectors: [],
    parameters: [],
    outputs: [],
    failureModes: [],
    failureParameters: [],
    sounds: [],
    notes: [],
    variant: 0,
    // Nem toda entrada mascarada traz a nota; o "…" no id basta (regra 4 de 0.2).
    ...(id.includes('…') ? { maskedId: true } : {}),
  };
}

function readListLine(body: string, cls: ClassInfo, where: string, warnings: string[]): void {
  if (body.startsWith('nome em inglês:') || body.startsWith('domínios:')) {
    readMetaLine(body, cls, where, warnings);
  } else if (body.startsWith('Símbolos da biblioteca:')) {
    readSymbols(body.slice('Símbolos da biblioteca:'.length), cls, where, warnings);
  } else if (body.startsWith('Conectores:')) {
    for (const m of body.matchAll(/`([^`]+)` \(rótulo ([^)]+)\)/g)) {
      cls.connectors.push({ ident: m[1] ?? '', label: m[2] ?? '' });
    }
  } else if (body.startsWith('Saídas:')) {
    readOutputs(stripDot(body.slice('Saídas:'.length).trim()), cls, where, warnings);
  } else if (body.startsWith('Modelos de falha')) {
    readFailureModes(body, cls, where, warnings);
  } else if (body.startsWith('Parâmetros de falha:')) {
    readFailureParameters(stripDot(body.slice('Parâmetros de falha:'.length).trim()), cls, where, warnings);
  } else if (body.startsWith('Som ao mudar') || body.startsWith('Sons')) {
    readSound(body, cls, where, warnings);
  } else if (body.startsWith('O identificador completo da classe')) {
    // Identificador mascarado (regra 4 de 0.2): o leitor reconhece a classe pelas partes visíveis.
    cls.maskedId = true;
  } else {
    cls.notes.push(body);
    warnings.push(`${where}: item não reconhecido em ${cls.id}: ${body}`);
  }
}

function readMetaLine(body: string, cls: ClassInfo, where: string, warnings: string[]): void {
  for (const part of stripDot(body).split('; ')) {
    if (part.startsWith('nome em inglês: ')) {
      cls.englishName = part.slice('nome em inglês: '.length).trim();
    } else if (part.startsWith('domínios: ')) {
      const raw = part
        .slice('domínios: '.length)
        .split(/, | e /)
        .map((s) => s.trim())
        .filter(Boolean);
      cls.domainsRaw = raw;
      cls.domains = [...new Set(raw.map(normalizeDomain))];
      if (cls.domains.includes('other')) {
        warnings.push(`${where}: domínio desconhecido em ${cls.id}: ${raw.join(', ')}`);
      }
    } else if (part.startsWith('disponível no perfil de ')) {
      cls.profiles.push(part.slice('disponível no perfil de '.length).trim());
    } else {
      cls.notes.push(part);
      warnings.push(`${where}: metadado não reconhecido em ${cls.id}: ${part}`);
    }
  }
}

function readSymbols(text: string, cls: ClassInfo, where: string, warnings: string[]): void {
  for (const part of stripDot(text.trim()).split('; ')) {
    const p = part.trim();
    const open = openingParenOfLast(p);
    if (open < 0) {
      warnings.push(`${where}: símbolo sem pasta em ${cls.id}: ${p}`);
      cls.symbols.push({ name: p, folder: '' });
      continue;
    }
    cls.symbols.push({ name: p.slice(0, open).trim(), folder: p.slice(open + 1, -1).trim() });
  }
}

/** Posição do "(" que fecha com o ")" final do texto (parênteses aninhados), ou -1. */
function openingParenOfLast(s: string): number {
  if (!s.endsWith(')')) return -1;
  let depth = 0;
  for (let i = s.length - 1; i >= 0; i--) {
    if (s[i] === ')') depth++;
    else if (s[i] === '(' && --depth === 0) return i;
  }
  return -1;
}

const NOTE_FLAGS: Record<string, keyof Pick<ParameterInfo, 'simParam' | 'slider' | 'externalInput' | 'advanced' | 'editOnly'>> = {
  'parâmetro de simulação': 'simParam',
  'controle deslizante em simulação': 'slider',
  'entrada externa': 'externalInput',
  'avançado': 'advanced',
  'só edição': 'editOnly',
};

function readTableLine(line: string, cls: ClassInfo, where: string, warnings: string[]): void {
  if (line.startsWith('| Ident |') || line.startsWith('|---')) return;
  const cells = line.split('|').slice(1, -1).map((c) => c.trim());
  if (cells.length !== 8) {
    warnings.push(`${where}: linha de tabela com ${cells.length} colunas em ${cls.id}: ${line}`);
    return;
  }
  const [ident, label, type, units, def, min, max, notes] = cells as [
    string, string, string, string, string, string, string, string,
  ];
  const p: ParameterInfo = {
    ident: unquote(ident),
    label,
    type,
    default: def,
    simParam: false,
    slider: false,
    externalInput: false,
    advanced: false,
    editOnly: false,
    otherNotes: [],
  };
  if (units) {
    const sep = units.indexOf(' / ');
    if (sep >= 0) {
      p.unit = units.slice(0, sep).trim() || undefined;
      p.modelUnit = units.slice(sep + 3).trim() || undefined;
    } else {
      // Sem " / ": a mesma unidade na tela e no modelo (ex.: "%", "deg").
      p.unit = units;
      p.modelUnit = units;
    }
  }
  if (min) p.min = min;
  if (max) p.max = max;
  for (const note of notes ? notes.split('; ') : []) {
    const n = note.trim();
    const flag = NOTE_FLAGS[n];
    if (flag) {
      p[flag] = true;
      continue;
    }
    const v = /^variável `([^`]+)`$/.exec(n);
    if (v) p.varName = v[1];
    else p.otherNotes.push(n);
  }
  cls.parameters.push(p);
}

/** Lê "`ident` Rótulo [unidade] (diagrama N)" com todas as partes opcionais menos o ident. */
function readLabelledItem(item: string): { ident: string; label: string; unit?: string; diagram?: number } | null {
  const m = /^`([^`]+)`(.*)$/.exec(item.trim());
  if (!m) return null;
  let rest = (m[2] ?? '').trim();
  let diagram: number | undefined;
  const d = /\(diagrama (\d+)\)$/.exec(rest);
  if (d) {
    diagram = Number(d[1]);
    rest = rest.slice(0, d.index).trim();
  }
  let unit: string | undefined;
  const u = /\[([^\]]*)\]$/.exec(rest);
  if (u) {
    unit = u[1] || undefined;
    rest = rest.slice(0, u.index).trim();
  }
  const label = rest.replace(/^\*\s*/, '').replace(/\s*\*$/, '').trim();
  const out: { ident: string; label: string; unit?: string; diagram?: number } = { ident: m[1] ?? '', label };
  if (unit !== undefined) out.unit = unit;
  if (diagram !== undefined) out.diagram = diagram;
  return out;
}

function readOutputs(text: string, cls: ClassInfo, where: string, warnings: string[]): void {
  for (const item of text.split('; ')) {
    const o = readLabelledItem(item);
    if (!o) {
      warnings.push(`${where}: saída ilegível em ${cls.id}: ${item}`);
      continue;
    }
    const out: OutputInfo = { ident: o.ident, label: o.label };
    if (o.unit !== undefined) out.unit = o.unit;
    if (o.diagram !== undefined) out.diagram = o.diagram;
    cls.outputs.push(out);
  }
}

function readFailureModes(body: string, cls: ClassInfo, where: string, warnings: string[]): void {
  const colon = body.indexOf('): ');
  const text = stripDot(colon >= 0 ? body.slice(colon + 3) : body);
  for (const part of text.split('; ')) {
    const m = /^(\d+) = (.*)$/.exec(part.trim());
    if (m) cls.failureModes.push({ index: Number(m[1]), label: (m[2] ?? '').trim() });
    else warnings.push(`${where}: modelo de falha ilegível em ${cls.id}: ${part}`);
  }
}

function readFailureParameters(text: string, cls: ClassInfo, where: string, warnings: string[]): void {
  for (const item of text.split('; ')) {
    // O último "padrão" separa o valor: o rótulo pode terminar em "padrão" ("Vazão nominal padrão [l/min] padrão 10").
    const m = /^(.*)\s+padrão\s+(.+?)(?:,\s*faixa\s+(\S+)\s+a\s+(\S+))?$/.exec(item.trim());
    const head = m ? readLabelledItem(m[1] ?? '') : null;
    if (!m || !head) {
      warnings.push(`${where}: parâmetro de falha ilegível em ${cls.id}: ${item}`);
      continue;
    }
    const fp: FailureParameterInfo = { ident: head.ident, label: head.label, default: m[2] ?? '' };
    if (head.unit !== undefined) fp.unit = head.unit;
    if (m[3] !== undefined) fp.min = m[3];
    if (m[4] !== undefined) fp.max = m[4];
    cls.failureParameters.push(fp);
  }
}

function readSound(body: string, cls: ClassInfo, where: string, warnings: string[]): void {
  const s = stripDot(body);
  let sound: SoundInfo | null = null;
  const byVar = /^Som ao mudar `([^`]+)`: (.*)$/.exec(s);
  const byRule = /^Sons \(disparados pelas regras de animação da classe\): (.*)$/.exec(s);
  if (byVar) sound = { trigger: byVar[1] ?? '', files: (byVar[2] ?? '').split(', ').map((f) => f.trim()) };
  else if (byRule) sound = { trigger: 'animation', files: (byRule[1] ?? '').split(', ').map((f) => f.trim()) };
  if (sound) cls.sounds.push(sound);
  else {
    cls.notes.push(body);
    warnings.push(`${where}: som ilegível em ${cls.id}: ${body}`);
  }
}

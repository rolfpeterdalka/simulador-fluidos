/**
 * Falhas de uma simulação (11.3): a configuração escolhida ao iniciar, os
 * defeitos que entraram no núcleo, os reparos e as marcas de resultado. O
 * reparo certo volta `error_mode` a 0 no componente do núcleo, que funciona
 * de novo na hora; o modo de reparo se desliga após cada tentativa. Redefinir
 * mantém os reparos, como os outros parâmetros mexidos (8.1). O registro
 * (OPCIONAL, para o professor) guarda cada tentativa, com o instante desde
 * o início da simulação (relógio de parede), e o tempo até o reparo completo.
 */
import { getClass } from '@sf/catalog';
import { FAULT_LINE_CLASS, faultKey, type Translation } from '@sf/circuit';
import { type FailureConfiguration, findObject, repairModeOf, RESULT_NEVER, resultSeconds } from '@sf/document';
import type { PageEditor, Point } from '@sf/editor';
import { Store } from '../app/store.ts';

export interface ActiveFault {
  page: number;
  /** Ident na configuração: componente, ligação ou linha com modelo. */
  ident: string;
  failureCase: number;
  /** Componente do núcleo. */
  core: string;
  repaired: boolean;
}

export interface RepairMark {
  page: number;
  /** Ponto da página da tentativa. */
  at: Point;
  ok: boolean;
  /** Fim da exibição (ms, `performance.now`); ausente, permanente. */
  until?: number;
}

/** Uma tentativa de reparo (11.3, registro). */
export interface RepairAttempt {
  page: number;
  /** Objeto clicado. */
  ident: string;
  /** Modelo de falha escolhido (reparo da falha específica). */
  guess?: number;
  ok: boolean;
  /** Segundos desde o início da simulação. */
  after: number;
}

export interface FaultState {
  faults: readonly ActiveFault[];
  marks: readonly RepairMark[];
  /** Modo de reparo: o próximo clique na página é uma tentativa. */
  armed: boolean;
  /** Tentativas, na ordem (registro, 11.3). */
  attempts?: readonly RepairAttempt[];
  /** Segundos do início até o reparo do último defeito. */
  completed?: number;
}

/** Objeto clicado no modo de reparo: os idents que a configuração pode usar e a classe dos modelos de falha. */
export interface RepairTarget {
  idents: readonly string[];
  classId: string;
}

export class FaultTracker {
  readonly state: Store<FaultState>;
  /** Configuração de cada página da simulação. */
  readonly configs: readonly (FailureConfiguration | undefined)[];
  readonly #repair: (core: string) => void;
  readonly #clock: () => number;
  readonly #start: number;

  /** `repair`: manda `error_mode` 0 ao componente do núcleo; `clock`: relógio de parede (ms). */
  constructor(configs: readonly (FailureConfiguration | undefined)[], translation: Translation, repair: (core: string) => void, clock: () => number = () => performance.now()) {
    this.configs = configs;
    this.#repair = repair;
    this.#clock = clock;
    this.#start = clock();
    const faults: ActiveFault[] = [];
    configs.forEach((c, page) => {
      for (const f of c?.components ?? []) {
        const core = translation.faulty.get(faultKey(page, f.ident));
        if (core) faults.push({ page, ident: f.ident, failureCase: f.failureCase, core, repaired: false });
      }
    });
    this.state = new Store<FaultState>({ faults, marks: [], armed: false });
  }

  /** Algum defeito da página ainda sem reparo (cor da faixa, 11.3). */
  defective(page: number): boolean {
    return this.state.state.faults.some((f) => f.page === page && !f.repaired);
  }

  /** A configuração da página permite reparo. */
  canRepair(page: number): boolean {
    const c = this.configs[page];
    return !!c && repairModeOf(c) !== 'none';
  }

  /** Pede a falha suspeita antes de reparar (reparo da falha específica). */
  asksFailure(page: number): boolean {
    const c = this.configs[page];
    return !!c && repairModeOf(c) === 'specific-failure';
  }

  arm(on: boolean): void {
    if (this.state.state.armed !== on) this.state.update({ armed: on });
  }

  /**
   * Tentativa de reparo (11.3) no objeto `idents`, clicado em `at`; `guess` é
   * o modelo de falha escolhido. Devolve se acertou.
   */
  attempt(page: number, idents: readonly string[], at: Point, guess?: number): boolean {
    const config = this.configs[page];
    const { faults, marks } = this.state.state;
    const fault = faults.find((f) => f.page === page && !f.repaired && idents.includes(f.ident));
    const ok = !!config && !!fault && (repairModeOf(config) === 'replace-component' || guess === fault.failureCase);
    if (ok && fault) this.#repair(fault.core);
    const seconds = config ? resultSeconds(config) : RESULT_NEVER;
    const mark: RepairMark | undefined = seconds === RESULT_NEVER ? undefined : { page, at, ok, ...(seconds > 0 ? { until: performance.now() + seconds * 1000 } : {}) };
    const after = (this.#clock() - this.#start) / 1000;
    const next = ok ? faults.map((f) => (f === fault ? { ...f, repaired: true } : f)) : faults;
    const attempt: RepairAttempt = { page, ident: idents[0] ?? '', ...(guess !== undefined ? { guess } : {}), ok, after };
    const done = this.state.state.completed ?? (ok && next.every((f) => f.repaired) ? after : undefined);
    this.state.set({
      faults: next,
      marks: mark ? [...marks, mark] : marks,
      armed: false,
      attempts: [...(this.state.state.attempts ?? []), attempt],
      ...(done !== undefined ? { completed: done } : {}),
    });
    return ok;
  }

  /** Tira as marcas vencidas; devolve em quantos ms vence a próxima. */
  prune(now = performance.now()): number | undefined {
    const marks = this.state.state.marks;
    const kept = marks.filter((m) => m.until === undefined || m.until > now);
    if (kept.length !== marks.length) this.state.update({ marks: kept });
    const next = Math.min(...kept.map((m) => m.until ?? Number.POSITIVE_INFINITY));
    return Number.isFinite(next) ? next - now : undefined;
  }
}

/** Tempo do registro: "m:ss". */
export function clockText(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Resumo da faixa: tentativas e, completo, o tempo até o reparo. */
export function repairSummary(s: FaultState): string | undefined {
  const n = s.attempts?.length ?? 0;
  if (s.completed !== undefined) return `Reparo completo em ${clockText(s.completed)}, ${n} ${n === 1 ? 'tentativa' : 'tentativas'}`;
  return n ? `${n} ${n === 1 ? 'tentativa' : 'tentativas'}` : undefined;
}

/**
 * Registro do reparo (11.3, OPCIONAL) em texto, para o professor: a
 * configuração de cada página, cada tentativa com o instante e o resultado,
 * e o tempo até o reparo completo.
 */
export function repairLog(t: Pick<FaultTracker, 'configs'>, s: FaultState, pageName: (page: number) => string, failureName: (page: number, ident: string, index: number) => string | undefined): string {
  const lines: string[] = [];
  t.configs.forEach((c, page) => {
    if (c) lines.push(`${pageName(page)}: configuração "${c.title}", ${s.faults.filter((f) => f.page === page).length} defeito(s).`);
  });
  const attempts = s.attempts ?? [];
  if (!attempts.length) lines.push('Nenhuma tentativa de reparo.');
  attempts.forEach((a, i) => {
    const guess = a.guess !== undefined ? failureName(a.page, a.ident, a.guess) : undefined;
    const where = t.configs.filter(Boolean).length > 1 ? ` (${pageName(a.page)})` : '';
    lines.push(`${i + 1}. ${clockText(a.after)}: ${a.ident}${where}${guess ? `, falha "${guess}"` : ''}: ${a.ok ? 'certo' : 'errado'}`);
  });
  const ok = attempts.filter((a) => a.ok).length;
  if (s.completed !== undefined) lines.push(`Reparo completo em ${clockText(s.completed)}, com ${attempts.length} tentativa(s), ${ok} certa(s).`);
  else if (s.faults.length) lines.push(`Ainda com ${s.faults.filter((f) => !f.repaired).length} defeito(s) sem reparo.`);
  return lines.join('\n');
}

/** Modelos de falha que se podem escolher para a classe (sem o "livre de falhas"). */
export function failureChoices(classId: string): { index: number; label: string }[] {
  return (getClass(classId)?.failureModes ?? []).filter((m) => m.index > 0);
}

/**
 * Objeto sob o ponto da janela no modo de reparo: componente simulado ou
 * linha (11.3), desde que a classe tenha modelos de falha. A linha ideal usa
 * a classe do domínio dela; a com modelo, a do modelo.
 */
export function repairTarget(editor: PageEditor, screen: Point): RepairTarget | undefined {
  const ident = editor.componentAt(screen);
  const item = ident ? editor.itemOf(ident) : undefined;
  if (item?.kind === 'component' && !item.graphic && item.object.objectRef) {
    const classId = item.object.objectRef;
    return failureChoices(classId).length ? { idents: [item.ident], classId } : undefined;
  }
  const line = editor.lineUnder(screen);
  const li = line ? editor.lineItem(line) : undefined;
  if (!li) return undefined;
  const ref = li.object.lineRef;
  const model = ref ? findObject(editor.state.page.objects, ref) : undefined;
  const classId = model?.kind === 'line' && model.objectRef ? model.objectRef : FAULT_LINE_CLASS[li.type ?? ''];
  if (!classId || !failureChoices(classId).length) return undefined;
  return { idents: ref ? [li.ident, ref] : [li.ident], classId };
}

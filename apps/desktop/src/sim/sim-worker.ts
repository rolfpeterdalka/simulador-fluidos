/**
 * Web Worker de uma simulação: o laço de 8.4. Cada simulação (uma página
 * avulsa ou um projeto) tem o seu, e duas podem rodar ao mesmo tempo (8.1).
 * A interface só manda comandos; o worker avança o núcleo acompanhando o
 * relógio de parede dividido pelo fator de câmera lenta (8.3) e publica um
 * quadro por volta do laço, no ritmo da tela. Com GRAFCET (12.6), o núcleo
 * para em cada mudança de estado, temporizador e intervalo de saída que o
 * GRAFCET pede, e o GRAFCET avalia o instante (`GrafcetRunner`, um por
 * página com GRAFCET, avaliados um depois do outro). Sincronizar com a tela
 * (8.3, Modelo proposto D110): ligada, com mais de 0,1 s de atraso o relógio
 * é reancorado (a simulação fica mais lenta que o alvo); desligada, o laço
 * não espera o próximo quadro enquanto estiver atrasado e tenta alcançar o
 * relógio, mostrando o estado mais recente.
 */
import { type CircuitDesc, loadCore, type Simulation, SimulationError } from '@sf/sim';
import { GrafcetRunner, type GrafcetOutcome } from './grafcet-runner.ts';
import type { FromSimWorker, GrafcetSpec, SampleBlock, StartMode, ToSimWorker } from './sim-protocol.ts';

type Mode = 'paused' | 'running' | 'untilChange' | 'forward';

/** Tempo simulado máximo por chamada ao núcleo, para medir o trabalho da volta. */
const CHUNK = 0.02;
/** Trabalho máximo por volta (ms): o resto fica para a próxima, e a simulação atrasa (8.3). */
const BUDGET_MS = 40;
/** Intervalo entre voltas, um quadro de tela (ms). */
const FRAME_MS = 16;
/** Atraso a partir do qual a simulação desiste de alcançar o relógio (s). */
const MAX_LAG = 0.1;
/** Janela da média móvel da porcentagem do tempo real (ms). */
const METER_MS = 1000;

let sim: Simulation | undefined;
let grafcets: { spec: GrafcetSpec; runner: GrafcetRunner }[] = [];
let sync = true;
let mode: Mode = 'paused';
let factor = 1;
/** Instante simulado e de parede em que o ritmo foi ancorado. */
let anchor = { sim: 0, real: 0 };
let timer: ReturnType<typeof setTimeout> | undefined;
let meter: { real: number; sim: number }[] = [];
/** Próxima amostra do registro a enviar, e se o registro recomeçou (Redefinir, Retroceder). */
let sampleFrom = 0;
let restart = false;
/** O mesmo para a sonda rápida dos osciloscópios (9.4). */
let probeFrom = 0;
let probeRestart = false;

const post = (m: FromSimWorker, transfer: Transferable[] = []) => self.postMessage(m, { transfer });

function reanchor(): void {
  if (sim) anchor = { sim: sim.time, real: performance.now() };
  meter = [];
}

function realtime(): number | undefined {
  if (!sim || mode === 'paused' || mode === 'forward') return undefined;
  const now = performance.now();
  meter.push({ real: now, sim: sim.time });
  while (meter.length > 2 && now - (meter[0] as { real: number }).real > METER_MS) meter.shift();
  const first = meter[0] as { real: number; sim: number };
  const dt = (now - first.real) / 1000;
  return dt > 0.2 ? (100 * factor * (sim.time - first.sim)) / dt : undefined;
}

/** Amostras gravadas desde o último quadro (9.3); nada sem saídas observadas. */
function newSamples(s: Simulation): SampleBlock | undefined {
  const total = s.sampleTotal;
  if (s.sampleWidth <= 1 || (total <= sampleFrom && !restart)) return undefined;
  const block = s.readSamples(sampleFrom, total - sampleFrom);
  sampleFrom = block.first + block.count;
  const out: SampleBlock = { data: block.data, count: block.count, width: block.width, ...(restart ? { restart: true } : {}) };
  restart = false;
  return out;
}

/** Linhas novas da sonda rápida (9.4); nada sem osciloscópios ou com ela desligada. */
function newProbe(s: Simulation): SampleBlock | undefined {
  const total = s.probeTotal;
  if (s.probeWidth <= 1 || (total <= probeFrom && !probeRestart)) return undefined;
  const block = s.readProbe(probeFrom, total - probeFrom);
  probeFrom = block.first + block.count;
  const out: SampleBlock = { data: block.data, count: block.count, width: block.width, ...(probeRestart ? { restart: true } : {}) };
  probeRestart = false;
  return out;
}

/** O núcleo voltou ao estado inicial: o registro e a sonda recomeçam na amostra de t = 0. */
function restartLog(s: Simulation): void {
  restart = true;
  sampleFrom = Math.max(0, s.sampleTotal - 1);
  probeRestart = true;
  probeFrom = Math.max(0, s.probeTotal - 1);
}

function publish(): void {
  if (!sim) return;
  const frame = sim.frame();
  const r = realtime();
  const samples = newSamples(sim);
  const probe = newProbe(sim);
  const g = grafcets.length ? grafcets.map((x) => x.runner.frame()) : undefined;
  post({ type: 'frame', frame, running: mode !== 'paused', ...(r !== undefined ? { realtime: r } : {}), ...(samples ? { samples } : {}), ...(probe ? { probe } : {}), ...(g ? { grafcet: g } : {}) }, [
    frame.buffer,
    ...(samples ? [samples.data.buffer] : []),
    ...(probe ? [probe.data.buffer] : []),
  ]);
  const list = sim.takeWarnings();
  if (list.length) post({ type: 'warnings', list });
}

/** Atrasado e sem sincronizar com a tela: a próxima volta vem logo. */
let behind = false;

function schedule(): void {
  if (timer === undefined && mode !== 'paused') timer = setTimeout(tick, behind && !sync ? 0 : FRAME_MS);
}

function setMode(next: Mode): void {
  mode = next;
  reanchor();
  if (mode === 'paused' && timer !== undefined) {
    clearTimeout(timer);
    timer = undefined;
  }
  schedule();
}

/** Avisos e falhas de monitoramento do GRAFCET de uma página; a falha pausa se a opção pedir (12.8). Devolve se pausou. */
function report(spec: GrafcetSpec, o: GrafcetOutcome): boolean {
  if (o.warnings.length) post({ type: 'warnings', list: o.warnings });
  if (!o.failed.length) return false;
  post({ type: 'grafcetFailed', page: spec.page, actions: o.failed });
  if (!(spec.pauseOnFailure || o.failed.some((id) => spec.pauseOn.includes(id)))) return false;
  setMode('paused');
  return true;
}

/** Todos os GRAFCET no instante atual (`start`: situação inicial); devolve se algum mudou e se algum pausou. */
function settleAll(s: Simulation, start: boolean): { changed: boolean; paused: boolean } {
  let changed = false;
  let paused = false;
  for (const { spec, runner } of grafcets) {
    const o = start ? runner.start(s) : runner.settle(s);
    changed ||= o.changed;
    paused = report(spec, o) || paused;
  }
  return { changed, paused };
}

/**
 * Avança até `limit`; com GRAFCET, no máximo até o próximo instante dele, parando
 * nas mudanças de estado para avaliá-lo. Devolve se parou numa mudança de estado
 * pedida (`stopOnChange`).
 */
function advance(s: Simulation, limit: number, stopOnChange: boolean): boolean {
  if (!grafcets.length) return s.advance(limit, stopOnChange) === 'stateChanged';
  const next = Math.min(limit, ...grafcets.map((g) => g.runner.next(s.time)));
  const r = s.advance(next, true);
  const o = settleAll(s, false);
  return stopOnChange && (r === 'stateChanged' || o.changed);
}

/** Uma volta do laço: avança até o alvo do relógio (ou o que couber no orçamento) e publica. */
function tick(): void {
  timer = undefined;
  behind = false;
  if (!sim || mode === 'paused') return;
  const start = performance.now();
  try {
    if (mode === 'forward') {
      while (performance.now() - start < BUDGET_MS) {
        if (advance(sim, sim.time + CHUNK, true)) {
          mode = 'paused';
          break;
        }
        if ((mode as Mode) === 'paused') break;
      }
    } else {
      const target = anchor.sim + (start - anchor.real) / 1000 / factor;
      while (sim.time < target - 1e-12) {
        if (advance(sim, Math.min(target, sim.time + CHUNK), mode === 'untilChange')) {
          mode = 'paused';
          break;
        }
        if ((mode as Mode) === 'paused' || performance.now() - start > BUDGET_MS) break;
      }
      behind = mode !== 'paused' && target - sim.time > 1e-9;
      // Sincronizada com a tela, a simulação fica mais lenta que o alvo em vez de correr atrás dele.
      if (sync && mode !== 'paused' && target - sim.time > MAX_LAG) anchor = { sim: sim.time, real: performance.now() };
    }
  } catch (err) {
    mode = 'paused';
    post({ type: 'error', message: err instanceof Error ? err.message : String(err) });
  }
  publish();
  schedule();
}

/** Executa um comando que mexe no núcleo; erro numérico pausa e avisa (8.8). */
function guarded(f: () => void): void {
  try {
    f();
  } catch (err) {
    setMode('paused');
    post({ type: 'error', message: err instanceof Error ? err.message : String(err) });
  }
  publish();
}

async function create(wasmUrl: string, desc: CircuitDesc, start: StartMode, specs: readonly GrafcetSpec[] = []): Promise<void> {
  try {
    post({ type: 'progress', stage: 'loading' });
    const core = await loadCore(await (await fetch(wasmUrl)).arrayBuffer());
    post({ type: 'progress', stage: 'assembling' });
    // A mensagem sai antes da montagem, que ocupa o worker.
    await new Promise((resolve) => setTimeout(resolve, 0));
    const s = core.create(desc);
    sim = s;
    grafcets = specs.map((spec) => ({ spec, runner: new GrafcetRunner(spec, s) }));
  } catch (err) {
    post({ type: 'failed', message: err instanceof SimulationError || err instanceof Error ? err.message : String(err) });
    self.close();
    return;
  }
  post({ type: 'progress', stage: 'initial' });
  post({ type: 'created', report: sim.report });
  // Falha de monitoramento já na situação inicial: a partida fica pausada (12.8).
  let failed = false;
  if (grafcets.length) {
    const s = sim;
    guarded(() => {
      failed = settleAll(s, true).paused;
    });
  }
  if (start === 'step' && !failed) guarded(() => sim?.singleStep());
  else {
    setMode(start === 'run' && !failed ? 'running' : 'paused');
    publish();
  }
}

self.onmessage = (e: MessageEvent<ToSimWorker>) => {
  const m = e.data;
  switch (m.type) {
    case 'create':
      factor = m.slowMotion;
      sync = m.sync;
      void create(m.wasmUrl, m.desc, m.start, m.grafcet);
      return;
    case 'stop':
      if (timer !== undefined) clearTimeout(timer);
      sim?.destroy();
      sim = undefined;
      self.close();
      return;
    case 'slowMotion':
      factor = m.factor > 0 ? m.factor : 1;
      reanchor();
      return;
  }
  if (!sim) return;
  const s = sim;
  switch (m.type) {
    case 'run':
      setMode('running');
      break;
    case 'untilChange':
      setMode('untilChange');
      break;
    case 'forward':
      setMode('forward');
      break;
    case 'pause':
      setMode('paused');
      publish();
      break;
    case 'step':
      setMode('paused');
      guarded(() => {
        s.singleStep();
        settleAll(s, false);
      });
      break;
    case 'reset':
      guarded(() => {
        s.reset();
        restartLog(s);
        settleAll(s, true);
      });
      setMode('running');
      break;
    case 'rewind':
      setMode('paused');
      guarded(() => {
        s.reset();
        restartLog(s);
        settleAll(s, true);
      });
      break;
    case 'param':
      try {
        s.setParamByName(m.component, m.param, m.value);
        for (const g of grafcets) g.runner.noteParam(m.component, m.param, m.value);
      } catch (err) {
        post({ type: 'warnings', list: [err instanceof Error ? err.message : String(err)] });
      }
      // Pausada, o quadro mostra o acionamento quando o tempo voltar a correr (8.1).
      break;
    case 'probe':
      try {
        s.setProbe(m.interval ?? undefined);
      } catch (err) {
        post({ type: 'warnings', list: [err instanceof Error ? err.message : String(err)] });
      }
      break;
  }
};

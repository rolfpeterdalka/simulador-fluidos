/**
 * Sons da simulação (8.7): produzidos aqui, do zero, por síntese (ruído e
 * senoides com envoltórias exponenciais), um por categoria: chave ou
 * contato, relé, válvula, cilindro no fim de curso e campainha (esta em
 * laço enquanto ativa). Cada categoria pode tocar um arquivo próprio,
 * escolhido nas opções (4.8, Som); sem ele, ou se o arquivo não decodifica,
 * vale o sintetizado. Muitos eventos juntos não viram ruído: cada categoria
 * toca no máximo uma vez a cada `MIN_GAP_MS`, com até `MAX_VOICES` sons.
 */
import type { SoundCategory, SoundSettings } from '../settings/settings.ts';

const MIN_GAP_MS = 45;
const MAX_VOICES = 8;
/** Volume geral. */
const VOLUME = 0.6;
/** Duração do laço da campainha: um número inteiro de períodos dos tons dela. */
const HORN_LOOP_S = 0.1;

/** Ruído branco reproduzível (gerador congruencial). */
function noise(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 31 - 1;
  };
}

/** Soma em `out`, a partir de `start` (s), uma componente com envoltória exp(−t/τ). */
function add(out: Float32Array, rate: number, start: number, tau: number, amp: number, wave: (t: number) => number): void {
  const first = Math.floor(start * rate);
  const last = Math.min(out.length, first + Math.ceil(tau * 7 * rate));
  for (let i = Math.max(0, first); i < last; i++) {
    const t = (i - first) / rate;
    out[i] = (out[i] as number) + amp * Math.exp(-t / tau) * wave(t);
  }
}

/** Ruído passa-altas (diferença de amostras), para estalos e chiado. */
function hiss(seed: number): (t: number) => number {
  const r = noise(seed);
  let prev = 0;
  return () => {
    const x = r();
    const y = x - prev;
    prev = x;
    return y * 0.5;
  };
}

const sine = (f: number, phase = 0) => (t: number) => Math.sin(2 * Math.PI * f * t + phase);

/** Normaliza o pico para `peak`. */
function normalize(out: Float32Array, peak = 0.8): Float32Array {
  let max = 0;
  for (const v of out) max = Math.max(max, Math.abs(v));
  if (max > 0) for (let i = 0; i < out.length; i++) out[i] = ((out[i] as number) * peak) / max;
  return out;
}

/** Amostras do som da categoria, na taxa dada; a campainha é um laço sem emenda. */
export function synthesize(category: SoundCategory, rate: number): Float32Array {
  switch (category) {
    case 'switch': {
      // Estalo seco do contato e um repique menor (ressalto).
      const out = new Float32Array(Math.round(0.05 * rate));
      add(out, rate, 0, 0.0015, 0.9, hiss(11));
      add(out, rate, 0, 0.006, 0.45, sine(3200));
      add(out, rate, 0, 0.01, 0.3, sine(900));
      add(out, rate, 0.009, 0.001, 0.4, hiss(12));
      add(out, rate, 0.009, 0.004, 0.18, sine(3500));
      return normalize(out, 0.7);
    }
    case 'relay': {
      // Batida da armadura e o trepidar dos contatos.
      const out = new Float32Array(Math.round(0.08 * rate));
      add(out, rate, 0, 0.015, 0.55, sine(160));
      const clack = hiss(21);
      add(out, rate, 0, 0.006, 0.7, (t) => clack(t) * 2 * Math.sin(2 * Math.PI * 1800 * t));
      add(out, rate, 0, 0.002, 0.6, hiss(22));
      [0.006, 0.011, 0.015].forEach((at, k) => add(out, rate, at, 0.0012, 0.3 - 0.07 * k, hiss(23 + k)));
      return normalize(out, 0.75);
    }
    case 'valve': {
      // Batida do carretel e o escape de ar.
      const out = new Float32Array(Math.round(0.2 * rate));
      add(out, rate, 0, 0.008, 0.5, sine(420));
      add(out, rate, 0, 0.002, 0.55, hiss(31));
      const air = hiss(32);
      add(out, rate, 0.003, 0.05, 0.5, (t) => air(t) * Math.min(1, t / 0.005));
      return normalize(out, 0.65);
    }
    case 'cylinder': {
      // Pancada grave do êmbolo no batente, com o tom metálico do tubo.
      const out = new Float32Array(Math.round(0.16 * rate));
      let phase = 0;
      let last = 0;
      add(out, rate, 0, 0.035, 0.85, (t) => {
        // Tom que cai de 140 Hz a 70 Hz.
        const f = 70 + 70 * Math.exp(-t / 0.02);
        phase += 2 * Math.PI * f * (t - last);
        last = t;
        return Math.sin(phase);
      });
      add(out, rate, 0, 0.025, 0.14, sine(1700));
      add(out, rate, 0, 0.018, 0.11, sine(2900, 1));
      add(out, rate, 0, 0.012, 0.09, sine(4300, 2));
      add(out, rate, 0, 0.003, 0.45, hiss(41));
      return normalize(out, 0.8);
    }
    case 'horn': {
      // Zumbido: 2,4 kHz com harmônicos ímpares, áspero a 50 Hz; 0,1 s fecha os dois períodos.
      const n = Math.round(HORN_LOOP_S * rate);
      const out = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const t = i / rate;
        const w = 2 * Math.PI * 2400 * t;
        const tone = Math.sin(w) + Math.sin(3 * w) / 3 + Math.sin(5 * w) / 5;
        out[i] = tone * (0.75 + 0.25 * Math.sin(2 * Math.PI * 50 * t));
      }
      return normalize(out, 0.35);
    }
  }
}

/** Categoria pelo nome de arquivo do catálogo (Anexo A): "relay.wav" é relé. */
export function categoryOfFile(file: string): SoundCategory | undefined {
  const base = file.toLowerCase().replace(/\.[a-z0-9]+$/, '');
  return (['switch', 'relay', 'valve', 'cylinder', 'horn'] as const).find((c) => c === base);
}

type Ctx = AudioContext;

/** Toca os sons das categorias, pelas opções atuais. */
export class SoundPlayer {
  readonly #settings: () => SoundSettings;
  #ctx?: Ctx;
  #out?: GainNode;
  /** Buffer de cada categoria com o arquivo escolhido (a chave inclui o arquivo). */
  readonly #buffers = new Map<string, Promise<AudioBuffer | undefined>>();
  readonly #last = new Map<SoundCategory, number>();
  readonly #loops = new Map<string, AudioBufferSourceNode>();
  #voices = 0;

  constructor(settings: () => SoundSettings) {
    this.#settings = settings;
  }

  #context(): Ctx | undefined {
    if (this.#ctx) return this.#ctx;
    if (typeof AudioContext === 'undefined') return undefined;
    try {
      this.#ctx = new AudioContext();
      this.#out = this.#ctx.createGain();
      this.#out.gain.value = VOLUME;
      this.#out.connect(this.#ctx.destination);
    } catch {
      return undefined;
    }
    return this.#ctx;
  }

  /** A categoria toca com as opções atuais. */
  enabled(category: SoundCategory): boolean {
    const s = this.#settings();
    return s.enabled && s.categories[category].on;
  }

  #buffer(ctx: Ctx, category: SoundCategory, file = this.#settings().categories[category].file): Promise<AudioBuffer | undefined> {
    const key = `${category}\u0000${file}`;
    let b = this.#buffers.get(key);
    if (!b) {
      const built = () => {
        const data = synthesize(category, ctx.sampleRate);
        const buffer = ctx.createBuffer(1, data.length, ctx.sampleRate);
        buffer.getChannelData(0).set(data);
        return buffer;
      };
      b = file
        ? fetch(file)
            .then((r) => r.arrayBuffer())
            .then((bytes) => ctx.decodeAudioData(bytes))
            .catch(built)
        : Promise.resolve(built());
      this.#buffers.set(key, b);
    }
    return b;
  }

  /**
   * Um som curto da categoria. `preview` (botão Ouvir das opções) toca mesmo
   * com a categoria desligada, com o arquivo dado (vazio, o do programa).
   */
  play(category: SoundCategory, preview?: { file: string }): void {
    if (!preview && !this.enabled(category)) return;
    const now = performance.now();
    if (!preview && now - (this.#last.get(category) ?? -Infinity) < MIN_GAP_MS) return;
    if (this.#voices >= MAX_VOICES) return;
    const ctx = this.#context();
    if (!ctx || !this.#out) return;
    this.#last.set(category, now);
    if (ctx.state === 'suspended') void ctx.resume();
    const out = this.#out;
    this.#voices++;
    void this.#buffer(ctx, category, preview?.file).then((buffer) => {
      if (!buffer) {
        this.#voices--;
        return;
      }
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(out);
      source.onended = () => {
        this.#voices--;
        source.disconnect();
      };
      source.start();
    });
  }

  /** Liga ou desliga o laço `key` (campainha ativa). */
  loop(key: string, category: SoundCategory, on: boolean): void {
    const playing = this.#loops.get(key);
    if (on === (playing !== undefined)) return;
    if (!on) {
      this.#loops.delete(key);
      try {
        // Ainda sem buffer, o laço nem começou: basta sair da lista.
        if (playing?.buffer) playing.stop();
      } catch {
        // Já parado.
      }
      playing?.disconnect();
      return;
    }
    if (!this.enabled(category)) return;
    const ctx = this.#context();
    if (!ctx || !this.#out) return;
    if (ctx.state === 'suspended') void ctx.resume();
    const out = this.#out;
    const source = ctx.createBufferSource();
    this.#loops.set(key, source);
    void this.#buffer(ctx, category).then((buffer) => {
      if (this.#loops.get(key) !== source || !buffer) return;
      source.buffer = buffer;
      source.loop = true;
      source.connect(out);
      source.start();
    });
  }

  /** Para os laços com a chave começando por `prefix` (todos, sem ele). */
  stopLoops(prefix = ''): void {
    for (const key of [...this.#loops.keys()]) if (key.startsWith(prefix)) this.loop(key, 'horn', false);
  }

  /** Arquivo trocado nas opções: os buffers saem do cache. */
  forget(): void {
    this.#buffers.clear();
  }
}

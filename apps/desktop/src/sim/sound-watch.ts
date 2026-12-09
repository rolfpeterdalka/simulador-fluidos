/**
 * Eventos de som da simulação (8.7). O Anexo A diz, por classe, a variável
 * que dispara o som e a categoria (pelo nome do arquivo); "animation" quer
 * dizer as regras de animação do símbolo, isto é, as camadas que aparecem e
 * somem. A cada quadro, o estado discreto de cada componente com som é
 * comparado com o do quadro anterior e a mudança toca a categoria; a
 * campainha toca em laço enquanto o estado for diferente de zero.
 *
 * Estado discreto (Modelo proposto, D118): variável comum arredondada
 * (`mode`, `posNo`, `switchOperatingMode`); variável de animação contínua
 * (`PIC_…`, carretel e êmbolo) só muda ao assentar num inteiro (margem de
 * 0,02), de modo que a válvula soa ao chegar à nova posição e o cilindro
 * ao bater no fim de curso (0 recuado, 1 avançado). O gatilho `x` do
 * cilindro usa a posição de animação `PIC_x`. As válvulas configuráveis,
 * sem som no Anexo A, soam pela posição do carretel (14: "som de válvula,
 * se configurado").
 */
import { getClass } from '@sf/catalog';
import { type ComponentItem, type PageEditor, type Scene, valveEditor } from '@sf/editor';
import { layerVisible, type SymbolDef, type Values, valueOf } from '@sf/symbols';
import type { SoundCategory } from '../settings/settings.ts';
import { categoryOfFile } from './sounds.ts';

/** Margem para a variável de animação contínua estar assentada num inteiro. */
const SETTLED = 0.02;

export interface SoundSource {
  page: number;
  ident: string;
  category: SoundCategory;
  /** Variáveis do gatilho; vazia, as camadas condicionais do símbolo ("animation"). */
  vars: readonly string[];
  symbol: SymbolDef;
}

function sourcesOf(page: number, item: ComponentItem): SoundSource[] {
  const id = item.object.objectRef;
  const cls = id ? getClass(id) : undefined;
  if (!cls || item.graphic) return [];
  const outputs = new Set((cls.outputs ?? []).map((o) => o.ident));
  const out: SoundSource[] = [];
  for (const s of cls.sounds) {
    const category = s.files.map(categoryOfFile).find((c) => c !== undefined);
    if (!category) continue;
    const vars =
      s.trigger === 'animation'
        ? []
        : s.trigger
            .split(',')
            .map((v) => v.trim())
            .filter(Boolean)
            .map((v) => (category === 'cylinder' && !v.startsWith('PIC') && outputs.has(`PIC_${v}`) ? `PIC_${v}` : v));
    // A mesma regra duas vezes (vários arquivos da mesma categoria) vale uma.
    if (!out.some((x) => x.category === category && x.vars.join() === vars.join())) out.push({ page, ident: item.ident, category, vars, symbol: item.symbol });
  }
  if (!out.length && valveEditor.isConfigurableValve(cls.id)) out.push({ page, ident: item.ident, category: 'valve', vars: ['PIC_x'], symbol: item.symbol });
  return out;
}

/** Componentes da página com som, também os de dentro de grupos. */
export function soundSources(page: number, scene: Scene): SoundSource[] {
  return [...scene.components.values()].flatMap((item) => sourcesOf(page, item));
}

/** Fontes de som de todas as páginas de uma simulação. */
export const sessionSoundSources = (pages: readonly PageEditor[]): SoundSource[] => pages.flatMap((p, i) => soundSources(i, p.state.scene));

/**
 * Estado discreto da fonte no quadro (`values` do componente); `prev`, o
 * do quadro anterior, segura as variáveis contínuas em trânsito.
 * Indefinido: o componente não está na simulação.
 */
export function soundState(src: SoundSource, values: Values | undefined, prev?: readonly number[]): number[] | undefined {
  if (!values) return undefined;
  const get = (v: string) => valueOf(src.symbol, values, v);
  if (!src.vars.length) return src.symbol.layers.filter((l) => l.when).map((l) => (layerVisible(l, get) ? 1 : 0));
  return src.vars.map((v, i) => {
    const x = get(v);
    const r = Math.round(x);
    if (!v.startsWith('PIC')) return r;
    return Math.abs(x - r) <= SETTLED ? r : (prev?.[i] ?? r);
  });
}

const same = (a: readonly number[], b: readonly number[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/** O que o vigia faz com os eventos: tocar uma vez, ou ligar e desligar um laço. */
export interface SoundOutput {
  play(category: SoundCategory): void;
  loop(key: string, category: SoundCategory, on: boolean): void;
}

/** Vigia de uma simulação: compara os estados quadro a quadro e toca. */
export class SoundWatch {
  readonly #sources: SoundSource[];
  readonly #states = new Map<SoundSource, number[]>();
  readonly #out: SoundOutput;
  readonly #prefix: string;

  /** `prefix` separa os laços desta simulação dos de outras. */
  constructor(sources: readonly SoundSource[], out: SoundOutput, prefix: string) {
    this.#sources = [...sources];
    this.#out = out;
    this.#prefix = prefix;
  }

  get size(): number {
    return this.#sources.length;
  }

  /** Um quadro novo: `values` lê as variáveis de um componente da página. */
  frame(values: (page: number, ident: string) => Values | undefined): void {
    for (const src of this.#sources) {
      const prev = this.#states.get(src);
      const next = soundState(src, values(src.page, src.ident), prev);
      if (!next) continue;
      this.#states.set(src, next);
      if (src.category === 'horn') {
        this.#out.loop(`${this.#prefix}${src.page}/${src.ident}`, 'horn', next.some((x) => x !== 0));
        continue;
      }
      if (prev && !same(prev, next)) this.#out.play(src.category);
    }
  }
}

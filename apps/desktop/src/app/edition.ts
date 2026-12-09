/**
 * Tecnologias ativas e edição só de desenho (1.4, D158). As tecnologias
 * ativas filtram a biblioteca padrão pelas pastas de cima; a escolha vem da
 * linha de comando (atalhos com a combinação), do endereço no navegador ou
 * da pergunta na partida, que lembra a última. A edição só de desenho tira a
 * simulação (página da faixa, comandos e atalhos).
 */

export type ActiveTech = 'pneumatic' | 'hydraulic' | 'electric' | 'electronic';

export const ACTIVE_TECHS: readonly { id: ActiveTech; label: string; arg: string; folders: readonly string[] }[] = [
  { id: 'pneumatic', label: 'Pneumática', arg: 'pneumatica', folders: ['Pneumática'] },
  { id: 'hydraulic', label: 'Hidráulica', arg: 'hidraulica', folders: ['Hidráulica'] },
  { id: 'electric', label: 'Elétrica', arg: 'eletrica', folders: ['Elétrica'] },
  { id: 'electronic', label: 'Eletrônica', arg: 'eletronica', folders: ['Eletrônica', 'Digital'] },
];

export type TechChoice = Record<ActiveTech, boolean>;

export const allTechs = (): TechChoice => ({ pneumatic: true, hydraulic: true, electric: true, electronic: true });

export interface Launch {
  /** Edição só de desenho, sem simulação. */
  drawingOnly: boolean;
  /** Tecnologias pedidas na partida; ausentes, a pergunta ou a última escolha. */
  technologies?: TechChoice;
}

const truthy = (v: string | null | undefined) => v !== null && v !== undefined && !/^(0|false|nao|não)$/i.test(v);

function techList(text: string): TechChoice | undefined {
  const names = text
    .split(/[,;+\s]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const choice = Object.fromEntries(ACTIVE_TECHS.map((t) => [t.id, names.includes(t.arg) || names.includes(t.id)])) as TechChoice;
  return Object.values(choice).some(Boolean) ? choice : undefined;
}

/** Opções de partida da linha de comando (`--somente-desenho`, `--tecnologias=a,b`). */
export function launchFromArgs(args: readonly string[]): Launch {
  const value = (name: string) => {
    const hit = args.find((a) => a === `--${name}` || a.startsWith(`--${name}=`));
    return hit === undefined ? undefined : hit.includes('=') ? hit.slice(hit.indexOf('=') + 1) : '';
  };
  const techs = value('tecnologias');
  const t = techs ? techList(techs) : undefined;
  return { drawingOnly: value('somente-desenho') !== undefined, ...(t ? { technologies: t } : {}) };
}

/** Opções de partida do endereço no navegador (`?desenho=1&tecnologias=a,b`). */
export function launchFromQuery(search: string): Launch {
  const q = new URLSearchParams(search);
  const t = q.get('tecnologias');
  const techs = t ? techList(t) : undefined;
  return { drawingOnly: q.has('desenho') && truthy(q.get('desenho') || '1'), ...(techs ? { technologies: techs } : {}) };
}

/** Argumentos de um atalho com a combinação escolhida. */
export function shortcutArgs(choice: TechChoice, drawingOnly = false): string {
  const list = ACTIVE_TECHS.filter((t) => choice[t.id]).map((t) => t.arg);
  return [`--tecnologias=${list.join(',')}`, ...(drawingOnly ? ['--somente-desenho'] : [])].join(' ');
}

/** A pasta de cima do item é de uma tecnologia desligada? As pastas sem tecnologia ficam sempre. */
export function techVisible(choice: TechChoice, folders: readonly string[]): boolean {
  const top = folders[0]?.split('/')[0];
  if (!top) return true;
  const tech = ACTIVE_TECHS.find((t) => t.folders.includes(top));
  return !tech || choice[tech.id];
}

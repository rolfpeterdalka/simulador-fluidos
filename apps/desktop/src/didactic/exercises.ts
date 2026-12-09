/**
 * Circuitos de exercício (7.4, D160). Os do programa são montados pelo
 * editor a partir de uma receita (componentes e ligações), com conteúdo
 * próprio; os do professor vêm das pastas de modelos do tipo "Exercícios"
 * (pessoais ou do disco). O caminho `pacote/título` é a chave do perfil.
 */
import type { PageEditor } from '@sf/editor';

export interface ExercisePart {
  id: string;
  classId: string;
  /** Posição na página, em unidades (0,25 mm). */
  x: number;
  y: number;
}

export interface ExerciseSpec {
  id: string;
  package: string;
  title: string;
  /** Enunciado curto, mostrado na lista e na descrição da página. */
  text: string;
  parts: ExercisePart[];
  /** Ligações entre conectores: `parte.conector`. */
  wires: [string, string][];
}

const SOURCE = 'ET.Source.ConstantVoltage';
const BUTTON = 'ET.Switch.MakeSwitchManualFS4';
const LAMP = 'ET.Sensor.UniversalLamp';

export const BUILTIN_EXERCISES: readonly ExerciseSpec[] = [
  {
    id: 'lampada-botao',
    package: 'Elétrica básica',
    title: 'Lâmpada comandada por botão',
    text: 'Fonte de 12 V, botão pulsador e lâmpada em série. Inicie a simulação e mantenha o botão pressionado: a lâmpada acende. Meça a tensão na lâmpada com o botão solto e pressionado.',
    parts: [
      { id: 'U', classId: SOURCE, x: 60, y: 150 },
      { id: 'S', classId: BUTTON, x: 150, y: 90 },
      { id: 'H', classId: LAMP, x: 240, y: 150 },
    ],
    wires: [
      ['U.p', 'S.A'],
      ['S.B', 'H.p'],
      ['H.n', 'U.n'],
    ],
  },
  {
    id: 'lampadas-serie',
    package: 'Elétrica básica',
    title: 'Duas lâmpadas em série',
    text: 'As duas lâmpadas dividem a tensão da fonte. Compare o brilho e a corrente com o exercício das lâmpadas em paralelo.',
    parts: [
      { id: 'U', classId: SOURCE, x: 60, y: 150 },
      { id: 'S', classId: BUTTON, x: 150, y: 90 },
      { id: 'H1', classId: LAMP, x: 240, y: 132 },
      { id: 'H2', classId: LAMP, x: 240, y: 198 },
    ],
    wires: [
      ['U.p', 'S.A'],
      ['S.B', 'H1.p'],
      ['H1.n', 'H2.p'],
      ['H2.n', 'U.n'],
    ],
  },
  {
    id: 'lampadas-paralelo',
    package: 'Elétrica básica',
    title: 'Duas lâmpadas em paralelo',
    text: 'Cada lâmpada recebe a tensão inteira da fonte. Meça a corrente da fonte e a de cada lâmpada.',
    parts: [
      { id: 'U', classId: SOURCE, x: 60, y: 150 },
      { id: 'S', classId: BUTTON, x: 150, y: 90 },
      { id: 'H1', classId: LAMP, x: 240, y: 150 },
      { id: 'H2', classId: LAMP, x: 312, y: 150 },
    ],
    wires: [
      ['U.p', 'S.A'],
      ['S.B', 'H1.p'],
      ['H1.p', 'H2.p'],
      ['H1.n', 'U.n'],
      ['H2.n', 'H1.n'],
    ],
  },
];

export const exercisePath = (pkg: string, title: string) => `${pkg}/${title}`;

/**
 * Monta a receita na página do editor (vista em escala 1 na origem).
 * Devolve as ligações que não deram certo (conector inexistente).
 */
export function buildExercise(editor: PageEditor, spec: ExerciseSpec): string[] {
  editor.setView({ zoom: 1, x: 0, y: 0 });
  const ids = new Map<string, string>();
  for (const p of spec.parts) ids.set(p.id, editor.insert(p.classId, { x: p.x, y: p.y }));
  editor.setSelection([]);
  const problems: string[] = [];
  const key = (ref: string) => {
    const [part, connector] = ref.split('.');
    return `${ids.get(part ?? '') ?? '?'}.${connector}`;
  };
  for (const [a, b] of spec.wires) if (!editor.connectEnds(key(a), key(b))) problems.push(`${a} – ${b}`);
  editor.setPageProperties({ description: spec.title });
  editor.setSelection([]);
  return problems;
}

/** Peças comuns das abas do diálogo de propriedades. */
import { makeStyles, tokens } from '@fluentui/react-components';

export const MIXED = '(vários valores)';

/** Caixa de seleção de três estados: indeterminada quando os componentes diferem. */
export const tri = (v: boolean | undefined): boolean | 'mixed' => v ?? 'mixed';

export const useFormStyles = makeStyles({
  /** Listas com opções longas não alargam o formulário: o texto fechado corta. */
  form: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalM, paddingTop: tokens.spacingVerticalM, '& .fui-Select, & select': { minWidth: 0 } },
  row: { display: 'flex', flexWrap: 'wrap', gap: tokens.spacingHorizontalM, alignItems: 'flex-end' },
  grow: { flexGrow: 1 },
  note: { color: tokens.colorNeutralForeground3 },
});

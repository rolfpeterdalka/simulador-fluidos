/** Cotas (5.13): horizontal, vertical, alinhada, angular e bandeira; Shift mantém o modo. */
import { ArrowAutofitHeightRegular, ArrowAutofitWidthRegular, ArrowMaximizeRegular, CompassNorthwestRegular, FlagRegular } from '@fluentui/react-icons';
import type { DimensionMode } from '@sf/symbols';
import type { Command } from '../app/commands.ts';

function dimension(id: string, label: string, mode: DimensionMode, icon: Command['icon']): Command {
  return {
    id,
    label,
    kind: 'edit',
    icon,
    enabled: (app) => app.editor !== undefined,
    run: (app, ctx) => app.editor?.startDimension(mode, ctx.shift),
  };
}

export const dimensionCommands: Command[] = [
  dimension('insert.dimH', 'Cota horizontal', 'horizontal', ArrowAutofitWidthRegular),
  dimension('insert.dimV', 'Cota vertical', 'vertical', ArrowAutofitHeightRegular),
  dimension('insert.dimAligned', 'Cota alinhada', 'aligned', ArrowMaximizeRegular),
  dimension('insert.dimAngle', 'Cota angular', 'angle', CompassNorthwestRegular),
  dimension('insert.dimFlag', 'Bandeira', 'flag', FlagRegular),
];

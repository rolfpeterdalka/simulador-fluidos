/**
 * Menu de um componente na simulação, no botão direito (8.5): no seletor de
 * várias posições, as posições, com a atual marcada (RECOMENDADO; o clique
 * comum continua avançando para a próxima); em todo componente acionável ou
 * ajustável, as atribuições do controle de jogo com as variáveis dele.
 */
import { Menu, MenuDivider, MenuItem, MenuItemRadio, MenuList, MenuPopover } from '@fluentui/react-components';
import { JoystickRegular } from '@fluentui/react-icons';
import type { Actuation, PageEditor } from '@sf/editor';
import type { App } from '../app/app.ts';
import { componentVariables } from '../gamepad/gamepad.ts';
import type { SimulationSession } from './session.ts';

export interface SimulationMenuTarget {
  ident: string;
  actuation: Actuation;
  /** Posição do mouse na janela. */
  x: number;
  y: number;
}

export function SimulationMenu({ app, editor, session, target, onClose }: { app: App; editor: PageEditor; session: SimulationSession; target: SimulationMenuTarget; onClose: () => void }) {
  const page = session.pageOf(editor);
  const a = target.actuation;
  const item = editor.state.scene.components.get(target.ident);
  const variables = item ? componentVariables(item).map((v) => v.variable) : [];
  const key = a.kind === 'selector' ? { page, ident: target.ident, param: a.param } : undefined;
  const current = key ? String(Math.round(session.value(key))) : undefined;
  return (
    <Menu
      open
      positioning={{ target: { getBoundingClientRect: () => new DOMRect(target.x, target.y, 0, 0) }, position: 'below', align: 'start' }}
      onOpenChange={(_, d) => !d.open && onClose()}
      {...(current !== undefined ? { checkedValues: { position: [current] } } : {})}
      onCheckedValueChange={(_, d) => {
        const v = Number(d.checkedItems[0]);
        if (key && Number.isInteger(v)) session.choose(key, v);
      }}
    >
      <MenuPopover>
        <MenuList>
          {a.kind === 'selector' &&
            Array.from({ length: a.positions }, (_, i) => (
              <MenuItemRadio key={i} name="position" value={String(i + (a.first ?? 1))}>
                {a.labels?.[i] ?? `Posição ${i + (a.first ?? 1)}`}
              </MenuItemRadio>
            ))}
          {a.kind === 'selector' && variables.length > 0 && <MenuDivider />}
          {variables.length > 0 && (
            <MenuItem icon={<JoystickRegular />} onClick={() => app.dialog.set({ kind: 'gamepad', editor, preset: variables })}>
              Controle de jogo…
            </MenuItem>
          )}
        </MenuList>
      </MenuPopover>
    </Menu>
  );
}

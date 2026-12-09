/** Faixa de opções (4.2) e barra de acesso rápido (4.1). */
import { Button, makeStyles, Menu, MenuItemRadio, MenuList, MenuPopover, MenuTrigger, Tab, TabList, ToggleButton, Tooltip, tokens } from '@fluentui/react-components';
import { useState } from 'react';
import type { App } from '../app/app.ts';
import type { Command } from '../app/commands.ts';
import { useStore } from '../app/store.ts';
import { PersonRegular } from '@fluentui/react-icons';
import { requestProfile } from '../profile/actions.ts';
import type { RibbonGroup } from './layout.ts';

const useStyles = makeStyles({
  ribbon: { borderBottom: `1px solid ${tokens.colorNeutralStroke2}`, background: tokens.colorNeutralBackground2 },
  quick: { display: 'flex', gap: '2px', padding: '2px 6px', alignItems: 'center' },
  profile: { marginLeft: 'auto', maxWidth: '220px' },
  groups: { display: 'flex', alignItems: 'stretch', minHeight: '76px', padding: '2px 4px', overflowX: 'auto' },
  group: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    padding: '0 6px',
    borderRight: `1px solid ${tokens.colorNeutralStroke2}`,
  },
  buttons: { display: 'flex', flexGrow: 1, alignItems: 'flex-start', gap: '2px' },
  big: { flexDirection: 'column', minWidth: '52px', maxWidth: '84px', height: '54px', padding: '2px 4px', fontSize: tokens.fontSizeBase100, lineHeight: '12px' },
  groupLabel: { fontSize: tokens.fontSizeBase100, color: tokens.colorNeutralForeground3, whiteSpace: 'nowrap' },
  current: { color: tokens.colorNeutralForeground3, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '76px' },
  swatch: { display: 'inline-block', width: '12px', height: '12px', marginRight: '6px', verticalAlign: 'middle', border: `1px solid ${tokens.colorNeutralStroke1}` },
});

function tip(app: App, c: Command): string {
  const k = app.commands.shortcut(c);
  return k ? `${c.label} (${k})` : c.label;
}

function CommandButton({ app, command, compact }: { app: App; command: Command; compact?: boolean }) {
  const styles = useStyles();
  const Icon = command.icon;
  const props = {
    appearance: 'subtle' as const,
    size: 'small' as const,
    disabled: !app.isEnabled(command),
    icon: Icon ? <Icon /> : undefined,
    className: compact ? undefined : styles.big,
    onClick: (e: { shiftKey: boolean }) => app.execute(command.id, { shift: e.shiftKey }),
  };
  if (command.choices) return <ChoiceButton app={app} command={command} />;
  const content = compact && Icon ? undefined : command.label;
  return (
    <Tooltip content={tip(app, command)} relationship={compact ? 'label' : 'description'} withArrow>
      {command.checked ? (
        <ToggleButton {...props} checked={command.checked(app)}>
          {content}
        </ToggleButton>
      ) : (
        <Button {...props}>{content}</Button>
      )}
    </Tooltip>
  );
}

/** Lista de escolha (atributos de traço, 5.11): o valor atual sob o nome, as opções num menu. */
function ChoiceButton({ app, command }: { app: App; command: Command }) {
  const styles = useStyles();
  const choices = command.choices;
  if (!choices) return null;
  const Icon = command.icon;
  const options = choices.options(app);
  const value = choices.value(app);
  const current = options.find((o) => o.value === value);
  const swatch = (color: string | undefined) => (color ? <span className={styles.swatch} style={{ background: color }} /> : null);
  return (
    <Menu checkedValues={{ [command.id]: [value] }} onCheckedValueChange={(_, d) => d.checkedItems[0] !== undefined && choices.choose(app, d.checkedItems[0])}>
      <MenuTrigger disableButtonEnhancement>
        <Tooltip content={command.label} relationship="description" withArrow>
          <Button appearance="subtle" size="small" className={styles.big} disabled={!app.isEnabled(command)} icon={Icon ? <Icon /> : undefined}>
            {command.label}
            <span className={styles.current}>
              {swatch(current?.swatch)}
              {current?.label ?? ''}
            </span>
          </Button>
        </Tooltip>
      </MenuTrigger>
      <MenuPopover>
        <MenuList>
          {options.map((o) => (
            <MenuItemRadio key={o.value} name={command.id} value={o.value}>
              {swatch(o.swatch)}
              {o.label}
            </MenuItemRadio>
          ))}
        </MenuList>
      </MenuPopover>
    </Menu>
  );
}

function visible(app: App, group: RibbonGroup): Command[] {
  return group.commands.map((id) => app.commands.get(id)).filter((c): c is Command => c !== undefined);
}

/** Escolha do perfil na barra de acesso rápido (7.2): sempre presente, mesmo com a faixa reduzida. */
function ProfileChoice({ app }: { app: App }) {
  const styles = useStyles();
  const profiles = useStore(app.profiles.list);
  const active = useStore(app.profiles.active);
  return (
    <Menu checkedValues={{ profile: [active.id] }} onCheckedValueChange={(_, d) => d.checkedItems[0] && requestProfile(app, d.checkedItems[0])}>
      <MenuTrigger disableButtonEnhancement>
        <Tooltip content="Perfil do usuário" relationship="description" withArrow>
          <Button appearance="subtle" size="small" className={styles.profile} icon={<PersonRegular />}>
            {active.title}
          </Button>
        </Tooltip>
      </MenuTrigger>
      <MenuPopover>
        <MenuList>
          {profiles.map((p) => (
            <MenuItemRadio key={p.id} name="profile" value={p.id}>
              {p.title}
            </MenuItemRadio>
          ))}
        </MenuList>
      </MenuPopover>
    </Menu>
  );
}

export function Ribbon({ app }: { app: App }) {
  const styles = useStyles();
  useStore(app.revision);
  const layout = app.ribbonLayout();
  const small = new Set(layout.small);
  const pages = layout.pages.filter((p) => p.groups.some((g) => visible(app, g).length > 0));
  const [selected, setSelected] = useState('home');
  const page = pages.find((p) => p.id === selected) ?? pages[0];
  const quick = layout.quick.map((id) => app.commands.get(id)).filter((c): c is Command => c !== undefined);
  return (
    <div className={styles.ribbon}>
      <div className={styles.quick}>
        {quick.map((c) => (
          <CommandButton key={c.id} app={app} command={c} compact />
        ))}
        <ProfileChoice app={app} />
      </div>
      <TabList size="small" selectedValue={page?.id} onTabSelect={(_, d) => setSelected(String(d.value))}>
        {pages.map((p) => (
          <Tab key={p.id} value={p.id}>
            {p.label}
          </Tab>
        ))}
      </TabList>
      <div className={styles.groups}>
        {page?.groups.map((g) => {
          const commands = visible(app, g);
          if (commands.length === 0) return null;
          return (
            <div key={`${g.label}-${commands[0]?.id ?? ''}`} className={styles.group}>
              <div className={styles.buttons}>
                {commands.map((c) => (
                  <CommandButton key={c.id} app={app} command={c} {...(small.has(c.id) ? { compact: true } : {})} />
                ))}
              </div>
              <span className={styles.groupLabel}>{g.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Perfis, modo de configuração e faixa personalizável (Gerenciar, 4.2, 7.1, 7.2). */
import { EyeRegular, PeopleListRegular, PersonAddRegular, PersonEditRegular, RibbonRegular, SaveArrowRightRegular, WrenchSettingsRegular } from '@fluentui/react-icons';
import type { Command } from '../app/commands.ts';
import { editProfile, exportProfile, toggleConfigMode, withPassword } from '../profile/actions.ts';

export const profileCommands: Command[] = [
  {
    id: 'profile.list',
    label: 'Lista de perfis',
    kind: 'view',
    icon: PeopleListRegular,
    run: (app) => app.dialog.set({ kind: 'profiles' }),
  },
  {
    id: 'profile.new',
    label: 'Novo perfil',
    kind: 'view',
    icon: PersonAddRegular,
    run: (app) => app.dialog.set({ kind: 'profile', mode: 'new' }),
  },
  {
    id: 'profile.saveAs',
    label: 'Salvar perfil como',
    kind: 'view',
    icon: SaveArrowRightRegular,
    run: (app) => void exportProfile(app),
  },
  {
    id: 'profile.edit',
    label: 'Editar perfil',
    kind: 'view',
    icon: PersonEditRegular,
    run: (app) => editProfile(app),
  },
  {
    id: 'profile.configMode',
    label: 'Modo de configuração',
    kind: 'view',
    icon: WrenchSettingsRegular,
    checked: (app) => app.profiles.configMode.state,
    run: (app) => toggleConfigMode(app),
  },
  {
    id: 'profile.showAll',
    label: 'Mostrar todas as configurações',
    kind: 'view',
    icon: EyeRegular,
    enabled: (app) => Object.values(app.profiles.value.categories).some((c) => c.saved && c.showAll),
    checked: (app) => app.profiles.showAll.state,
    run: (app) => app.profiles.showAll.set(!app.profiles.showAll.state),
  },
  {
    id: 'ribbon.customize',
    label: 'Personalizar faixa de opções',
    kind: 'view',
    icon: RibbonRegular,
    run: (app) => withPassword(app, app.profiles.value, 'Personalizar faixa de opções', () => app.dialog.set({ kind: 'ribbon' })),
  },
];

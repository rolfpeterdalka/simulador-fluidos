/** Todos os comandos do aplicativo, um arquivo por área. */
import type { CommandRegistry } from '../app/commands.ts';
import { arrangeCommands } from './arrange.ts';
import { cadCommands } from './cad.ts';
import { displayCommands } from './display.ts';
import { drawCommands, snapCommands } from './draw.ts';
import { layerCommands } from './layers.ts';
import { dimensionCommands } from './dimensions.ts';
import { groupCommands } from './group.ts';
import { instrumentCommands } from './instruments.ts';
import { libraryCommands } from './library.ts';
import { pageCommands } from './page.ts';
import { editCommands } from './edit.ts';
import { failureCommands } from './failures.ts';
import { fileCommands } from './file.ts';
import { projectCommands } from './project.ts';
import { profileCommands } from './profile.ts';
import { helpCommands } from './help.ts';
import { templateCommands } from './templates.ts';
import { symbolFileCommands } from './symbol-file.ts';
import { externalCommands } from './external.ts';
import { opcCommands } from './opc.ts';
import { simulationCommands } from './simulation.ts';
import { viewCommands } from './view.ts';
import { zoomCommands } from './zoom.ts';

export function registerCommands(registry: CommandRegistry): void {
  registry.register(...editCommands, ...arrangeCommands, ...zoomCommands, ...viewCommands, ...displayCommands, ...groupCommands, ...drawCommands, ...snapCommands, ...layerCommands, ...dimensionCommands, ...pageCommands, ...simulationCommands, ...instrumentCommands, ...failureCommands, ...fileCommands, ...projectCommands, ...libraryCommands, ...cadCommands, ...profileCommands, ...helpCommands, ...templateCommands, ...symbolFileCommands, ...externalCommands, ...opcCommands);
}

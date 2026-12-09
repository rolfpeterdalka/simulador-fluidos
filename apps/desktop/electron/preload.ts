/**
 * Preload (D112): expõe à interface só a ponte `sfDesktop`, por IPC. Roda
 * isolado e em sandbox; o processo principal confere cada pedido.
 */
import { contextBridge, ipcRenderer } from 'electron';
import type { OpcNode, OpcServerInfo } from '../src/opc/types.ts';
import type { DesktopApi, DesktopFile, DesktopFolder, DesktopPrinter, DesktopPrintResult, DesktopRemembered, DesktopSaved } from '../src/desktop/api.ts';

const api: DesktopApi = {
  open: (filters) => ipcRenderer.invoke('sf:open', filters) as Promise<DesktopFile | undefined>,
  setFolders: (map) => ipcRenderer.send('sf:folders', map),
  pickFolder: (title) => ipcRenderer.invoke('sf:pick-folder', title) as Promise<string | undefined>,
  openMany: (filters) => ipcRenderer.invoke('sf:open-many', filters) as Promise<DesktopFile[]>,
  openFolder: (extensions, title) => ipcRenderer.invoke('sf:open-folder', extensions, title) as Promise<DesktopFolder | undefined>,
  readFolder: (path, extensions) => ipcRenderer.invoke('sf:read-folder', path, extensions) as Promise<DesktopFolder | undefined>,
  folderOp: (op) => ipcRenderer.invoke('sf:folder-op', op) as Promise<boolean>,
  remembered: () => ipcRenderer.invoke('sf:remembered') as Promise<DesktopRemembered>,
  remember: (list) => ipcRenderer.send('sf:remember', list),
  read: (path) => ipcRenderer.invoke('sf:read', path) as Promise<DesktopFile | undefined>,
  save: (request) => ipcRenderer.invoke('sf:save', request) as Promise<DesktopSaved | undefined>,
  printers: () => ipcRenderer.invoke('sf:printers') as Promise<DesktopPrinter[]>,
  print: (request) => ipcRenderer.invoke('sf:print', request) as Promise<DesktopPrintResult>,
  onCloseRequest: (listener) => {
    ipcRenderer.on('sf:close-request', () => listener());
  },
  onOpenFiles: (listener) => {
    ipcRenderer.on('sf:open-files', (_event, paths: unknown) => {
      if (Array.isArray(paths)) listener(paths.filter((p): p is string => typeof p === 'string'));
    });
  },
  autostartProfiles: () => ipcRenderer.invoke('sf:autostart-profiles') as Promise<DesktopFile[]>,
  templateFolders: () => ipcRenderer.invoke('sf:template-folders') as Promise<string[]>,
  launchArgs: () => ipcRenderer.invoke('sf:launch-args') as Promise<string[]>,
  makeShortcut: (name, args) => ipcRenderer.invoke('sf:make-shortcut', name, args) as Promise<boolean>,
  wantSerialPort: (name) => ipcRenderer.send('sf:want-serial-port', name),
  opc: {
    server: (on, port) => ipcRenderer.invoke('sf:opc-server', on, port) as Promise<{ url?: string; error?: string }>,
    publish: (project, vars) => ipcRenderer.invoke('sf:opc-publish', project, vars) as Promise<number | undefined>,
    values: (list) => ipcRenderer.send('sf:opc-values', list),
    unpublish: () => ipcRenderer.send('sf:opc-unpublish'),
    onWritten: (listener) => {
      const h = (_e: unknown, id: unknown, v: unknown) => {
        if (typeof id === 'string' && typeof v === 'number') listener(id, v);
      };
      ipcRenderer.on('sf:opc-written', h);
      return () => void ipcRenderer.removeListener('sf:opc-written', h);
    },
    discover: (url) => ipcRenderer.invoke('sf:opc-discover', url) as Promise<OpcServerInfo[] | { error: string }>,
    browse: (url, nodeId) => ipcRenderer.invoke('sf:opc-browse', url, nodeId) as Promise<OpcNode[] | { error: string }>,
    browseEnd: () => ipcRenderer.send('sf:opc-browse-end'),
    watch: (links) => ipcRenderer.invoke('sf:opc-watch', links) as Promise<string[]>,
    onValue: (listener) => {
      const h = (_e: unknown, i: unknown, v: unknown) => {
        if (typeof i === 'number' && typeof v === 'number') listener(i, v);
      };
      ipcRenderer.on('sf:opc-value', h);
      return () => void ipcRenderer.removeListener('sf:opc-value', h);
    },
    write: (index, value) => ipcRenderer.send('sf:opc-write', index, value),
    unwatch: () => ipcRenderer.send('sf:opc-unwatch'),
    nodeList: (csv) => ipcRenderer.invoke('sf:opc-node-list', csv) as Promise<string | undefined>,
  },
  rememberTemplateFolders: (list) => ipcRenderer.send('sf:remember-template-folders', list),
  ready: () => ipcRenderer.send('sf:ready'),
  close: () => ipcRenderer.send('sf:close-confirmed'),
};

contextBridge.exposeInMainWorld('sfDesktop', api);

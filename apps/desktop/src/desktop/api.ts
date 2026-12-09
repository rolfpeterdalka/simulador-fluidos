import type { ClientLink, OpcNode, OpcServerInfo, OpcVariable } from '../opc/types.ts';

/**
 * Ponte com o processo principal do aplicativo de desktop (D112): o preload
 * expõe `sfDesktop` à interface; no navegador ela não existe. Arquivos só
 * por diálogos do sistema ou por caminhos que o processo principal entregou
 * (linha de comando, associação de arquivos).
 */

/** Filtro dos diálogos de arquivo: nome mostrado e extensões sem o ponto. */
export interface DesktopFilter {
  name: string;
  extensions: string[];
}

export interface DesktopFile {
  path: string;
  name: string;
  bytes: Uint8Array;
  /** Data da última gravação (ms). */
  modified: number;
}

export interface DesktopSaved {
  path: string;
  name: string;
  modified: number;
}

export interface DesktopSaveRequest {
  bytes: Uint8Array;
  /** Nome sugerido no Salvar como, com a extensão. */
  suggested: string;
  filters: DesktopFilter[];
  /** Arquivo atual: grava nele sem perguntar, a menos que `ask`. */
  path?: string;
  ask: boolean;
  /** Guardar a versão anterior como `.bak` (4.8). */
  backup: boolean;
  /** Reler o arquivo gravado e conferir (4.8, 19.7). */
  verify: boolean;
  /** Projeto novo: gravar numa pasta com o nome dele (4.8). */
  projectFolder: boolean;
}

/** Arquivo de uma pasta de símbolos (4.3): caminho relativo à pasta, em partes. */
export interface DesktopFolderFile {
  rel: string[];
  bytes: Uint8Array;
}

/** Pasta de símbolos lida pelo processo principal. */
export interface DesktopFolder {
  path: string;
  name: string;
  /** A pasta aceita gravação (o cadeado da aba, 4.3). */
  writable: boolean;
  /** Subpastas, também as vazias, em partes. */
  dirs: string[][];
  files: DesktopFolderFile[];
}

/** Mudança numa pasta de símbolos aberta: só dentro dela. */
export type DesktopFolderOp =
  | { op: 'write'; root: string; rel: string[]; bytes: Uint8Array }
  | { op: 'trash'; root: string; rel: string[] }
  | { op: 'rename'; root: string; rel: string[]; to: string }
  | { op: 'mkdir'; root: string; rel: string[] };

/** Bibliotecas e pastas de símbolos abertas, lembradas entre as sessões. */
export interface DesktopRemembered {
  files: string[];
  folders: string[];
}

/** Impressora do sistema (6.10). */
export interface DesktopPrinter {
  name: string;
  displayName: string;
  isDefault: boolean;
}

export interface DesktopPrintRequest {
  /** Vazia: a impressora padrão do sistema. */
  printer: string;
  /** Mostrar o diálogo do sistema (impressora e propriedades) antes de imprimir. */
  dialog: boolean;
  /** Papel já orientado, em mm. */
  width: number;
  height: number;
}

export interface DesktopPrintResult {
  ok: boolean;
  /** Motivo da falha; 'cancelled' quando o usuário desistiu no diálogo. */
  error?: string;
}

export interface DesktopApi {
  open(filters: DesktopFilter[]): Promise<DesktopFile | undefined>;
  /** Pasta inicial dos diálogos por extensão (sem o ponto), da página Pastas das opções. */
  setFolders(map: Record<string, string>): void;
  /** Escolher uma pasta (só o caminho), para as opções. */
  pickFolder(title: string): Promise<string | undefined>;
  /** Vários arquivos de uma vez (Adicionar símbolos existentes, 4.3). */
  openMany(filters: DesktopFilter[]): Promise<DesktopFile[]>;
  /** Escolher uma pasta (de símbolos, ou de modelos com `title`); lê os arquivos com as extensões dadas (sem o ponto). */
  openFolder(extensions: string[], title?: string): Promise<DesktopFolder | undefined>;
  /** Relê uma pasta já entregue (aberta ou lembrada). */
  readFolder(path: string, extensions: string[]): Promise<DesktopFolder | undefined>;
  folderOp(op: DesktopFolderOp): Promise<boolean>;
  /** Bibliotecas lembradas; o processo principal libera a leitura delas. */
  remembered(): Promise<DesktopRemembered>;
  /** Guarda as abertas (só caminhos já liberados). */
  remember(list: DesktopRemembered): void;
  /** Lê um caminho entregue pelo processo principal. */
  read(path: string): Promise<DesktopFile | undefined>;
  save(request: DesktopSaveRequest): Promise<DesktopSaved | undefined>;
  /** Impressoras instaladas. */
  printers(): Promise<DesktopPrinter[]>;
  /** Imprime o documento da janela (as folhas que a interface montou para impressão). */
  print(request: DesktopPrintRequest): Promise<DesktopPrintResult>;
  /** O usuário pediu para fechar a janela: a interface pergunta se salva e chama `close`. */
  onCloseRequest(listener: () => void): void;
  /** Arquivos a abrir (linha de comando, outra instância, associação de arquivos). */
  onOpenFiles(listener: (paths: string[]) => void): void;
  /** Opções de partida da linha de comando (1.4): só as do programa. */
  launchArgs(): Promise<string[]>;
  /** Atalho na área de trabalho com os argumentos dados (Windows); devolve se criou. */
  makeShortcut(name: string, args: string): Promise<boolean>;
  /** Porta serial a escolher no próximo pedido de porta ("COM3"); vazia, a primeira. */
  wantSerialPort(name: string): void;
  /** OPC UA (13.1, 13.2): servidor e cliente no processo principal. */
  opc: DesktopOpc;
  /** Pastas de modelos apontadas no disco (7.3), já liberadas para leitura. */
  templateFolders(): Promise<string[]>;
  /** Guarda as pastas de modelos (só as já liberadas). */
  rememberTemplateFolders(list: string[]): void;
  /** Perfis da pasta `autostart` (7.2). */
  autostartProfiles(): Promise<DesktopFile[]>;
  /** A interface já atende os pedidos acima. */
  ready(): void;
  close(): void;
}

/** OPC UA no processo principal (13.1, 13.2, D162). */
export interface DesktopOpc {
  /** Liga (na porta) ou desliga o servidor; devolve o endereço ou o erro. */
  server(on: boolean, port: number): Promise<{ url?: string; error?: string }>;
  /** Publica as variáveis de uma simulação; devolve o índice do espaço de nomes. */
  publish(project: string, vars: OpcVariable[]): Promise<number | undefined>;
  /** Valores atuais das variáveis publicadas, pelo NodeId sem o espaço de nomes. */
  values(list: [string, number][]): void;
  unpublish(): void;
  /** Um cliente escreveu numa variável que aceita escrita. Devolve como parar de ouvir. */
  onWritten(listener: (nodeId: string, value: number) => void): () => void;
  /** Servidores anunciados num endereço de descoberta. */
  discover(url: string): Promise<OpcServerInfo[] | { error: string }>;
  /** Um nível da árvore de um servidor (sem `nodeId`, a pasta de objetos). */
  browse(url: string, nodeId?: string): Promise<OpcNode[] | { error: string }>;
  browseEnd(): void;
  /** Liga as ligações do cliente; devolve os problemas. */
  watch(links: ClientLink[]): Promise<string[]>;
  /** Valor novo de uma ligação de leitura, pelo índice na lista de `watch`. */
  onValue(listener: (index: number, value: number) => void): () => void;
  write(index: number, value: number): void;
  unwatch(): void;
  /** Grava a lista de nós (CSV) na pasta de dados; devolve o caminho. */
  nodeList(csv: string): Promise<string | undefined>;
}

export function desktopApi(): DesktopApi | undefined {
  return (globalThis as { sfDesktop?: DesktopApi }).sfDesktop;
}

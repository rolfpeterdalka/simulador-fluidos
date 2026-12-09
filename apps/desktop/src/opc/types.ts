/** Tipos do OPC UA trocados entre a interface e o processo principal (13.1, 13.2, D162). */
import type { SimType } from './convert.ts';

/** Variável publicada pelo servidor. */
export interface OpcVariable {
  /** NodeId sem o espaço de nomes: `s=Projeto.Y1.p` ou `i=1001`. */
  nodeId: string;
  /** Pastas acima da variável: projeto e componente. */
  folders: string[];
  name: string;
  type: SimType;
  unit?: string;
  low?: number;
  high?: number;
  writable: boolean;
  description?: string;
  value: number;
}

export interface ServerStart {
  port: number;
}

/** Nó visto do cliente, para a escolha da variável do servidor. */
export interface OpcNode {
  nodeId: string;
  name: string;
  variable: boolean;
  /** Tem filhos para abrir. */
  folder: boolean;
  dataType?: string;
}

export interface OpcServerInfo {
  name: string;
  url: string;
}

/** Ligação do cliente: ler (assinatura) ou escrever. */
export interface ClientLink {
  url: string;
  nodeId: string;
  read: boolean;
}

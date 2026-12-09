/**
 * Protocolo aberto SFIO 1 do módulo de E/S por porta serial (13.4, D157).
 * Linhas de texto ASCII terminadas em LF; descrição completa em
 * `docs/protocolo-es.md`. Aqui só a codificação dos pedidos e a leitura das
 * respostas, sem transporte.
 */

export const BAUD_RATE = 115200;
/** Espera pela resposta a um pedido (ms). */
export const REPLY_TIMEOUT = 500;

export interface Identity {
  version: number;
  modules: number;
  /** Bytes de E/S digital por módulo. */
  digitalBytes: number;
  /** Entradas analógicas por módulo. */
  analogInputs: number;
}

export type Reply =
  | { kind: 'id'; id: Identity }
  | { kind: 'di'; module: number; byte: number; value: number }
  | { kind: 'ai'; module: number; mv: number[] }
  | { kind: 'ok' }
  | { kind: 'err'; text: string };

const int = (s: string | undefined, radix = 10): number | undefined => {
  if (s === undefined || !(radix === 16 ? /^[0-9a-f]{1,2}$/i : /^-?\d+$/).test(s)) return undefined;
  return Number.parseInt(s, radix);
};

const check = (n: number, max: number, what: string) => {
  if (!Number.isInteger(n) || n < 0 || n > max) throw new RangeError(`${what} fora da faixa: ${n}`);
};

export const identify = (): string => '?\n';

export function writeDigital(module: number, byte: number, value: number): string {
  check(module, 255, 'módulo');
  check(byte, 255, 'byte');
  check(value, 255, 'valor');
  return `DO ${module} ${byte} ${value.toString(16).toUpperCase().padStart(2, '0')}\n`;
}

export function readDigital(module: number, byte: number): string {
  check(module, 255, 'módulo');
  check(byte, 255, 'byte');
  return `DI ${module} ${byte}\n`;
}

/** Saída analógica em volts, mandada em milivolts inteiros (±10 V). */
export function writeAnalog(module: number, channel: number, volts: number): string {
  check(module, 255, 'módulo');
  check(channel, 1, 'canal');
  const mv = Math.round(Math.max(-10, Math.min(10, Number.isFinite(volts) ? volts : 0)) * 1000);
  return `AO ${module} ${channel} ${mv}\n`;
}

export function readAnalog(module: number): string {
  check(module, 255, 'módulo');
  return `AI ${module}\n`;
}

/** Lê uma linha de resposta; o que não segue o protocolo dá `undefined`. */
export function parseReply(line: string): Reply | undefined {
  const t = line.replace(/\r$/, '').trim();
  if (t === 'OK') return { kind: 'ok' };
  if (t.startsWith('ERR')) return { kind: 'err', text: t.slice(3).trim() };
  const p = t.split(/\s+/);
  if (p[0] === 'SFIO' && p.length === 5) {
    const [version, modules, digitalBytes, analogInputs] = p.slice(1).map((x) => int(x));
    if (version === undefined || modules === undefined || digitalBytes === undefined || analogInputs === undefined) return undefined;
    return { kind: 'id', id: { version, modules, digitalBytes, analogInputs } };
  }
  if (p[0] === 'DI' && p.length === 4) {
    const module = int(p[1]);
    const byte = int(p[2]);
    const value = int(p[3], 16);
    return module === undefined || byte === undefined || value === undefined ? undefined : { kind: 'di', module, byte, value };
  }
  if (p[0] === 'AI' && p.length >= 3) {
    const module = int(p[1]);
    const mv = p.slice(2).map((x) => int(x));
    return module === undefined || mv.some((x) => x === undefined) ? undefined : { kind: 'ai', module, mv: mv as number[] };
  }
  return undefined;
}

/** Junta pedaços recebidos e devolve as linhas completas. */
export class LineReader {
  #rest = '';

  push(chunk: string): string[] {
    const text = this.#rest + chunk;
    const lines = text.split('\n');
    this.#rest = (lines.pop() ?? '').slice(-256);
    return lines.filter((l) => l.trim());
  }
}

/** Configuração de um componente de E/S na página (parâmetros EZP_* do catálogo). */
export interface IoLink {
  page: number;
  ident: string;
  kind: 'digital-in' | 'digital-out' | 'analog-in' | 'analog-out';
  /** Porta serial pedida ("COM3"); vazia ou `auto`, qualquer uma com módulo. */
  port: string;
  auto: boolean;
  module: number;
  byte: number;
}

export const IO_CLASSES: Readonly<Record<string, IoLink['kind']>> = {
  'ET.IO.DDEIn': 'digital-in',
  'ET.IO.DDEOut': 'digital-out',
  'ET.IO.…InAnalog': 'analog-in',
  'ET.IO.…OutAnalog': 'analog-out',
};

/** Lê os parâmetros de ligação de um componente de E/S. */
export function ioLink(page: number, ident: string, classId: string, param: (name: string) => string | undefined): IoLink | undefined {
  const kind = IO_CLASSES[classId];
  if (!kind) return undefined;
  const n = (name: string) => Math.max(0, Math.round(Number(param(name) ?? '0')) || 0);
  const com = n('EZP_COM');
  const auto = n('EZP_COM_AUTO') !== 0 || com === 0;
  return { page, ident, kind, port: auto ? '' : `COM${com}`, auto, module: n('EZP_MOD'), byte: kind.startsWith('digital') ? n('EZP_BYTE') : 0 };
}

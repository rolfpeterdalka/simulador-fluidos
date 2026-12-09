/** Bytes de arquivo <-> texto XML: GZIP opcional (19.7, regra 6) e marca de ordem de bytes. */
import { gunzipSync, gzipSync } from 'fflate';

export function isGzip(bytes: Uint8Array): boolean {
  return bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
}

/** Descompacta se tiver a assinatura GZIP e decodifica (UTF-8, ou UTF-16 com BOM). */
export function decodeFileBytes(bytes: Uint8Array): string {
  const raw = isGzip(bytes) ? gunzipSync(bytes) : bytes;
  if (raw[0] === 0xff && raw[1] === 0xfe) return new TextDecoder('utf-16le').decode(raw);
  if (raw[0] === 0xfe && raw[1] === 0xff) return new TextDecoder('utf-16be').decode(raw);
  return new TextDecoder('utf-8').decode(raw);
}

/** Codifica em UTF-8 e compacta (padrão ligado, 4.8). Saída determinística (mtime 0). */
export function encodeFileBytes(text: string, compress = true): Uint8Array {
  const raw = new TextEncoder().encode(text);
  return compress ? gzipSync(raw, { level: 6, mtime: 0 }) : raw;
}

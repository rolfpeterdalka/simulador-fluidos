/**
 * Mouse 3D (13.5, D159): navegação na área de desenho pelo HID do aparelho.
 * Relatório 1: deslocamentos x, y, z em 16 bits com sinal (little-endian);
 * x e y deslocam a vista, z (puxar e empurrar) muda o zoom. Os outros
 * relatórios (giros, botões) são ignorados.
 */
import { Store } from '../app/store.ts';

/** Faixa usual dos eixos do aparelho. */
const FULL_SCALE = 350;
const DEAD_ZONE = 0.08;
/** Pixels de deslocamento por segundo com o eixo no fim. */
const PAN_SPEED = 900;
/** Fator de zoom por segundo com o eixo no fim. */
const ZOOM_SPEED = 2.5;

export interface Motion {
  x: number;
  y: number;
  z: number;
}

/** Lê o relatório de deslocamento; os eixos saem entre −1 e 1, com zona morta. */
export function readMotion(reportId: number, data: DataView): Motion | undefined {
  if (reportId !== 1 || data.byteLength < 6) return undefined;
  const axis = (i: number) => {
    const v = Math.max(-1, Math.min(1, data.getInt16(i * 2, true) / FULL_SCALE));
    return Math.abs(v) < DEAD_ZONE ? 0 : v;
  };
  return { x: axis(0), y: axis(1), z: axis(2) };
}

/** Deslocamento (pixels) e fator de zoom de um intervalo `dt` (s). */
export function navigation(m: Motion, dt: number): { dx: number; dy: number; zoom: number } {
  return { dx: m.x * PAN_SPEED * dt, dy: m.y * PAN_SPEED * dt, zoom: ZOOM_SPEED ** (-m.z * dt) };
}

interface HidDeviceLike {
  opened: boolean;
  productName: string;
  open(): Promise<void>;
  close(): Promise<void>;
  addEventListener(type: 'inputreport', listener: (e: { reportId: number; data: DataView }) => void): void;
}

interface HidApi {
  requestDevice(o: { filters: { vendorId: number }[] }): Promise<HidDeviceLike[]>;
  getDevices(): Promise<HidDeviceLike[]>;
}

const hidApi = (): HidApi | undefined => (typeof navigator === 'undefined' ? undefined : (navigator as { hid?: HidApi }).hid);

const VENDORS = [0x256f, 0x046d];

export class Mouse3d {
  readonly device = new Store<string | undefined>(undefined);
  #motion: Motion = { x: 0, y: 0, z: 0 };
  #frame?: number;
  #last = 0;
  readonly #apply: (dx: number, dy: number, zoom: number) => void;

  /** `apply`: desloca a vista em pixels e multiplica o zoom. */
  constructor(apply: (dx: number, dy: number, zoom: number) => void) {
    this.#apply = apply;
  }

  get available(): boolean {
    return hidApi() !== undefined;
  }

  /** Escolher o aparelho (precisa de um clique do usuário). */
  async connect(): Promise<boolean> {
    const api = hidApi();
    if (!api) return false;
    const [dev] = await api.requestDevice({ filters: VENDORS.map((vendorId) => ({ vendorId })) }).catch(() => []);
    if (!dev) return false;
    if (!dev.opened) await dev.open();
    dev.addEventListener('inputreport', (e) => {
      const m = readMotion(e.reportId, e.data);
      if (m) this.#motion = m;
      if (m && this.#frame === undefined && (m.x || m.y || m.z)) this.#start();
    });
    this.device.set(dev.productName || 'Mouse 3D');
    return true;
  }

  #start(): void {
    this.#last = performance.now();
    const tick = (now: number) => {
      const m = this.#motion;
      if (!m.x && !m.y && !m.z) {
        this.#frame = undefined;
        return;
      }
      const n = navigation(m, Math.min(0.1, (now - this.#last) / 1000));
      this.#last = now;
      this.#apply(n.dx, n.dy, n.zoom);
      this.#frame = requestAnimationFrame(tick);
    };
    this.#frame = requestAnimationFrame(tick);
  }
}

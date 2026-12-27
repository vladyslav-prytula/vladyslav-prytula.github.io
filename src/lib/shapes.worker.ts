import * as forms from './forms';

/** Shapes are counted here, so a new one never holds up scrolling. */
export type Order = { key: string; form: string; count: number; image?: ImageBitmap; tall?: number; bright?: boolean; round?: number; /** Some grains float around the picture. */ halo?: boolean };
/** Asks if this computer has a fast graphics chip. The first look can take a second, so the page doesn't wait for it. */
export type Look = { look: true };
export type Answer = { key: string; shape: Float32Array } | { /** Undefined when a worker can't tell. */ able: boolean | undefined };

const seed = (count: number) => Float32Array.from({ length: count * 4 }, Math.random);
const made = new Map([['seed', seed], ['sphere', forms.sphere], ['body', forms.body], ['hundred', forms.hundred], ['gate', forms.gate],
  ['idea', forms.idea], ['first', forms.first], ['app', forms.app], ['launch', forms.launch],
  ['orders-0', forms.orders(0)], ['orders-1', forms.orders(1)], ['orders-2', forms.orders(2)], ['orders-3', forms.orders(3)]]);

function able() {
  if (typeof OffscreenCanvas === 'undefined' || typeof WebGLRenderingContext === 'undefined') return undefined;
  try {
    return !!new OffscreenCanvas(1, 1).getContext('webgl', { failIfMajorPerformanceCaveat: true });
  } catch { return undefined; }
}

function count(form: string, grains: number) {
  const make = made.get(form);
  if (typeof make !== 'function') throw new Error(`No shape named ${form}`);
  return make(grains);
}

addEventListener('message', ({ data }: MessageEvent<Order | Look>) => {
  if ('look' in data) { postMessage({ able: able() } satisfies Answer); return; }
  const { key, form, count: grains, image, tall = 4, bright = false, round = 0, halo = false } = data;
  const shape = image ? forms.picture(grains, image, tall, bright, round, halo) : count(form, grains);
  image?.close();
  postMessage({ key, shape } satisfies Answer, { transfer: [shape.buffer] });
});

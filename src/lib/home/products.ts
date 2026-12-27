import { bring, compose, show as gather } from '../grain';
import { once } from '../strands';

/**
 * The three products on the first screen gather out of grain. One of them can come forward: it stays a sharp picture,
 * and the other two fall back into grains behind it. A film plays once, and one line tells about the product.
 */
const root = document.documentElement;
const box = document.querySelector('#products')!;
const cloud = box.querySelector<HTMLElement>('[data-grain]')!;
const stage = box.querySelector<HTMLElement>('.stage')!;
const names = [...box.querySelectorAll<HTMLButtonElement>('[data-show]')];
const lines = [...box.querySelectorAll<HTMLElement>('[data-line]')];
const items = [...box.querySelectorAll<HTMLElement>('[data-item]')];
let chosen = '';
let shown = '';
let timer = 0;

/** Where each product stands when `id` is in front. The style sheet knows, so it is asked without showing anything. */
function places(id: string) {
  const now = stage.dataset.on ?? '';
  stage.classList.add('quiet');
  stage.dataset.on = id;
  const base = cloud.getBoundingClientRect();
  const all = items.map((item) => { const r = item.getBoundingClientRect(); return { x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height }; });
  stage.dataset.on = now;
  stage.getBoundingClientRect();
  stage.classList.remove('quiet');
  return { all, width: base.width, height: base.height };
}
/** All products that stand behind, drawn as one picture for the grains. */
async function picture(form: string, night: boolean) {
  const id = form.split('-')[1] ?? '';
  const images = await Promise.all(items.map(async (item) => {
    const image = item.querySelector<HTMLImageElement>(night ? 'img.dark' : 'img.day') ?? item.querySelector('img')!;
    image.loading = 'eager';
    await image.decode();
    const file = new Image();
    file.src = image.currentSrc;
    await file.decode();
    return file;
  }));
  const { all, width, height } = places(id);
  const scale = 900 / width;
  const canvas = new OffscreenCanvas(900, Math.round(height * scale));
  const pen = canvas.getContext('2d')!;
  pen.scale(scale, scale);
  pen.fillStyle = night ? '#000' : '#fff';
  pen.fillRect(0, 0, width, height);
  for (const [i, item] of items.entries()) {
    const { x, y, w, h } = all[i];
    const name = item.dataset.item!;
    const round = name === 'tronergy' ? w * 0.016 : w * (name === 'sendy' ? 0.168 : 0.09);
    pen.save();
    pen.beginPath();
    pen.roundRect(x, y, w, h, round);
    pen.clip();
    pen.fillStyle = night ? '#000' : '#fff';
    pen.fillRect(x, y, w, h);
    if (name !== id) pen.drawImage(images[i], x, y, w, h);
    pen.restore();
    if (name === id) continue;
    pen.lineWidth = name === 'gasless' && !night ? w * 0.03 : 1.6;
    pen.strokeStyle = night ? '#777' : name === 'tronergy' ? '#444' : '#0b0d0f';
    pen.beginPath();
    pen.roundRect(x + 1, y + 1, w - 2, h - 2, round);
    pen.stroke();
  }
  return createImageBitmap(canvas);
}
const again = compose(cloud, picture);
let size = '';
let wait = 0;
new ResizeObserver(() => {
  const next = `${cloud.clientWidth} ${cloud.clientHeight}`;
  if (size && next !== size) { clearTimeout(wait); wait = window.setTimeout(again, 200); }
  size = next;
}).observe(cloud);

/** A film plays once and rests on its last frame, so nothing moves while people read. */
function film(id: string) {
  for (const item of items) {
    const video = item.querySelector('video');
    if (!video) continue;
    if (item.dataset.item !== id) {
      video.pause();
      video.classList.remove('run');
      continue;
    }
    const src = (root.classList.contains('night') ? video.dataset.night : video.dataset.day)!;
    if (video.getAttribute('src') !== src) video.src = src;
    video.currentTime = 0;
    video.play().then(() => video.classList.add('run'), () => { /* The picture stays. */ });
  }
}
const group = (id: string) => (id ? `group-${id}` : 'group');
function show(id: string) {
  if (id === shown) return;
  shown = id;
  stage.dataset.on = id;
  for (const line of lines) line.classList.toggle('on', line.dataset.line === id);
  for (const name of names) name.setAttribute('aria-pressed', String(name.dataset.show === id));
  gather(cloud, group(id));
  film(id);
}
const soon = (id: string, after: number) => { clearTimeout(timer); timer = window.setTimeout(show, after, id); };
const choose = (id: string) => { clearTimeout(timer); chosen = chosen === id ? '' : id; show(chosen); };

for (const el of [...names, ...items]) {
  const id = (el.dataset.show ?? el.dataset.item)!;
  el.addEventListener('click', () => choose(id));
  el.addEventListener('pointerenter', (event) => { if (event.pointerType === 'mouse') soon(id, 200); });
}
box.addEventListener('pointerleave', (event) => { if ((event as PointerEvent).pointerType === 'mouse') soon(chosen, 260); });
// Once the page is quiet, the other pictures are made ready.
const quiet = () => setTimeout(() => once(stage, () => { for (const { dataset } of items) bring(cloud, group(dataset.item!)); }), 2600);
if (document.readyState === 'complete') quiet(); else addEventListener('load', quiet);
addEventListener('tone', () => film(shown));

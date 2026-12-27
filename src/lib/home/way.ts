import { follow } from '../grain';

/** From idea to launch: the scroll says between which two steps the reader is, and the grains go there. */
const box = document.querySelector('.view [data-grain]')!;
const view = document.querySelector('.view')!;
const steps = [...document.querySelectorAll('.way li')];
const beside = matchMedia('(width > 900px)');
let near = false;
let asked = 0;

function read() {
  asked = 0;
  const [first, second] = steps.map((step) => step.getBoundingClientRect());
  // On a phone the words pass under the picture, so the line of reading stands lower.
  const line = beside.matches ? innerHeight * 0.52 : (view.getBoundingClientRect().bottom + innerHeight) / 2;
  const at = (line - (first.top + first.height / 2)) / (second.top - first.top);
  follow(box, Math.max(0, Math.min(steps.length - 1, at)));
}
const ask = () => { if (near && !asked) asked = requestAnimationFrame(read); };
new IntersectionObserver((list) => { near = list[list.length - 1].isIntersecting; if (near) read(); }, { rootMargin: '50% 0px' }).observe(document.querySelector('.way')!);
addEventListener('scroll', ask, { passive: true });
addEventListener('resize', ask);

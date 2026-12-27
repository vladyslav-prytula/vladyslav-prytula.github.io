import { limit } from '../../limit';
import { bring, show } from '../grain';
import { once } from '../strands';

/** The example of an order through Claude: move the limit and see which orders the server accepts. */
const input = document.querySelector<HTMLInputElement>('#cap')!;
const reply = document.querySelector('#reply')!;
const amount = document.querySelector('#amount')!;
const box = document.querySelector('.talk [data-grain]')!;

function set() {
  const cap = Number(input.value);
  const fits = limit.fits(cap);
  amount.textContent = limit.money(cap);
  input.setAttribute('aria-valuetext', limit.money(cap));
  input.style.setProperty('--at', String(cap / limit.most));
  if (reply.textContent !== limit.replies[fits]) reply.textContent = limit.replies[fits];
  show(box, `orders-${fits}`);
}
input.addEventListener('input', set);
set();
once(box, () => { for (const fits of [0, 1, 2, 3]) bring(box, `orders-${fits}`); }, 0.2);

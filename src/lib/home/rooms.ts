import { show } from '../grain';
import { still } from '../pace';
import { once, pause } from '../strands';

/** One payment goes out to a hundred people. Then the same grains become the app that does it. */
const box = document.querySelector('#gasless [data-grain]')!;
once(box, async () => { if (!still()) await pause(2600); show(box, 'gasless'); }, 0.6);

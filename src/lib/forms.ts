/** Every shape is a list of grains: x, y, z, and how bright the grain is at night. */
const TAU = Math.PI * 2;
const { random, sin, cos, sqrt, max, floor } = Math;
/** Grains differ a little in brightness, so a night form never looks flat. */
const vary = () => 0.35 + 1.3 * random() ** 2;

function shape(count: number, place: (i: number) => [number, number, number, number]) {
  const out = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) out.set(place(i), i * 4);
  return out;
}

/** An even sphere, which the shader folds into the opening form. */
export function sphere(count: number) {
  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const y = 1 - (2 * (i + 0.5)) / count;
    const r = sqrt(1 - y * y);
    out.set([cos(i * 2.399963) * r, y, sin(i * 2.399963) * r], i * 3);
  }
  return out;
}

/**
 * Scatters grains over a picture that ends up `tall` units high. By day the dark parts attract them, by night the bright ones.
 * `halo` lets some grains float loosely around the picture. A z above 5 marks them for the shader.
 * `round` is the corner radius as a part of the width. At night a share of the grains draws the outline, which black would hide.
 */
export function picture(count: number, image: ImageBitmap, tall: number, bright: boolean, round: number, halo = false) {
  const w = Math.min(900, image.width);
  const h = Math.round((w * image.height) / image.width);
  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.fillStyle = bright ? '#000' : '#fff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(image, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  const sums = new Float32Array(w * h);
  let sum = 0;
  for (let i = 0; i < sums.length; i++) {
    const light = (data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11) / 255;
    sum += bright ? light ** 1.4 : (1 - light) ** 2;
    sums[i] = sum;
  }
  const scale = tall / h;
  const outline = bright && round > 0 ? 0.12 : 0;
  const [W, H, R] = [w * scale, tall, w * scale * round];
  const edge = (): [number, number] => {
    // Straight sides and corners get grains by their length.
    const arc = (Math.PI / 2) * R;
    let at = random() * (2 * (W - 2 * R) + 2 * (H - 2 * R) + 4 * arc);
    const [sideX, sideY] = [random() < 0.5 ? 1 : -1, random() < 0.5 ? 1 : -1];
    if ((at -= 4 * arc) < 0) {
      const angle = random() * (Math.PI / 2);
      return [sideX * (W / 2 - R + cos(angle) * R), sideY * (H / 2 - R + sin(angle) * R)];
    }
    if ((at -= 2 * (W - 2 * R)) < 0) return [(random() - 0.5) * (W - 2 * R), (sideY * H) / 2];
    return [(sideX * W) / 2, (random() - 0.5) * (H - 2 * R)];
  };
  return shape(count, () => {
    if (random() < outline) return [...edge(), 0, 0.3 * vary()];
    const pick = random() * sum;
    let a = 0;
    let b = sums.length - 1;
    while (a < b) {
      const mid = (a + b) >> 1;
      if (sums[mid] < pick) a = mid + 1; else b = mid;
    }
    const [x, y] = [((a % w) + random() - w / 2) * scale, (h / 2 - floor(a / w) - random()) * scale];
    if (halo && random() < 0.17) {
      const far = 0.14 + 0.5 * random() ** 2;
      return [x + bell() * far, y + bell() * far * 0.7 + 0.06, 10 + random(), 0.3 * vary()];
    }
    return [x, y, 0, (outline ? 0.42 : 0.2) * vary()];
  });
}

/** Lit from the upper left, like a moon. */
const moon = (x: number, y: number) => 0.05 + 0.95 * max(0, -0.55 * x + 0.62 * y + 0.56 * sqrt(max(0, 1 - x * x - y * y))) ** 1.5;

/** A point on a ball seen from the front. More grains fall in its shadow, so it looks round by day too. */
function ball(): [number, number] {
  for (;;) {
    const angle = random() * TAU;
    const r = sqrt(random());
    const [x, y] = [cos(angle) * r, sin(angle) * r];
    const lit = max(0, -0.55 * x + 0.62 * y + 0.56 * sqrt(max(0, 1 - r * r)));
    if (random() < 0.1 + 0.9 * (1 - lit) ** 1.7 + r ** 14 * 0.5) return [x, y];
  }
}

/** One payment going out to a hundred people. */
export function hundred(count: number) {
  const people = Array.from({ length: 100 }, (_, k) => {
    const r = 0.2 * sqrt(k + 11);
    return [cos(k * 2.399963) * r, sin(k * 2.399963) * r, 0.045 + 0.034 * ((k * 0.618) % 1)] as const;
  });
  return shape(count, () => {
    const kind = random();
    if (kind < 0.24) { const [x, y] = ball(); return [x * 0.42, y * 0.42, 0, moon(x, y) * 0.55 * vary()]; }
    const [px, py, size] = people[floor(random() * 100)];
    if (kind < 0.62) { const [x, y] = ball(); return [px + x * size, py + y * size, 0, moon(x, y) * 0.8 * vary()]; }
    // The way there, thinner towards the person. A few grains are still looking for it.
    const reach = Math.hypot(px, py);
    const way = 0.42 + (reach - 0.47) * random() ** 1.7;
    const loose = (random() + random() - 1) * (random() < 0.25 ? 0.12 : 0.008);
    return [(px / reach) * way - (py / reach) * loose, (py / reach) * way + (px / reach) * loose, 0, 0.5 * vary()];
  });
}

/** Many lines of work, one gate they all have to pass. */
export function gate(count: number) {
  const lines = 46;
  return shape(count, () => {
    const kind = random();
    if (kind < 0.07) {
      const side = random() < 0.5 ? 1 : -1;
      return [0.55 + (random() - 0.5) * 0.012, side * (0.17 + random() ** 1.8 * 1.8), 0, 0.7 * vary()];
    }
    // Dense where the lines meet, loose where they begin.
    const k = floor(random() * lines);
    const spread = k / (lines - 1) - 0.5;
    const t = 1 - random() ** 1.35;
    const e = t * t * (3 - 2 * t);
    const loose = (random() + random() + random() - 1.5) * (random() < 0.3 ? 0.22 * (1 - t) + 0.01 : 0.006);
    if (kind < 0.72) {
      const wave = (sin(t * 4 + k * 1.7) * 0.13 + sin(t * 9 + k * 4.1) * 0.03) * (1 - e);
      return [-2.7 + t * 3.25, spread * 4 * (1 - e) + spread * 0.26 * e + wave + loose, sin(k * 2.1) * 0.9 * (1 - e), 0.42 * vary()];
    }
    return [0.55 + random() * 2.15, spread * 0.26 + loose * 0.4, 0, 0.34 * vary()];
  });
}

/** The folded body as a finished picture, for computers where the shader can't draw it. */
export function body(count: number) {
  const fold = ([x, y, z]: number[]) => {
    const wide = sin(x * 2.6 + 1.6 * sin(y * 2.1 + 0.4)) * cos(y * 2.4 - 1.2 * z + 0.7) + 0.6 * sin(z * 2.2 + 1.4 * x - y);
    const fine = sin(x * 5.2 + 2.6 * y + 1.8 * wide) * cos(z * 4.1 - 3.2 * y);
    const r = 1.42 + wide * 0.46 + fine * 0.2;
    return [x * r, y * r, z * r];
  };
  const unit = (v: number[]) => { const l = Math.hypot(...v); return v.map((n) => n / l); };
  const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  return shape(count, () => {
    for (;;) {
      const h = 1 - 2 * random();
      const angle = random() * TAU;
      const d = [cos(angle) * sqrt(1 - h * h), h, sin(angle) * sqrt(1 - h * h)];
      const u = unit(cross(Math.abs(h) < 0.95 ? [0, 1, 0] : [1, 0, 0], d));
      const v = cross(d, u);
      const p = fold(d);
      const [a, b] = [u, v].map((way) => fold(unit(d.map((n, i) => n + way[i] * 0.03))).map((n, i) => n - p[i]));
      const n = unit(cross(a, b));
      if (n[2] < 0) continue;
      const light = (-0.52 * n[0] + 0.71 * n[1] + 0.47 * n[2]) * 0.5 + 0.5;
      if (random() < (1 - light) ** 1.7 * 1.5 + (1 - n[2]) ** 2.8 * 0.8) return [p[0], p[1], 0, 0.3 * vary()];
    }
  });
}

/** Between -1.5 and 1.5, mostly near 0. */
const bell = () => random() + random() + random() - 1.5;

/** An idea in somebody's head: many threads, not one line yet. */
export function idea(count: number) {
  const threads = 54;
  return shape(count, () => {
    const s = floor(random() * threads) / threads;
    const u = random() * TAU;
    const size = 0.72 + 0.5 * s;
    const off = random() < 0.2 ? 0.1 : 0.007;
    return [
      (1.4 * sin(u + s * 0.9) + 0.5 * sin(3 * u + 1.1 + s * 2.1)) * size + bell() * off,
      (1.3 * cos(u + 0.2 - s * 1.1) + 0.5 * sin(2 * u + 0.6 + s * 2.6)) * size + bell() * off,
      1.1 * sin(2 * u + s * 3.4) * size + bell() * off,
      0.42 * vary(),
    ];
  });
}

/** A part of a drawn screen: its place in hundredths of the screen, how round it is, and how dense its grains are. */
type Piece = [x: number, y: number, w: number, h: number, round: number, dense: number];
const screens: Record<string, Piece[]> = {
  first: [[12, 9, 34, 3, 1.5, 1], [12, 17, 76, 31, 7, 0.34], [12, 54, 76, 2.6, 1.3, 1], [12, 60, 52, 2.6, 1.3, 1], [12, 82, 76, 9, 9, 1.15]],
  list: [[12, 9, 46, 3, 1.5, 1], [12, 18, 76, 13, 6, 0.36], [12, 34, 76, 13, 6, 0.36], [12, 50, 76, 13, 6, 0.36], [12, 66, 76, 13, 6, 0.36], [12, 84, 76, 7, 8, 1.1]],
  store: [[12, 10, 27, 12.6, 7, 1.2], [46, 11, 42, 3, 1.5, 1], [46, 16.6, 24, 4.6, 4, 1.1], [12, 31, 23, 32, 5, 0.42], [38.5, 31, 23, 32, 5, 0.42], [65, 31, 23, 32, 5, 0.42], [12, 71, 76, 2.4, 1.2, 1], [12, 77, 60, 2.4, 1.2, 1], [12, 83, 68, 2.4, 1.2, 1]],
};
/** A phone whose screen is drawn with grains. `loose` leaves it unfinished. */
function drawn(kind: string, cx: number, cy: number, tall: number, loose = 0) {
  const wide = tall * 0.485;
  const [w, h, r] = [wide / 2, tall / 2, wide * 0.17];
  const pieces = screens[kind];
  // A hundredth across is not as long as a hundredth down, so the pieces keep their own scale.
  const [ux, uy] = [wide / 100, tall / 100];
  const sums: number[] = [];
  let sum = 0;
  for (const [, , pw, ph, , dense] of pieces) sums.push(sum += pw * ux * ph * uy * dense);
  const [long, arc] = [2 * (2 * w - 2 * r) + 2 * (2 * h - 2 * r), TAU * r];
  return (): [number, number, number] => {
    const free = () => bell() * (loose * 0.6 + (random() < 0.1 ? 0.045 : 0.003));
    if (random() < 0.34) {
      const thick = (random() - 0.5) * 0.05;
      let at = random() * (long + arc);
      const [sx, sy] = [random() < 0.5 ? 1 : -1, random() < 0.5 ? 1 : -1];
      if ((at -= arc) < 0) { const a = (random() * TAU) / 4; return [cx + sx * (w - r + cos(a) * (r + thick)) + free(), cy + sy * (h - r + sin(a) * (r + thick)) + free(), free()]; }
      if ((at -= 2 * (2 * w - 2 * r)) < 0) return [cx + (random() - 0.5) * (2 * w - 2 * r) + free(), cy + sy * (h + thick) + free(), free()];
      return [cx + sx * (w + thick) + free(), cy + (random() - 0.5) * (2 * h - 2 * r) + free(), free()];
    }
    const pick = random() * sum;
    const [px, py, pw, ph, pr] = pieces[sums.findIndex((s) => s >= pick)];
    const [W, H] = [pw * ux, ph * uy];
    const R = Math.min(pr * ux, W / 2, H / 2);
    for (;;) {
      const [x, y] = [random() * W, random() * H];
      const [dx, dy] = [max(R - x, x - (W - R), 0), max(R - y, y - (H - R), 0)];
      if (dx * dx + dy * dy <= R * R) return [cx - w + px * ux + x + free(), cy + h - py * uy - y + free(), free()];
    }
  };
}
const from = (count: number, parts: [share: number, place: () => [number, number, number], bright?: number][]) => shape(count, () => {
  let pick = random();
  for (const [share, place, bright = 0.42] of parts) if ((pick -= share) < 0) return [...place(), bright * vary()];
  return [...parts[0][1](), 0.42 * vary()];
});

/** The first small task: one screen of the app. */
export const first = (count: number) => from(count, [[1, drawn('first', 0, 0, 4.3)]]);
/** Every week brings more. The last of the three screens is still on its way. */
export const app = (count: number) => from(count, [[0.42, drawn('list', 0, 0, 3.7)], [0.35, drawn('first', -1.5, 0, 2.55)], [0.23, drawn('first', 1.5, 0, 2.55, 0.17)]]);
/** The app goes out to people. */
export function launch(count: number) {
  const ways = 48;
  const ends = Array.from({ length: ways }, (_, k) => {
    const s = (k / (ways - 1)) * 2 - 1;
    return [s * 2.08, 2.2 - s * s * 0.8 - 0.42 * ((k * 0.618) % 1), 0.045 + 0.05 * ((k * 0.382) % 1), s] as const;
  });
  const people = (): [number, number, number] => { const [x, y, size] = ends[floor(random() * ways)]; const [bx, by] = ball(); return [x + bx * size, y + by * size, 0]; };
  const way = (): [number, number, number] => {
    const [x, y, size, s] = ends[floor(random() * ways)];
    const t = random() ** 0.8;
    const e = t * t * (1.6 - 0.6 * t);
    const off = bell() * (random() < 0.22 ? 0.07 * t : 0.004);
    return [s * 0.09 + (x - s * 0.09) * e + sin(t * 7 + s * 9) * 0.05 * t * (1 - t) * 4 + off, 0.5 + (y - size - 0.5) * t + off, sin(s * 5) * 0.4 * e];
  };
  return from(count, [[0.5, drawn('store', 0, -0.88, 2.7)], [0.14, people, 0.7], [0.36, way, 0.4]]);
}

/** Three orders and the limit, in the middle of the box for any number that fits. Those that fit have passed the gate, the others fall apart in front of it. */
export const orders = (fits: number) => (count: number) => shape(count, () => {
  const kind = random();
  const shift = (1.5 - fits) * 0.49;
  if (kind < 0.1) return [shift + (random() - 0.5) * 0.02, (random() < 0.5 ? 1 : -1) * (0.09 + random() ** 1.5 * 0.86), 0, 0.7 * vary()];
  if (kind < 0.18) return [(random() - 0.5) * 6.4, bell() * 0.008, 0, 0.4 * vary()];
  const k = floor(random() * 3);
  const [x, y] = ball();
  if (k < fits) return [shift + 0.72 + (fits - 1 - k) * 0.98 + x * 0.4, y * 0.4, 0, moon(x, y) * 0.75 * vary()];
  const far = random() ** 0.7;
  return [shift - 0.72 - (k - fits) * 0.98 + x * 0.4 + bell() * 0.42 * far - 0.1 * far, y * 0.4 + bell() * 0.42 * far, bell() * 0.3, 0.3 * vary()];
});

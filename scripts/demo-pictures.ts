/**
 * Sample background pictures for the demo academy, drawn in code: grey ridges, dunes and a skyline. Only the demo
 * uses these. Real pictures are photos the admin chooses, and the site only accepts those as JPEG.
 */
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { courseModule, lessonCover, moduleCover } from "@/db/schema";

const W = 1600;
const H = 900;
const grey = (v: number) => `rgb(${Array(3).fill(Math.round(v)).join()})`;

/** The same numbers every time for the same picture */
function numbers(seed: number) {
  let s = seed * 7919 + 17;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

const svg = (sky: [number, number], body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="s" x2="0" y2="1"><stop stop-color="${grey(sky[0])}"/><stop offset="1" stop-color="${grey(sky[1])}"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#s)"/>${body}</svg>`;

/** Mountain ridges in fog, darker towards the front */
function ridges(seed: number) {
  const rand = numbers(seed);
  const layers = Array.from({ length: 6 }, (_, i) => {
    let line = [0.5, 0.5].map(() => rand());
    // Halve every stretch and shift its middle, a little less each round
    for (let step = 0.55; line.length < 260; step *= 0.52) line = line.flatMap((y, k) => (k ? [(line[k - 1]! + y) / 2 + (rand() - 0.5) * step, y] : [y]));
    const top = 210 + i * 105;
    const points = line.map((y, k) => `${((k / (line.length - 1)) * W).toFixed(0)},${(top + (y - 0.5) * (300 - i * 18)).toFixed(0)}`);
    return `<path fill="${grey(186 - i * 33)}" d="M0,${H}L${points.join("L")}L${W},${H}Z"/>`;
  });
  return svg([226, 200], `<circle cx="${1050 + rand() * 300}" cy="${130 + rand() * 60}" r="62" fill="${grey(246)}"/>${layers.join("")}`);
}

/** Dunes at night: the top of each one catches the light */
function dunes(seed: number) {
  const rand = numbers(seed);
  const [a, b, c] = [rand() * 6, rand() * 6, rand() * 6];
  const light = `<linearGradient id="l" x2="0" y2="1"><stop stop-color="${grey(168)}"/><stop offset=".3" stop-color="${grey(58)}"/><stop offset="1" stop-color="${grey(18)}"/></linearGradient>`;
  const layers = Array.from({ length: 7 }, (_, i) => {
    const points = Array.from({ length: 61 }, (_, k) => {
      const x = k / 60;
      const y = 150 + i * 105 + Math.sin(x * 4.2 + a + i * 1.3) * 80 + Math.sin(x * 2 + b - i * 0.9) * 60 + Math.sin(x * 7 + c + i) * 14;
      return `${(x * W).toFixed(0)},${y.toFixed(1)}`;
    });
    return `<path fill="url(#l)" d="M${points.join("L")}L${W},${H}L0,${H}Z"/>`;
  });
  return svg([12, 40], light + layers.join(""));
}

/** A city at dusk, with some lights still on */
function skyline(seed: number) {
  const rand = numbers(seed);
  const rows = [0, 1, 2].map((row) => {
    let out = "";
    for (let x = -20; x < W; ) {
      const width = 64 + rand() * 90;
      const top = 230 + row * 130 + rand() * 230;
      out += `<path fill="${grey(134 - row * 50)}" d="M${x.toFixed(0)},${H}V${top.toFixed(0)}h${width.toFixed(0)}V${H}Z"/>`;
      for (let y = top + 22; row > 0 && y < H - 20; y += 30) for (let wx = x + 14; wx < x + width - 18; wx += 22) if (rand() < 0.22) out += `<path fill="${grey(150 + rand() * 90)}" d="M${wx.toFixed(0)},${y.toFixed(0)}h9v14h-9Z"/>`;
      x += width + (rand() < 0.3 ? 14 : 3);
    }
    return out;
  });
  return svg([92, 214], rows.join(""));
}

const kinds = [ridges, dunes, skyline];
const picture = (kind: number, seed: number) => Buffer.from(kinds[kind % kinds.length]!(seed));

/** For the first four modules and four sub modules in each. The rest go without, to show what that looks like. */
export async function addSamplePictures() {
  const modules = await db.query.courseModule.findMany({
    orderBy: [asc(courseModule.position)],
    limit: 4,
    with: { lessons: { columns: { id: true }, orderBy: (l, { asc: up }) => [up(l.position)], limit: 4 } },
  });
  const contentType = "image/svg+xml";
  // One that has a picture already keeps it
  await db.insert(moduleCover).values(modules.map((m, i) => ({ moduleId: m.id, contentType, data: picture(i, i + 1) }))).onConflictDoNothing();
  const lessons = modules.flatMap((m, i) => m.lessons.map((l, k) => ({ lessonId: l.id, contentType, data: picture(i + k + 1, 10 + i * 4 + k) })));
  await db.insert(lessonCover).values(lessons.map((l) => ({ ...l, small: l.data }))).onConflictDoNothing();
}

import { PNG } from 'pngjs';
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '../../test-results/shots');
const [a, b] = ['original', process.argv[2] || 'react'];
const records = [];
let max = 0,
  changed = 0,
  count = 0,
  missing = 0;
for (const file of fs
  .readdirSync(path.join(root, a))
  .filter((s) => s.endsWith('.png'))
  .sort()) {
  const right = path.join(root, b, file);
  if (!fs.existsSync(right)) {
    missing++;
    continue;
  }
  const orig = fs.readFileSync(path.join(root, a, file));
  const test = fs.readFileSync(right);
  const [name, width] = file
    .slice(0, -4)
    .match(/^(.+)-(\d+)$/)
    .slice(1);
  let n = 0,
    x1 = +width,
    x2 = 0,
    y1 = 900,
    y2 = 0;
  count++;
  if (!orig.equals(test)) {
    const old = PNG.sync.read(orig),
      now = PNG.sync.read(test);
    const f = new Uint32Array(old.data.buffer, old.data.byteOffset, old.width * old.height);
    const t = new Uint32Array(now.data.buffer, now.data.byteOffset, now.width * now.height);
    for (let i = 0; i < f.length; i++) {
      if (f[i] === t[i]) continue;
      n++;
      const x = i % width,
        y = Math.trunc(i / width);
      x1 = Math.min(x1, x);
      y1 = Math.min(y1, y);
      x2 = Math.max(x2, x);
      y2 = Math.max(y2, y);
    }
  }
  if (n) changed++;
  max = Math.max(max, n);
  records.push({ name, width: +width, n, rect: n ? [x1, y1, x2, y2] : [] });
}
const result = Object.groupBy(records, (x) => x.name);
console.log({ count, missing, changed, max });
for (const [name, list] of Object.entries(result))
  if (list.some((r) => r.n))
    console.log(name, list.map((r) => r.n).join('/'), list.find((r) => r.width === 1440)?.rect || '');
fs.writeFileSync(path.join(root, b + '.json'), JSON.stringify(records, null, 2));

if (missing || count !== 273 || changed) process.exitCode = 1;

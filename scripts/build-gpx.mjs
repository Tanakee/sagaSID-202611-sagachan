// デモ用ルート (src/data/routes.json) から Xcode の位置シミュレーション用 GPX を作る。
// 実行: node scripts/build-gpx.mjs
// 使い方: iPhone を Mac につないで Xcode から実行 → Debug > Simulate Location > gpx/*.gpx を選ぶ
//        （アプリを閉じていても位置が動くので、バックグラウンド通知のデモができる）
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const STEP_M = 300; // 1点あたりの距離
const SECONDS_PER_POINT = 2; // 1点あたりの秒数（300m / 2秒 ≒ 時速540km の早送り）

const routes = JSON.parse(await readFile(new URL('../src/data/routes.json', import.meta.url), 'utf8')).routes;

const R = 6371000;
const rad = (d) => (d * Math.PI) / 180;
function meters([lng1, lat1], [lng2, lat2]) {
  const a =
    Math.sin(rad(lat2 - lat1) / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

function densify(points) {
  const out = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b] = [points[i], points[i + 1]];
    const n = Math.max(1, Math.round(meters(a, b) / STEP_M));
    for (let k = 0; k < n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  out.push(points.at(-1));
  return out;
}

const dir = new URL('../gpx/', import.meta.url);
await mkdir(dir, { recursive: true });

for (const r of routes) {
  const start = Date.UTC(2026, 0, 1, 0, 0, 0);
  const wpts = densify(r.points)
    .map(([lng, lat], i) => {
      const time = new Date(start + i * SECONDS_PER_POINT * 1000).toISOString();
      return `  <wpt lat="${lat.toFixed(6)}" lon="${lng.toFixed(6)}"><time>${time}</time></wpt>`;
    })
    .join('\n');
  const gpx = `<?xml version="1.0"?>\n<gpx version="1.1" creator="saga-lock">\n  <name>${r.name}</name>\n${wpts}\n</gpx>\n`;
  await writeFile(new URL(`${r.id}.gpx`, dir), gpx);
  console.log('wrote', `gpx/${r.id}.gpx`);
}

// OpenFreeMap の dark スタイルを取得し、黒×ピンクの配色に塗り替えて保存する。
// 実行: node scripts/build-map-style.mjs
import { writeFile } from 'node:fs/promises';

const SRC = 'https://tiles.openfreemap.org/styles/dark';
const OUT = new URL('../src/data/map-style.json', import.meta.url);

const PINK = '#ff4fa3';
const PINK_DIM = '#7a2352';
const PINK_FAINT = '#3a1428';
const BG = '#0a0609';
const WATER = '#140a16';

const res = await fetch(SRC);
if (!res.ok) throw new Error(`style fetch failed: ${res.status}`);
const style = await res.json();

// 県境を目立たせるため、細かい線（一般道・小道・鉄道・空港・地図側の行政界など）は描かない
const HIDDEN = [
  /^highway_path/,
  /^highway_minor/,
  /^highway_major_subtle/,
  /^highway_motorway_subtle/,
  /^highway_name/,
  /^road_/,
  /^railway/,
  /^aeroway/,
  /^boundary_/,
  /^building/,
  /^landuse_residential/,
  /^place_suburb/,
  /^place_other/,
  /^water_name/,
];

style.layers = style.layers.filter((l) => !HIDDEN.some((re) => re.test(l.id)));

for (const layer of style.layers) {
  const p = (layer.paint ??= {});
  const id = layer.id;

  if (layer.type === 'background') p['background-color'] = BG;
  if (id === 'water' || id === 'waterway') {
    p[layer.type === 'fill' ? 'fill-color' : 'line-color'] = WATER;
  }
  // 道路は高速と主要道だけ、県境より目立たない暗い色で残す
  if (id.startsWith('highway_motorway_inner')) {
    p['line-color'] = PINK_DIM;
    p['line-opacity'] = 0.7;
  }
  if (id.startsWith('highway_motorway_casing')) p['line-color'] = PINK_FAINT;
  // 主要道は数が多いので、ズームインしたときだけ表示する
  if (id.startsWith('highway_major')) layer.minzoom = 11;
  if (id === 'highway_major_inner') p['line-color'] = '#24101c';
  if (id === 'highway_major_casing') p['line-color'] = PINK_FAINT;
  if (layer.type === 'symbol' && id.startsWith('place_')) {
    p['text-color'] = '#d98ab3';
    p['text-halo-color'] = 'rgba(0,0,0,0.85)';
  }
}

style.name = 'saga-lock-dark';
await writeFile(OUT, JSON.stringify(style));
console.log('wrote', OUT.pathname, style.layers.length, 'layers');

#!/usr/bin/env node
// 生成世界地图几何数据 data/map.json（供界面绘制可点击的价格水平地图）。
// Build the world-map geometry (data/map.json) used by the clickable price-level map.
//
// 数据 / Data
//   Natural Earth 1:110m 陆地国界（公有领域），取自 world-atlas 2.0.2 打包的 TopoJSON。
//   Natural Earth 1:110m country boundaries (public domain) via the TopoJSON bundled in world-atlas 2.0.2.
//   首次运行会下载 npm 包并缓存到 .cache/，之后可离线复用。
//   The npm tarball is downloaded once and cached in .cache/, so later runs work offline.
//
// 投影 / Projection
//   Equal Earth（Šavrič, Patterson & Jenny, 2018），按 d3-geo / PROJ 的正向公式实现。
//   Equal Earth (Šavrič, Patterson & Jenny, 2018), forward equations as implemented by d3-geo / PROJ.
//
// 用法 / Usage
//   node scripts/build-map.mjs            写入 data/map.json / write data/map.json
//   node scripts/build-map.mjs --report   额外打印诊断信息 / also print diagnostics
//
// 环境变量 / Environment
//   WORLD_ATLAS_URL   覆盖下载地址（例如镜像站）/ override the tarball URL (e.g. a mirror)
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { ISO_NUMERIC } from './lib/iso-numeric.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(ROOT, 'data/map.json');
const ECONOMIES = resolve(ROOT, 'data/economies.json');
const CACHE = resolve(ROOT, '.cache/world-atlas-2.0.2.tgz');
const SRC = process.env.WORLD_ATLAS_URL ?? 'https://registry.npmjs.org/world-atlas/-/world-atlas-2.0.2.tgz';
const MEMBER = 'package/countries-110m.json';
const REPORT = process.argv.includes('--report');

const WIDTH = 960; // 输出坐标系的宽度（px），界面用 viewBox 缩放 / output width; the UI scales it with viewBox
const PAD = 5; // viewBox 四周留白，避免边缘圆点被裁切 / viewBox padding so edge dots are not clipped
const MIN_RING_AREA = 0.8; // 小于此面积（px²）的环被丢弃，但每个要素至少保留最大的环 / rings below this are dropped; the largest ring always survives
const DOT_AREA = 25; // 总面积小于此值（px²）的经济体额外绘制“首都圆点”标记 / economies below this (px²) also get a capital-city dot

// 世界银行元数据中没有坐标的经济体，手工补充首都经纬度。/ Capitals missing from World Bank metadata, supplied by hand.
const FALLBACK_LL = { CUW: [-68.99, 12.11], SXM: [-63.05, 18.03] };

// 不进入输出的要素：南极洲没有数据，裁掉可为其余陆地多留一成高度。/ Left out: Antarctica has no data, and cropping it frees a tenth of the height.
const SKIP = new Set(['ATA']);

// 无 ISO 数字代码、需要按名称对应的要素。/ Features that have no numeric id and are matched by name.
const BY_NAME = { Kosovo: 'XKX', 'N. Cyprus': 'X:Northern Cyprus', Somaliland: 'X:Somaliland' };

// Equal Earth 系数 / Equal Earth coefficients
const A1 = 1.340264;
const A2 = -0.081106;
const A3 = 0.000893;
const A4 = 0.003796;
const M = Math.sqrt(3) / 2;
const DEG = Math.PI / 180;

const log = (zh, en = '') => console.log(`${zh}${en ? `  ${en}` : ''}`);

/** 读取 tar.gz 中的单个文件（不解压到磁盘）。/ Read one member of a tar.gz without touching the disk. */
function readTarMember(gzipped, name) {
  const buf = gunzipSync(gzipped);
  for (let off = 0; off + 512 <= buf.length; ) {
    const header = buf.toString('utf8', off, off + 512);
    const member = header.slice(0, 100).replace(/\0.*$/, '');
    if (!member) break;
    const size = parseInt(header.slice(124, 136).replace(/\0.*$/, '').trim(), 8) || 0;
    const type = buf[off + 156];
    if (member === name && (type === 48 || type === 0)) return buf.subarray(off + 512, off + 512 + size);
    off += 512 + Math.ceil(size / 512) * 512;
  }
  throw new Error(`${name} not found in archive / 未在压缩包中找到`);
}

async function loadTopology() {
  if (!existsSync(CACHE)) {
    log('正在下载 world-atlas…', 'Downloading world-atlas…');
    const res = await fetch(SRC, { redirect: 'follow' });
    if (!res.ok) throw new Error(`download failed: HTTP ${res.status} (${SRC})`);
    await mkdir(dirname(CACHE), { recursive: true });
    await writeFile(CACHE, Buffer.from(await res.arrayBuffer()));
  }
  return JSON.parse(readTarMember(await readFile(CACHE), MEMBER).toString('utf8'));
}

/** TopoJSON 弧线 → 绝对经纬度坐标。/ TopoJSON arcs → absolute [lon, lat] coordinates. */
function decodeArcs(topology) {
  const t = topology.transform;
  return topology.arcs.map((arc) => {
    if (!t) return arc;
    let x = 0;
    let y = 0;
    return arc.map(([dx, dy]) => {
      x += dx;
      y += dy;
      return [x * t.scale[0] + t.translate[0], y * t.scale[1] + t.translate[1]];
    });
  });
}

/** Equal Earth 正向投影（单位：地球半径）。/ Equal Earth forward projection, in Earth radii. */
function projectRaw(lon, lat) {
  const l = Math.asin(M * Math.sin(lat * DEG));
  const l2 = l * l;
  const l6 = l2 * l2 * l2;
  return [
    ((lon * DEG) * Math.cos(l)) / (M * (A1 + 3 * A2 * l2 + l6 * (7 * A3 + 9 * A4 * l2))),
    l * (A1 + A2 * l2 + l6 * (A3 + A4 * l2)),
  ];
}

const X_HALF = Math.PI / (M * A1); // 赤道处的一半宽度 / half-width at the equator
const Y_MAX = projectRaw(0, 90)[1]; // 极点处的纵坐标 / y at the pole
const K = WIDTH / (2 * X_HALF);

/** 经纬度 → 输出坐标（y 轴向下）。经度先折回 [−180, 180]。/ [lon, lat] → output coordinates (y down), with longitude wrapped. */
function project([lon, lat]) {
  const wrapped = ((((lon + 180) % 360) + 360) % 360) - 180;
  const [x, y] = projectRaw(wrapped, lat);
  return [(x + X_HALF) * K, (Y_MAX - y) * K];
}

/** 一个环的弧线 → 投影后的点。跨越 180° 经线的环在跳跃处被切成几段，否则会画出横贯整幅地图的直线。
 *  A ring's arcs → projected points. A ring that crosses the antimeridian is cut at the jump,
 *  otherwise it would draw a straight line across the whole map. */
function ringPieces(indices, arcs) {
  const pieces = [];
  let cur = [];
  for (const i of indices) {
    const arc = i >= 0 ? arcs[i] : arcs[~i].slice().reverse();
    for (const p of arc) {
      const q = project(p);
      const last = cur.at(-1);
      if (last && Math.abs(q[0] - last[0]) > WIDTH / 2) {
        pieces.push(cur);
        cur = [];
      } else if (last && last[0] === q[0] && last[1] === q[1]) continue;
      cur.push(q);
    }
  }
  pieces.push(cur);
  return pieces.filter((piece) => piece.length >= 3);
}

const ringArea = (pts) => {
  let a = 0;
  for (let i = 0, n = pts.length; i < n; i += 1) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % n];
    a += x1 * y2 - x2 * y1;
  }
  return Math.abs(a) / 2;
};

const toTenths = (v) => Math.round(v * 10); // 以 0.1 px 的整数格工作 / work on an integer grid of 0.1 px
const fromTenths = (n) => (n % 10 === 0 ? String(n / 10) : (n / 10).toFixed(1));

/** 环列表 → 相对坐标的 SVG 路径。先取整到 0.1 px 再相减，增量都是精确的整数，不会累积误差。
 *  rings → an SVG path with relative coordinates. Points are snapped to 0.1 px before subtracting,
 *  so every delta is exact and rounding errors cannot accumulate. */
function toPath(rings, offsetY = 0) {
  let d = '';
  for (const pts of rings) {
    let px = toTenths(pts[0][0]);
    let py = toTenths(pts[0][1] - offsetY);
    const steps = [];
    for (let i = 1; i < pts.length; i += 1) {
      const x = toTenths(pts[i][0]);
      const y = toTenths(pts[i][1] - offsetY);
      if (x === px && y === py) continue; // 取整后重合的点 / collapses onto the previous point
      steps.push(`${(x - px) / 10} ${(y - py) / 10}`);
      px = x;
      py = y;
    }
    if (!steps.length) continue;
    if (steps.at(-1) === '0 0') steps.pop(); // 末点与首点重合 / the last step returns to the start
    d += `M${fromTenths(toTenths(pts[0][0]))} ${fromTenths(toTenths(pts[0][1] - offsetY))}l${steps.join(' ')}z`;
  }
  return d;
}

function featureId(geometry) {
  if (geometry.id != null && geometry.id !== '') {
    const key = String(Number(geometry.id));
    if (!ISO_NUMERIC[key]) throw new Error(`no alpha-3 code for map feature id "${geometry.id}" (${geometry.properties?.name})`);
    return ISO_NUMERIC[key];
  }
  const byName = BY_NAME[geometry.properties?.name];
  if (!byName) throw new Error(`unidentified map feature "${geometry.properties?.name}" — add it to BY_NAME`);
  return byName;
}

const bounds = (rings) => {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const ring of rings) {
    for (const [x, y] of ring) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  return { minX, minY, maxX, maxY };
};

async function main() {
  if (!existsSync(ECONOMIES)) throw new Error('data/economies.json is missing — run `npm run update-data` first / 请先运行 npm run update-data');
  const { economies } = JSON.parse(await readFile(ECONOMIES, 'utf8'));

  const topology = await loadTopology();
  const arcs = decodeArcs(topology);

  // 第一遍：投影并筛选环。/ First pass: project and filter the rings.
  const features = [];
  for (const g of topology.objects.countries.geometries) {
    const id = featureId(g);
    if (SKIP.has(id)) continue; // 无数据的陆地，不占画幅 / land with no data, left out to save height
    const ringIndexes = g.type === 'Polygon' ? [g.arcs] : g.arcs;
    const rings = ringIndexes.flat().flatMap((ring) => ringPieces(ring, arcs));
    if (!rings.length) continue;
    const largest = rings.reduce((best, r) => (ringArea(r) > ringArea(best) ? r : best), rings[0]);
    const kept = rings.filter((r) => r === largest || ringArea(r) >= MIN_RING_AREA);
    features.push({ id, kept, area: rings.reduce((sum, r) => sum + ringArea(r), 0) });
  }

  // 纵向裁到有陆地的范围（去掉极地留白）。/ Crop vertically to the land, dropping the empty polar margins.
  const box = bounds(features.flatMap((f) => f.kept));
  const offsetY = Math.floor(box.minY);
  const height = Math.ceil(box.maxY) - offsetY;

  const shapes = {};
  const areas = {};
  let pointCount = 0;
  for (const f of features) {
    shapes[f.id] = toPath(f.kept, offsetY);
    areas[f.id] = f.area;
    pointCount += f.kept.reduce((n, r) => n + r.length, 0);
  }

  // 没有轮廓、或轮廓过小的经济体：记录首都坐标，供界面绘制圆点。
  // Economies with no outline, or a tiny one: record the capital's position so the UI can draw a dot.
  const dots = {};
  const dotted = [];
  const missing = [];
  const clampX = (v) => Math.round(Math.max(PAD, Math.min(WIDTH - PAD, v)) * 10) / 10;
  for (const e of Object.values(economies)) {
    if (shapes[e.iso3] && areas[e.iso3] >= DOT_AREA) continue;
    const ll = e.lat != null && e.lon != null ? [e.lon, e.lat] : FALLBACK_LL[e.iso3];
    let pos = ll ? project(ll) : null;
    if (!pos) {
      // 没有首都坐标时，落在最大轮廓外接框的中心。/ No capital coordinates: use the centre of the largest outline.
      const f = features.find((x) => x.id === e.iso3);
      if (f) {
        const b = bounds([f.kept[0]]);
        pos = [(b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2];
      }
    }
    if (pos) pos = [clampX(pos[0]), Math.round((pos[1] - offsetY) * 10) / 10];
    if (pos) {
      dots[e.iso3] = pos;
      dotted.push(e.iso3);
    } else missing.push(e.iso3);
  }

  const withShape = Object.keys(economies).filter((iso3) => shapes[iso3]).length;
  const noDataShapes = Object.keys(shapes).filter((id) => !economies[id]).length;
  const output = {
    width: WIDTH,
    height,
    pad: PAD,
    projection: 'Equal Earth',
    source: 'Natural Earth 1:110m (public domain) via world-atlas 2.0.2',
    shapes,
    dots,
  };
  const json = JSON.stringify(output);
  await mkdir(dirname(OUT), { recursive: true });
  await writeFile(OUT, `${json}\n`, 'utf8');

  log(`地图要素 ${Object.keys(shapes).length} 个（${pointCount} 个节点）· ${WIDTH}×${height}`, `${Object.keys(shapes).length} shapes (${pointCount} points) · ${WIDTH}×${height}`);
  log(`有轮廓的经济体 ${withShape}/${Object.keys(economies).length} · 圆点标记 ${dotted.length} 个`, `economies with an outline ${withShape}/${Object.keys(economies).length} · ${dotted.length} dots`);
  if (noDataShapes) log(`无数据轮廓 ${noDataShapes} 个`, `${noDataShapes} shapes without data`);
  if (missing.length) log(`  无法定位: ${missing.join(', ')}`, 'cannot be positioned');
  log(`已写入 ${OUT}（${(Buffer.byteLength(json) / 1024).toFixed(1)} KB）`, `written (${(Buffer.byteLength(json) / 1024).toFixed(1)} KB)`);

  if (REPORT) {
    const smallest = Object.entries(areas)
      .filter(([id]) => economies[id])
      .sort((a, b) => a[1] - b[1])
      .slice(0, 24)
      .map(([id, a]) => `${id} ${a.toFixed(0)}`);
    log(`  最小的轮廓（px²）: ${smallest.join(' · ')}`, 'smallest outlines');
    const biggest = Object.entries(shapes)
      .sort((a, b) => b[1].length - a[1].length)
      .slice(0, 6)
      .map(([id, d]) => `${id} ${(d.length / 1024).toFixed(1)}KB`);
    log(`  最大的路径: ${biggest.join(' · ')}`, 'largest paths');
  }
}

main().catch((err) => {
  console.error(`地图生成失败 / map build failed: ${err.message}`);
  process.exitCode = 1;
});

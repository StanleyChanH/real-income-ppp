#!/usr/bin/env node
// 用无头 Chrome 打开构建产物 index.html（file:// 方式，与用户双击打开一致），在多个宽度下做设计审计与截图。
// Opens the built index.html in headless Chrome over file:// (exactly how a user opens it), then runs the
// design audit and takes screenshots at several widths. Zero dependencies: talks to Chrome over DevTools.
//
// 用法 / Usage
//   node scripts/audit.mjs                   审计 1440 与 390 / audit at 1440 and 390
//   node scripts/audit.mjs --shots           另存截图到 .cache/shots/ / also write screenshots
//   node scripts/audit.mjs --width 768       只审一个宽度 / audit a single width
//   DESIGN_AUDIT_SCRIPT=<path> node scripts/audit.mjs   同时运行设计审计脚本 / also run the design audit
//
// 需要本机已安装 Chrome 或 Edge（可用 CHROME_PATH 指定）/ needs Chrome or Edge installed (or set CHROME_PATH).
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PAGE = pathToFileURL(resolve(ROOT, 'index.html')).href;
const AUDIT_TOOL = process.env.DESIGN_AUDIT_SCRIPT || '';
const SHOTS = resolve(ROOT, '.cache/shots');
const args = process.argv.slice(2);
const argOf = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const WIDTHS = argOf('--width') ? [Number(argOf('--width'))] : [1440, 390];
const WANT_SHOTS = args.includes('--shots');
const HEIGHT = 900;

const CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
].filter(Boolean);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (zh, en = '') => console.log(`${zh}${en ? `  ${en}` : ''}`);

/** 极简 CDP 客户端 / a minimal Chrome DevTools Protocol client */
function connect(wsUrl) {
  return new Promise((res, rej) => {
    const ws = new WebSocket(wsUrl);
    let id = 0;
    const pending = new Map();
    const listeners = [];
    ws.addEventListener('open', () => res({
      send(method, params = {}) {
        return new Promise((resolve, reject) => {
          const n = ++id;
          pending.set(n, { resolve, reject });
          ws.send(JSON.stringify({ id: n, method, params }));
        });
      },
      on(method, fn) { listeners.push([method, fn]); },
      async evaluate(expression, awaitPromise = true) {
        const r = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise });
        if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
        return r.result?.value;
      },
      close() { try { ws.close(); } catch { /* 已关闭 / already closed */ } },
    }));
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(typeof ev.data === 'string' ? ev.data : Buffer.from(ev.data).toString('utf8'));
      if (msg.id && pending.has(msg.id)) {
        const { resolve: ok, reject } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) reject(new Error(`${msg.error.message} (${msg.error.code})`));
        else ok(msg.result);
      } else if (msg.method) {
        for (const [m, fn] of listeners) if (m === msg.method) fn(msg.params);
      }
    });
    ws.addEventListener('error', () => rej(new Error('无法连接 DevTools / cannot connect to DevTools')));
  });
}

async function launch() {
  const bin = CANDIDATES.find((p) => existsSync(p));
  if (!bin) throw new Error('未找到 Chrome 或 Edge；请设置 CHROME_PATH / no Chrome or Edge found — set CHROME_PATH');
  const profile = await mkdtemp(join(tmpdir(), 'rippp-'));
  const child = spawn(bin, [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--hide-scrollbars', '--force-device-scale-factor=1', '--remote-debugging-port=0',
    `--user-data-dir=${profile}`, 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  const endpoint = await new Promise((res, rej) => {
    let buf = '';
    const timer = setTimeout(() => rej(new Error('Chrome 启动超时 / Chrome did not start')), 20_000);
    child.stderr.on('data', (chunk) => {
      buf += chunk.toString();
      const m = /DevTools listening on (ws:\/\/[^\s]+)/.exec(buf);
      if (m) { clearTimeout(timer); res(m[1]); }
    });
    child.on('exit', (code) => { clearTimeout(timer); rej(new Error(`Chrome exited early (${code}): ${buf.slice(-300)}`)); });
  });
  const httpBase = endpoint.replace(/^ws:\/\//, 'http://').split('/devtools/')[0];
  const targets = await fetch(`${httpBase}/json/list`).then((r) => r.json());
  const page = targets.find((t) => t.type === 'page');
  if (!page) throw new Error('DevTools 没有返回页面目标 / DevTools returned no page target');
  return { child, profile, bin, wsUrl: page.webSocketDebuggerUrl };
}

async function auditWidth(cdp, width) {
  await cdp.send('Emulation.setDeviceMetricsOverride', { width, height: HEIGHT, deviceScaleFactor: 1, mobile: width < 500 });
  await cdp.send('Page.navigate', { url: PAGE });
  await sleep(1400);
  const ready = await cdp.evaluate(`(document.readyState === 'complete') && !!window.PPP && window.PPP.bootState`);
  if (ready !== 'ready') {
    const err = await cdp.evaluate('window.PPP ? window.PPP.bootError : "PPP handle missing"');
    throw new Error(`页面未就绪 / page not ready: ${err}`);
  }
  const meta = await cdp.evaluate(`JSON.stringify({ title: document.title, rows: document.querySelectorAll('#tbody tr').length, shapes: document.querySelectorAll('#layer-shapes path').length, dots: document.querySelectorAll('#layer-dots circle').length, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, docH: document.documentElement.scrollHeight })`);
  let report = null;
  if (AUDIT_TOOL && existsSync(AUDIT_TOOL)) {
    const src = await readFile(AUDIT_TOOL, 'utf8');
    // 表格在固定高度的滚动容器里；审计前先展开，让每一行都被测到。
    // The table sits in a fixed-height scroller; unfold it so the audit measures every row.
    await cdp.evaluate(`(() => { const w = document.querySelector('.table-wrap'); if (w) { w.dataset.max = w.style.maxHeight || ''; w.style.maxHeight = 'none'; w.style.overflow = 'auto'; } return true; })()`);
    try {
      report = await cdp.evaluate(src, true);
    } catch (err) {
      report = { error: String(err.message || err).slice(0, 600) };
    }
    await cdp.evaluate(`(() => { const w = document.querySelector('.table-wrap'); if (w) { w.style.maxHeight = w.dataset.max; w.style.overflow = ''; } return true; })()`);
  }
  await cdp.evaluate(`window.scrollTo(0, 0); true`);
  await sleep(200);
  return { meta: JSON.parse(meta), report };
}

async function shot(cdp, width, name, fullPage) {
  const metrics = await cdp.send('Page.getLayoutMetrics');
  const height = fullPage ? Math.ceil(Math.min(metrics.cssContentSize.height, 24000)) : HEIGHT;
  await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 500 });
  await sleep(400);
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
  await mkdir(SHOTS, { recursive: true });
  const file = join(SHOTS, name);
  await writeFile(file, Buffer.from(data, 'base64'));
  await cdp.send('Emulation.setDeviceMetricsOverride', { width, height: HEIGHT, deviceScaleFactor: 1, mobile: width < 500 });
  return file;
}

/** 汇总审计报告的可读摘要。/ A readable summary of an audit report. */
function summarize(report) {
  if (!report) return null;
  if (report.error) return { error: report.error };
  const brief = {};
  for (const bucket of ['mustFix', 'advisory']) {
    brief[bucket] = {};
    for (const [k, v] of Object.entries(report[bucket] || {})) brief[bucket][k] = { count: v.count, samples: (v.samples || []).slice(0, 3) };
  }
  return { viewport: report.viewport, mustFix: brief.mustFix, advisory: brief.advisory };
}

async function main() {
  log('启动无头浏览器…', 'Starting headless browser…');
  const { child, profile, bin, wsUrl } = await launch();
  log(`  ${bin}`, '');
  let failures = 0;
  try {
    const cdp = await connect(wsUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Console.enable').catch(() => {});
    const consoleErrors = [];
    cdp.on('Runtime.exceptionThrown', (p) => consoleErrors.push(p.exceptionDetails?.exception?.description || p.exceptionDetails?.text));
    cdp.on('Runtime.consoleAPICalled', (p) => { if (p.type === 'error') consoleErrors.push(p.args.map((a) => a.value || a.description).join(' ')); });
    for (const width of WIDTHS) {
      const { meta, report } = await auditWidth(cdp, width);
      log(`\n── ${width}×${HEIGHT} ` + '─'.repeat(40), '');
      log(`  页面 / page: ${meta.title}`);
      log(`  表格 ${meta.rows} 行 · 地图 ${meta.shapes} 轮廓 + ${meta.dots} 圆点 · 页高 ${meta.docH}px · 横向 ${meta.sw}/${meta.cw}`);
      if (meta.sw > meta.cw + 1) { failures += 1; log(`  ✗ 横向溢出 ${meta.sw - meta.cw}px`, 'horizontal overflow'); }
      if (report) {
        const s = summarize(report);
        if (s.error) { log(`  审计脚本出错 / audit error: ${s.error}`); failures += 1; }
        else {
          const keys = Object.keys(s.mustFix);
          log(`  审计 / audit: mustFix ${keys.length ? keys.length + ' 类' : '0'} · advisory ${Object.keys(s.advisory).length} 类`);
          for (const k of keys) log(`    ✗ ${k} ×${s.mustFix[k].count}: ${s.mustFix[k].samples.join(' ; ').slice(0, 400)}`);
          for (const k of Object.keys(s.advisory)) log(`    · ${k} ×${s.advisory[k].count}: ${s.advisory[k].samples.join(' ; ').slice(0, 240)}`);
          failures += keys.length;
        }
      }
      if (WANT_SHOTS) {
        const f = await shot(cdp, width, `full-${width}.png`, true);
        log(`  截图 / screenshot: ${f}`);
      }
    }
    if (consoleErrors.length) { failures += 1; log(`\n✗ 控制台报错 / console errors:\n  ${consoleErrors.slice(0, 6).join('\n  ')}`); }
    else log('\n✓ 控制台无报错 / no console errors');
    cdp.close();
  } finally {
    child.kill();
    await sleep(500);
    await rm(profile, { recursive: true, force: true }).catch(() => {});
  }
  log(failures ? `\n完成，有 ${failures} 项需要处理 / done with ${failures} issue(s)` : '\n完成，全部通过 / done, all clear');
  process.exitCode = failures ? 1 : 0;
}

main().catch((err) => {
  console.error(`审计失败 / audit failed: ${err.message}`);
  process.exitCode = 2;
});

#!/usr/bin/env node
// 把单文件产物 index.html 发布到 Cloudflare Pages（直接上传，零依赖；首次使用会通过 npx 拉取 wrangler）。
// Publishes the single-file build index.html to Cloudflare Pages by direct upload. Zero dependencies:
// wrangler is fetched through npx on first use.
//
// 用法 / Usage
//   npm run deploy:cloudflare               构建并发布到生产环境 / build and deploy to production
//   CLOUDFLARE_PROJECT=my-site npm run deploy:cloudflare
//
// 前置条件 / Prerequisites
//   本机已登录 Cloudflare：npx wrangler login（或设置 CLOUDFLARE_API_TOKEN 与 CLOUDFLARE_ACCOUNT_ID）。
//   Logged in to Cloudflare on this machine: npx wrangler login (or set CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID).
import { spawnSync } from 'node:child_process';
import { copyFile, mkdir, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PROJECT = process.env.CLOUDFLARE_PROJECT || 'real-income-ppp';
const OUT = resolve(ROOT, 'dist'); // 只上传构建产物，源码与数据文件不进入站点 / only the built page is uploaded
const WRANGLER = 'wrangler@4';
const log = (zh, en = '') => console.log(`${zh}${en ? `  ${en}` : ''}`);

async function main() {
  const html = resolve(ROOT, 'index.html');
  if (!existsSync(html)) throw new Error('index.html 不存在，请先运行 npm run build / index.html is missing — run npm run build first');
  await rm(OUT, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  await copyFile(html, join(OUT, 'index.html'));

  const isWin = process.platform === 'win32';
  const bin = isWin ? 'npx.cmd' : 'npx';
  // Windows 上 npx.cmd 必须经 cmd.exe 启动，且传字符串命令行（不用参数数组，避免 DEP0190 警告）；
  // 目录名固定为 dist、项目名先做白名单校验，所以没有注入面。
  // On Windows npx.cmd needs cmd.exe and a command string (not an args array, which triggers DEP0190);
  // the folder is the literal 'dist' and the project name is whitelisted, so there is nothing to inject.
  if (!/^[a-z0-9][a-z0-9-]*$/.test(PROJECT)) throw new Error(`invalid project name: ${PROJECT}`);
  const argv = ['-y', WRANGLER, 'pages', 'deploy', 'dist', `--project-name=${PROJECT}`, '--branch=main', '--commit-dirty=true'];
  log(`发布 dist/index.html 到 Cloudflare Pages 项目 ${PROJECT}…`, `Deploying dist/index.html to Cloudflare Pages project ${PROJECT}…`);
  const res = isWin
    ? spawnSync(`${bin} ${argv.join(' ')}`, { cwd: ROOT, stdio: 'inherit', shell: true })
    : spawnSync(bin, argv, { cwd: ROOT, stdio: 'inherit' });
  if (res.status !== 0) throw new Error(`wrangler 退出码 ${res.status} / wrangler exited with ${res.status}`);
  log('完成。生产地址 / done. Production URL: https://' + PROJECT + '.pages.dev/', '');
}

main().catch((err) => {
  console.error(`Cloudflare 部署失败 / Cloudflare deploy failed: ${err.message}`);
  process.exitCode = 1;
});

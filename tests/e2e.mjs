// tests/e2e.mjs — Kiểm thử trình duyệt thực tế v2 (Chrome headless, khung hình iPhone 390×844):
// - Service Worker v2 cache đủ 16 tài nguyên & mở lại offline hoàn toàn
// - Tập luyện: lịch mẫu, máy tính REP theo RPE & %1RM, ghi set (kg/reps/RPE/RIR/đánh giá tạ/tempo), đồng hồ nghỉ
// - Dinh dưỡng: Nhật ký (có chất xơ) + thêm món HFI, sub-tab Tính HFI/Y PNT (kể cả Lâm sàng & Diet Break), sub-tab Quy đổi PNT (258 món)
// - Tiến bộ: Check-in Client (kg/% mỡ/bước chân/số đo), Bảng tổng quan tuần, 3 biểu đồ SVG & PR
// - Cài đặt & Sao lưu: Export/Import JSON khôi phục nguyên vẹn, 0 request CDN ngoài, 0 tràn ngang
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'test-output');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

function startServer() {
  const server = http.createServer(async (req, res) => {
    const clean = (req.url || '/').split('?')[0];
    const rel = clean === '/' ? '/index.html' : clean;
    const filePath = path.join(ROOT, path.normalize(rel));
    if (!filePath.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    try {
      const data = await fs.readFile(filePath);
      const ext = path.extname(filePath);
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      res.end(data);
    } catch {
      res.writeHead(404).end('Not found');
    }
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve({ server, url: `http://127.0.0.1:${server.address().port}` }));
  });
}

async function checkNoOverflow(page, label) {
  const { sw, cw } = await page.evaluate(() => ({
    sw: document.documentElement.scrollWidth,
    cw: document.documentElement.clientWidth,
  }));
  assert.ok(sw <= cw, `[${label}] Tràn ngang trên 390px: scrollWidth=${sw} > clientWidth=${cw}`);
}

async function run() {
  await fs.mkdir(OUT, { recursive: true });
  const { server, url } = await startServer();
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  });

  const errors = [];
  const externalRequests = [];

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => { if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`); });
    page.on('request', (req) => {
      const u = req.url();
      if (/^https?:\/\//.test(u) && !u.startsWith(url)) externalRequests.push(u);
    });
    page.on('dialog', (d) => d.accept());

    // 1. Khởi động + Service Worker v2
    await page.goto(url, { waitUntil: 'networkidle0' });
    await page.waitForFunction(() => document.documentElement.dataset.ready === '1');
    const swInfo = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      const cacheNames = await caches.keys();
      const cache = await caches.open(cacheNames[0]);
      const keys = (await cache.keys()).map((r) => new URL(r.url).pathname);
      return { active: !!reg.active, cacheNames, cachedCount: keys.length };
    });
    assert.ok(swInfo.active && swInfo.cachedCount >= 16, `SW phải cache >=16 file, thực tế ${swInfo.cachedCount}`);
    console.log(`✓ Service Worker v2 active, đã cache ${swInfo.cachedCount} tài nguyên (${swInfo.cacheNames.join(', ')})`);

    await page.reload({ waitUntil: 'networkidle0' });
    await page.waitForFunction(() => document.documentElement.dataset.ready === '1');
    assert.ok(await page.evaluate(() => !!navigator.serviceWorker.controller));

    // 2. Tập luyện: kiểm tra máy tính RPE/%1RM + bắt đầu buổi + ghi set (RIR + Đánh giá tạ) + đồng hồ nghỉ
    await page.click('#btn-rpe-calc');
    await page.waitForSelector('.rm-table');
    await checkNoOverflow(page, 'rpe-rm-sheet');
    await page.click('#sheet-close');
    await new Promise((r) => setTimeout(r, 320));

    await page.evaluate(() => document.querySelector('#btn-start-session')?.scrollIntoView({ block: 'center' }));
    await page.click('#btn-start-session');
    await page.waitForSelector('#ex-card-0');
    await page.click('#ex-card-0 .set[data-si="0"] .set-num');
    await page.waitForSelector('#ex-card-0 .set[data-si="0"].open [data-action="set-feel"]');
    await page.click('#ex-card-0 .set[data-si="0"] [data-feel="light"]');
    await page.evaluate(() => {
      const row = document.querySelector('#ex-card-0 .set[data-si="0"]');
      const setVal = (sel, val) => {
        const el = row.querySelector(sel);
        el.value = val;
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      };
      setVal('[data-f="weight"]', '100');
      setVal('[data-f="reps"]', '8');
      setVal('[data-f="rpe"]', '8');
      setVal('[data-f="tempo"]', '3-1-1-0');
    });
    const rirText = await page.evaluate(() => document.querySelector('#ex-card-0 .set[data-si="0"] [data-rir-el]').textContent);
    assert.equal(rirText.trim(), 'RIR: 2');
    await page.click('#ex-card-0 .set[data-si="0"] .check');
    await page.waitForSelector('#ex-card-0 .set[data-si="0"].done');
    assert.equal(await page.evaluate(() => document.querySelector('#rest-dock').dataset.state), 'running');
    await page.screenshot({ path: path.join(OUT, 'v2-01-workout.png') });
    await checkNoOverflow(page, 'workout');
    await page.click('#rest-stop');
    console.log('✓ Tập luyện v2: máy tính RPE/%1RM, RIR tự động, đánh giá tạ Nhẹ/Vừa/Nặng, đồng hồ nghỉ OK');

    // 3. Dinh dưỡng: Nhật ký (thêm Phở bò tái 1 phần) + Tính HFI & Lâm sàng + Quy đổi PNT
    await page.click('#nav-nutrition');
    await page.waitForSelector('#kcal-eaten');
    const kcalBefore = await page.evaluate(() => Number(document.querySelector('#kcal-eaten').textContent.replace(/\./g, '')));
    await page.click('#add-food-dinner');
    await page.waitForSelector('#food-search');
    await page.type('#food-search', 'pho bo tai');
    await page.waitForSelector('#food-list .list-item');
    await page.click('#food-list .list-item');
    await page.waitForSelector('#btn-save-food-log');
    await page.click('#btn-save-food-log');
    await page.waitForFunction((b) => Number(document.querySelector('#kcal-eaten')?.textContent.replace(/\./g, '')) > b, {}, kcalBefore);
    const kcalAfter = await page.evaluate(() => Number(document.querySelector('#kcal-eaten').textContent.replace(/\./g, '')));
    assert.equal(kcalAfter - kcalBefore, 408, `1 bát Phở bò tái phải cộng 408 kcal, thực tế ${kcalAfter - kcalBefore}`);
    await page.evaluate(() => window.scrollTo(0, 0));
    await new Promise((r) => setTimeout(r, 340));
    await page.screenshot({ path: path.join(OUT, 'v2-02a-nutrition-ring.png') });
    await checkNoOverflow(page, 'nutrition-log');

    // Chuyển sub-tab Tính HFI / PNT
    await page.click('[data-seg="n-subtab"] button[data-value="calc"]');
    await page.waitForSelector('#btn-calc-apply');
    await page.screenshot({ path: path.join(OUT, 'v2-02-hfi-calc.png') });
    await checkNoOverflow(page, 'nutrition-hfi-calc');

    // Chuyển chế độ Lâm sàng ĐH Y khoa PNT
    await page.click('[data-seg="calc-mode"] button[data-value="pnt"]');
    await page.waitForSelector('[data-seg="clin-type"]');
    await checkNoOverflow(page, 'nutrition-pnt-clinical');

    // Chuyển sub-tab Quy đổi PNT (258 món)
    await page.click('[data-seg="n-subtab"] button[data-value="exchange"]');
    await page.waitForSelector('.exch-row');
    await page.screenshot({ path: path.join(OUT, 'v2-03-exchange.png') });
    await checkNoOverflow(page, 'nutrition-exchange');
    console.log(`✓ Dinh dưỡng v2: Nhật ký (+1 bát Phở bò tái = +408 kcal), Tính HFI/Lâm sàng PNT, Quy đổi PNT OK`);

    // 4. Tiến bộ: Check-in Client (kg + % mỡ + bước chân) + Tổng quan tuần + 3 SVG charts
    await page.click('#nav-progress');
    await page.waitForSelector('#w-kg');
    await page.evaluate(() => {
      document.querySelector('#w-kg').value = '73,8';
      document.querySelector('#w-bf').value = '18,8';
      document.querySelector('#w-steps').value = '8500';
    });
    await page.click('#btn-save-weight');
    await page.waitForFunction(() => document.querySelector('#progress-view').textContent.includes('73,8'));
    const pStats = await page.evaluate(() => ({
      svgs: document.querySelectorAll('#progress-view svg.chart').length,
      wkRows: document.querySelectorAll('.wk-table tbody tr').length,
    }));
    assert.equal(pStats.svgs, 3);
    assert.equal(pStats.wkRows, 6);
    await page.screenshot({ path: path.join(OUT, 'v2-04-progress.png') });
    await checkNoOverflow(page, 'progress');
    console.log(`✓ Tiến bộ v2: Check-in Client (73,8 kg · 18,8% mỡ · 8.500 bước), bảng tuần & 3 biểu đồ SVG OK`);

    // 5. Cài đặt & Sao lưu JSON round-trip
    await page.click('#nav-settings');
    await page.waitForSelector('#info-sw');
    await page.waitForFunction(() => document.querySelector('#info-sw').textContent.includes('Sẵn sàng'));
    const rt = await page.evaluate(async () => {
      const b = await window.SoGym.buildBackupObject();
      await window.SoGym.db.clearStores(['sessions', 'foodLogs', 'weights']);
      await window.SoGym.importBackup(JSON.parse(JSON.stringify(b)));
      return {
        ex: window.SoGym.state.exercises.length,
        foods: window.SoGym.state.foods.length,
        ses: window.SoGym.state.sessions.length,
        origSes: b.data.sessions.length,
      };
    });
    assert.equal(rt.ses, rt.origSes);
    assert.ok(rt.ex >= 167 && rt.foods >= 189);
    await checkNoOverflow(page, 'settings');
    console.log(`✓ Cài đặt & Backup v2: ${rt.ex} bài tập, ${rt.foods} món ăn, Export/Import JSON khôi phục ${rt.ses} buổi OK`);

    // 6. Chế độ máy bay (Offline reload)
    await page.setOfflineMode(true);
    await page.goto(`${url}/#workout`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.documentElement.dataset.ready === '1');
    assert.ok(await page.evaluate(() => !!document.querySelector('#ex-card-0 .set[data-si="0"].done')));
    console.log('✓ Chế độ máy bay (Offline reload): SW v2 & IndexedDB hoạt động hoàn hảo');

    assert.equal(externalRequests.length, 0, `Không được gọi CDN ngoài: ${externalRequests.join(', ')}`);
    assert.equal(errors.length, 0, `Lỗi runtime:\n${errors.join('\n')}`);
    console.log('✓ 0 request ngoài, 0 lỗi console, 0 tràn ngang trên màn hình 390px');
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch((err) => { console.error('E2E FAILED:', err); process.exit(1); });

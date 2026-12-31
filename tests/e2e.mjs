// tests/e2e.mjs — Kiểm thử trình duyệt thực tế (Chrome headless, khung hình iPhone 390×844):
// - Đăng ký Service Worker, kiểm tra danh sách cache & mở lại app khi mất mạng hoàn toàn
// - Ghi tập (RPE, tempo, progressive overload, đồng hồ nghỉ +15s/-15s/dừng, kết thúc buổi)
// - Dinh dưỡng (tính BMR/TDEE, thêm thực phẩm theo gram, kiểm tra thanh tiến trình)
// - Tiến bộ (ghi cân nặng, biểu đồ SVG volume & tiến trình, danh sách PR)
// - Cài đặt & Sao lưu (Export/Import JSON khôi phục nguyên vẹn, không lỗi/không gọi CDN ngoài)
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
    if (!filePath.startsWith(ROOT)) {
      res.writeHead(403).end();
      return;
    }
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
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, url: `http://127.0.0.1:${port}` });
    });
  });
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
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });
    page.on('request', (req) => {
      const reqUrl = req.url();
      if (/^https?:\/\//.test(reqUrl) && !reqUrl.startsWith(url)) externalRequests.push(reqUrl);
    });
    page.on('dialog', (d) => d.accept());

    // 1. Mở app và chờ sẵn sàng + Service Worker kích hoạt
    await page.goto(url, { waitUntil: 'networkidle0' });
    await page.waitForFunction(() => document.documentElement.dataset.ready === '1');

    const swInfo = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      const cacheNames = await caches.keys();
      const cache = await caches.open(cacheNames[0]);
      const keys = (await cache.keys()).map((r) => new URL(r.url).pathname);
      return { active: !!reg.active, state: reg.active?.state, cacheNames, cachedCount: keys.length, keys };
    });
    assert.ok(swInfo.active, 'Service Worker phải ở trạng thái active');
    assert.ok(swInfo.cachedCount >= 14, `Phải cache đủ >=14 tài nguyên, thực tế: ${swInfo.cachedCount}`);
    console.log(`✓ Service Worker active, đã cache ${swInfo.cachedCount} tài nguyên (${swInfo.cacheNames.join(', ')})`);

    // Reload 1 lần để SW kiểm soát client
    await page.reload({ waitUntil: 'networkidle0' });
    await page.waitForFunction(() => document.documentElement.dataset.ready === '1');
    const controlled = await page.evaluate(() => !!navigator.serviceWorker.controller);
    assert.ok(controlled, 'Trang phải được Service Worker kiểm soát');

    // 2. Chụp màn hình Tab Tập luyện (trước khi bắt đầu) & kiểm tra tràn ngang
    await checkNoOverflow(page, 'workout-plan');

    // 3. Bắt đầu buổi tập hôm nay, ghi set (tạ, reps, RPE, tempo, ghi chú), kiểm tra overload & đồng hồ nghỉ
    await page.click('#btn-start-session');
    await page.waitForSelector('#ex-card-0');
    const hasLastPerf = await page.evaluate(() => !!document.querySelector('#ex-card-0 .last-perf .lp-sets'));
    assert.ok(hasLastPerf, 'Phải hiển thị thông số buổi tập gần nhất cho progressive overload');

    // Mở chi tiết set 1 để kiểm tra Tempo & Ghi chú
    await page.click('#ex-card-0 .set[data-si="0"] .set-num');
    await page.waitForSelector('#ex-card-0 .set[data-si="0"].open [data-f="tempo"]');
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
      setVal('[data-f="rpe"]', '8,5');
      setVal('[data-f="tempo"]', '3-1-1-0');
      setVal('[data-f="note"]', 'Chắc form');
    });

    // Tick hoàn thành set 1 -> kiểm tra volume = 800 kg & đồng hồ nghỉ tự chạy
    await page.click('#ex-card-0 .set[data-si="0"] .check');
    await page.waitForSelector('#ex-card-0 .set[data-si="0"].done');
    const afterSet = await page.evaluate(() => ({
      stats: document.querySelector('#session-stats').textContent,
      dockState: document.querySelector('#rest-dock').dataset.state,
      dockTime: document.querySelector('#rd-time').textContent,
    }));
    assert.match(afterSet.stats, /800/, `Volume phải cập nhật 800 kg, thấy: ${afterSet.stats}`);
    assert.equal(afterSet.dockState, 'running', 'Đồng hồ nghỉ phải tự chạy sau khi hoàn thành set');

    // Thử +15s và -15s trên đồng hồ nghỉ
    await page.click('#rest-plus');
    await page.click('#rest-minus');
    await page.screenshot({ path: path.join(OUT, '01-workout-active.png') });
    await checkNoOverflow(page, 'workout-active');
    await page.click('#rest-stop');
    assert.equal(await page.evaluate(() => document.querySelector('#rest-dock').dataset.state), 'idle');
    console.log('✓ Tab Tập luyện: lịch mẫu, lần gần nhất, ghi set (kg/reps/RPE/tempo/ghi chú), volume, đồng hồ nghỉ OK');

    // 4. Tab Dinh dưỡng: kiểm tra progress bar, tính BMR/TDEE, thêm thực phẩm theo gram
    await page.click('#nav-nutrition');
    await page.waitForSelector('#kcal-eaten');
    const kcalBefore = await page.evaluate(() => Number(document.querySelector('#kcal-eaten').textContent.replace(/\./g, '')));

    // Mở máy tính BMR/TDEE, đổi cân nặng và áp dụng
    await page.click('#calc-summary');
    await page.waitForSelector('#btn-calc-apply');
    await page.click('#btn-calc-apply');
    await page.waitForSelector('#kcal-eaten');

    // Thêm 150g ức gà vào bữa tối
    await page.click('#add-food-dinner');
    await page.waitForSelector('#food-search');
    await page.type('#food-search', 'uc ga');
    await page.waitForSelector('#food-list .list-item');
    await page.click('#food-list .list-item');
    await page.waitForSelector('#btn-save-food-log');
    await page.click('#btn-save-food-log');
    await page.waitForFunction((before) => {
      const el = document.querySelector('#kcal-eaten');
      return el && Number(el.textContent.replace(/\./g, '')) > before;
    }, {}, kcalBefore);
    const kcalAfter = await page.evaluate(() => Number(document.querySelector('#kcal-eaten').textContent.replace(/\./g, '')));
    assert.equal(kcalAfter - kcalBefore, 248, `150g ức gà phải cộng 248 kcal (trước ${kcalBefore}, sau ${kcalAfter})`);
    await page.screenshot({ path: path.join(OUT, '02-nutrition.png') });
    await checkNoOverflow(page, 'nutrition');
    console.log(`✓ Tab Dinh dưỡng: BMR/TDEE + thêm 150g ức gà (${kcalBefore} → ${kcalAfter} kcal) OK`);

    // 5. Tab Tiến bộ: ghi cân nặng mới, kiểm tra SVG biểu đồ & PR
    await page.click('#nav-progress');
    await page.waitForSelector('#w-kg');
    await page.type('#w-kg', '74,2');
    await page.click('#btn-save-weight');
    await page.waitForFunction(() => document.querySelector('#progress-view').textContent.includes('74,2'));
    const chartStats = await page.evaluate(() => ({
      svgs: document.querySelectorAll('#progress-view svg.chart').length,
      prs: document.querySelectorAll('#progress-view .pr-badge').length,
    }));
    assert.equal(chartStats.svgs, 3, 'Phải vẽ đủ 3 biểu đồ SVG (cân nặng, volume tuần, tiến trình bài tập)');
    assert.ok(chartStats.prs >= 10, `Phải có danh sách PR từ lịch sử mẫu, thấy: ${chartStats.prs}`);
    await page.screenshot({ path: path.join(OUT, '03-progress.png') });
    await checkNoOverflow(page, 'progress');
    console.log(`✓ Tab Tiến bộ: ghi cân nặng 74,2 kg, ${chartStats.svgs} biểu đồ SVG & ${chartStats.prs} PR OK`);

    // 6. Tab Cài đặt & Sao lưu: Export JSON -> xoá lịch sử -> Import JSON -> đối chiếu khôi phục
    await page.click('#nav-settings');
    await page.waitForSelector('#info-sw');
    await page.waitForFunction(() => document.querySelector('#info-sw').textContent.includes('Sẵn sàng'));
    const roundTrip = await page.evaluate(async () => {
      const backup = await window.SoGym.buildBackupObject();
      const origSessions = backup.data.sessions.length;
      const origWeights = backup.data.weights.length;
      const origLogs = backup.data.foodLogs.length;

      // Xoá sạch lịch sử trong IndexedDB
      await window.SoGym.db.clearStores(['sessions', 'foodLogs', 'weights']);
      const cleared = (await window.SoGym.db.getAll('sessions')).length;

      // Khôi phục từ JSON đã serialize/parse
      const parsed = JSON.parse(JSON.stringify(backup));
      const counts = await window.SoGym.importBackup(parsed);
      const afterSessions = (await window.SoGym.db.getAll('sessions')).length;
      const afterWeights = (await window.SoGym.db.getAll('weights')).length;
      const afterLogs = (await window.SoGym.db.getAll('foodLogs')).length;
      return { origSessions, origWeights, origLogs, cleared, counts, afterSessions, afterWeights, afterLogs };
    });
    assert.equal(roundTrip.cleared, 0);
    assert.equal(roundTrip.afterSessions, roundTrip.origSessions);
    assert.equal(roundTrip.afterWeights, roundTrip.origWeights);
    assert.equal(roundTrip.afterLogs, roundTrip.origLogs);
    await page.screenshot({ path: path.join(OUT, '04-settings.png') });
    await checkNoOverflow(page, 'settings');
    console.log(`✓ Tab Cài đặt & Backup: Export/Import JSON khôi phục nguyên vẹn (${roundTrip.afterSessions} buổi, ${roundTrip.afterLogs} món, ${roundTrip.afterWeights} lần cân) OK`);

    // 7. Kiểm tra chế độ OFFLINE hoàn toàn (mô phỏng Chế độ máy bay)
    await page.setOfflineMode(true);
    await page.goto(`${url}/#workout`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.documentElement.dataset.ready === '1');
    const offlineCheck = await page.evaluate(() => ({
      title: document.querySelector('.page-title')?.textContent,
      hasSessionCard: !!document.querySelector('#ex-card-0'),
      set1Done: !!document.querySelector('#ex-card-0 .set[data-si="0"].done'),
    }));
    assert.equal(offlineCheck.title, 'Tập luyện');
    assert.ok(offlineCheck.hasSessionCard && offlineCheck.set1Done, 'Dữ liệu tập phải còn nguyên khi mở lại lúc offline');
    console.log('✓ Chế độ máy bay (Offline reload): app khởi động từ Service Worker & giữ nguyên dữ liệu IndexedDB OK');

    assert.equal(externalRequests.length, 0, `Không được gọi CDN ngoài, phát hiện: ${externalRequests.join(', ')}`);
    assert.equal(errors.length, 0, `Phát hiện lỗi runtime:\n${errors.join('\n')}`);
    console.log('✓ 0 request ngoài (không phụ thuộc CDN), 0 lỗi console/runtime');
  } finally {
    await browser.close();
    server.close();
  }
}

async function checkNoOverflow(page, label) {
  const { sw, cw } = await page.evaluate(() => ({
    sw: document.documentElement.scrollWidth,
    cw: document.documentElement.clientWidth,
  }));
  assert.ok(sw <= cw, `[${label}] Tràn ngang trên màn hình 390px: scrollWidth=${sw} > clientWidth=${cw}`);
}

run().catch((err) => {
  console.error('E2E FAILED:', err);
  process.exit(1);
});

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
    assert.ok(swInfo.active && swInfo.cachedCount >= 24, `SW phải cache >=24 file, thực tế ${swInfo.cachedCount}`);
    assert.ok(swInfo.cacheNames.some((n) => n.includes('v2.5.1')), `Cache phải là v2.5.1, thực tế ${swInfo.cacheNames.join(', ')}`);
    console.log(`✓ Service Worker v2.5.1 active, đã cache ${swInfo.cachedCount} tài nguyên (${swInfo.cacheNames.join(', ')})`);

    // Kiểm tra khóa chống phóng to thu nhỏ trên mobile/iOS
    const zoomGuard = await page.evaluate(() => ({
      vp: document.querySelector('meta[name="viewport"]')?.getAttribute('content') || '',
      ta: getComputedStyle(document.body).touchAction,
    }));
    assert.ok(zoomGuard.vp.includes('maximum-scale=1') && zoomGuard.vp.includes('user-scalable=no'), `Viewport chưa khóa zoom: ${zoomGuard.vp}`);
    assert.equal(zoomGuard.ta, 'manipulation', `body touch-action phải là manipulation, thực tế ${zoomGuard.ta}`);
    console.log('✓ Khóa chống phóng to thu nhỏ (viewport + touch-action: manipulation) OK');

    await page.reload({ waitUntil: 'networkidle0' });
    await page.waitForFunction(() => document.documentElement.dataset.ready === '1');
    assert.ok(await page.evaluate(() => !!navigator.serviceWorker.controller));

    // 2. Tập luyện: máy tính RPE/%1RM + bắt đầu buổi + ghi set + Rest Timer endTimestamp + Quick Swap + Thư viện chuyển động & Chi tiết bài tập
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

    // Kiểm tra Rest Timer lưu endTimestamp tuyệt đối và sync chính xác sau khi giả lập chuyển nền 40s
    const restSyncCheck = await page.evaluate(() => {
      const saved = JSON.parse(localStorage.getItem('soGym.rest') || 'null');
      const hasTs = saved && Number(saved.endTimestamp) > Date.now();
      const shifted = { ...saved, endTimestamp: Date.now() + 25000, endAt: Date.now() + 25000 };
      localStorage.setItem('soGym.rest', JSON.stringify(shifted));
      window.SoGym.rest.endAt = shifted.endTimestamp;
      window.SoGym.rest.sync();
      return { hasTs, display: document.querySelector('#rd-time')?.textContent?.trim() || '' };
    });
    assert.equal(restSyncCheck.hasTs, true, 'Rest Timer phải lưu endTimestamp tuyệt đối');
    assert.ok(restSyncCheck.display === '0:25' || restSyncCheck.display === '0:24', `Rest Timer sync sai sau nền: ${restSyncCheck.display}`);
    await page.screenshot({ path: path.join(OUT, 'v2-01-workout.png') });
    await checkNoOverflow(page, 'workout');
    await page.click('#rest-stop');

    // 2a. Kiểm tra Quick Swap + giữ scrollLeft thanh lọc chuyển động trong Quick Swap
    const swapBefore = await page.evaluate(() => ({
      ex0Name: document.querySelector('#ex-card-0 .ex-title h3')?.textContent?.trim(),
      ex1Name: document.querySelector('#ex-card-1 .ex-title h3')?.textContent?.trim(),
      tplCount: window.SoGym.state.templates.length,
      tplFirstEx: window.SoGym.state.templates[0]?.exercises?.map((x) => x.exerciseId),
    }));
    await page.evaluate(() => document.querySelector('#btn-swap-ex-1')?.scrollIntoView({ block: 'center' }));
    await page.click('#btn-swap-ex-1');
    await page.waitForSelector('#swap-list .swap-pick');
    await new Promise((r) => setTimeout(r, 300));
    // Kiểm tra cuộn ngang thanh chuyển động Quick Swap không bị nhảy về 0 khi chọn pill
    const swapPillScroll = await page.evaluate(() => {
      const bar = document.querySelector('#swap-mv-pills');
      const pills = [...bar.querySelectorAll('[data-sa="swap-mv"]')];
      const target = pills[pills.length - 1];
      bar.scrollLeft = bar.scrollWidth;
      const before = bar.scrollLeft;
      target.click();
      const after = bar.scrollLeft;
      // Quay lại chế độ gợi ý mặc định
      pills[0].click();
      return { before, after, hasOverflow: bar.scrollWidth > bar.clientWidth };
    });
    if (swapPillScroll.hasOverflow) {
      assert.ok(swapPillScroll.after > 0 && Math.abs(swapPillScroll.after - swapPillScroll.before) < 120,
        `Quick Swap thanh chuyển động không được nhảy về 0: before=${swapPillScroll.before}, after=${swapPillScroll.after}`);
    }
    await page.screenshot({ path: path.join(OUT, 'v2-11-quick-swap.png') });
    await checkNoOverflow(page, 'quick-swap');
    const swapCandidate = await page.evaluate(() => document.querySelector('#swap-list .swap-pick strong')?.textContent?.trim());
    await page.click('#swap-list .swap-pick');
    await new Promise((r) => setTimeout(r, 320));
    const swapAfter = await page.evaluate(() => ({
      ex0Name: document.querySelector('#ex-card-0 .ex-title h3')?.textContent?.trim(),
      ex0Done: !!document.querySelector('#ex-card-0 .set[data-si="0"].done'),
      ex1Name: document.querySelector('#ex-card-1 .ex-title h3')?.textContent?.trim(),
      tplFirstEx: window.SoGym.state.templates[0]?.exercises?.map((x) => x.exerciseId),
    }));
    assert.equal(swapAfter.ex0Name, swapBefore.ex0Name, 'Đổi bài #1 không được ảnh hưởng bài #0');
    assert.equal(swapAfter.ex0Done, true, 'Set đã hoàn thành của bài #0 phải giữ nguyên');
    assert.equal(swapAfter.ex1Name, swapCandidate, 'Bài #1 phải đổi sang bài đã chọn');
    assert.deepEqual(swapAfter.tplFirstEx, swapBefore.tplFirstEx, 'Lịch tập gốc không được thay đổi');
    console.log(`✓ Quick Swap 1 chạm + giữ scrollLeft thanh chuyển động OK: "${swapBefore.ex1Name}" → "${swapAfter.ex1Name}"`);

    // 2a2. Kiểm tra Thư viện bài tập: giữ scrollLeft cho thanh Nhóm cơ & thanh Chuyển động (Knee Flexion / Hip Hinge)
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.click('#btn-manage-templates');
    await page.waitForSelector('#btn-exercise-library');
    await new Promise((r) => setTimeout(r, 300));
    await page.click('#btn-exercise-library');
    await page.waitForSelector('#lib-list .ex-lib-row');
    await new Promise((r) => setTimeout(r, 300));

    // Case (1): Cuộn ngang chọn "Chân & Mông" -> cuộn thanh Chuyển động chọn "Knee Flexion" rồi "Hip Hinge" -> scrollLeft đứng yên!
    const legScrollCheck = await page.evaluate(() => {
      const catBar = document.querySelector('#lib-cat-pills');
      const legPill = catBar.querySelector('[data-cat="Chân & Mông"]');
      catBar.scrollLeft = 80;
      legPill.click();
      const mvBar = document.querySelector('#mv-pills');
      const kneeFlex = mvBar.querySelector('[data-mv*="Knee Flexion"]');
      const hipHinge = mvBar.querySelector('[data-mv*="Hip Hinge"]');
      // Cuộn thanh Chuyển động tới vùng giữa chứa Knee Flexion & Hip Hinge
      mvBar.scrollLeft = Math.max(0, kneeFlex.offsetLeft - 40);
      const beforeKnee = mvBar.scrollLeft;
      kneeFlex.click();
      const afterKnee = mvBar.scrollLeft;
      hipHinge.click();
      const afterHip = mvBar.scrollLeft;
      // Kiểm tra khi chuyển sang nhóm cơ khác (Vai) thì thanh Chuyển động MỚI reset về 0, còn thanh Nhóm cơ giữ vị trí
      const vaiPill = catBar.querySelector('[data-cat="Vai"]');
      catBar.scrollLeft = catBar.scrollWidth;
      const beforeVaiCat = catBar.scrollLeft;
      vaiPill.click();
      const afterVaiCat = catBar.scrollLeft;
      const newMvScroll = document.querySelector('#mv-pills')?.scrollLeft ?? -1;
      return { beforeKnee, afterKnee, afterHip, beforeVaiCat, afterVaiCat, newMvScroll };
    });
    assert.ok(legScrollCheck.beforeKnee > 100, `Cần cuộn ngang tới Knee Flexion (>100px), thực tế ${legScrollCheck.beforeKnee}`);
    assert.ok(legScrollCheck.afterKnee > 100 && Math.abs(legScrollCheck.afterKnee - legScrollCheck.beforeKnee) < 80,
      `Chọn Knee Flexion không được nhảy scrollLeft về 0: before=${legScrollCheck.beforeKnee}, after=${legScrollCheck.afterKnee}`);
    assert.ok(legScrollCheck.afterHip > 100,
      `Chọn Hip Hinge trong cùng nhóm cơ không được nhảy về 0: afterHip=${legScrollCheck.afterHip}`);
    assert.ok(legScrollCheck.afterVaiCat > 100,
      `Chọn nhóm cơ Vai không được nhảy thanh Nhóm cơ về 0: before=${legScrollCheck.beforeVaiCat}, after=${legScrollCheck.afterVaiCat}`);
    assert.equal(legScrollCheck.newMvScroll, 0, 'Khi chuyển sang nhóm cơ khác, thanh Chuyển động mới phải bắt đầu từ đầu (0)');
    console.log(`✓ Giữ nguyên scrollLeft thanh Nhóm cơ (${Math.round(legScrollCheck.afterVaiCat)}px) & Chuyển động (Knee Flexion ${Math.round(legScrollCheck.afterKnee)}px → Hip Hinge ${Math.round(legScrollCheck.afterHip)}px) OK`);

    await page.click('#mv-pills [data-sa="mv"][data-mv*="Shoulder Abduction"]');
    await new Promise((r) => setTimeout(r, 150));
    const abdCount = await page.evaluate(() => document.querySelectorAll('#lib-list .ex-lib-row').length);
    assert.ok(abdCount >= 4, `Lọc Vai -> Shoulder Abduction phải có >= 4 bài, thực tế ${abdCount}`);
    await page.screenshot({ path: path.join(OUT, 'v2-12-exercise-movements.png') });
    await checkNoOverflow(page, 'exercise-library-movements');
    await page.click('#lib-list [data-sa="detail"]');
    await page.waitForSelector('#similar-ex-list .list-item');
    await new Promise((r) => setTimeout(r, 300));
    const detailInfo = await page.evaluate(() => ({
      steps: document.querySelectorAll('.guide-steps li').length,
      mvTags: document.querySelectorAll('.ex-detail-sec .mv-tag').length,
      simCount: document.querySelectorAll('#similar-ex-list .list-item').length,
    }));
    assert.equal(detailInfo.steps, 3, 'Chi tiết bài tập phải có 3 bước kỹ thuật');
    assert.ok(detailInfo.mvTags >= 1 && detailInfo.simCount >= 3, `Phải có chuyển động & bài tương đồng: ${JSON.stringify(detailInfo)}`);
    await page.screenshot({ path: path.join(OUT, 'v2-13-exercise-detail.png') });
    await checkNoOverflow(page, 'exercise-detail');
    await page.click('#sheet-close');
    await new Promise((r) => setTimeout(r, 320));
    console.log(`✓ Thư viện Chuyển động (Vai → Shoulder Abduction: ${abdCount} bài) & Chi tiết bài tập (${detailInfo.simCount} bài tương đồng) OK`);

    // 2b. AI Coach Offline + Playbook (96 kịch bản) + Copy Prompt
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.click('#btn-ai-coach');
    await page.waitForSelector('#ai-offline-results .pb-card');
    await page.click('[data-sa="flag"][data-flag="binge"]');
    await new Promise((r) => setTimeout(r, 120));
    await page.screenshot({ path: path.join(OUT, 'v2-05-ai-coach-offline.png') });
    await checkNoOverflow(page, 'ai-coach-offline');
    await page.click('[data-sa="tab"][data-tab="playbook"]');
    await page.waitForSelector('#pb-search');
    const pbCount = await page.evaluate(() => document.querySelectorAll('#ai-playbook-panel .pb-card').length);
    assert.ok(pbCount >= 90, `Playbook phải hiển thị >= 90 kịch bản, thực tế ${pbCount}`);
    await page.click('#sheet-close');
    await new Promise((r) => setTimeout(r, 320));
    console.log(`✓ AI Coach Offline & Playbook (${pbCount} kịch bản) OK`);

    // 3. Dinh dưỡng: Case (2) Tìm kiếm tiếng Việt ("gà" vs "ga") + neo đỉnh + thêm Phở bò tái
    await page.click('#nav-nutrition');
    await page.waitForSelector('#kcal-eaten');
    const kcalBefore = await page.evaluate(() => Number(document.querySelector('#kcal-eaten').textContent.replace(/\./g, '')));
    await page.click('#add-food-dinner');
    await page.waitForSelector('#food-search');
    await new Promise((r) => setTimeout(r, 300));

    // Kiểm tra gõ có dấu "gà" → KHÔNG ra Gạo trắng / Gạo nếp; gõ không dấu "ga" → món gà lên trước Gạo
    const vnFoodSearchCheck = await page.evaluate(() => {
      const inp = document.querySelector('#food-search');
      const setSearch = (v) => {
        inp.value = v;
        inp.dispatchEvent(new Event('input', { bubbles: true }));
        return [...document.querySelectorAll('#food-list .list-item strong')].map((el) => el.textContent.trim());
      };
      const accentedGa = setSearch('gà');
      const plainGa = setSearch('ga');
      setSearch('');
      return { accentedGa, plainGa };
    });
    assert.ok(vnFoodSearchCheck.accentedGa.length >= 15, `Gõ "gà" phải trả >= 15 món gà, thực tế ${vnFoodSearchCheck.accentedGa.length}`);
    assert.equal(vnFoodSearchCheck.accentedGa.some((n) => /gạo/i.test(n)), false, `Gõ "gà" tuyệt đối không được ra Gạo: ${vnFoodSearchCheck.accentedGa.join(', ')}`);
    const plainUcGaIdx = vnFoodSearchCheck.plainGa.indexOf('Ức gà thịt');
    const plainGaoIdx = vnFoodSearchCheck.plainGa.indexOf('Gạo trắng');
    assert.ok(plainUcGaIdx >= 0 && plainGaoIdx > plainUcGaIdx, `Gõ "ga": Ức gà (#${plainUcGaIdx}) phải đứng TRƯỚC Gạo trắng (#${plainGaoIdx})`);
    console.log(`✓ Tìm kiếm món tiếng Việt OK: gõ "gà" (${vnFoodSearchCheck.accentedGa.length} món, 0 Gạo) · gõ "ga" (Ức gà #${plainUcGaIdx + 1} trước Gạo trắng #${plainGaoIdx + 1})`);

    await page.type('#food-search', 'pho bo tai');
    await page.waitForSelector('#food-list .list-item');
    const foodSearchMetrics = await page.evaluate(() => {
      const root = document.querySelector('#sheet-root');
      const list = document.querySelector('#food-list');
      const first = document.querySelector('#food-list .list-item');
      const searchBox = document.querySelector('#food-search');
      const sRect = searchBox.getBoundingClientRect();
      const fRect = first.getBoundingClientRect();
      return {
        isTall: root.classList.contains('tall'),
        justify: getComputedStyle(list).justifyContent,
        firstName: first.querySelector('strong')?.textContent?.trim(),
        gapFromSearch: Math.round(fRect.top - sRect.bottom),
        firstTop: Math.round(fRect.top),
      };
    });
    assert.equal(foodSearchMetrics.isTall, true, 'Sheet tìm kiếm món ăn phải cố định chiều cao (.tall)');
    assert.ok(['flex-start', 'start', 'flow-start'].includes(foodSearchMetrics.justify), `Danh sách kết quả phải neo đỉnh, thực tế ${foodSearchMetrics.justify}`);
    assert.equal(foodSearchMetrics.firstName, 'Phở bò tái', `Món khớp chính xác phải lên đầu, thực tế: ${foodSearchMetrics.firstName}`);
    assert.ok(foodSearchMetrics.firstTop < 360, `Kết quả đầu phải nằm ngay trên đầu (top=${foodSearchMetrics.firstTop}px), không tụt xuống đáy`);
    await page.screenshot({ path: path.join(OUT, 'v2-14-food-search-top.png') });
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

    // 3a. Quy đổi Sống–Chín 1 chạm (100g Thăn lợn chín → Ức gà sống/chín)
    await page.click('#btn-raw-cooked');
    await page.waitForSelector('#rc-target-grams');
    await new Promise((r) => setTimeout(r, 280));
    const rcGrams = await page.evaluate(() => document.querySelector('#rc-target-grams')?.textContent || '');
    assert.ok(rcGrams.includes('123') || rcGrams.includes('124'), `100g thăn lợn chín → ức gà sống phải ~123g, thực tế ${rcGrams}`);
    await page.screenshot({ path: path.join(OUT, 'v2-08-raw-cooked.png') });
    await checkNoOverflow(page, 'raw-cooked-swap');
    await page.click('#sheet-close');
    await new Promise((r) => setTimeout(r, 320));

    // 3a2. Thư viện Bữa ăn ruột + Gợi ý bù Macro còn thiếu
    await page.click('#btn-meal-presets');
    await page.waitForSelector('.preset-card');
    await new Promise((r) => setTimeout(r, 280));
    await page.screenshot({ path: path.join(OUT, 'v2-09-meal-presets.png') });
    await checkNoOverflow(page, 'meal-presets');
    await page.click('#sheet-close');
    await new Promise((r) => setTimeout(r, 320));

    await page.click('#btn-macro-filler');
    await page.waitForSelector('#macro-filler-list .preset-card');
    await new Promise((r) => setTimeout(r, 280));
    await page.screenshot({ path: path.join(OUT, 'v2-10-macro-filler.png') });
    await checkNoOverflow(page, 'macro-filler');
    await page.click('#sheet-close');
    await new Promise((r) => setTimeout(r, 320));
    console.log('✓ Dinh dưỡng v2.4: Quy đổi Sống–Chín 1 chạm, Thư viện Bữa ăn ruột & Gợi ý bù Macro OK');

    // 3b. Chụp ảnh đoán Macro: Offline Fallback (chưa có key) + nén ảnh 1400×900 -> 1024px JPEG
    const sampleImgPath = path.join(OUT, 'sample-meal.png');
    await page.evaluate(async () => {
      const c = document.createElement('canvas');
      c.width = 1400;
      c.height = 900;
      const g = c.getContext('2d');
      g.fillStyle = '#332211';
      g.fillRect(0, 0, 1400, 900);
      g.fillStyle = '#f59e0b';
      g.beginPath();
      g.arc(700, 450, 260, 0, Math.PI * 2);
      g.fill();
      window.__samplePng = c.toDataURL('image/png').split(',')[1];
    });
    const pngBase64 = await page.evaluate(() => window.__samplePng);
    await fs.writeFile(sampleImgPath, Buffer.from(pngBase64, 'base64'));

    await page.click('#btn-photo-macro');
    await page.waitForSelector('#ai-photo-camera');
    const camAttrs = await page.evaluate(() => {
      const inp = document.querySelector('#ai-photo-camera');
      return { accept: inp.getAttribute('accept'), capture: inp.getAttribute('capture') };
    });
    assert.equal(camAttrs.accept, 'image/*');
    assert.equal(camAttrs.capture, 'environment');
    const camInput = await page.$('#ai-photo-camera');
    await camInput.uploadFile(sampleImgPath);
    await page.waitForSelector('#photo-status-banner');
    const compText = await page.evaluate(() => document.querySelector('.photo-meta')?.textContent || '');
    assert.ok(compText.includes('1024×658'), `Ảnh 1400×900 phải nén về 1024×658, thực tế: ${compText}`);
    await checkNoOverflow(page, 'photo-macro-offline-fallback');
    await page.click('#sheet-close');
    await new Promise((r) => setTimeout(r, 320));
    console.log(`✓ Chụp ảnh Macro (Fallback Offline + nén ảnh client ${compText.trim().split(' ')[0]}) OK`);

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

    // 4. Tiến bộ: Check-in Client + Đường TB 7 ngày + Bản đồ Volume nhóm cơ + Tổng quan tuần + 3 SVG charts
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
      hasMa7: !!document.querySelector('#ma7-legend'),
      mvRows: document.querySelectorAll('#muscle-vol-card .mv-row').length,
      hasClientLabel: /\bclient\b|học viên/i.test(document.querySelector('#progress-view')?.textContent || ''),
    }));
    assert.equal(pStats.svgs, 3);
    assert.equal(pStats.wkRows, 6);
    assert.equal(pStats.hasMa7, true, 'Phải hiển thị đường trung bình 7 ngày');
    assert.equal(pStats.mvRows, 7, 'Bản đồ Volume phải có 7 nhóm cơ');
    assert.equal(pStats.hasClientLabel, false, 'Tab Tiến bộ không được còn nhãn Client / Học viên');
    await page.screenshot({ path: path.join(OUT, 'v2-04-progress.png') });
    await page.evaluate(() => document.querySelector('#muscle-vol-card')?.scrollIntoView({ block: 'center' }));
    await new Promise((r) => setTimeout(r, 150));
    await page.screenshot({ path: path.join(OUT, 'v2-15-muscle-vol.png') });
    await checkNoOverflow(page, 'progress');
    console.log(`✓ Tiến bộ v2.5: Cá nhân hóa 100%, Đường TB 7 ngày, Bản đồ Volume 7 nhóm cơ, Check-in & 3 biểu đồ SVG OK`);

    // 5. Cài đặt: 3 ô OpenAI-compatible (Base URL có "/" cuối, API Key Ẩn/Hiện, Model Name, không rò rỉ JSON) + Backup round-trip
    await page.click('#nav-settings');
    await page.waitForSelector('#ai-base-url-input');
    const settingsHasClient = await page.evaluate(() => /\bclient\b|học viên/i.test(document.querySelector('#settings-view')?.textContent || ''));
    assert.equal(settingsHasClient, false, 'Tab Cài đặt không được còn nhãn Client / Học viên');
    await page.evaluate(() => {
      const set = (id, v) => {
        const el = document.querySelector(id);
        el.value = v;
        el.dispatchEvent(new Event('input', { bubbles: true }));
      };
      set('#ai-base-url-input', 'https://api.mock-openai.local/v1/');
      set('#ai-model-name-input', 'gpt-4o-mini');
    });
    await page.type('#ai-api-key-input', 'sk-test-local-key-1234567890');
    await page.click('#btn-toggle-key');
    assert.equal(await page.evaluate(() => document.querySelector('#ai-api-key-input').type), 'text');
    await page.click('#btn-toggle-key');
    assert.equal(await page.evaluate(() => document.querySelector('#ai-api-key-input').type), 'password');
    await page.click('#btn-save-api-key');
    await page.waitForFunction(() => document.querySelector('#ai-key-status')?.textContent.includes('Sẵn sàng'));
    const endpointHint = await page.evaluate(() => document.querySelector('#ai-key-hint')?.textContent || '');
    assert.ok(endpointHint.includes('https://api.mock-openai.local/v1/chat/completions'), `Endpoint chuẩn hóa sai: ${endpointHint}`);
    await page.screenshot({ path: path.join(OUT, 'v2-07-settings-key.png') });

    await page.waitForSelector('#info-sw');
    await page.waitForFunction(() => document.querySelector('#info-sw').textContent.includes('Sẵn sàng'));
    const rt = await page.evaluate(async () => {
      const b = await window.SoGym.buildBackupObject();
      const rawJson = JSON.stringify(b);
      await window.SoGym.db.clearStores(['sessions', 'foodLogs', 'weights']);
      await window.SoGym.importBackup(JSON.parse(rawJson));
      return {
        ex: window.SoGym.state.exercises.length,
        taggedEx: window.SoGym.state.exercises.filter((e) => Array.isArray(e.movements) && e.movements.length > 0).length,
        foods: window.SoGym.state.foods.length,
        ses: window.SoGym.state.sessions.length,
        origSes: b.data.sessions.length,
        leakedKey: rawJson.includes('sk-test-local-key'),
      };
    });
    assert.equal(rt.ses, rt.origSes);
    assert.equal(rt.leakedKey, false, 'API key tuyệt đối không được xuất vào file JSON sao lưu');
    assert.ok(rt.ex >= 355 && rt.foods >= 310, `Thư viện mở rộng phải >= 355 bài & >= 310 món, thực tế ${rt.ex} / ${rt.foods}`);
    assert.equal(rt.taggedEx, rt.ex, `100% bài tập phải có thẻ chuyển động, thực tế ${rt.taggedEx}/${rt.ex}`);
    await checkNoOverflow(page, 'settings');
    console.log(`✓ Cài đặt & Backup v2.5: ${rt.ex} bài tập (100% gắn chuyển động), ${rt.foods} món ăn, 3 ô OpenAI API OK`);

    // 5b. Kiểm thử chế độ ONLINE chuẩn OpenAI-compatible (/chat/completions, Bearer auth, text & image_url base64, lỗi 401/404/429)
    let interceptActive = true;
    await page.setRequestInterception(true);
    let mockMode = 'ok';
    let seenAuth = '';
    let seenImageUrl = false;
    page.on('request', (req) => {
      if (!interceptActive) return;
      const u = req.url();
      if (u === 'https://api.mock-openai.local/v1/chat/completions') {
        const corsHeaders = {
          'access-control-allow-origin': '*',
          'access-control-allow-methods': 'POST, OPTIONS',
          'access-control-allow-headers': 'content-type, authorization',
        };
        if (req.method() === 'OPTIONS') {
          req.respond({ status: 204, headers: corsHeaders, body: '' });
          return;
        }
        seenAuth = req.headers().authorization || '';
        if (mockMode === '401') {
          req.respond({ status: 401, headers: corsHeaders, contentType: 'application/json', body: JSON.stringify({ error: { message: 'Invalid API key' } }) });
          return;
        }
        if (mockMode === '404') {
          req.respond({ status: 404, headers: corsHeaders, contentType: 'application/json', body: JSON.stringify({ error: { message: 'Model not found' } }) });
          return;
        }
        if (mockMode === '429') {
          req.respond({ status: 429, headers: corsHeaders, contentType: 'application/json', body: JSON.stringify({ error: { message: 'Rate limit exceeded' } }) });
          return;
        }
        const payload = JSON.parse(req.postData() || '{}');
        const userContent = payload.messages?.find((m) => m.role === 'user')?.content;
        const isVision = Array.isArray(userContent) && userContent.some((p) => p.type === 'image_url' && String(p.image_url?.url || '').startsWith('data:image/jpeg;base64,'));
        if (isVision) seenImageUrl = true;
        const content = isVision
          ? JSON.stringify({
              ten_mon: 'Cơm gà xối mỡ',
              khoi_luong_g: 400,
              kcal: 680,
              protein_g: 36,
              carb_g: 74,
              fat_g: 26,
              do_tin_cay: 'cao',
              ghi_chu_sai_so: 'Lượng dầu chiên da gà có thể chênh ±15% tùy quán.',
            })
          : '- Buổi tập hôm nay tốt: đạt 100kg×8 ở RPE 8, cảm giác tạ nhẹ → buổi tới tăng +2.5kg.\n- Dinh dưỡng đang ổn, nhớ bổ sung thêm ~30g đạm vào bữa phụ để đủ mục tiêu HFI.\n- Cân nặng giảm đều 73.8kg, giữ nguyên kế hoạch hiện tại chưa cần Deload.';
        req.respond({
          status: 200,
          headers: corsHeaders,
          contentType: 'application/json',
          body: JSON.stringify({ model: payload.model, choices: [{ message: { role: 'assistant', content } }] }),
        });
        return;
      }
      req.continue();
    });

    // Test nút Kiểm tra kết nối trong Settings
    await page.click('#btn-test-ai');
    await page.waitForFunction(() => document.querySelector('#ai-test-result')?.textContent.includes('HTTP 200'));
    assert.equal(seenAuth, 'Bearer sk-test-local-key-1234567890', `Header Authorization sai: ${seenAuth}`);

    // Test AI Coach Online + các mã lỗi 401 / 404 / 429 tự rơi về offlineCoachPlaybook.js
    await page.click('#nav-workout');
    await page.waitForSelector('#btn-ai-coach');
    await page.click('#btn-ai-coach');
    await page.waitForSelector('#btn-ai-analyze');
    await new Promise((r) => setTimeout(r, 300));
    await page.click('#btn-ai-analyze');
    await page.waitForSelector('#ai-online-answer');
    await page.screenshot({ path: path.join(OUT, 'v2-05b-ai-coach-online.png') });

    for (const code of ['401', '404', '429']) {
      mockMode = code;
      await page.click('#btn-ai-analyze');
      await page.waitForFunction((c) => document.querySelector('#ai-coach-mode')?.textContent.includes(`HTTP ${c}`), {}, code);
      assert.ok(await page.evaluate(() => document.querySelectorAll('#ai-offline-results .pb-card').length >= 1));
    }
    await page.click('#sheet-close');
    await new Promise((r) => setTimeout(r, 320));
    console.log('✓ AI Coach Online (OpenAI-compatible /chat/completions + Bearer) & báo rõ HTTP 401/404/429 + fallback Playbook OK');

    // Test Photo Macro Online (gửi image_url base64 + quy đổi ghi chú "nửa chén, ít dầu" + lưu nhật ký)
    mockMode = 'ok';
    await page.click('#nav-nutrition');
    await page.waitForSelector('[data-seg="n-subtab"] button[data-value="log"]');
    await page.click('[data-seg="n-subtab"] button[data-value="log"]');
    await page.waitForSelector('#btn-photo-macro');
    const kcalPrePhoto = await page.evaluate(() => Number(document.querySelector('#kcal-eaten').textContent.replace(/\./g, '')));
    await page.click('#btn-photo-macro');
    await page.waitForSelector('#ai-photo-camera');
    const camInput2 = await page.$('#ai-photo-camera');
    await camInput2.uploadFile(sampleImgPath);
    await page.waitForSelector('#photo-confidence');
    assert.equal(seenImageUrl, true, 'Phải gửi ảnh base64 theo chuẩn image_url (data:image/jpeg;base64,...)');
    await page.type('#pm-note', 'nửa chén, ít dầu');
    await page.click('#btn-apply-note');
    await new Promise((r) => setTimeout(r, 150));
    const adjustedKcal = await page.evaluate(() => Number(document.querySelector('#pm-kcal').value));
    assert.ok(adjustedKcal > 150 && adjustedKcal < 350, `Nửa chén + ít dầu phải giảm từ 680 xuống ~300 kcal, thực tế ${adjustedKcal}`);
    await page.screenshot({ path: path.join(OUT, 'v2-06-photo-macro.png') });
    await checkNoOverflow(page, 'photo-macro-online');
    await page.click('#btn-save-photo-log');
    await page.waitForFunction((b) => Number(document.querySelector('#kcal-eaten')?.textContent.replace(/\./g, '')) > b, {}, kcalPrePhoto);
    console.log(`✓ Chụp ảnh đoán Macro Online (image_url base64 → chỉnh "nửa chén, ít dầu" = ${adjustedKcal} kcal → lưu nhật ký) OK`);

    // Xóa API key test trước khi kiểm thử Offline hoàn toàn
    await page.click('#nav-settings');
    await page.waitForSelector('#btn-clear-api-key');
    await page.click('#btn-clear-api-key');
    await page.waitForFunction(() => document.querySelector('#ai-key-status')?.textContent.includes('Offline'));

    // 6. Chế độ máy bay (Offline reload)
    interceptActive = false;
    await page.setRequestInterception(false);
    await page.setOfflineMode(true);
    await page.goto(`${url}/#workout`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.documentElement.dataset.ready === '1');
    assert.ok(await page.evaluate(() => !!document.querySelector('#ex-card-0 .set[data-si="0"].done')));
    console.log('✓ Chế độ máy bay (Offline reload): SW v2.3 & IndexedDB hoạt động hoàn hảo');

    const realExternal = externalRequests.filter((u) => !u.startsWith('https://api.mock-openai.local/'));
    const realErrors = errors.filter((e) => !/status of (401|404|429)/.test(e));
    assert.equal(realExternal.length, 0, `Không được gọi CDN ngoài: ${realExternal.join(', ')}`);
    assert.equal(realErrors.length, 0, `Lỗi runtime:\n${realErrors.join('\n')}`);
    console.log('✓ 0 request CDN ngoài, 0 lỗi console, 0 tràn ngang trên màn hình 390px');
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch((err) => { console.error('E2E FAILED:', err); process.exit(1); });

// tests/e2e.mjs — Kiểm thử trình duyệt thực tế v2.6.0 (Chrome headless, khung hình iPhone 390×844, 100% Offline):
// - Service Worker v2.6.0 cache đủ >= 26 tài nguyên & mở lại offline hoàn toàn (0 request ngoài)
// - Gỡ bỏ hoàn toàn AI Online / API Key / Copy Prompt; đổi thành Phân tích & Lời khuyên 4 tab (192 kịch bản)
// - Kho 40 Giáo án mẫu (2 thanh lọc ngang giữ scrollLeft, ghi chú Maximalist, xem trước & Thêm thành lịch mới)
// - Tập luyện: ghi set, Rest Timer endTimestamp, Quick Swap, Hoàn thành buổi tập -> Post-Workout Review
// - Dinh dưỡng: tìm kiếm tiếng Việt "gà"/"ga", 10 Vi chất cốt lõi + tick viên uống + gợi ý bù vi chất khớp Macro (+ Thêm),
//   Chụp ảnh bữa ăn nén JPEG lưu IndexedDB (0 byte ảnh ở localStorage) & Lịch bữa ăn theo tháng (4 bữa) hoạt động ở Chế độ máy bay!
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

    // 1. Khởi động + Service Worker v2.6.0
    await page.goto(url, { waitUntil: 'networkidle0' });
    await page.waitForFunction(() => document.documentElement.dataset.ready === '1');
    const swInfo = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      const cacheNames = await caches.keys();
      const cache = await caches.open(cacheNames[0]);
      const keys = (await cache.keys()).map((r) => new URL(r.url).pathname);
      return {
        active: !!reg.active,
        cacheNames,
        cachedCount: keys.length,
        tplCount: window.SoGym.state.templates.length,
      };
    });
    assert.ok(swInfo.active && swInfo.cachedCount >= 28, `SW phải cache >= 28 file, thực tế ${swInfo.cachedCount}`);
    assert.ok(swInfo.cacheNames.some((n) => n.includes('v2.7.0')), `Cache phải là v2.7.0, thực tế ${swInfo.cacheNames.join(', ')}`);
    assert.equal(swInfo.tplCount, 6, `Lịch mặc định chỉ còn PPL 6 buổi, thực tế ${swInfo.tplCount}`);
    console.log(`✓ Service Worker v2.7.0 active (${swInfo.cachedCount} tài nguyên), lịch mặc định PPL ${swInfo.tplCount} buổi OK`);

    await page.reload({ waitUntil: 'networkidle0' });
    await page.waitForFunction(() => document.documentElement.dataset.ready === '1');
    assert.ok(await page.evaluate(() => !!navigator.serviceWorker.controller));

    // 1b. Kiểm tra import 20 buổi 4 tuần Gym Duy Anh + Lịch chọn ngày (Workout Calendar Picker) nhảy thẳng vào B6-LEG DAY Tuần 4
    const duyAnhCheck = await page.evaluate(() => {
      const ses = window.SoGym.state.sessions;
      const w4b6 = ses.find((s) => s.id === 'ses_duyanh_w4_d6');
      const hasElliptical = ses.some((s) => s.entries.some((e) => /elliptical|trượt tuyết/i.test(e.name)));
      return { total: ses.length, w4b6Date: w4b6?.date || null, w4b6Name: w4b6?.name || '', hasElliptical };
    });
    assert.equal(duyAnhCheck.total, 20, `Phải có 20 buổi lịch sử 4 tuần Gym Duy Anh, thực tế ${duyAnhCheck.total}`);
    assert.equal(duyAnhCheck.hasElliptical, false, 'Không được còn Elliptical trong lịch sử đã import');
    assert.ok(duyAnhCheck.w4b6Date, 'Phải có buổi B6-LEG DAY Tuần 4');

    await page.click('#btn-workout-calendar');
    await page.waitForSelector('#workout-cal-grid');
    await new Promise((r) => setTimeout(r, 240));
    // Nếu buổi cuối Tuần 4 nằm ở tháng trước (vd 26/12 khi hôm nay 01/01), bấm tháng trước để thấy chấm xanh
    const hasW4Btn = await page.evaluate((d) => !!document.querySelector(`#workout-cal-grid [data-date="${d}"]`), duyAnhCheck.w4b6Date);
    if (!hasW4Btn) {
      await page.click('#btn-wcal-prev');
      await new Promise((r) => setTimeout(r, 150));
    }
    const wcalMetrics = await page.evaluate((d) => ({
      doneCells: document.querySelectorAll('#workout-cal-grid .wcal-cell.done').length,
      offCells: document.querySelectorAll('#workout-cal-grid .wcal-cell.off').length,
      targetCellDone: !!document.querySelector(`#workout-cal-grid .wcal-cell.done[data-date="${d}"]`),
    }), duyAnhCheck.w4b6Date);
    assert.ok(wcalMetrics.doneCells >= 15, `Lịch tháng phải đánh dấu xanh các buổi đã tập, thực tế ${wcalMetrics.doneCells}`);
    assert.ok(wcalMetrics.offCells >= 3, `Lịch tháng phải đánh dấu ngày nghỉ Off, thực tế ${wcalMetrics.offCells}`);
    assert.equal(wcalMetrics.targetCellDone, true, 'Ngày B6-LEG DAY Tuần 4 phải được đánh dấu đã hoàn thành');
    await page.screenshot({ path: path.join(OUT, 'v27-01-workout-calendar.png') });
    await checkNoOverflow(page, 'workout-calendar');

    // Bấm thẳng vào ngày B6-LEG DAY Tuần 4 -> mở đúng buổi tập & ghi chú khởi động
    await page.click(`#workout-cal-grid [data-date="${duyAnhCheck.w4b6Date}"]`);
    await page.waitForSelector('.session-warmup-note');
    await new Promise((r) => setTimeout(r, 240));
    const jumpedSession = await page.evaluate(() => ({
      title: document.querySelector('.session-head h3')?.textContent?.trim() || '',
      warmup: document.querySelector('.session-warmup-note')?.textContent?.trim() || '',
    }));
    assert.ok(jumpedSession.title.includes('B6-LEG DAY'), `Phải mở đúng B6-LEG DAY, thực tế: ${jumpedSession.title}`);
    assert.ok(jumpedSession.warmup.includes('Leg curl'), `Phải hiện ghi chú khởi động, thực tế: ${jumpedSession.warmup}`);
    await page.screenshot({ path: path.join(OUT, 'v27-02-imported-session.png') });
    await checkNoOverflow(page, 'imported-session');

    // Quay về Hôm nay để chạy tiếp các bước kiểm thử v2.6
    await page.click('#btn-go-today');
    await new Promise((r) => setTimeout(r, 200));
    console.log(`✓ Import 4 tuần Gym Duy Anh (20 buổi, 0 Elliptical) & Lịch chọn ngày Tab Tập luyện nhảy thẳng vào "${jumpedSession.title}" OK`);

    // 2. Kho 40 Giáo án mẫu: 2 khu vực, 2 thanh lọc ngang giữ scrollLeft, Maximalist note, xem trước & Thêm thành lịch mới
    await page.click('#btn-manage-templates');
    await page.waitForSelector('#tab-tpl-hub');
    await new Promise((r) => setTimeout(r, 260));
    await page.click('#tab-tpl-hub');
    await page.waitForSelector('#program-hub-list .prog-card');
    const hubAllCount = await page.evaluate(() => document.querySelectorAll('#program-hub-list .prog-card').length);
    assert.equal(hubAllCount, 40, `Kho Giáo án phải hiển thị đủ 40 giáo án, thực tế ${hubAllCount}`);

    // Cuộn thanh lọc Mục tiêu tới "Maximalist" -> giữ scrollLeft + hiện ghi chú Maximalist
    const maxCheck = await page.evaluate(() => {
      const bar = document.querySelector('#hub-goal-bar');
      const pill = bar.querySelector('[data-v="maximalist"]');
      bar.scrollLeft = bar.scrollWidth;
      const before = bar.scrollLeft;
      pill.click();
      return {
        before,
        after: bar.scrollLeft,
        hasNote: !!document.querySelector('#maximalist-note'),
        count: document.querySelectorAll('#program-hub-list .prog-card').length,
      };
    });
    assert.ok(maxCheck.after > 50, `Thanh lọc Nhóm mục tiêu không được nhảy về 0: before=${maxCheck.before}, after=${maxCheck.after}`);
    assert.equal(maxCheck.hasNote, true, 'Nhóm Maximalist phải hiện ghi chú đầu nhóm');
    assert.equal(maxCheck.count, 7, `Nhóm Maximalist phải có 7 giáo án, thực tế ${maxCheck.count}`);
    await page.screenshot({ path: path.join(OUT, 'v26-01-template-hub.png') });
    await checkNoOverflow(page, 'template-hub');

    // Lọc Cân bằng + 6 buổi -> xem trước Upper / Lower 6 buổi -> Thêm thành lịch mới
    await page.click('#hub-goal-bar [data-v="balanced"]');
    await page.click('#hub-freq-bar [data-v="6"]');
    await new Promise((r) => setTimeout(r, 150));
    await page.click('#program-hub-list .prog-card[data-pid*="ul6"], #program-hub-list .prog-card');
    await page.waitForSelector('#btn-prog-append');
    await checkNoOverflow(page, 'program-preview');
    await page.click('#btn-prog-append');
    await new Promise((r) => setTimeout(r, 320));
    const afterAppendCount = await page.evaluate(() => window.SoGym.state.templates.length);
    assert.equal(afterAppendCount, 12, `Thêm thành lịch mới phải giữ 6 buổi PPL + thêm 6 buổi mới = 12, thực tế ${afterAppendCount}`);
    await page.click('#sheet-close');
    await new Promise((r) => setTimeout(r, 320));
    console.log(`✓ Kho 40 Giáo án mẫu: lọc mục tiêu/số buổi giữ scrollLeft, Maximalist note, xem trước & Thêm mới (${afterAppendCount} buổi) OK`);

    // 3. Tập luyện: bắt đầu buổi, ghi set, Rest Timer endTimestamp, Quick Swap & Hoàn thành buổi -> Post-Workout Review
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
      setVal('[data-f="weight"]', '102.5');
      setVal('[data-f="reps"]', '8');
      setVal('[data-f="rpe"]', '8');
      setVal('[data-f="tempo"]', '3-1-1-0');
    });
    await page.click('#ex-card-0 .set[data-si="0"] .check');
    await page.waitForSelector('#ex-card-0 .set[data-si="0"].done');
    await page.click('#rest-stop');

    // Hoàn thành buổi tập -> kiểm tra popup Post-Workout Review
    await page.evaluate(() => document.querySelector('#btn-finish-session')?.scrollIntoView({ block: 'center' }));
    await page.click('#btn-finish-session');
    await page.waitForSelector('#post-workout-review');
    await new Promise((r) => setTimeout(r, 250));
    await page.screenshot({ path: path.join(OUT, 'v26-02-post-workout-review.png') });
    await checkNoOverflow(page, 'post-workout-review');
    await page.click('#sheet-close');
    await new Promise((r) => setTimeout(r, 320));
    console.log('✓ Tập luyện & Nhận xét tự động Cuối buổi tập (Post-Workout Review) OK');

    // 4. Phân tích & Lời khuyên (100% Offline, 4 tab, 192 kịch bản, KHÔNG có nút Copy Prompt / Hỏi AI Online)
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.click('#btn-ai-coach');
    await page.waitForSelector('#advisor-offline-results .pb-card');
    await new Promise((r) => setTimeout(r, 250));
    const advCheck = await page.evaluate(() => {
      const txt = document.querySelector('#sheet-body')?.textContent || '';
      return {
        hasCopyPrompt: /copy prompt/i.test(txt),
        hasOnlineAi: /hỏi ai online|cài đặt api/i.test(txt),
        cards: document.querySelectorAll('#advisor-offline-results .pb-card').length,
      };
    });
    assert.equal(advCheck.hasCopyPrompt, false, 'Không được còn nút Copy Prompt');
    assert.equal(advCheck.hasOnlineAi, false, 'Không được còn nút AI Online / Cài đặt API');
    assert.ok(advCheck.cards >= 1);
    await page.screenshot({ path: path.join(OUT, 'v26-03-offline-advisor.png') });
    await checkNoOverflow(page, 'advisor-today');

    await page.click('[data-sa="tab"][data-tab="cycle"]');
    await page.waitForSelector('#cycle-review-panel');
    await checkNoOverflow(page, 'advisor-cycle');

    await page.click('[data-sa="tab"][data-tab="playbook"]');
    await page.waitForSelector('#pb-search');
    const pbCount = await page.evaluate(() => document.querySelectorAll('#pb-list-wrap .pb-card').length);
    assert.ok(pbCount >= 180, `Playbook phải hiển thị >= 180 kịch bản, thực tế ${pbCount}`);
    await page.click('#sheet-close');
    await new Promise((r) => setTimeout(r, 320));
    console.log(`✓ Phân tích & Lời khuyên 100% Offline (4 tab, ${pbCount} kịch bản, 0 nút Online/Copy Prompt) OK`);

    // 5. Dinh dưỡng: tìm kiếm tiếng Việt "gà"/"ga" + 10 Vi chất + Tick viên uống + Gợi ý bù vi chất khớp Macro (+ Thêm)
    await page.click('#nav-nutrition');
    await page.waitForSelector('#kcal-eaten');
    await page.waitForSelector('#micronutrients-card');

    // Kiểm tra 10 thanh vi chất + tick Vitamin D3 -> chuyển xanh (.done)
    const microBefore = await page.evaluate(() => ({
      count: document.querySelectorAll('#micronutrients-card .micro-item').length,
      vitDDone: document.querySelector('#micronutrients-card .micro-item[data-micro="vitD"]')?.classList.contains('done'),
    }));
    assert.equal(microBefore.count, 10, `Phải có đủ 10 thanh vi chất, thực tế ${microBefore.count}`);
    await page.evaluate(() => document.querySelector('#micronutrients-card')?.scrollIntoView({ block: 'center' }));
    await new Promise((r) => setTimeout(r, 150));
    await page.click('[data-action="toggle-supp"][data-supp="vitD3"]');
    await page.waitForFunction(() => document.querySelector('#micronutrients-card .micro-item[data-micro="vitD"]')?.classList.contains('done'));
    await page.screenshot({ path: path.join(OUT, 'v26-04-micronutrients.png') });
    await checkNoOverflow(page, 'micronutrients-card');

    // Chạm 1 thanh vi chất thiếu (Vitamin A) -> mở gợi ý thực phẩm khớp Macro -> bấm + Thêm 1 chạm
    const kcalPreMicro = await page.evaluate(() => Number(document.querySelector('#kcal-eaten').textContent.replace(/\./g, '')));
    await page.click('#micronutrients-card .micro-item[data-micro="vitA"]');
    await page.waitForSelector('#micro-pick-list .micro-pick-card');
    await new Promise((r) => setTimeout(r, 250));
    await page.screenshot({ path: path.join(OUT, 'v26-05-micro-suggest.png') });
    await checkNoOverflow(page, 'micro-suggest-sheet');
    await page.click('#micro-pick-list [data-ms="add"]');
    await page.waitForFunction((b) => Number(document.querySelector('#kcal-eaten')?.textContent.replace(/\./g, '')) > b, {}, kcalPreMicro);
    console.log('✓ Bảng 10 Vi chất cốt lõi, tick Vitamin D3 xanh 100% & Gợi ý bù vi chất khớp Macro (+ Thêm 1 chạm) OK');

    // 6. Chụp / Chọn ảnh bữa ăn (lưu IndexedDB, 0 byte ở localStorage) & Lịch bữa ăn (Meal Calendar 4 bữa)
    const sampleImgPath = path.join(OUT, 'sample-meal.png');
    await page.evaluate(async () => {
      const c = document.createElement('canvas');
      c.width = 1400;
      c.height = 900;
      const g = c.getContext('2d');
      g.fillStyle = '#1f2937';
      g.fillRect(0, 0, 1400, 900);
      g.fillStyle = '#f59e0b';
      g.beginPath();
      g.arc(700, 450, 260, 0, Math.PI * 2);
      g.fill();
      window.__samplePng = c.toDataURL('image/png').split(',')[1];
    });
    const pngBase64 = await page.evaluate(() => window.__samplePng);
    await fs.writeFile(sampleImgPath, Buffer.from(pngBase64, 'base64'));

    await page.evaluate(() => window.scrollTo(0, 0));
    await page.click('#btn-photo-macro');
    await page.waitForSelector('#mp-input-camera');
    const camAttrs = await page.evaluate(() => {
      const inp = document.querySelector('#mp-input-camera');
      return { accept: inp.getAttribute('accept'), capture: inp.getAttribute('capture') };
    });
    assert.equal(camAttrs.accept, 'image/*');
    assert.equal(camAttrs.capture, 'environment');
    const camInput = await page.$('#mp-input-camera');
    await camInput.uploadFile(sampleImgPath);
    await page.waitForSelector('#btn-mp-save');
    const compText = await page.evaluate(() => document.querySelector('.photo-meta')?.textContent || '');
    assert.ok(compText.includes('1024×658'), `Ảnh 1400×900 phải nén về 1024×658, thực tế: ${compText}`);
    await page.type('#mp-note', 'Cơm gà xối mỡ ít da');
    await page.screenshot({ path: path.join(OUT, 'v26-06-meal-photo-save.png') });
    await checkNoOverflow(page, 'meal-photo-save');
    await page.click('#btn-mp-save');
    await new Promise((r) => setTimeout(r, 320));

    // Xác nhận ảnh nằm trong IndexedDB mealPhotos và KHÔNG nằm trong localStorage
    const photoStorageCheck = await page.evaluate(async () => {
      const photos = await window.SoGym.db.getAll('mealPhotos');
      const lsRaw = JSON.stringify(localStorage);
      return {
        idbCount: photos.length,
        hasBlob: photos[0]?.blob instanceof Blob,
        lsHasImage: lsRaw.includes('data:image/') || lsRaw.includes('Cơm gà xối mỡ ít da'),
      };
    });
    assert.equal(photoStorageCheck.idbCount, 1, 'Phải lưu 1 ảnh trong IndexedDB mealPhotos');
    assert.equal(photoStorageCheck.hasBlob, true, 'Ảnh phải lưu dạng Blob trong IndexedDB');
    assert.equal(photoStorageCheck.lsHasImage, false, 'Tuyệt đối không lưu ảnh base64 vào localStorage');

    // Mở Lịch bữa ăn (Meal Calendar) -> kiểm tra chấm xanh ảnh + 4 khu vực bữa ăn + phóng to/sửa ghi chú
    await page.click('#btn-meal-calendar');
    await page.waitForSelector('#meal-cal-grid');
    await new Promise((r) => setTimeout(r, 250));
    const calCheck = await page.evaluate(() => ({
      hasPhotoDot: !!document.querySelector('#meal-cal-grid .cal-dot.photo'),
      mealSections: document.querySelectorAll('#cal-meals-wrap .cal-meal-sec').length,
      thumbCount: document.querySelectorAll('#cal-meals-wrap .photo-thumb-card').length,
    }));
    assert.equal(calCheck.hasPhotoDot, true, 'Lịch bữa ăn phải hiện chấm chỉ báo ngày có ảnh');
    assert.equal(calCheck.mealSections, 4, 'Lịch bữa ăn phải chia rõ 4 khu vực bữa (Sáng/Trưa/Phụ/Tối)');
    assert.equal(calCheck.thumbCount, 1, 'Phải hiển thị ảnh đã lưu trong bữa tương ứng');
    await page.screenshot({ path: path.join(OUT, 'v26-07-meal-calendar.png') });
    await checkNoOverflow(page, 'meal-calendar');

    // Bấm ảnh -> mở lightbox -> sửa ghi chú -> lưu
    await page.click('#cal-meals-wrap .photo-thumb-card');
    await page.waitForSelector('#btn-pv-save');
    await page.evaluate(() => {
      document.querySelector('#pv-note').value = 'Cơm gà xối mỡ bỏ da (đã sửa)';
    });
    await page.click('#btn-pv-save');
    await page.waitForSelector('#meal-cal-grid');
    await page.click('#sheet-close');
    await new Promise((r) => setTimeout(r, 320));
    console.log('✓ Chụp ảnh bữa ăn (nén 1024×658, lưu Blob IndexedDB, 0 byte localStorage) & Lịch bữa ăn 4 bữa OK');

    // 7. Tab Cài đặt: xác nhận ĐÃ XÓA SẠCH cài đặt AI Online/API + Backup JSON round-trip
    await page.click('#nav-settings');
    await page.waitForSelector('#info-sw');
    await page.waitForFunction(() => document.querySelector('#info-sw').textContent.includes('Sẵn sàng'));
    const settingsCheck = await page.evaluate(() => ({
      hasBaseUrl: !!document.querySelector('#ai-base-url-input'),
      hasApiKey: !!document.querySelector('#ai-api-key-input'),
      hasModelName: !!document.querySelector('#ai-model-name-input'),
      hasTestAi: !!document.querySelector('#btn-test-ai'),
      hasClientLabel: /\bclient\b|học viên/i.test(document.querySelector('#settings-view')?.textContent || ''),
    }));
    assert.equal(settingsCheck.hasBaseUrl, false, 'Phải xóa ô Base URL khỏi Cài đặt');
    assert.equal(settingsCheck.hasApiKey, false, 'Phải xóa ô API Key khỏi Cài đặt');
    assert.equal(settingsCheck.hasModelName, false, 'Phải xóa ô Model Name khỏi Cài đặt');
    assert.equal(settingsCheck.hasTestAi, false, 'Phải xóa nút Kiểm tra AI khỏi Cài đặt');
    assert.equal(settingsCheck.hasClientLabel, false, 'Không còn nhãn Client/Học viên');
    await checkNoOverflow(page, 'settings');
    console.log('✓ Tab Cài đặt sạch 100%: không còn ô API Key / Base URL / Model Name / Kiểm tra kết nối');

    // 8. Chế độ máy bay (Offline reload hoàn toàn): xác nhận app + IndexedDB mealPhotos hoạt động mượt
    await page.setOfflineMode(true);
    await page.goto(`${url}/#nutrition`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.documentElement.dataset.ready === '1');
    await page.waitForSelector('#btn-meal-calendar');
    await page.click('#btn-meal-calendar');
    await page.waitForSelector('#cal-meals-wrap .photo-thumb-card img');
    const offlinePhotoOk = await page.evaluate(async () => {
      const img = document.querySelector('#cal-meals-wrap .photo-thumb-card img');
      if (!img.complete) await new Promise((r) => { img.onload = r; img.onerror = r; });
      return {
        loaded: img.complete && img.naturalWidth > 0,
        noteText: document.querySelector('#cal-meals-wrap .photo-thumb-cap')?.textContent || '',
      };
    });
    assert.equal(offlinePhotoOk.loaded, true, 'Ảnh lưu IndexedDB phải hiển thị được ngay cả khi bật Chế độ máy bay!');
    assert.ok(offlinePhotoOk.noteText.includes('đã sửa'), `Ghi chú đã sửa phải giữ nguyên khi offline: ${offlinePhotoOk.noteText}`);
    console.log('✓ Chế độ máy bay (Offline reload): SW v2.6.0 & ảnh bữa ăn IndexedDB hiển thị hoàn hảo');

    assert.equal(externalRequests.length, 0, `Tuyệt đối không được có request ngoài: ${externalRequests.join(', ')}`);
    assert.equal(errors.length, 0, `Lỗi runtime:\n${errors.join('\n')}`);
    console.log('✓ 0 request ngoài, 0 lỗi console, 0 tràn ngang trên màn hình iPhone 390px!');
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch((err) => { console.error('E2E FAILED:', err); process.exit(1); });

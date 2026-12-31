// tools_ui.js — Giao diện các công cụ chuyên sâu từ bộ công cụ PT HFI & ĐH Y khoa Phạm Ngọc Thạch:
// 1. Bảng tính PT HFI (BMI/LBM/FM/FFMI, BMR Katch/Mifflin, 4 TDEE, giới hạn thâm hụt 50 kcal/kg mỡ,
//    phân tích 80/20, lộ trình đạt % mỡ & FFMI, mô hình Lyle McDonald, lộ trình Diet Break 2 tuần)
// 2. Dinh dưỡng lâm sàng ĐH Y khoa PNT (Mang thai, Cho con bú, Người trưởng thành bệnh lý)
// 3. Thực đơn quy đổi ĐH Y khoa PNT (13 bước + 258 thực phẩm thuộc 8 nhóm quy đổi ra gram)
// 4. Máy tính REP theo RPE & %1RM (Sheet 14)

import * as L from './logic.js';
import { EXCHANGE_GROUPS } from './data_hfi.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const icon = (name, cls = '') => `<svg class="icon ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const fmt = (n, d = 1) => L.fmtNum(n, d);
const inVal = (v) => (v === null || v === undefined || v === '' ? '' : String(v).replace('.', ','));

function segHtml(group, options, value, cls = '') {
  return `<div class="seg ${cls}" data-seg="${group}" role="group">${options
    .map(([v, label]) => `<button type="button" data-action="seg" data-value="${esc(v)}" aria-pressed="${String(v) === String(value)}">${esc(label)}</button>`)
    .join('')}</div>`;
}

/* ========================================================================
   1. BẢNG TÍNH PT HFI & DINH DƯỠNG LÂM SÀNG ĐH Y KHOA PNT
   ======================================================================== */

export function renderCalculatorSubtab(state) {
  const mode = state.n.calcMode || 'hfi'; // 'hfi' | 'pnt'
  return `
    ${segHtml('calc-mode', [['hfi', 'PT Thể hình (HFI)'], ['pnt', 'Lâm sàng (ĐH Y PNT)']], mode, 'sub-seg')}
    ${mode === 'hfi' ? renderHFICalc(state) : renderClinicalPNT(state)}`;
}

function renderHFICalc(state) {
  const p = state.calc;
  const r = L.calcHFIPlan(p);
  const dbStages = L.calcDietBreakRoadmap({ weight: p.weight, targetWeight: p.targetWeight, phases: state.settings.dietBreak });

  const tdeeChoices = [
    ['additive_bf', 'BMR (có % mỡ) + NEAT + EAT', `Khuyên dùng · ${r.bmrKatch ?? r.bmrMifflin} + ${r.neat} + ${r.eat}`, r.tdees.additive_bf],
    ['pal_bf', 'BMR (có % mỡ) × PAL', `PAL = LF ${fmt(p.lf)} + EF ${fmt(p.ef)} = ${fmt(r.pal, 2)}`, r.tdees.pal_bf],
    ['additive_nobf', 'BMR (Mifflin) + NEAT + EAT', `Không cần % mỡ · ${r.bmrMifflin} + ${r.neat} + ${r.eat}`, r.tdees.additive_nobf],
    ['pal_nobf', 'BMR (Mifflin) × PAL', `${r.bmrMifflin} × ${fmt(r.pal, 2)}`, r.tdees.pal_nobf],
  ];

  const deficitAlert = p.goal === 'cut' && r.recMaxDeficit !== null
    ? (r.overDeficitLimit
      ? `<div class="alert-box danger">${icon('flame', 'sm')}<span><b>Cảnh báo mất cơ:</b> Thâm hụt ${fmt(r.cut.dailyDeficitRec, 0)} kcal/ngày vượt ngưỡng khuyến nghị <b>${fmt(r.recMaxDeficit, 0)} kcal/ngày</b> (80% × 50 kcal/kg mỡ, tối đa ${fmt(r.maxDeficit, 0)} kcal). Hãy giảm tốc độ %/tuần.</span></div>`
      : `<div class="alert-box ok">${icon('check', 'sm')}<span>Thâm hụt <b>${fmt(r.cut.dailyDeficitRec, 0)} kcal/ngày</b> nằm trong ngưỡng an toàn (khuyến nghị ≤ ${fmt(r.recMaxDeficit, 0)}, tối đa ${fmt(r.maxDeficit, 0)} kcal/ngày theo ${fmt(r.fm)} kg mỡ).</span></div>`)
    : '';

  const bulkAlert = p.goal === 'bulk'
    ? (r.bulk.surplusWarning
      ? `<div class="alert-box warn">${icon('flame', 'sm')}<span>Mức dư <b>+${r.bulk.dailySurplus} kcal/ngày</b> vượt 300 kcal/ngày — dễ tích thêm mỡ thừa theo khuyến nghị HFI.</span></div>`
      : `<div class="alert-box ok">${icon('check', 'sm')}<span>Mức dư <b>+${r.bulk.dailySurplus} kcal/ngày</b> (4.000 kcal/kg cơ, &lt; 300 kcal/ngày) giúp tăng cơ gọn, hạn chế tích mỡ.</span></div>`)
    : '';

  return `
    <section class="card">
      <h3 class="card-title">${icon('scale')} Sinh trắc học &amp; Vận động (HFI)</h3>
      <div class="stack">
        <div class="field"><span>Giới tính</span>${segHtml('calc-sex', [['male', 'Nam'], ['female', 'Nữ']], p.sex)}</div>
        <div class="form-grid four">
          <label class="field"><span>Tuổi</span><input data-calc="age" inputmode="numeric" value="${inVal(p.age)}" id="calc-age"></label>
          <label class="field"><span>Cao (cm)</span><input data-calc="height" inputmode="decimal" value="${inVal(p.height)}" id="calc-height"></label>
          <label class="field"><span>Nặng (kg)</span><input data-calc="weight" inputmode="decimal" value="${inVal(p.weight)}" id="calc-weight"></label>
          <label class="field"><span>% Mỡ</span><input data-calc="bodyFat" inputmode="decimal" value="${inVal(p.bodyFat)}" placeholder="19" id="calc-bf"></label>
        </div>
        <div class="form-grid">
          <label class="field"><span>Bước chân / ngày</span><input data-calc="steps" inputmode="numeric" value="${inVal(p.steps)}" id="calc-steps"></label>
          <label class="field"><span>Kcal / bước</span><select data-calc="kcalPerStep" id="calc-kstep">
            <option value="0.03" ${Number(p.kcalPerStep) === 0.03 ? 'selected' : ''}>0,03 (&lt; 75 kg)</option>
            <option value="0.04" ${Number(p.kcalPerStep) === 0.04 ? 'selected' : ''}>0,04 (75–80 kg)</option>
            <option value="0.05" ${Number(p.kcalPerStep) === 0.05 ? 'selected' : ''}>0,05 (&gt; 80 kg)</option>
          </select></label>
        </div>
        <div class="form-grid">
          <label class="field"><span>Buổi tập / tuần</span><input data-calc="sessionsPerWeek" inputmode="numeric" value="${inVal(p.sessionsPerWeek)}"></label>
          <label class="field"><span>Kcal / buổi (EAT)</span><select data-calc="kcalPerSession">
            <option value="150" ${Number(p.kcalPerSession) === 150 ? 'selected' : ''}>150 · Tập nhẹ</option>
            <option value="200" ${Number(p.kcalPerSession) === 200 ? 'selected' : ''}>200 · Tân binh</option>
            <option value="250" ${Number(p.kcalPerSession) === 250 ? 'selected' : ''}>250 · Có kinh nghiệm</option>
            <option value="300" ${Number(p.kcalPerSession) === 300 ? 'selected' : ''}>300 · VĐV / tập nặng</option>
          </select></label>
        </div>
        <div class="form-grid">
          <label class="field"><span>Lối sống (LF)</span><select data-calc="lf">${L.LF_LEVELS.map((x) => `<option value="${x.value}" ${Number(p.lf) === x.value ? 'selected' : ''}>${x.label}</option>`).join('')}</select></label>
          <label class="field"><span>Tập luyện (EF)</span><select data-calc="ef">${L.EF_LEVELS.map((x) => `<option value="${x.value}" ${Number(p.ef) === x.value ? 'selected' : ''}>${x.label}</option>`).join('')}</select></label>
        </div>
      </div>

      <h4 class="sub-title">Chỉ số cơ thể &amp; BMR</h4>
      <div class="result-grid" style="margin-top:6px">
        <div class="stat"><span class="v">${fmt(r.bmi)}</span><span class="k">BMI</span></div>
        <div class="stat"><span class="v">${r.lbm !== null ? fmt(r.lbm) : '–'}<small>kg</small></span><span class="k">LBM (Nạc)</span></div>
        <div class="stat"><span class="v">${r.fm !== null ? fmt(r.fm) : '–'}<small>kg</small></span><span class="k">FM (Mỡ)</span></div>
        <div class="stat"><span class="v">${r.ffmi !== null ? fmt(r.ffmi) : '–'}</span><span class="k">FFMI</span></div>
        <div class="stat"><span class="v">${r.bmrKatch ? fmt(r.bmrKatch, 0) : '–'}</span><span class="k">BMR Katch</span></div>
        <div class="stat"><span class="v">${fmt(r.bmrMifflin, 0)}</span><span class="k">BMR Mifflin</span></div>
      </div>

      <h4 class="sub-title">Chọn công thức TDEE áp dụng (4 phương pháp HFI)</h4>
      <div class="tdee-opts">
        ${tdeeChoices.map(([id, name, sub, val]) => `<button type="button" class="tdee-opt ${r.tdeeMethod === id ? 'active' : ''}" data-action="pick-tdee-method" data-method="${id}">
          <span><strong>${name}</strong><small>${sub}</small></span><span class="v">${fmt(val, 0)} kcal</span></button>`).join('')}
      </div>
    </section>

    <section class="card">
      <h3 class="card-title">${icon('target')} Mục tiêu, Calo In &amp; Macro HFI</h3>
      <div class="stack">
        <div class="field"><span>Mục tiêu tập gym</span>${segHtml('calc-goal', [['cut', 'Giảm mỡ'], ['maintain', 'Giữ cân'], ['bulk', 'Tăng cơ']], p.goal)}</div>
        <div class="form-grid three">
          <label class="field"><span>Giảm (%/tuần)</span><input data-calc="lossRatePct" inputmode="decimal" value="${inVal(p.lossRatePct)}"></label>
          <label class="field"><span>Đạm (g/kg)</span><input data-calc="proteinPerKg" inputmode="decimal" value="${inVal(p.proteinPerKg)}"></label>
          <label class="field"><span>Béo (% kcal)</span><input data-calc="fatPct" inputmode="decimal" value="${inVal(p.fatPct)}"></label>
        </div>
        <div class="form-grid three">
          <label class="field"><span>% Mỡ mục tiêu</span><input data-calc="targetBF" inputmode="decimal" value="${inVal(p.targetBF)}"></label>
          <label class="field"><span>FFMI mục tiêu</span><input data-calc="targetFFMI" inputmode="decimal" value="${inVal(p.targetFFMI)}"></label>
          <label class="field"><span>Tăng cơ (kg/năm)</span><input data-calc="muscleGainPerYear" inputmode="decimal" value="${inVal(p.muscleGainPerYear)}"></label>
        </div>
        ${deficitAlert}${bulkAlert}
      </div>

      <div class="result-grid" id="calc-result">
        <div class="stat"><span class="v">${fmt(r.tdee, 0)}</span><span class="k">TDEE chọn</span></div>
        <div class="stat hl"><span class="v">${fmt(r.kcal, 0)}</span><span class="k">Calo In / ngày</span></div>
        <div class="stat"><span class="v" style="color:var(--fiber)">${r.fiber}<small>g</small></span><span class="k">Chất xơ</span></div>
        <div class="stat"><span class="v" style="color:var(--protein)">${r.protein}<small>g</small></span><span class="k">Đạm (${r.macroPct.protein}%)</span></div>
        <div class="stat"><span class="v" style="color:var(--carb)">${r.carb}<small>g</small></span><span class="k">Carb (${r.macroPct.carb}%)</span></div>
        <div class="stat"><span class="v" style="color:var(--fat)">${r.fat}<small>g</small></span><span class="k">Fat (${r.macroPct.fat}%)</span></div>
      </div>

      ${p.goal === 'cut' ? `<p class="hint" style="margin-bottom:12px">Phân tích mô 80/20 (Duy Tùng): giảm <b>${fmt(r.cut.kgPerWeek, 2)} kg/tuần</b> (~${fmt(r.cut.fatLossKgWeek, 2)} kg mỡ · ${fmt(r.cut.muscleLossKgWeek, 3)} kg cơ). Thâm hụt cách 1 (7700×80%): <b>${fmt(r.cut.dailyDeficitRec, 0)}</b> kcal · cách 2 (mô học): <b>${fmt(r.cut.dailyDeficitTissue, 0)}</b> kcal/ngày.</p>` : ''}

      <button type="button" class="btn primary block" data-action="calc-apply" id="btn-calc-apply">${icon('check')} Áp dụng làm mục tiêu hằng ngày</button>
    </section>

    ${r.physique ? `<details class="card">
      <summary>${icon('trend-up')} Dự báo lộ trình đạt thể hình &amp; FFMI ${icon('chev-down', 'chev')}</summary>
      <dl class="kv" style="margin-top:8px">
        <dt>Cân nặng khi đạt ${fmt(p.targetBF)}% mỡ</dt><dd>${fmt(r.physique.weightAtTargetBF)} kg (−${fmt(r.physique.totalLossToTargetBF)} kg)</dd>
        <dt>Khối lượng mỡ cần đốt (80%)</dt><dd>${fmt(r.physique.fatToLoseKg, 2)} kg</dd>
        <dt>Thời gian giảm mỡ dự kiến</dt><dd class="ok">${fmt(r.physique.weeksToTargetBF)} tuần</dd>
        <dt>LBM / FFMI lúc đạt % mỡ</dt><dd>${fmt(r.physique.lbmAtTargetBF)} kg · FFMI ${fmt(r.physique.ffmiAtTargetBF, 2)}</dd>
        <dt>LBM cần đạt cho FFMI ${fmt(p.targetFFMI)}</dt><dd>${fmt(r.physique.lbmAtTargetFFMI)} kg (+${fmt(r.physique.muscleNeededKg)} kg cơ)</dd>
        <dt>Thời gian tăng cơ dự kiến</dt><dd>${fmt(r.physique.weeksToTargetFFMI)} tuần</dd>
        <dt>Tổng thời gian đạt hình thể</dt><dd class="ok">${fmt(r.physique.totalWeeks)} tuần</dd>
      </dl>
      <h4 class="sub-title">Tham chiếu tốc độ tăng cơ tự nhiên (Lyle McDonald)</h4>
      <ul class="rows">${L.LYLE_MCDONALD.map((m) => `<li><div class="nm"><strong>${m.title}</strong><small>${m.rate}</small></div><div class="vl">Nam ${m.male}<small>Nữ ${m.female}</small></div></li>`).join('')}</ul>
    </details>` : ''}

    <details class="card">
      <summary>${icon('calendar')} Lộ trình giảm cân có Diet Break (duy trì 2 tuần) ${icon('chev-down', 'chev')}</summary>
      <p class="card-sub" style="margin-top:0">Xen kẽ 2 tuần duy trì giữa các đợt cắt để tránh chững cân &amp; bảo toàn chuyển hoá (Sheet 1 &amp; 2).</p>
      <label class="field" style="margin-bottom:10px"><span>Cân nặng mục tiêu cuối cùng (kg)</span><input data-calc="targetWeight" inputmode="decimal" value="${inVal(p.targetWeight)}"></label>
      <div class="stage-list">
        ${dbStages.stages.map((st) => `
          <div class="stage-card">
            <div class="st-head"><strong>Giai đoạn giảm ${st.stage} (−${st.pct}% · ${st.rate}%/tuần)</strong><span>${fmt(st.weeks)} tuần</span></div>
            <div class="st-meta">${fmt(st.startWeight)} → <b>${fmt(st.endWeight)} kg</b> (−${fmt(st.kgLose, 2)} kg · ${fmt(st.kgPerWeek, 2)} kg/tuần)${st.diffToGoal !== null ? ` · cách mục tiêu ${fmt(st.diffToGoal)} kg` : ''}</div>
          </div>
          ${st.maintWeeks > 0 ? `<div class="stage-card maint"><div class="st-head"><strong>Giai đoạn duy trì ${st.stage} (Diet Break)</strong><span>${st.maintWeeks} tuần</span></div><div class="st-meta">Ăn ngang TDEE mới để ổn định cân nặng ở mức ${fmt(st.endWeight)} kg.</div></div>` : ''}`).join('')}
      </div>
      <p class="hint" style="margin-top:10px">Tổng lộ trình: giảm <b>${fmt(dbStages.totalLoss)} kg</b> (còn <b>${fmt(dbStages.finalWeight)} kg</b>) trong khoảng <b>${fmt(dbStages.totalWeeks)} tuần</b>.</p>
    </details>`;
}

function renderClinicalPNT(state) {
  const c = state.clinical;
  const sub = c.type || 'pregnancy'; // 'pregnancy' | 'lactation' | 'disease'
  let inner = '';
  let applyData = null;

  if (sub === 'pregnancy') {
    const res = L.calcPregnancyPNT(c.pregnancy);
    applyData = { kcal: res.active.kcal, protein: Math.round(res.active.protein), carb: Math.round(res.active.carb), fat: Math.round(res.active.fat) };
    inner = `
      <div class="stack">
        <div class="form-grid">
          <label class="field"><span>CN trước mang thai (kg)</span><input data-clin="pregnancy.preWeight" inputmode="decimal" value="${inVal(c.pregnancy.preWeight)}"></label>
          <label class="field"><span>Chiều cao (cm)</span><input data-clin="pregnancy.heightCm" inputmode="decimal" value="${inVal(c.pregnancy.heightCm)}"></label>
        </div>
        <div class="field"><span>Tam cá nguyệt áp dụng</span>${segHtml('clin-tri', [[1, '3 tháng đầu'], [2, '3 tháng giữa'], [3, '3 tháng cuối']], c.pregnancy.trimester)}</div>
        <div class="form-grid three">
          <label class="field"><span>Gluxit (%)</span><input data-clin="pregnancy.carbPct" inputmode="decimal" value="${inVal(c.pregnancy.carbPct)}"></label>
          <label class="field"><span>Protid (%)</span><input data-clin="pregnancy.protPct" inputmode="decimal" value="${inVal(c.pregnancy.protPct)}"></label>
          <label class="field"><span>Lipid (%)</span><input data-clin="pregnancy.fatPct" inputmode="decimal" value="${inVal(c.pregnancy.fatPct)}"></label>
        </div>
      </div>
      <div class="alert-box" style="margin-top:12px"><span>BMI trước thai: <b>${fmt(res.bmi)}</b> → <b>${res.statusLabel}</b> · NCNL nền (CN×24×1,2): <b>${fmt(res.baseKcal, 0)} kcal</b></span></div>
      <ul class="rows" style="margin-top:6px">
        ${res.trimesters.map((t) => `<li><div class="nm"><strong>${t.label}${t.trimester === res.active.trimester ? ' ✓' : ''}</strong><small>Tăng +${fmt(t.kgGain, 2)} kg (+${fmt(t.addedKcal, 0)} kcal) · G ${fmt(t.carb, 0)} · P ${fmt(t.protein, 0)} · L ${fmt(t.fat, 0)}</small></div><div class="vl">${fmt(t.kcal, 0)} kcal</div></li>`).join('')}
      </ul>`;
  } else if (sub === 'lactation') {
    const res = L.calcLactationPNT(c.lactation);
    applyData = { kcal: res.kcal, protein: Math.round(res.protein), carb: Math.round(res.carb), fat: Math.round(res.fat) };
    inner = `
      <div class="stack">
        <div class="form-grid">
          <label class="field"><span>CN trước mang thai (kg)</span><input data-clin="lactation.preWeight" inputmode="decimal" value="${inVal(c.lactation.preWeight)}"></label>
          <label class="field"><span>Lipid (% · 30–35%)</span><input data-clin="lactation.fatPct" inputmode="decimal" value="${inVal(c.lactation.fatPct)}"></label>
        </div>
        <div class="field"><span>Tình trạng dinh dưỡng trước &amp; trong thai kỳ</span>${segHtml('clin-lac', [['good', 'Dinh dưỡng tốt (+500)'], ['poor', 'Dinh dưỡng kém (+675)']], c.lactation.status)}</div>
      </div>
      <div class="result-grid">
        <div class="stat"><span class="v">${fmt(res.baseKcal, 0)}</span><span class="k">NCNL nền</span></div>
        <div class="stat"><span class="v">+${res.addedKcal}</span><span class="k">Cộng thêm</span></div>
        <div class="stat hl"><span class="v">${fmt(res.kcal, 0)}</span><span class="k">Tổng kcal</span></div>
        <div class="stat"><span class="v" style="color:var(--protein)">${fmt(res.protein)}<small>g</small></span><span class="k">Đạm (1,13g/kg)</span></div>
        <div class="stat"><span class="v" style="color:var(--carb)">${fmt(res.carb)}<small>g</small></span><span class="k">Bột đường</span></div>
        <div class="stat"><span class="v" style="color:var(--fat)">${fmt(res.fat)}<small>g</small></span><span class="k">Chất béo</span></div>
      </div>
      <p class="hint">Đạm khuyến nghị cố định cho phụ nữ cho con bú: <b>${res.proteinFixed} g/ngày</b> (60 + 19g) hoặc 13–20% NCNL.</p>`;
  } else {
    const res = L.calcClinicalAdultPNT(c.disease);
    applyData = { kcal: res.kcal, protein: Math.round(res.protein), carb: Math.round(res.carb), fat: Math.round(res.fat) };
    inner = `
      <div class="stack">
        <div class="field"><span>Giới tính</span>${segHtml('clin-sex', [['male', 'Nam'], ['female', 'Nữ']], c.disease.sex)}</div>
        <div class="form-grid">
          <label class="field"><span>Nhóm tuổi (Bảng CHCB PNT)</span><select data-clin="disease.ageGroup">${L.PNT_BEE_TABLE.map((a) => `<option value="${a.id}" ${a.id === c.disease.ageGroup ? 'selected' : ''}>${a.label} (${c.disease.sex === 'female' ? a.female : a.male} kcal/kg)</option>`).join('')}</select></label>
          <label class="field"><span>Cân nặng (kg)</span><input data-clin="disease.weight" inputmode="decimal" value="${inVal(c.disease.weight)}"></label>
        </div>
        <label class="field"><span>Tình trạng bệnh lý (% tăng CHCB)</span><select data-clin="disease.stressPct">${L.PNT_STRESS_FACTORS.map((s) => `<option value="${s.pct}" ${Number(c.disease.stressPct) === s.pct ? 'selected' : ''}>${s.label}</option>`).join('')}</select></label>
        <div class="form-grid">
          <label class="field"><span>Sốt tăng thêm (°C &gt; 37°)</span><input data-clin="disease.feverDeg" inputmode="decimal" value="${inVal(c.disease.feverDeg)}" placeholder="0"></label>
          <div class="switch-row" style="border:0;padding-top:18px"><span class="lbl">Khó thở (+10%)</span><input type="checkbox" class="switch" data-clin="disease.dyspnea" ${c.disease.dyspnea ? 'checked' : ''}></div>
        </div>
        <div class="form-grid three">
          <label class="field"><span>Gluxit (%)</span><input data-clin="disease.carbPct" inputmode="decimal" value="${inVal(c.disease.carbPct)}"></label>
          <label class="field"><span>Protid (%)</span><input data-clin="disease.protPct" inputmode="decimal" value="${inVal(c.disease.protPct)}"></label>
          <label class="field"><span>Lipid (%)</span><input data-clin="disease.fatPct" inputmode="decimal" value="${inVal(c.disease.fatPct)}"></label>
        </div>
      </div>
      <div class="result-grid">
        <div class="stat"><span class="v">${fmt(res.bee, 0)}</span><span class="k">BEE (${res.beePerKg}/kg)</span></div>
        <div class="stat"><span class="v">+${res.totalExtraPct}%</span><span class="k">Tăng bệnh lý</span></div>
        <div class="stat hl"><span class="v">${fmt(res.kcal, 0)}</span><span class="k">Tổng TE</span></div>
        <div class="stat"><span class="v" style="color:var(--carb)">${fmt(res.carb, 0)}<small>g</small></span><span class="k">Gluxit</span></div>
        <div class="stat"><span class="v" style="color:var(--protein)">${fmt(res.protein, 0)}<small>g</small></span><span class="k">Protid</span></div>
        <div class="stat"><span class="v" style="color:var(--fat)">${fmt(res.fat, 0)}<small>g</small></span><span class="k">Lipid</span></div>
      </div>`;
  }

  return `
    <div class="alert-box warn">${icon('heart', 'sm')}<span><b>Nguồn: Bộ môn Dinh dưỡng – ATTP, ĐH Y khoa Phạm Ngọc Thạch TP.HCM.</b> Chỉ dùng tham khảo, cần có sự thẩm định của bác sĩ chuyên khoa.</span></div>
    <section class="card">
      <div class="field" style="margin-bottom:12px"><span>Đối tượng lâm sàng</span>${segHtml('clin-type', [['pregnancy', 'Mang thai'], ['lactation', 'Cho con bú'], ['disease', 'Bệnh lý']], sub)}</div>
      ${inner}
      <button type="button" class="btn primary block" style="margin-top:14px" data-action="apply-clinical" data-kcal="${applyData.kcal}" data-p="${applyData.protein}" data-c="${applyData.carb}" data-f="${applyData.fat}">${icon('check')} Áp dụng mục tiêu này (${fmt(applyData.kcal, 0)} kcal)</button>
    </section>`;
}

/* ========================================================================
   2. THỰC ĐƠN DINH DƯỠNG QUY ĐỔI (ĐH Y KHOA PNT — SHEETS 19–27)
   ======================================================================== */

export function renderExchangeSubtab(state) {
  const t = state.settings.targets;
  const ex = state.settings.exchange;
  const res = L.calcExchangeUnits({ carbG: t.carb, protG: t.protein, fatG: t.fat, ...ex });
  const picks = state.n.exchPick || {
    grains: 'Cơm gạo tẻ', protein: 'Thịt gà ta', fat: 'Dầu thực vật',
    veg: 'Bông cải', fruit: 'Chuối già', dairy: 'Sữa tươi', spice: 'Nước mắm', sweet: 'Đường cát',
  };

  const groupsOrder = [
    ['grains', res.units.grains, `Gluxit còn lại ${fmt(res.carbRemain)} g ÷ 20`],
    ['protein', res.units.protein, `Protid còn lại ${fmt(res.protRemain)} g ÷ 7`],
    ['fat', res.units.fat, `Lipid còn lại ${fmt(res.fatRemain)} g ÷ 5`],
    ['veg', res.units.veg, '4g Carb · 2g Đạm / ĐV (80g)'],
    ['fruit', res.units.fruit, '8g Carb · 1g Đạm / ĐV (80g)'],
    ['dairy', L.round(res.units.yogurt + res.units.milk, 1), `${res.units.yogurt} ĐV sữa chua + ${res.units.milk} ĐV sữa tươi`],
    ['spice', res.units.spice, 'Gia vị trong ngày'],
    ['sweet', res.units.sweet, '5g Carb / ĐV'],
  ];

  return `
    <section class="card">
      <h3 class="card-title">${icon('swap')} Quy đổi thực đơn (ĐH Y khoa PNT)</h3>
      <p class="card-sub">Dựa trên mục tiêu ngày: <b>${fmt(t.kcal, 0)} kcal</b> · Gluxit <b>${t.carb}g</b> · Protid <b>${t.protein}g</b> · Lipid <b>${t.fat}g</b>.</p>
      <div class="form-grid three">
        <label class="field"><span>Sữa chua (ĐV)</span><input data-exch="yogurtUnits" inputmode="decimal" value="${inVal(ex.yogurtUnits)}"></label>
        <label class="field"><span>Sữa tươi (ĐV)</span><input data-exch="milkUnits" inputmode="decimal" value="${inVal(ex.milkUnits)}"></label>
        <label class="field"><span>Rau (ĐV)</span><input data-exch="vegUnits" inputmode="decimal" value="${inVal(ex.vegUnits)}"></label>
        <label class="field"><span>Trái cây (ĐV)</span><input data-exch="fruitUnits" inputmode="decimal" value="${inVal(ex.fruitUnits)}"></label>
        <label class="field"><span>Đồ ngọt (ĐV)</span><input data-exch="sweetUnits" inputmode="decimal" value="${inVal(ex.sweetUnits)}"></label>
        <label class="field"><span>Gia vị (ĐV)</span><input data-exch="spiceUnits" inputmode="decimal" value="${inVal(ex.spiceUnits)}"></label>
      </div>
      <details style="margin-top:10px"><summary class="muted small" style="min-height:44px;display:flex;align-items:center;cursor:pointer">Trừ phần Thực phẩm bổ sung (Whey/Supp) ▾</summary>
        <div class="form-grid three" style="margin-top:6px">
          <label class="field"><span>Supp Carb (g)</span><input data-exch="suppCarb" inputmode="decimal" value="${inVal(ex.suppCarb)}"></label>
          <label class="field"><span>Supp Đạm (g)</span><input data-exch="suppProt" inputmode="decimal" value="${inVal(ex.suppProt)}"></label>
          <label class="field"><span>Supp Béo (g)</span><input data-exch="suppFat" inputmode="decimal" value="${inVal(ex.suppFat)}"></label>
        </div>
      </details>
    </section>

    <section class="card">
      <h3 class="card-title">${icon('list')} Số Đơn vị chuyển đổi &amp; Quy ra Gram</h3>
      <p class="card-sub">Chọn món trong kho <b>258 thực phẩm ĐH Y khoa PNT</b> để tính ngay tổng số gram cần ăn trong ngày.</p>
      <div>
        ${groupsOrder.map(([key, units, desc]) => {
          const grp = EXCHANGE_GROUPS[key];
          if (!grp) return '';
          const curName = picks[key] || grp.items[0][0];
          const found = grp.items.find((x) => x[0] === curName) || grp.items[0];
          const totalG = Math.round(units * found[1]);
          return `<div class="exch-row">
            <div class="exch-top"><div><strong>${esc(grp.label)}</strong><div class="dim small">${esc(desc)}</div></div><span class="u">${fmt(units, 2)} ĐV</span></div>
            <div class="exch-conv">
              <label class="field"><select data-exch-pick="${key}" aria-label="Chọn món nhóm ${esc(grp.label)}">
                ${grp.items.map(([nm, g]) => `<option value="${esc(nm)}" ${nm === found[0] ? 'selected' : ''}>${esc(nm)} (${g}g/ĐV)</option>`).join('')}
              </select></label>
              <span class="exch-grams">${fmt(totalG, 0)} g</span>
            </div>
          </div>`;
        }).join('')}
      </div>
    </section>

    <section class="card">
      <h3 class="card-title">${icon('food')} Gợi ý chia bữa trong ngày</h3>
      <ul class="rows">
        ${res.meals.map((m) => `<li><div class="nm"><strong>${m.label}</strong><small>Ngũ cốc ${fmt(res.units.grains * m.pct, 1)} ĐV · Đạm ${fmt(res.units.protein * m.pct, 1)} ĐV · Béo ${fmt(res.units.fat * m.pct, 1)} ĐV</small></div><div class="vl">${fmt(t.kcal * m.pct, 0)} kcal</div></li>`).join('')}
      </ul>
    </section>`;
}

/* ========================================================================
   3. MÁY TÍNH REP THEO RPE & %1RM (SHEET 14)
   ======================================================================== */

export function openRpeRmSheet({ sheet, state, exerciseId = null }) {
  const prs = L.personalRecords(state.sessions);
  const pr = exerciseId ? prs.find((p) => p.exerciseId === exerciseId) : prs[0];
  let oneRM = pr ? pr.bestE1RM : 100;
  let pct1RM = 80;
  let rpe = 8;

  const renderBody = () => {
    const res = L.calcRepsByRpeRm({ pct1RM, rpe, oneRM });
    return `
      <div class="stack">
        ${prs.length ? `<label class="field"><span>Lấy 1RM ước tính từ kỷ lục bài tập</span>
          <select id="rm-ex"><option value="">Tự nhập 1RM</option>${prs.map((p) => `<option value="${p.bestE1RM}" ${pr && p.exerciseId === pr.exerciseId ? 'selected' : ''}>${esc(p.name)} (1RM ≈ ${fmt(p.bestE1RM)} kg)</option>`).join('')}</select></label>` : ''}
        <div class="form-grid three">
          <label class="field"><span>1RM (kg)</span><input id="rm-1rm" inputmode="decimal" value="${inVal(oneRM)}"></label>
          <label class="field"><span>% 1RM</span><select id="rm-pct">${L.RM_TABLE.map((x) => `<option value="${x.pct}" ${x.pct === pct1RM ? 'selected' : ''}>${x.pct}% (${x.maxReps}RM)</option>`).join('')}</select></label>
          <label class="field"><span>RPE (6–10)</span><select id="rm-rpe">${[6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10].map((v) => `<option value="${v}" ${v === rpe ? 'selected' : ''}>${fmt(v)}</option>`).join('')}</select></label>
        </div>
      </div>

      <div class="result-grid" id="rm-result">
        <div class="stat hl"><span class="v">${res.reps}<small>reps</small></span><span class="k">Số REP tập</span></div>
        <div class="stat"><span class="v">${res.weight !== null ? fmt(res.weight, 1) : '–'}<small>kg</small></span><span class="k">Mức tạ (${res.pct1RM}%)</span></div>
        <div class="stat"><span class="v">${fmt(res.rir)}</span><span class="k">RIR (dư sức)</span></div>
      </div>
      <p class="hint">Công thức HFI: <b>Số REP = MaxReps(${res.pct1RM}%) − (10 − RPE)</b> = ${res.maxReps} − ${fmt(res.rir)} = <b>${res.reps} reps</b> · Vùng: <b>${res.zone}</b>.</p>

      <table class="rm-table" aria-label="Bảng quy đổi % 1RM sang số rep">
        <thead><tr><th>% 1RM</th><th class="num">Tạ (kg)</th><th class="num">Max</th><th class="num">RPE ${fmt(rpe)}</th><th>Mục tiêu</th></tr></thead>
        <tbody>
          ${L.RM_TABLE.map((row) => {
            const c = L.calcRepsByRpeRm({ pct1RM: row.pct, rpe, oneRM });
            const cls = [row.highlight && 'hi', row.pct === pct1RM && 'sel'].filter(Boolean).join(' ');
            return `<tr class="${cls}" data-sa="pick-pct" data-pct="${row.pct}" style="cursor:pointer">
              <td><b>${row.pct}%</b></td>
              <td class="num">${c.weight !== null ? fmt(c.weight, 1) : '–'}</td>
              <td class="num">${row.maxReps}</td>
              <td class="num" style="color:var(--accent)">${c.reps}</td>
              <td class="small muted">${row.zone}</td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>`;
  };

  const mount = (body) => {
    const refresh = () => {
      body.innerHTML = renderBody();
      bind(body);
    };
    const bind = (root) => {
      root.querySelector('#rm-ex')?.addEventListener('change', (e) => {
        if (e.target.value) { oneRM = L.num(e.target.value); refresh(); }
      });
      root.querySelector('#rm-1rm')?.addEventListener('change', (e) => {
        oneRM = L.num(e.target.value);
        refresh();
      });
      root.querySelector('#rm-pct')?.addEventListener('change', (e) => {
        pct1RM = Number(e.target.value);
        refresh();
      });
      root.querySelector('#rm-rpe')?.addEventListener('change', (e) => {
        rpe = Number(e.target.value);
        refresh();
      });
      root.addEventListener('click', (e) => {
        const tr = e.target.closest('[data-sa="pick-pct"]');
        if (tr) { pct1RM = Number(tr.dataset.pct); refresh(); }
      });
    };
    bind(body);
  };

  sheet.open({ title: 'Tính REP theo RPE & %1RM', body: renderBody(), onMount: mount });
}

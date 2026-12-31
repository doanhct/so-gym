// ai_coach.js — Bộ gom ngữ cảnh tập luyện + dinh dưỡng + check-in cơ thể và phân tích Lai Online/Offline.
// Online (có mạng + Gemini API key): trả lời ngắn gọn 5–7 dòng theo dữ liệu thực.
// Offline / chưa có key / hết quota / lỗi API: tự động chuyển sang Offline Advice Playbook (96 kịch bản) + nút Copy Prompt.

import * as L from './logic.js';
import { OFFLINE_PLAYBOOK, PLAYBOOK_TAGS } from './offlineCoachPlaybook.js';
import { callAiCoachText, getAiConfig, isAiConfigured, isOnline } from './aiClient.js';

export const COACH_QUICK_FLAGS = [
  { id: 'binge', label: 'Ăn xả / Tiệc' },
  { id: 'sleep', label: 'Ngủ kém (<6h)' },
  { id: 'fatigue', label: 'Mệt mỏi tích lũy' },
  { id: 'water_spike', label: 'Cân nhảy đột ngột' },
  { id: 'pain', label: 'Đau / Cấn khớp' },
  { id: 'stress', label: 'Căng thẳng / Stress' },
  { id: 'deload', label: 'Đang tuần Deload' },
];

const COMPOUND_RE = /squat|deadlift|bench press|overhead press|ohp|barbell row|pendlay|pull-up|chin-up|dip|rdl|romanian|hip thrust|leg press/i;
const LOWER_RE = /leg|chân|chan|lower|squat|deadlift|mông|mong|đùi|dui|pull|lưng|lung/i;
const SALTY_RE = /pho|bun bo|lau|mi goi|mi tom|nuong|kho|mam|xao|pizza|ga ran|xuc xich/i;
const SWEET_RE = /tra sua|banh|che|kem|nuoc ngot|coca|pepsi|keo|socola|duong|sua dac/i;
const ALCOHOL_RE = /bia|ruou|tiger|heineken|saigon|wine|soju|cocktail|nhau/i;

const norm = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase();

function parseTempo(str) {
  if (!str) return null;
  const parts = String(str)
    .trim()
    .split(/[-/\s]+/)
    .map((x) => Number(x));
  if (parts.length < 3 || parts.slice(0, 3).some((n) => !Number.isFinite(n))) return null;
  return { ecc: parts[0], bottom: parts[1], conc: parts[2], top: parts[3] ?? 0 };
}

function bestWorkingSet(sets) {
  const done = (sets || []).filter((s) => s.done && L.num(s.reps) > 0);
  if (!done.length) return null;
  return done.reduce((b, s) => {
    const w = L.num(s.weight);
    const bw = L.num(b.weight);
    if (w !== bw) return w > bw ? s : b;
    return L.num(s.reps) > L.num(b.reps) ? s : b;
  }, done[0]);
}

function countConsecutiveTrainingDays(sessions, refDate) {
  const dates = new Set(sessions.filter((s) => L.sessionStats(s).setsDone > 0).map((s) => s.date));
  let streak = 0;
  let cur = refDate;
  if (!dates.has(cur)) cur = L.addDays(refDate, -1);
  while (dates.has(cur) && streak < 30) {
    streak++;
    cur = L.addDays(cur, -1);
  }
  return streak;
}

/* ========================================================================
   1. Gom toàn bộ ngữ cảnh thực tế từ bộ nhớ local của app
   ======================================================================== */

export function buildCoachContext(state, todayFoodLogs = [], { flags = [], note = '' } = {}) {
  const today = state.today || L.toISODate();
  const profile = state.settings?.profile || {};
  const targets = state.settings?.targets || {};
  const hfi = L.calcHFIPlan(profile);
  const now = new Date();
  const dow = L.parseISODate(today).getDay();
  const isWeekend = dow === 0 || dow === 6 || dow === 5;

  // --- A. Dinh dưỡng hôm nay ---
  const logs = Array.isArray(todayFoodLogs) ? todayFoodLogs : [];
  const tot = L.sumMacros(logs);
  const logged = logs.length > 0 && tot.kcal > 0;
  const kcalTarget = targets.kcal || hfi.kcal || 2000;
  const protTarget = targets.protein || hfi.protein || 120;
  const carbTarget = targets.carb || hfi.carb || 200;
  const fatTarget = targets.fat || hfi.fat || 55;
  const fiberTarget = targets.fiber || hfi.fiber || 28;

  const mealsUsed = new Set(logs.map((l) => l.meal));
  const dinnerKcal = logs.filter((l) => l.meal === 'dinner').reduce((a, b) => a + L.num(b.kcal), 0);
  const allFoodNames = norm(logs.map((l) => l.name).join(' '));

  const nut = {
    logged,
    count: logs.length,
    mealCount: mealsUsed.size,
    tot,
    targets: { kcal: kcalTarget, protein: protTarget, carb: carbTarget, fat: fatTarget, fiber: fiberTarget },
    kcalDiff: Math.round(tot.kcal - kcalTarget),
    kcalPct: kcalTarget > 0 ? Math.round((tot.kcal / kcalTarget) * 100) : 0,
    protPct: protTarget > 0 ? Math.round((tot.p / protTarget) * 100) : 0,
    carbPct: carbTarget > 0 ? Math.round((tot.c / carbTarget) * 100) : 0,
    fatPct: fatTarget > 0 ? Math.round((tot.f / fatTarget) * 100) : 0,
    fiberPct: fiberTarget > 0 ? Math.round((tot.fiber / fiberTarget) * 100) : 0,
    dinnerSharePct: tot.kcal > 0 ? Math.round((dinnerKcal / tot.kcal) * 100) : 0,
    hasSaltyMeal: SALTY_RE.test(allFoodNames),
    hasSweetMeal: SWEET_RE.test(allFoodNames),
    hasAlcohol: ALCOHOL_RE.test(allFoodNames),
    mealsSummary: logs.slice(0, 12).map((l) => `${l.name} (${L.fmtNum(l.grams, l.unit === 'serving' ? 1 : 0)}${l.unit === 'serving' ? ' phần' : 'g'}, ${Math.round(l.kcal)} kcal)`),
  };

  // --- B. Tập luyện: buổi đang tập hoặc buổi hoàn thành gần nhất + so sánh buổi trước ---
  const sessions = [...(state.sessions || [])].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const activeSession = state.w?.session && L.sessionStats(state.w.session).setsDone > 0 ? state.w.session : null;
  const doneSessions = sessions.filter((s) => L.sessionStats(s).setsDone > 0);
  const recentSession = activeSession || doneSessions[doneSessions.length - 1] || null;
  const prevSessionOverall = recentSession
    ? [...doneSessions].reverse().find((s) => s.id !== recentSession.id && s.date <= recentSession.date)
    : null;
  const daysSincePrev = recentSession && prevSessionOverall ? L.daysBetween(prevSessionOverall.date, recentSession.date) : 0;

  const cutoff28 = L.addDays(today, -28);
  const sessionsLast28 = doneSessions.filter((s) => s.date >= cutoff28).length;
  const consecutiveDays = countConsecutiveTrainingDays(doneSessions, today);

  let maxRepDrop = 0;
  let compoundRepDrop = 0;
  let repDropCount = 0;
  let maxRepJump = 0;
  let hasCompoundJump = false;
  let validWeightUpRepDrop = false;
  let exceededRepTargetCount = 0;
  let hasOver20Reps = false;
  let hasSevereSetDropoff = false;
  let maxWeightDropPct = 0;
  let maxWeightJumpPct = 0;
  let hasErraticLoad = false;
  let hasEgoLifting = false;
  let heavyFeelCount = 0;
  let lightFeelCount = 0;
  let hasPlateau = false;
  let lateExerciseDrop = false;
  let rpeSum = 0;
  let rpeCount = 0;
  let maxRpeSpike = 0;
  let hasCompoundRpe10 = false;
  let hasFastRpeDrift = false;
  let hasRpeFeelConflict = false;
  let rushedTempoCount = 0;
  let tooSlowTempoCount = 0;
  let tempoDeviatedCount = 0;
  let skippedPauseCount = 0;
  let inconsistentTempoCount = 0;
  let hasAnyTempo = false;

  const exerciseLines = [];

  if (recentSession) {
    const tpl = (state.templates || []).find((t) => t.id === recentSession.templateId);
    const totalEntries = recentSession.entries?.length || 0;

    (recentSession.entries || []).forEach((en, idx) => {
      const doneSets = (en.sets || []).filter((s) => s.done && L.num(s.reps) > 0);
      if (!doneSets.length) return;
      const isCompound = COMPOUND_RE.test(en.name || '');
      const prev = L.lastPerformance(sessions, en.exerciseId, recentSession.date, recentSession.id);
      const curBest = bestWorkingSet(doneSets);
      const prevBest = prev ? bestWorkingSet(prev.sets) : null;
      const tplEx = tpl?.exercises?.find((x) => x.exerciseId === en.exerciseId);

      // Phân tích từng set trong bài
      const weights = doneSets.map((s) => L.num(s.weight));
      const reps = doneSets.map((s) => L.num(s.reps));
      const rpes = doneSets.map((s) => L.parseNum(s.rpe)).filter((v) => v !== null && v > 0);
      const tempos = doneSets.map((s) => parseTempo(s.tempo)).filter(Boolean);

      if (reps.some((r) => r > 20)) hasOver20Reps = true;
      if (doneSets.length >= 2 && reps[0] >= 5 && weights[0] > 0 && Math.abs(weights[doneSets.length - 1] - weights[0]) < 0.1) {
        const dropPct = ((reps[0] - reps[doneSets.length - 1]) / reps[0]) * 100;
        if (dropPct >= 31) hasSevereSetDropoff = true;
      }

      // Kiểm tra tạ lên xuống thất thường (vd 80 -> 60 -> 85 hoặc giảm rồi tăng lại > 15%)
      if (weights.length >= 3) {
        let dirChanges = 0;
        for (let i = 1; i < weights.length - 1; i++) {
          const d1 = weights[i] - weights[i - 1];
          const d2 = weights[i + 1] - weights[i];
          if (d1 * d2 < 0 && (Math.abs(d1) >= 5 || Math.abs(d2) >= 5)) dirChanges++;
        }
        if (dirChanges >= 1) hasErraticLoad = true;
      }

      // Feel & RPE
      for (const s of doneSets) {
        if (s.feel === 'heavy') heavyFeelCount++;
        if (s.feel === 'light') lightFeelCount++;
        const rpe = L.parseNum(s.rpe);
        if (rpe !== null && rpe > 0) {
          rpeSum += rpe;
          rpeCount++;
          if (isCompound && rpe >= 9.8) hasCompoundRpe10 = true;
          if ((rpe <= 6.5 && s.feel === 'heavy') || (rpe >= 9.5 && s.feel === 'light')) hasRpeFeelConflict = true;
        }
      }
      if (rpes.length >= 3 && rpes[rpes.length - 1] - rpes[0] >= 2.5) hasFastRpeDrift = true;

      // Tempo
      if (tempos.length > 0) {
        hasAnyTempo = true;
        const planTempo = parseTempo(tplEx?.tempo || en.tempoTarget);
        for (const tp of tempos) {
          if (tp.ecc < 2) rushedTempoCount++;
          if (tp.ecc >= 5) tooSlowTempoCount++;
          if (planTempo) {
            if (Math.abs(tp.ecc - planTempo.ecc) >= 2) tempoDeviatedCount++;
            if (planTempo.bottom >= 1 && tp.bottom === 0) skippedPauseCount++;
          }
        }
        if (tempos.length >= 2) {
          const eccs = tempos.map((t) => t.ecc);
          if (Math.max(...eccs) - Math.min(...eccs) >= 2) inconsistentTempoCount++;
        }
      }

      // So sánh với rep target
      const repRange = L.parseRepRange(en.repTarget || tplEx?.reps);
      if (repRange && curBest && L.num(curBest.reps) > repRange.max + 1) {
        const curRpe = L.parseNum(curBest.rpe);
        if (curRpe === null || curRpe <= 8.2) exceededRepTargetCount++;
      }

      // So sánh với buổi trước của chính bài đó
      let deltaNote = 'lần đầu ghi';
      if (curBest && prevBest) {
        const cw = L.num(curBest.weight);
        const pw = L.num(prevBest.weight);
        const cr = L.num(curBest.reps);
        const pr = L.num(prevBest.reps);
        const curRpe = L.parseNum(curBest.rpe);
        const prevRpe = L.parseNum(prevBest.rpe);

        if (pw > 0 && Math.abs(cw - pw) <= 0.5) {
          const rDiff = cr - pr;
          if (rDiff < 0) {
            const drop = -rDiff;
            if (drop > maxRepDrop) maxRepDrop = drop;
            if (isCompound && drop > compoundRepDrop) compoundRepDrop = drop;
            if (drop >= 2) repDropCount++;
          } else if (rDiff > 0) {
            if (rDiff > maxRepJump) maxRepJump = rDiff;
            if (isCompound && rDiff >= 3) hasCompoundJump = true;
          }
          if (curRpe !== null && prevRpe !== null && curRpe - prevRpe >= 1.5 && cr <= pr) {
            maxRpeSpike = Math.max(maxRpeSpike, curRpe - prevRpe);
          }
        } else if (pw > 0 && cw < pw) {
          const dropPct = ((pw - cw) / pw) * 100;
          if (dropPct > maxWeightDropPct) maxWeightDropPct = dropPct;
          if (idx >= Math.ceil(totalEntries / 2) && dropPct >= 10) lateExerciseDrop = true;
        } else if (pw > 0 && cw > pw) {
          const jumpPct = ((cw - pw) / pw) * 100;
          if (jumpPct > maxWeightJumpPct) maxWeightJumpPct = jumpPct;
          if (cr <= pr - 3 && (curRpe === null || curRpe >= 9.2)) hasEgoLifting = true;
          else if (cr < pr && (!repRange || cr >= repRange.min)) validWeightUpRepDrop = true;
        }

        const wSign = cw - pw > 0 ? `+${L.fmtNum(cw - pw)}` : cw - pw < 0 ? `${L.fmtNum(cw - pw)}` : '=';
        const rSign = cr - pr > 0 ? `+${cr - pr}` : cr - pr < 0 ? `${cr - pr}` : '=';
        deltaNote = `so với ${L.fmtDateShort(prev.date)}: ${pw}kg×${pr} (tạ ${wSign}, rep ${rSign})`;
      }

      // Kiểm tra chững 3 buổi gần nhất
      const hist = L.exerciseHistory(sessions, en.exerciseId);
      if (hist.length >= 3) {
        const last3 = hist.slice(-3);
        const e1 = last3.map((h) => h.e1rm);
        if (Math.max(...e1) - Math.min(...e1) <= 1.2) hasPlateau = true;
      }

      const avgExRpe = rpes.length ? L.round(rpes.reduce((a, b) => a + b, 0) / rpes.length, 1) : null;
      const tempoSample = doneSets.find((s) => s.tempo)?.tempo || '';
      exerciseLines.push(
        `- ${en.name}: ${doneSets.length} set, tốt nhất ${L.fmtNum(curBest.weight)}kg×${curBest.reps}` +
          (avgExRpe ? `, RPE ${avgExRpe} (RIR ${L.rirFromRpe(avgExRpe)})` : '') +
          (tempoSample ? `, tempo ${tempoSample}` : '') +
          (curBest.feel ? `, cảm giác ${L.feelLabel(curBest.feel)}` : '') +
          ` [${deltaNote}]`,
      );
    });
  }

  const avgRpe = rpeCount > 0 ? L.round(rpeSum / rpeCount, 1) : null;
  const recentStats = recentSession ? L.sessionStats(recentSession) : null;

  const workout = {
    hasRecent: Boolean(recentSession && recentStats?.setsDone > 0),
    hasTodaySession: Boolean(recentSession && recentSession.date === today && recentStats?.setsDone > 0),
    sessionName: recentSession?.name || '',
    sessionDate: recentSession?.date || '',
    volume: recentStats?.volume || 0,
    setsDone: recentStats?.setsDone || 0,
    sessionsCount: doneSessions.length,
    sessionsLast28,
    consecutiveDays,
    daysSincePrev,
    recentIsLowerOrHeavy: Boolean(recentSession && LOWER_RE.test(recentSession.name || '')),
    avgRpe,
    maxRepDrop,
    compoundRepDrop,
    repDropCount,
    maxRepJump,
    hasCompoundJump,
    validWeightUpRepDrop,
    exceededRepTargetCount,
    hasOver20Reps,
    hasSevereSetDropoff,
    maxWeightDropPct: L.round(maxWeightDropPct, 1),
    maxWeightJumpPct: L.round(maxWeightJumpPct, 1),
    hasErraticLoad,
    hasEgoLifting,
    heavyFeelCount,
    lightFeelCount,
    hasPlateau,
    lateExerciseDrop,
    maxRpeSpike: L.round(maxRpeSpike, 1),
    hasCompoundRpe10,
    hasFastRpeDrift,
    hasRpeFeelConflict,
    rushedTempoCount,
    tooSlowTempoCount,
    tempoDeviatedCount,
    skippedPauseCount,
    inconsistentTempoCount,
    hasAnyTempo,
    exerciseLines,
  };

  // --- C. Check-in cơ thể & Cân nặng (Nước vs Mỡ) ---
  const weights = [...(state.weights || [])].sort((a, b) => (a.date < b.date ? -1 : 1));
  const latestW = weights[weights.length - 1] || null;
  let shortDeltaKg = 0;
  if (latestW) {
    const prevShort = [...weights]
      .reverse()
      .find((w) => w.date < latestW.date && L.daysBetween(w.date, latestW.date) <= 4);
    if (prevShort) shortDeltaKg = L.round(latestW.kg - prevShort.kg, 2);
  }

  const w30 = L.weightTrend(weights, 30, today);
  const wList = w30.list;
  const daysSpan = wList.length >= 2 ? L.daysBetween(wList[0].date, wList[wList.length - 1].date) : 0;
  const weeklyRatePct =
    daysSpan >= 7 && wList[0].kg > 0
      ? L.round((((wList[wList.length - 1].kg - wList[0].kg) / wList[0].kg) * 100) / (daysSpan / 7), 2)
      : null;

  const totalDropPct =
    weights.length >= 2 && weights[0].kg > 0
      ? L.round(((weights[0].kg - latestW.kg) / weights[0].kg) * 100, 1)
      : 0;

  const waists = wList.filter((w) => w.waist > 0);
  const waistDelta = waists.length >= 2 ? L.round(waists[waists.length - 1].waist - waists[0].waist, 1) : 0;
  const bfs = wList.filter((w) => w.bf > 0);
  const bfDelta = bfs.length >= 2 ? L.round(bfs[bfs.length - 1].bf - bfs[0].bf, 1) : 0;

  const recentNotes = weights
    .slice(-3)
    .map((w) => w.note)
    .filter(Boolean)
    .join(' ');
  const noteText = norm([note, recentNotes, profile.medicalNote].filter(Boolean).join(' '));

  const body = {
    latestKg: latestW?.kg ?? null,
    latestDate: latestW?.date ?? null,
    latestBf: latestW?.bf ?? profile.bodyFat ?? null,
    latestSteps: latestW?.steps ?? null,
    latestWaist: latestW?.waist ?? null,
    shortDeltaKg,
    daysSpan,
    weeklyRatePct,
    totalDropPct,
    waistDelta,
    bfDelta,
  };

  const hasMajorAlerts =
    nut.kcalDiff >= 500 ||
    (nut.logged && nut.protPct < 70) ||
    workout.maxRepDrop >= 2 ||
    workout.maxRpeSpike >= 1.5 ||
    workout.hasEgoLifting ||
    workout.avgRpe >= 9.2 ||
    Math.abs(shortDeltaKg) >= 0.7 ||
    flags.length > 0;

  return {
    today,
    hour: now.getHours(),
    isWeekend,
    profile,
    settings: state.settings || {},
    hfi,
    nut,
    workout,
    body,
    flags: [...new Set(flags || [])],
    note: String(note || '').trim(),
    noteText,
    hasMajorAlerts,
  };
}

/* ========================================================================
   2. Đánh giá Offline Advice Playbook (tự động chấm điểm & đa dạng nhóm)
   ======================================================================== */

export function evaluateOfflinePlaybook(ctx, { limit = 4 } = {}) {
  const scored = [];
  for (const rule of OFFLINE_PLAYBOOK) {
    let score = 0;
    try {
      score = Number(rule.match(ctx)) || 0;
    } catch {
      score = 0;
    }
    if (score > 0) scored.push({ ...rule, score });
  }
  scored.sort((a, b) => b.score - a.score);

  // Đa dạng nhóm tag: tối đa 2 kịch bản cùng 1 tag chính trong top gợi ý
  const picked = [];
  const tagCounts = new Map();
  for (const item of scored) {
    const c = tagCounts.get(item.tag) || 0;
    if (c >= 2 && picked.length < limit) continue;
    picked.push(item);
    tagCounts.set(item.tag, c + 1);
    if (picked.length >= limit) break;
  }

  if (!picked.length) {
    const fallback = OFFLINE_PLAYBOOK.find((r) => r.id === 'plan_stay_the_course') || OFFLINE_PLAYBOOK[0];
    picked.push({ ...fallback, score: 60 });
  }

  return picked;
}

/* ========================================================================
   3. Tạo Prompt chuẩn để gọi Gemini & nút "Copy Prompt"
   ======================================================================== */

const GOAL_LABEL = { cut: 'Giảm mỡ (Cut)', maintain: 'Giữ cân (Maintain)', bulk: 'Tăng cơ (Bulk)' };

export function buildCopyPrompt(ctx) {
  const p = ctx.profile;
  const h = ctx.hfi;
  const n = ctx.nut;
  const w = ctx.workout;
  const b = ctx.body;

  const flagLabels = ctx.flags
    .map((id) => COACH_QUICK_FLAGS.find((f) => f.id === id)?.label || id)
    .join(', ');

  const lines = [
    'Bạn là HLV Gym & Dinh dưỡng chuyên nghiệp (chuẩn HFI – ĐH Y khoa PNT). Hãy phân tích dữ liệu thực tế dưới đây và đưa ra lời khuyên NGẮN GỌN (tối đa 5–7 dòng, gạch đầu dòng rõ ràng, thực chiến):',
    '',
    `1. HỒ SƠ & MỤC TIÊU HFI:`,
    `- ${p.sex === 'female' ? 'Nữ' : 'Nam'}, ${p.age || 28} tuổi, ${p.height || 175}cm, ${b.latestKg ?? p.weight}kg, % mỡ ${b.latestBf ?? p.bodyFat ?? '–'}% (LBM ${h.lbm ?? '–'}kg, TDEE ${h.tdee} kcal, giới hạn thâm hụt an toàn HFI ≤ ${Math.round(h.maxDeficit * 0.8)} kcal/ngày).`,
    `- Mục tiêu: ${GOAL_LABEL[p.goal] || p.goal} · Định mức: ${n.targets.kcal} kcal (P ${n.targets.protein}g / C ${n.targets.carb}g / F ${n.targets.fat}g / Xơ ${n.targets.fiber}g).`,
    '',
    `2. DINH DƯỠNG HÔM NAY (${L.fmtDateShort(ctx.today)}):`,
    n.logged
      ? `- Đã nạp: ${Math.round(n.tot.kcal)}/${n.targets.kcal} kcal (${n.kcalPct}%, lệch ${n.kcalDiff >= 0 ? '+' : ''}${n.kcalDiff} kcal) · P ${L.fmtNum(n.tot.p)}/${n.targets.protein}g (${n.protPct}%) · C ${L.fmtNum(n.tot.c)}/${n.targets.carb}g (${n.carbPct}%) · F ${L.fmtNum(n.tot.f)}/${n.targets.fat}g (${n.fatPct}%) · Xơ ${L.fmtNum(n.tot.fiber)}g.`
      : '- Chưa ghi món ăn nào hôm nay.',
    ...(n.mealsSummary.length ? [`- Các món: ${n.mealsSummary.join('; ')}.`] : []),
    '',
    `3. TẬP LUYỆN GẦN NHẤT:`,
    w.hasRecent
      ? `- Buổi "${w.sessionName}" (${L.fmtDateShort(w.sessionDate)}): ${w.setsDone} set, tổng volume ${Math.round(w.volume)} kg${w.avgRpe ? `, RPE TB ${w.avgRpe}` : ''}, 28 ngày qua ${w.sessionsLast28} buổi.`
      : '- Chưa có buổi tập nào được ghi nhận gần đây.',
    ...w.exerciseLines.slice(0, 8),
    '',
    `4. CÂN NẶNG & HỒI PHỤC:`,
    `- Cân gần nhất: ${b.latestKg ?? '–'} kg (${b.shortDeltaKg !== 0 ? `biến động 1–4 ngày: ${b.shortDeltaKg > 0 ? '+' : ''}${b.shortDeltaKg} kg` : 'ổn định'}${b.weeklyRatePct !== null ? `, tốc độ TB: ${b.weeklyRatePct > 0 ? '+' : ''}${b.weeklyRatePct}%/tuần` : ''}${b.latestSteps ? `, bước chân: ${b.latestSteps}` : ''}).`,
    ...(flagLabels ? [`- Tình trạng người dùng báo: ${flagLabels}.`] : []),
    ...(ctx.note ? [`- Ghi chú thêm: ${ctx.note}`] : []),
    '',
    'YÊU CẦU TRẢ LỜI: Tối đa 5–7 dòng tiếng Việt, đi thẳng vào (1) Đánh giá nhanh bất thường chính, (2) 2–3 hành động cụ thể cho bữa ăn tới & buổi tập tới, (3) Có nên giữ nguyên kế hoạch hay deload/refeed không.',
  ];

  return lines.join('\n');
}

const SYSTEM_COACH_PROMPT = `Bạn là AI Coach chuyên về thể hình & dinh dưỡng thể thao (kiến thức chuẩn HFI & ĐH Y khoa Phạm Ngọc Thạch).
Nguyên tắc trả lời BẮT BUỘC:
- Tiếng Việt tự nhiên, súc tích, chuyên nghiệp như PT 1-1.
- TỐI ĐA 5–7 dòng ngắn gọn (dùng gạch đầu dòng "- "), tuyệt đối không viết dài lan man, không lời chào xã giao dài dòng.
- Phân tích sát số liệu thực tế: mức tạ/rep/RPE/tempo so với buổi trước, macro/kcal hôm nay, phân biệt nước vs mỡ khi cân nhảy, cảnh báo thâm hụt vượt 50 kcal/kg mỡ nếu có.
- Đưa hành động cụ thể ngay cho bữa tiếp theo và buổi tập tiếp theo (giữ kế hoạch / tăng tạ / giảm volume / refeed / deload).`;

/* ========================================================================
   4. Chạy AI Coach Lai (Online Gemini -> Auto fallback Offline Playbook)
   ======================================================================== */

export async function runAiCoach({ state, todayFoodLogs = [], flags = [], note = '', forceOffline = false } = {}) {
  const ctx = buildCoachContext(state, todayFoodLogs, { flags, note });
  const copyPrompt = buildCopyPrompt(ctx);
  const playbookMatches = evaluateOfflinePlaybook(ctx, { limit: 4 });

  if (forceOffline) {
    return {
      mode: 'offline',
      reason: 'manual_offline',
      reasonText: 'Đang xem chế độ Offline Playbook.',
      aiText: null,
      model: null,
      ctx,
      playbookMatches,
      copyPrompt,
    };
  }

  if (!isOnline()) {
    return {
      mode: 'offline',
      reason: 'offline',
      reasonText: 'Thiết bị đang ngoại tuyến — tự động phân tích bằng Offline Advice Playbook.',
      aiText: null,
      model: null,
      ctx,
      playbookMatches,
      copyPrompt,
    };
  }

  if (!isAiConfigured()) {
    return {
      mode: 'offline',
      reason: 'no_key',
      reasonText: 'Chưa cấu hình đủ Base URL / API Key / Model Name — dùng Offline Advice Playbook (hoặc bấm Copy Prompt).',
      aiText: null,
      model: null,
      status: 0,
      ctx,
      playbookMatches,
      copyPrompt,
    };
  }

  try {
    const cfg = getAiConfig();
    const res = await callAiCoachText({
      baseUrl: cfg.baseUrl,
      apiKey: cfg.apiKey,
      modelName: cfg.modelName,
      systemPrompt: SYSTEM_COACH_PROMPT,
      userPrompt: copyPrompt,
    });
    return {
      mode: 'online',
      reason: 'ok',
      reasonText: `Phân tích trực tuyến bằng ${res.model} (HTTP ${res.status || 200}).`,
      aiText: res.text,
      model: res.model,
      status: res.status || 200,
      ctx,
      playbookMatches,
      copyPrompt,
    };
  } catch (err) {
    return {
      mode: 'offline_fallback',
      reason: err?.code || 'ERROR',
      status: err?.status || 0,
      reasonText: `${err?.message || 'Lỗi kết nối AI API'} — Đã tự động chuyển sang Offline Advice Playbook.`,
      aiText: null,
      model: null,
      ctx,
      playbookMatches,
      copyPrompt,
    };
  }
}

export { OFFLINE_PLAYBOOK, PLAYBOOK_TAGS };

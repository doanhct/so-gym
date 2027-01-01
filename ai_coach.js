// ai_coach.js — Bộ Phân tích & Lời khuyên 100% Offline (không gọi API ngoài).
// Gồm:
// 1. Gom toàn bộ ngữ cảnh thực tế từ bộ nhớ local (tập luyện, dinh dưỡng, vi chất, đa dạng bữa ăn, cơ thể, chu kỳ).
// 2. Đánh giá Offline Advice Playbook (192 kịch bản chuẩn PT / HFI – ĐH Y khoa PNT).
// 3. Nhận xét tự động Cuối mỗi buổi tập (Post-Workout Review) so sánh trực tiếp với buổi gần nhất cùng tên/nhóm.
// 4. Tổng kết tự động Cuối mỗi chu kỳ / Hết 1 vòng lịch tập (End-of-Cycle Review).

import * as L from './logic.js';
import { OFFLINE_PLAYBOOK, PLAYBOOK_TAGS } from './offlineCoachPlaybook.js';
import { calculateDailyMicronutrients, analyzeDietaryDiversity } from './micronutrientMapper.js';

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
const LOWER_RE = /leg|chân|chan|lower|squat|deadlift|mông|mong|đùi|dui|posterior/i;
const SALTY_RE = /pho|bun bo|lau|mi goi|mi tom|nuong|kho|mam|xao|pizza|ga ran|xuc xich/i;
const SWEET_RE = /tra sua|banh|che|kem|nuoc ngot|coca|pepsi|keo|socola|duong|sua dac/i;
const ALCOHOL_RE = /bia|ruou|tiger|heineken|saigon|wine|soju|cocktail|nhau/i;

const norm = (s) => L.stripDiacritics(s);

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

function entryBestE1RM(entry) {
  const done = (entry?.sets || []).filter((s) => s.done && L.num(s.reps) > 0);
  if (!done.length) return 0;
  return Math.max(...done.map((s) => L.e1rm(L.num(s.weight), L.num(s.reps))));
}

function entryVolume(entry) {
  return (entry?.sets || [])
    .filter((s) => s.done)
    .reduce((acc, s) => acc + L.num(s.weight) * L.num(s.reps), 0);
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

function computeWeeklyMuscleSets(sessions, exercises, refDate) {
  const exMap = new Map((exercises || []).map((e) => [e.id, e]));
  const cutoff7 = L.addDays(refDate, -6);
  const vol = {};
  for (const s of sessions || []) {
    if (!s.date || s.date < cutoff7 || s.date > refDate) continue;
    for (const en of s.entries || []) {
      const doneCount = (en.sets || []).filter((st) => st.done && L.num(st.reps) > 0).length;
      if (!doneCount) continue;
      const ex = exMap.get(en.exerciseId);
      const muscle = ex?.muscle || 'Khác';
      vol[muscle] = (vol[muscle] || 0) + doneCount;
    }
  }
  return vol;
}

function estimateSessionDurationMin(session) {
  if (!session) return 0;
  if (session.startedAt && session.finishedAt && session.finishedAt > session.startedAt) {
    return Math.round((session.finishedAt - session.startedAt) / 60000);
  }
  const setsDone = L.sessionStats(session).setsDone;
  return setsDone > 0 ? Math.round(setsDone * 2.8) : 0;
}

/* ========================================================================
   1. Gom toàn bộ ngữ cảnh thực tế từ bộ nhớ local của app
   ======================================================================== */

export function buildCoachContext(
  state,
  todayFoodLogs = [],
  { flags = [], note = '', recentFoodLogs = null, suppTicks = null } = {},
) {
  const today = state.today || L.toISODate();
  const profile = state.settings?.profile || {};
  const targets = state.settings?.targets || {};
  const hfi = L.calcHFIPlan(profile);
  const now = new Date();
  const dow = L.parseISODate(today).getDay();
  const isWeekend = dow === 0 || dow === 6 || dow === 5;

  // --- A. Dinh dưỡng hôm nay + Vi chất + Đa dạng ---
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
    mealsSummary: logs.slice(0, 12).map(
      (l) =>
        `${l.name} (${L.fmtNum(l.grams, l.unit === 'serving' ? 1 : 0)}${l.unit === 'serving' ? ' phần' : 'g'}, ${Math.round(l.kcal)} kcal)`,
    ),
  };

  const activeSupps = suppTicks || state.settings?.dailySupps?.[today] || {};
  const micros = logged ? calculateDailyMicronutrients(logs, state.foods || [], activeSupps) : null;
  const diversity = recentFoodLogs ? analyzeDietaryDiversity(recentFoodLogs, nut.targets) : null;

  // --- B. Tập luyện ---
  const sessions = [...(state.sessions || [])].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const activeSession = state.w?.session && L.sessionStats(state.w.session).setsDone > 0 ? state.w.session : null;
  const doneSessions = sessions.filter((s) => L.sessionStats(s).setsDone > 0);
  const recentSession = activeSession || doneSessions[doneSessions.length - 1] || null;
  const prevSessionOverall = recentSession
    ? [...doneSessions].reverse().find((s) => s.id !== recentSession.id && s.date <= recentSession.date)
    : null;
  const daysSincePrev = recentSession && prevSessionOverall ? L.daysBetween(prevSessionOverall.date, recentSession.date) : 0;

  const cutoff28 = L.addDays(today, -28);
  const cutoff14 = L.addDays(today, -14);
  const cutoff7 = L.addDays(today, -7);
  const sessionsLast28 = doneSessions.filter((s) => s.date >= cutoff28).length;
  const consecutiveDays = countConsecutiveTrainingDays(doneSessions, today);
  const muscleVol = computeWeeklyMuscleSets(doneSessions, state.exercises || [], today);

  // So sánh volume 7 ngày gần nhất vs 7 ngày trước đó cho ngữ cảnh chu kỳ
  const volLast7 = doneSessions
    .filter((s) => s.date > cutoff7 && s.date <= today)
    .reduce((a, s) => a + L.sessionStats(s).volume, 0);
  const volPrev7 = doneSessions
    .filter((s) => s.date > cutoff14 && s.date <= cutoff7)
    .reduce((a, s) => a + L.sessionStats(s).volume, 0);
  const volDeltaPct = volPrev7 > 0 ? Math.round(((volLast7 - volPrev7) / volPrev7) * 100) : null;
  const targetSessions28 = Math.max(4, (profile.sessionsPerWeek || (state.templates?.length || 4)) * 4);
  const cycleAdherencePct = targetSessions28 > 0 ? Math.min(120, Math.round((sessionsLast28 / targetSessions28) * 100)) : 0;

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
  let hitPR = false;

  const exerciseLines = [];

  if (recentSession) {
    const tpl = (state.templates || []).find((t) => t.id === recentSession.templateId);
    const totalEntries = recentSession.entries?.length || 0;
    const priorSessions = doneSessions.filter((s) => s.id !== recentSession.id && s.date <= recentSession.date);

    (recentSession.entries || []).forEach((en, idx) => {
      const doneSets = (en.sets || []).filter((s) => s.done && L.num(s.reps) > 0);
      if (!doneSets.length) return;
      const isCompound = COMPOUND_RE.test(en.name || '');
      const prev = L.lastPerformance(sessions, en.exerciseId, recentSession.date, recentSession.id);
      const curBest = bestWorkingSet(doneSets);
      const prevBest = prev ? bestWorkingSet(prev.sets) : null;
      const tplEx = tpl?.exercises?.find((x) => x.exerciseId === en.exerciseId);

      // Kiểm tra PR mới trong buổi gần nhất
      const curE1 = entryBestE1RM(en);
      if (curE1 > 0 && priorSessions.length > 0) {
        const histPrior = L.exerciseHistory(priorSessions, en.exerciseId);
        if (histPrior.length > 0) {
          const prevMax = Math.max(...histPrior.map((h) => h.e1rm));
          if (curE1 > prevMax + 0.4) hitPR = true;
        }
      }

      const weights = doneSets.map((s) => L.num(s.weight));
      const reps = doneSets.map((s) => L.num(s.reps));
      const rpes = doneSets.map((s) => L.parseNum(s.rpe)).filter((v) => v !== null && v > 0);
      const tempos = doneSets.map((s) => parseTempo(s.tempo)).filter(Boolean);

      if (reps.some((r) => r > 20)) hasOver20Reps = true;
      if (doneSets.length >= 2 && reps[0] >= 5 && weights[0] > 0 && Math.abs(weights[doneSets.length - 1] - weights[0]) < 0.1) {
        const dropPct = ((reps[0] - reps[doneSets.length - 1]) / reps[0]) * 100;
        if (dropPct >= 31) hasSevereSetDropoff = true;
      }

      if (weights.length >= 3) {
        let dirChanges = 0;
        for (let i = 1; i < weights.length - 1; i++) {
          const d1 = weights[i] - weights[i - 1];
          const d2 = weights[i + 1] - weights[i];
          if (d1 * d2 < 0 && (Math.abs(d1) >= 5 || Math.abs(d2) >= 5)) dirChanges++;
        }
        if (dirChanges >= 1) hasErraticLoad = true;
      }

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

      const repRange = L.parseRepRange(en.repTarget || tplEx?.reps);
      if (repRange && curBest && L.num(curBest.reps) > repRange.max + 1) {
        const curRpe = L.parseNum(curBest.rpe);
        if (curRpe === null || curRpe <= 8.2) exceededRepTargetCount++;
      }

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
  const isLowerDay = Boolean(recentSession && LOWER_RE.test(recentSession.name || ''));

  const workout = {
    hasRecent: Boolean(recentSession && recentStats?.setsDone > 0),
    hasTodaySession: Boolean(recentSession && recentSession.date === today && recentStats?.setsDone > 0),
    isActiveToday: Boolean(recentSession && recentSession.date === today && recentStats?.setsDone > 0),
    sessionName: recentSession?.name || '',
    sessionDate: recentSession?.date || '',
    durationMin: estimateSessionDurationMin(recentSession),
    volume: recentStats?.volume || 0,
    setsDone: recentStats?.setsDone || 0,
    sessionsCount: doneSessions.length,
    totalSessions: doneSessions.length,
    sessionsLast28,
    consecutiveDays,
    daysSincePrev,
    isLowerDay,
    recentIsLowerOrHeavy: isLowerDay,
    hitPR,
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
  let change14d = 0;
  if (latestW) {
    const prevShort = [...weights]
      .reverse()
      .find((w) => w.date < latestW.date && L.daysBetween(w.date, latestW.date) <= 4);
    if (prevShort) shortDeltaKg = L.round(latestW.kg - prevShort.kg, 2);

    const prev14 = [...weights]
      .reverse()
      .find((w) => w.date <= L.addDays(latestW.date, -10));
    if (prev14) change14d = L.round(latestW.kg - prev14.kg, 2);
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
    count: weights.length,
    latestKg: latestW?.kg ?? null,
    latestDate: latestW?.date ?? null,
    latestBf: latestW?.bf ?? profile.bodyFat ?? null,
    latestSteps: latestW?.steps ?? null,
    latestWaist: latestW?.waist ?? null,
    shortDeltaKg,
    change3d: shortDeltaKg,
    change14d,
    daysSpan,
    weeklyRatePct,
    ratePctPerWeek: weeklyRatePct,
    totalDropPct,
    waistDelta,
    bfDelta,
  };

  const lastBackupAt = state.settings?.lastBackupAt;
  const backupStale =
    doneSessions.length >= 5 &&
    (!lastBackupAt || Date.now() - new Date(lastBackupAt).getTime() > 14 * 86400 * 1000);

  const hasMajorAlerts =
    nut.kcalDiff >= 500 ||
    (nut.logged && nut.protPct < 70) ||
    workout.maxRepDrop >= 2 ||
    workout.maxRpeSpike >= 1.5 ||
    workout.hasEgoLifting ||
    workout.avgRpe >= 9.2 ||
    Math.abs(shortDeltaKg) >= 0.7 ||
    Boolean(diversity?.monotonyProtein) ||
    flags.length > 0;

  return {
    today,
    hour: now.getHours(),
    isWeekend,
    profile,
    settings: state.settings || {},
    hfi,
    nut,
    micros,
    diversity,
    muscleVol,
    cycle: {
      adherencePct: cycleAdherencePct,
      sessionsCount: sessionsLast28,
      targetSessions: targetSessions28,
      volDeltaPct,
    },
    backupStale,
    workout,
    body,
    flags: [...new Set(flags || [])],
    note: String(note || '').trim(),
    noteText,
    hasMajorAlerts,
  };
}

/* ========================================================================
   2. Đánh giá Offline Advice Playbook (192 kịch bản — đa dạng nhóm tag)
   ======================================================================== */

export function evaluateOfflinePlaybook(ctx, { limit = 5 } = {}) {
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
   3. Nhận xét tự động Cuối mỗi buổi tập (Post-Workout Review)
   ======================================================================== */

export function buildPostWorkoutReview(session, allSessions = [], allExercises = []) {
  if (!session) return null;
  const stats = L.sessionStats(session);
  const doneSessions = (allSessions || [])
    .filter((s) => s.id !== session.id && L.sessionStats(s).setsDone > 0)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  // Tìm buổi gần nhất cùng templateId hoặc cùng tên (không phân biệt hoa thường)
  const targetName = norm(session.name);
  const prevSame =
    [...doneSessions]
      .reverse()
      .find(
        (s) =>
          s.date <= session.date &&
          ((session.templateId && s.templateId === session.templateId) || norm(s.name) === targetName),
      ) || null;

  const prevStats = prevSame ? L.sessionStats(prevSame) : null;
  const volDiffKg = prevStats ? Math.round(stats.volume - prevStats.volume) : null;
  const volDiffPct =
    prevStats && prevStats.volume > 0 ? L.round(((stats.volume - prevStats.volume) / prevStats.volume) * 100, 1) : null;

  const priorSessions = doneSessions.filter((s) => s.date <= session.date);
  let rpeSum = 0;
  let rpeCount = 0;
  const feels = { light: 0, ok: 0, heavy: 0 };
  let progressed = 0;
  let maintained = 0;
  let regressed = 0;
  let firstTime = 0;
  const prs = [];
  const highlights = [];

  for (const en of session.entries || []) {
    const doneSets = (en.sets || []).filter((s) => s.done && L.num(s.reps) > 0);
    if (!doneSets.length) continue;

    for (const s of doneSets) {
      const rpe = L.parseNum(s.rpe);
      if (rpe !== null && rpe > 0) {
        rpeSum += rpe;
        rpeCount++;
      }
      if (s.feel === 'light') feels.light++;
      else if (s.feel === 'heavy') feels.heavy++;
      else feels.ok++;
    }

    const curBest = bestWorkingSet(doneSets);
    const curE1 = entryBestE1RM(en);
    const curVol = entryVolume(en);

    // Kiểm tra PR e1RM mới so với toàn bộ lịch sử trước đó
    const histPrior = L.exerciseHistory(priorSessions, en.exerciseId);
    if (histPrior.length > 0 && curE1 > 0) {
      const prevMax = Math.max(...histPrior.map((h) => h.e1rm));
      if (curE1 > prevMax + 0.4) {
        prs.push({
          name: en.name,
          best: `${L.fmtNum(curBest.weight)}kg × ${curBest.reps}`,
          e1rm: L.round(curE1, 1),
          delta: L.round(curE1 - prevMax, 1),
        });
      }
    }

    // So sánh với lần tập gần nhất của chính bài này
    const prevEntry = prevSame?.entries?.find((x) => x.exerciseId === en.exerciseId) || null;
    const prevPerf = prevEntry
      ? { sets: prevEntry.sets, date: prevSame.date }
      : L.lastPerformance(priorSessions, en.exerciseId, session.date, session.id);

    if (!prevPerf) {
      firstTime++;
      continue;
    }

    const prevBest = bestWorkingSet(prevPerf.sets);
    const prevE1 = prevPerf.sets?.length
      ? Math.max(...prevPerf.sets.filter((s) => s.done && L.num(s.reps) > 0).map((s) => L.e1rm(L.num(s.weight), L.num(s.reps))), 0)
      : 0;
    const prevVol = (prevPerf.sets || [])
      .filter((s) => s.done)
      .reduce((a, s) => a + L.num(s.weight) * L.num(s.reps), 0);

    let status = 'same';
    if (curE1 > prevE1 + 0.5 || (Math.abs(curE1 - prevE1) <= 0.5 && curVol > prevVol * 1.04)) {
      status = 'up';
      progressed++;
    } else if (curE1 < prevE1 - 1.0 || curVol < prevVol * 0.9) {
      status = 'down';
      regressed++;
    } else {
      maintained++;
    }

    highlights.push({
      name: en.name,
      status,
      curText: curBest ? `${L.fmtNum(curBest.weight)}kg×${curBest.reps}` : '–',
      prevText: prevBest ? `${L.fmtNum(prevBest.weight)}kg×${prevBest.reps}` : '–',
      volDiffKg: Math.round(curVol - prevVol),
    });
  }

  const avgRpe = rpeCount > 0 ? L.round(rpeSum / rpeCount, 1) : null;
  const avgRir = avgRpe !== null ? L.rirFromRpe(avgRpe) : null;

  // Tổng hợp đánh giá & hướng xử lý buổi sau (100% offline)
  let verdictTone = 'ok';
  let verdictTitle = 'Buổi tập ổn định, giữ đúng nhịp';
  const notes = [];
  const nextActions = [];

  if (!prevSame && progressed === 0 && regressed === 0) {
    verdictTone = 'info';
    verdictTitle = 'Buổi mốc đầu tiên đã được lưu!';
    notes.push('Từ buổi sau cùng lịch này, app sẽ tự so sánh từng bài, tổng volume và PR để dẫn đường Progressive Overload.');
    nextActions.push('Giữ nguyên mức tạ hôm nay ở buổi tới, tập trung thêm +1–2 rep hoặc giữ form chắc hơn.');
  } else if (prs.length > 0 || (volDiffPct !== null && volDiffPct >= 4 && regressed === 0) || progressed > regressed + 1) {
    verdictTone = 'ok';
    verdictTitle = prs.length ? `Xuất sắc! Phá ${prs.length} PR mới & vượt buổi trước` : 'Tiến bộ rõ rệt so với buổi trước';
    if (volDiffPct !== null) notes.push(`Tổng Volume ${volDiffPct >= 0 ? 'tăng' : 'giảm'} ${Math.abs(volDiffPct)}% (${volDiffKg >= 0 ? '+' : ''}${volDiffKg} kg) so với ${L.fmtDateShort(prevSame.date)}.`);
    if (avgRpe !== null && avgRpe >= 9.0) {
      notes.push(`RPE trung bình khá cao (${avgRpe}, RIR ${avgRir}) — ưu tiên ngủ đủ và ăn đủ đạm/carb tối nay.`);
      nextActions.push('Buổi tới giữ nguyên tạ ở các bài RPE ≥ 9 cho đến khi RPE hạ về ~8 rồi mới tăng tiếp.');
    } else {
      nextActions.push('Tiếp tục áp dụng Double Progression: bài nào đã chạm đỉnh rep với RPE ≤ 8 thì tăng nhẹ +1.25–2.5 kg.');
    }
  } else if (regressed > progressed || (volDiffPct !== null && volDiffPct <= -10)) {
    verdictTone = 'warn';
    verdictTitle = 'Hiệu suất thấp hơn buổi trước — cần kiểm tra hồi phục';
    if (volDiffPct !== null) notes.push(`Tổng Volume giảm ${Math.abs(volDiffPct)}% (${volDiffKg} kg) so với ${L.fmtDateShort(prevSame.date)}.`);
    if (feels.heavy > feels.ok + feels.light) notes.push(`Cảm giác tạ nặng ở ${feels.heavy} set — dấu hiệu ngủ thiếu, đói carb trước tập hoặc mỏi tích lũy.`);
    else notes.push('Nguyên nhân thường gặp: ngủ <6.5h, ăn ít carb/muối trước tập, nghỉ giữa set vội hoặc đang thâm hụt calo sâu.');
    nextActions.push('Không cần tăng tạ hay tập bù — giữ nguyên mức tạ hiện tại ở buổi kế tiếp để lấy lại rep.');
    nextActions.push('Nếu tụt hiệu suất 2 buổi liên tiếp, cân nhắc 1 ngày ăn đủ TDEE (refeed) hoặc vào tuần Deload.');
  } else {
    verdictTone = 'info';
    verdictTitle = 'Duy trì phong độ ổn định';
    if (volDiffPct !== null) notes.push(`Volume chênh lệch ${volDiffPct >= 0 ? '+' : ''}${volDiffPct}% so với buổi ${L.fmtDateShort(prevSame.date)} (${progressed} bài tăng, ${maintained} giữ nguyên, ${regressed} giảm).`);
    if (avgRpe !== null && avgRpe <= 6.8) {
      notes.push(`RPE trung bình khá nhẹ (${avgRpe}, RIR ${avgRir}) — bạn vẫn còn dư nhiều sức.`);
      nextActions.push('Buổi tới chủ động thêm +1–2 rep hoặc nhích nhẹ +2.5 kg ở các bài RPE ≤ 7 để tạo kích thích tăng cơ.');
    } else {
      nextActions.push('Chọn 1–2 bài chính ưu tiên để cố gắng thêm +1 rep ở buổi kế tiếp (ghi chú ngay trước khi nâng tạ).');
    }
  }

  return {
    sessionName: session.name || 'Buổi tập',
    sessionDate: session.date,
    setsDone: stats.setsDone,
    volume: Math.round(stats.volume),
    prevDate: prevSame?.date || null,
    prevVolume: prevStats ? Math.round(prevStats.volume) : null,
    volDiffKg,
    volDiffPct,
    avgRpe,
    avgRir,
    feels,
    progressed,
    maintained,
    regressed,
    firstTime,
    prs,
    highlights: highlights.slice(0, 8),
    verdictTone,
    verdictTitle,
    notes,
    nextActions,
  };
}

/* ========================================================================
   4. Tổng kết tự động Cuối mỗi chu kỳ / Hết 1 vòng lịch tập (End-of-Cycle Review)
   ======================================================================== */

export function buildCycleReview(state, recentFoodLogs = []) {
  const today = state.today || L.toISODate();
  const templates = state.templates || [];
  const exercises = state.exercises || [];
  const sessions = [...(state.sessions || [])]
    .filter((s) => L.sessionStats(s).setsDone > 0)
    .sort((a, b) => (a.date < b.date ? -1 : 1));

  // Xác định cửa sổ chu kỳ: 7 ngày gần nhất (hoặc 10 ngày nếu hoàn thành đủ 1 vòng template)
  const cutoff7 = L.addDays(today, -6);
  const prevCutoff7 = L.addDays(today, -13);
  const cutoff10 = L.addDays(today, -9);

  const cycleSessions = sessions.filter((s) => s.date >= cutoff7 && s.date <= today);
  const prevCycleSessions = sessions.filter((s) => s.date >= prevCutoff7 && s.date < cutoff7);

  // Kiểm tra đã hoàn thành đủ 1 vòng tất cả template đang dùng chưa (trong 10 ngày gần nhất)
  const activeTplIds = templates.map((t) => t.id);
  const doneTplIds10 = new Set(sessions.filter((s) => s.date >= cutoff10 && s.templateId).map((s) => s.templateId));
  const completedFullRotation =
    activeTplIds.length >= 2 && activeTplIds.every((id) => doneTplIds10.has(id));

  const targetSessions = Math.max(1, templates.length || state.settings?.profile?.sessionsPerWeek || 4);
  const adherencePct = Math.min(120, Math.round((cycleSessions.length / targetSessions) * 100));

  const cycleVolume = Math.round(cycleSessions.reduce((a, s) => a + L.sessionStats(s).volume, 0));
  const prevVolume = Math.round(prevCycleSessions.reduce((a, s) => a + L.sessionStats(s).volume, 0));
  const volDeltaPct = prevVolume > 0 ? L.round(((cycleVolume - prevVolume) / prevVolume) * 100, 1) : null;

  // Volume từng nhóm cơ trong 7 ngày
  const muscleSets = computeWeeklyMuscleSets(cycleSessions, exercises, today);
  const muscleBalance = Object.entries(muscleSets)
    .sort((a, b) => b[1] - a[1])
    .map(([muscle, sets]) => ({
      muscle,
      sets,
      status: sets > 20 ? 'high' : sets < 6 ? 'low' : 'good',
      label: sets > 20 ? 'Dư tải (>20)' : sets < 6 ? 'Ít (<6)' : 'Đủ (6–20)',
    }));

  // Xu hướng RPE trong chu kỳ
  let rpeSum = 0;
  let rpeCnt = 0;
  for (const s of cycleSessions) {
    for (const en of s.entries || []) {
      for (const st of en.sets || []) {
        const r = L.parseNum(st.rpe);
        if (st.done && r !== null && r > 0) {
          rpeSum += r;
          rpeCnt++;
        }
      }
    }
  }
  const avgRpe = rpeCnt > 0 ? L.round(rpeSum / rpeCnt, 1) : null;

  // Bài tiến bộ vs bài chững trong 28 ngày
  const cutoff28 = L.addDays(today, -28);
  const s28 = sessions.filter((s) => s.date >= cutoff28);
  const exIds = new Set();
  for (const s of cycleSessions) for (const en of s.entries || []) exIds.add(en.exerciseId);
  const exNameMap = new Map(exercises.map((e) => [e.id, e.name]));

  const progressingExercises = [];
  const plateauExercises = [];
  for (const id of exIds) {
    const hist = L.exerciseHistory(s28, id);
    if (hist.length < 2) continue;
    const first = hist[0].e1rm;
    const last = hist[hist.length - 1].e1rm;
    const diff = L.round(last - first, 1);
    const name = exNameMap.get(id) || id;
    if (diff >= 1.5) progressingExercises.push({ name, diff });
    else if (hist.length >= 3 && Math.abs(diff) <= 0.8) plateauExercises.push({ name, diff });
  }
  progressingExercises.sort((a, b) => b.diff - a.diff);

  // Dinh dưỡng 7 ngày qua
  const targets = state.settings?.targets || L.calcHFIPlan(state.settings?.profile || {});
  const foodByDay = new Map();
  for (const l of recentFoodLogs || []) {
    if (!l.date || l.date < cutoff7 || l.date > today) continue;
    if (!foodByDay.has(l.date)) foodByDay.set(l.date, []);
    foodByDay.get(l.date).push(l);
  }
  const nutDays = foodByDay.size;
  let sumK = 0;
  let sumP = 0;
  let sumC = 0;
  let sumF = 0;
  let sumFib = 0;
  let overDays = 0;
  let underDays = 0;
  for (const list of foodByDay.values()) {
    const t = L.sumMacros(list);
    sumK += t.kcal;
    sumP += t.p;
    sumC += t.c;
    sumF += t.f;
    sumFib += t.fiber;
    if (targets.kcal > 0) {
      if (t.kcal > targets.kcal * 1.15) overDays++;
      else if (t.kcal < targets.kcal * 0.78) underDays++;
    }
  }
  const avgNut =
    nutDays > 0
      ? {
          days: nutDays,
          kcal: Math.round(sumK / nutDays),
          p: L.round(sumP / nutDays, 0),
          c: L.round(sumC / nutDays, 0),
          f: L.round(sumF / nutDays, 0),
          fiber: L.round(sumFib / nutDays, 0),
          kcalAdhPct: targets.kcal > 0 ? Math.round((sumK / nutDays / targets.kcal) * 100) : 0,
          protAdhPct: targets.protein > 0 ? Math.round((sumP / nutDays / targets.protein) * 100) : 0,
          overDays,
          underDays,
        }
      : null;

  // Biến động cân nặng trung bình 7 ngày (MA7)
  const weights = [...(state.weights || [])].filter((w) => w.kg > 0).sort((a, b) => (a.date < b.date ? -1 : 1));
  const wPts = weights.map((w) => ({ x: L.parseISODate(w.date).getTime(), y: w.kg, date: w.date }));
  const ma = L.movingAveragePoints(wPts, 7);
  const latestMa = ma.length ? ma[ma.length - 1] : null;
  const prevMa =
    ma.length >= 2
      ? [...ma].reverse().find((w) => latestMa.x - w.x >= 5 * 86400000) || ma[0]
      : null;
  const ma7Delta = latestMa && prevMa && latestMa.x !== prevMa.x ? L.round(latestMa.y - prevMa.y, 2) : null;

  // Tổng hợp Điểm tốt / Vấn đề / Hành động vòng sau
  const strengths = [];
  const issues = [];
  const actions = [];

  if (completedFullRotation) strengths.push(`Hoàn thành trọn vẹn 1 vòng ${activeTplIds.length}/${activeTplIds.length} buổi của lịch đang dùng.`);
  else if (adherencePct >= 80) strengths.push(`Bám lịch tập tốt: ${cycleSessions.length}/${targetSessions} buổi trong 7 ngày (${adherencePct}%).`);
  else if (cycleSessions.length > 0) issues.push(`Số buổi tập mới đạt ${cycleSessions.length}/${targetSessions} buổi (${adherencePct}%).`);

  if (progressingExercises.length > 0) {
    strengths.push(`${progressingExercises.length} bài đang tăng sức mạnh đều (nổi bật: ${progressingExercises[0].name} +${progressingExercises[0].diff}kg e1RM).`);
  }
  if (plateauExercises.length > 0) {
    issues.push(`${plateauExercises.length} bài có dấu hiệu chững tạ 3+ buổi (${plateauExercises.slice(0, 2).map((x) => x.name).join(', ')}).`);
  }

  const highMuscles = muscleBalance.filter((m) => m.status === 'high');
  if (highMuscles.length > 0) {
    issues.push(`Nhóm cơ ${highMuscles.map((m) => `${m.muscle} (${m.sets} set)`).join(', ')} đang vượt 20 set/tuần — dễ quá tải cục bộ.`);
  }
  if (avgRpe !== null && avgRpe >= 9.0) {
    issues.push(`RPE trung bình cả chu kỳ cao (${avgRpe}) — hệ thần kinh dễ tích lũy mệt mỏi.`);
  }

  if (avgNut) {
    if (avgNut.protAdhPct >= 90 && avgNut.kcalAdhPct >= 88 && avgNut.kcalAdhPct <= 110) {
      strengths.push(`Dinh dưỡng bám mục tiêu tốt (${avgNut.kcal} kcal · ${avgNut.p}g Đạm TB/${avgNut.days} ngày).`);
    } else {
      if (avgNut.protAdhPct < 85) issues.push(`Đạm trung bình hơi thiếu (${avgNut.p}/${targets.protein}g · ${avgNut.protAdhPct}%).`);
      if (avgNut.overDays >= 2) issues.push(`Có ${avgNut.overDays} ngày ăn vượt >15% calo mục tiêu.`);
      if (avgNut.underDays >= 2) issues.push(`Có ${avgNut.underDays} ngày hụt sâu >22% calo (dễ mất cơ/mệt).`);
    }
  }

  // Đề xuất 2–3 hành động cụ thể cho vòng sau
  if ((avgRpe !== null && avgRpe >= 9.0) || (volDeltaPct !== null && volDeltaPct <= -20) || highMuscles.length >= 2) {
    actions.push('Vòng sau cân nhắc 1 tuần Deload (giảm 40% số set, giữ tạ ở RPE 6–7) để khớp & CNS hồi phục hoàn toàn.');
  } else {
    actions.push('Giữ nguyên cấu trúc lịch hiện tại vòng tới, tập trung tăng +1–2 rep hoặc +2.5kg ở nhóm bài chính.');
  }

  if (plateauExercises.length > 0) {
    actions.push(`Với bài đang chững (${plateauExercises[0].name}), dùng nút "Đổi bài" (Quick Swap) sang biến thể cùng chuyển động hoặc đổi khung rep.`);
  }
  if (avgNut && avgNut.protAdhPct < 85) {
    actions.push(`Tăng thêm ~${Math.max(15, targets.protein - avgNut.p)}g Đạm/ngày (vd +100g ức gà hoặc 1 muỗng Whey) ở vòng tới.`);
  } else if (ma7Delta !== null && state.settings?.profile?.goal === 'cut' && ma7Delta >= 0.05) {
    actions.push('Cân trung bình MA7 đang đứng/nhích nhẹ khi Cut → tăng thêm +1.500–2.000 bước/ngày hoặc giảm nhẹ 100–150 kcal.');
  } else if (ma7Delta !== null && state.settings?.profile?.goal === 'bulk' && ma7Delta > 0.45) {
    actions.push(`Cân MA7 tăng hơi nhanh (+${ma7Delta} kg/tuần) → hạ nhẹ 150–200 kcal để ưu tiên tăng cơ nạc.`);
  } else if (actions.length < 2) {
    actions.push('Duy trì đều thói quen cân sáng + chụp ảnh bữa ăn để dữ liệu chu kỳ sau sắc nét hơn.');
  }

  const cycleReady = completedFullRotation || (cycleSessions.length >= 3 && cycleSessions.length >= Math.min(targetSessions, 4));

  return {
    cycleReady,
    completedFullRotation,
    periodLabel: `${L.fmtDateShort(cutoff7)} – ${L.fmtDateShort(today)}`,
    sessionsCount: cycleSessions.length,
    targetSessions,
    adherencePct,
    cycleVolume,
    prevVolume,
    volDeltaPct,
    avgRpe,
    muscleBalance,
    progressingExercises: progressingExercises.slice(0, 4),
    plateauExercises: plateauExercises.slice(0, 4),
    avgNut,
    targets,
    ma7Current: latestMa ? L.round(latestMa.y, 2) : null,
    ma7Delta,
    strengths: strengths.length ? strengths : ['Bạn đã duy trì ghi chép dữ liệu tập luyện & cơ thể trong tuần này.'],
    issues,
    actions: actions.slice(0, 3),
  };
}

/* ========================================================================
   5. Chạy Cố vấn Offline (100% cục bộ, không gọi mạng hay API)
   ======================================================================== */

export function runOfflineAdvisor({
  state,
  todayFoodLogs = [],
  recentFoodLogs = null,
  flags = [],
  note = '',
  suppTicks = null,
  limit = 5,
} = {}) {
  const ctx = buildCoachContext(state, todayFoodLogs, { flags, note, recentFoodLogs, suppTicks });
  const playbookMatches = evaluateOfflinePlaybook(ctx, { limit });
  return {
    mode: 'offline',
    ctx,
    playbookMatches,
  };
}

export { OFFLINE_PLAYBOOK, PLAYBOOK_TAGS };

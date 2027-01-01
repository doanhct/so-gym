// duyanh_import.js — Dữ liệu lịch sử tập 4 tuần nhập từ "Gym Duy Anh.xlsx" (sheet Thiết kế lịch tập).
// Chu kỳ 7 ngày PPLPPLO (B1-CHEST / B2-BACK / B3-LEG / B4-CHEST / B5-BACK / B6-LEG / Off), kết thúc ở B6-LEG DAY Tuần 4.
// Đã loại bỏ hoàn toàn 6 dòng Elliptical (Máy trượt tuyết), chuẩn hóa dấu phẩy thập phân, hậu tố kg và 40 ô lỗi Excel auto-date/typo.

import * as L from './logic.js';

export const DUYANH_IMPORT_VERSION = 1;

export const DUYANH_EXTRA_EXERCISES = [
  {
    id: 'ex_duyanh_seated_incline_lat_raise',
    name: 'Seated Incline Lateral Raise',
    muscle: 'Vai',
    equipment: 'Tạ đơn · Ghế dốc',
    defaultReps: '12-15',
    movements: ['Shoulder Abduction (Dạng vai)'],
  },
];

/** Chuẩn hóa giá trị tạ từ Excel (hỗ trợ dấu phẩy thập phân "12,5" -> 12.5 và hậu tố "40kg" -> 40). */
export function parseExcelWeightCell(raw) {
  if (raw === null || raw === undefined || raw === '') return null;
  if (typeof raw === 'number' && Number.isFinite(raw)) return L.round(raw, 2);
  const cleaned = String(raw).trim().toLowerCase().replace(/kg/g, '').replace(/,/g, '.').trim();
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? L.round(n, 2) : null;
}

/**
 * Sửa lỗi Excel auto-date và chuẩn hóa chuỗi rep thành mảng số rep/set.
 * - Excel locale d-m (2 set, vd "12-11" -> "2026-11-12"): lấy [day, month] = [12, 11].
 * - Excel locale d-m-yy (3 set, vd "14-12-12" -> "2012-12-14"): lấy [day, month, year%100] = [14, 12, 12].
 * - Chuỗi có dấu phẩy thập phân ("10-9,5") -> [10, 9.5]; lỗi gõ thừa dấu phẩy ("12-11-,9") -> [12, 11, 9] kèm needsReview: true.
 */
export function parseExcelRepCell(raw) {
  if (raw === null || raw === undefined || raw === '') {
    return { reps: null, fixedFrom: null, needsReview: false };
  }
  const s = String(raw).trim();
  if (!s) return { reps: null, fixedFrom: null, needsReview: false };

  const isoMatch = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (year >= 2025) {
      return { reps: [day, month], fixedFrom: s, needsReview: false };
    }
    const reps = [day, month, year % 100];
    return { reps, fixedFrom: s, needsReview: reps[2] > reps[0] };
  }

  const hadTypo = s.includes('-,') || s.includes(',-');
  const cleaned = s.replace(/-,/g, '-').replace(/,-/g, '-');
  const parts = cleaned.split('-').map((p) => p.trim().replace(/,/g, '.')).filter(Boolean);
  const reps = [];
  let needsReview = hadTypo;
  for (const p of parts) {
    const n = Number(p);
    if (Number.isFinite(n)) reps.push(n);
    else needsReview = true;
  }
  return {
    reps: reps.length ? reps : null,
    fixedFrom: hadTypo ? s : null,
    needsReview,
  };
}

export const DUYANH_AUDIT = {
  sourceFile: 'Gym_Duy_Anh.xlsx',
  sheetName: 'Thiết kế lịch tập',
  weeksImported: 4,
  sessionsCount: 20,
  removedEllipticalRows: 6,
  fixedCellsCount: 40,
  needsReviewCount: 3,
  addedExercises: ['Seated Incline Lateral Raise (từ "Seated Incline Lateral Raise (Giữa)")'],
  fixedCells: [
  {
    "week": 2,
    "day": "B1-CHEST DAY",
    "exercise": "Incline Dumbbell Bench Press",
    "raw": "2026-11-12 (d-m)",
    "parsed": [
      12,
      11
    ],
    "needsReview": false
  },
  {
    "week": 2,
    "day": "B1-CHEST DAY",
    "exercise": "Machine Chest Press",
    "raw": "2026-10-11 (d-m)",
    "parsed": [
      11,
      10
    ],
    "needsReview": false
  },
  {
    "week": 2,
    "day": "B1-CHEST DAY",
    "exercise": "Low-to-High Cable Fly",
    "raw": "2012-12-14 (d-m)",
    "parsed": [
      14,
      12,
      12
    ],
    "needsReview": false
  },
  {
    "week": 2,
    "day": "B1-CHEST DAY",
    "exercise": "DB shoulder press",
    "raw": "2026-11-12 (d-m)",
    "parsed": [
      12,
      11
    ],
    "needsReview": false
  },
  {
    "week": 2,
    "day": "B2-BACK DAY",
    "exercise": "Medium Grip Lat Pulldown",
    "raw": "12-11-,9",
    "parsed": [
      12,
      11,
      9
    ],
    "needsReview": true
  },
  {
    "week": 2,
    "day": "B2-BACK DAY",
    "exercise": "Wide Grip Lat Pulldown",
    "raw": "2026-11-12 (d-m)",
    "parsed": [
      12,
      11
    ],
    "needsReview": false
  },
  {
    "week": 2,
    "day": "B2-BACK DAY",
    "exercise": "Chest Supported Row",
    "raw": "11-9-,7",
    "parsed": [
      11,
      9,
      7
    ],
    "needsReview": true
  },
  {
    "week": 2,
    "day": "B2-BACK DAY",
    "exercise": "Seated Cable Row (lat - cầm hẹp)",
    "raw": "2026-11-12 (d-m)",
    "parsed": [
      12,
      11
    ],
    "needsReview": false
  },
  {
    "week": 2,
    "day": "B5-BACK DAY",
    "exercise": "Pull-up",
    "raw": "2011-11-12 (d-m-yy)",
    "parsed": [
      12,
      11,
      11
    ],
    "needsReview": false
  },
  {
    "week": 2,
    "day": "B5-BACK DAY",
    "exercise": "Seated Cable Row (lat - cầm hẹp)",
    "raw": "2026-12-12 (d-m)",
    "parsed": [
      12,
      12
    ],
    "needsReview": false
  },
  {
    "week": 2,
    "day": "B5-BACK DAY",
    "exercise": "Chest Supported Row",
    "raw": "2012-12-13 (d-m-yy)",
    "parsed": [
      13,
      12,
      12
    ],
    "needsReview": false
  },
  {
    "week": 2,
    "day": "B5-BACK DAY",
    "exercise": "Wide Grip Lat Pulldown",
    "raw": "2026-12-12 (d-m)",
    "parsed": [
      12,
      12
    ],
    "needsReview": false
  },
  {
    "week": 2,
    "day": "B5-BACK DAY",
    "exercise": "Cable Rope Tricep Extension",
    "raw": "2012-12-13 (d-m-yy)",
    "parsed": [
      13,
      12,
      12
    ],
    "needsReview": false
  },
  {
    "week": 2,
    "day": "B6-LEG DAY",
    "exercise": "BB Hip Thrust",
    "raw": "2026-12-12 (d-m)",
    "parsed": [
      12,
      12
    ],
    "needsReview": false
  },
  {
    "week": 3,
    "day": "B1-CHEST DAY",
    "exercise": "Incline Dumbbell Bench Press",
    "raw": "2026-11-12 (d-m)",
    "parsed": [
      12,
      11
    ],
    "needsReview": false
  },
  {
    "week": 3,
    "day": "B1-CHEST DAY",
    "exercise": "Low-to-High Cable Fly",
    "raw": "2012-12-13 (d-m-yy)",
    "parsed": [
      13,
      12,
      12
    ],
    "needsReview": false
  },
  {
    "week": 3,
    "day": "B1-CHEST DAY",
    "exercise": "DB shoulder press",
    "raw": "2026-10-13 (d-m)",
    "parsed": [
      13,
      10
    ],
    "needsReview": false
  },
  {
    "week": 3,
    "day": "B2-BACK DAY",
    "exercise": "Wide Grip Lat Pulldown",
    "raw": "2026-12-12 (d-m)",
    "parsed": [
      12,
      12
    ],
    "needsReview": false
  },
  {
    "week": 3,
    "day": "B2-BACK DAY",
    "exercise": "Seated Cable Row (lat - cầm hẹp)",
    "raw": "2026-08-09 (d-m)",
    "parsed": [
      9,
      8
    ],
    "needsReview": false
  },
  {
    "week": 3,
    "day": "B3-LEG DAY",
    "exercise": "Back Squat",
    "raw": "2026-09-11 (d-m)",
    "parsed": [
      11,
      9
    ],
    "needsReview": false
  },
  {
    "week": 3,
    "day": "B4-CHEST DAY",
    "exercise": "Incline Dumbbell Bench Press",
    "raw": "2026-08-12 (d-m)",
    "parsed": [
      12,
      8
    ],
    "needsReview": false
  },
  {
    "week": 3,
    "day": "B4-CHEST DAY",
    "exercise": "Dumbbell Bench Press",
    "raw": "2026-11-13 (d-m)",
    "parsed": [
      13,
      11
    ],
    "needsReview": false
  },
  {
    "week": 3,
    "day": "B4-CHEST DAY",
    "exercise": "Upright Row (rộng tay)",
    "raw": "2026-12-13 (d-m)",
    "parsed": [
      13,
      12
    ],
    "needsReview": false
  },
  {
    "week": 3,
    "day": "B5-BACK DAY",
    "exercise": "Pull-up",
    "raw": "2010-11-13 (d-m-yy)",
    "parsed": [
      13,
      11,
      10
    ],
    "needsReview": false
  },
  {
    "week": 3,
    "day": "B5-BACK DAY",
    "exercise": "Cable Rope Tricep Extension",
    "raw": "2011-12-12 (d-m-yy)",
    "parsed": [
      12,
      12,
      11
    ],
    "needsReview": false
  },
  {
    "week": 4,
    "day": "B1-CHEST DAY",
    "exercise": "Incline Dumbbell Bench Press",
    "raw": "2026-12-13 (d-m)",
    "parsed": [
      13,
      12
    ],
    "needsReview": false
  },
  {
    "week": 4,
    "day": "B1-CHEST DAY",
    "exercise": "Pec Deck",
    "raw": "2010-11-13 (d-m-yy)",
    "parsed": [
      13,
      11,
      10
    ],
    "needsReview": false
  },
  {
    "week": 4,
    "day": "B1-CHEST DAY",
    "exercise": "DB shoulder press",
    "raw": "2026-11-14 (d-m)",
    "parsed": [
      14,
      11
    ],
    "needsReview": false
  },
  {
    "week": 4,
    "day": "B2-BACK DAY",
    "exercise": "Medium Grip Lat Pulldown",
    "raw": "2012-11-11 (d-m-yy)",
    "parsed": [
      11,
      11,
      12
    ],
    "needsReview": true
  },
  {
    "week": 4,
    "day": "B2-BACK DAY",
    "exercise": "Seated Cable Row (lat - cầm hẹp)",
    "raw": "2026-12-13 (d-m)",
    "parsed": [
      13,
      12
    ],
    "needsReview": false
  },
  {
    "week": 4,
    "day": "B3-LEG DAY",
    "exercise": "Back Squat",
    "raw": "2026-12-13 (d-m)",
    "parsed": [
      13,
      12
    ],
    "needsReview": false
  },
  {
    "week": 4,
    "day": "B4-CHEST DAY",
    "exercise": "Incline Dumbbell Bench Press",
    "raw": "2026-11-12 (d-m)",
    "parsed": [
      12,
      11
    ],
    "needsReview": false
  },
  {
    "week": 4,
    "day": "B4-CHEST DAY",
    "exercise": "Dumbbell Bench Press",
    "raw": "2026-12-13 (d-m)",
    "parsed": [
      13,
      12
    ],
    "needsReview": false
  },
  {
    "week": 4,
    "day": "B5-BACK DAY",
    "exercise": "Pull-up",
    "raw": "2012-11-13 (d-m-yy)",
    "parsed": [
      13,
      11,
      12
    ],
    "needsReview": false
  },
  {
    "week": 4,
    "day": "B5-BACK DAY",
    "exercise": "Seated Cable Row (lat - cầm hẹp)",
    "raw": "2026-12-13 (d-m)",
    "parsed": [
      13,
      12
    ],
    "needsReview": false
  },
  {
    "week": 4,
    "day": "B5-BACK DAY",
    "exercise": "Chest Supported Row",
    "raw": "2013-12-14 (d-m-yy)",
    "parsed": [
      14,
      12,
      13
    ],
    "needsReview": false
  },
  {
    "week": 4,
    "day": "B5-BACK DAY",
    "exercise": "Straight Bar Pushdown",
    "raw": "2012-12-13 (d-m-yy)",
    "parsed": [
      13,
      12,
      12
    ],
    "needsReview": false
  },
  {
    "week": 4,
    "day": "B5-BACK DAY",
    "exercise": "Cable Rope Tricep Extension",
    "raw": "2010-11-12 (d-m-yy)",
    "parsed": [
      12,
      11,
      10
    ],
    "needsReview": false
  },
  {
    "week": 4,
    "day": "B6-LEG DAY",
    "exercise": "BB Hip Thrust",
    "raw": "2026-11-12 (d-m)",
    "parsed": [
      12,
      11
    ],
    "needsReview": false
  },
  {
    "week": 4,
    "day": "B6-LEG DAY",
    "exercise": "Romanian Deadlift",
    "raw": "2011-12-14 (d-m-yy)",
    "parsed": [
      14,
      12,
      11
    ],
    "needsReview": false
  }
],
};

export const DUYANH_WEEKLY_SESSIONS = [
  {
    "week": 1,
    "dayNum": 1,
    "code": "B1-CHEST DAY",
    "tplId": "tpl_push_a",
    "split": "Push A",
    "name": "B1-CHEST DAY (Push A)",
    "note": "Lưu ý: khởi động Pec Deck 2set, 15-20 cái, RPE 6-7",
    "entries": [
      {
        "exerciseId": "ex_ext_incline_db_press",
        "name": "Incline Dumbbell Bench Press",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 15.0,
            "reps": 12,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 15.0,
            "reps": 11,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_1_12_machine_chest_press",
        "name": "Machine Chest Press",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 20.0,
            "reps": 11,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 20.0,
            "reps": 10,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_1_4_low_to_high_cable_fly",
        "name": "Low-to-High Cable Fly",
        "repTarget": "12-15",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 10.0,
            "reps": 14,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 10.0,
            "reps": 13,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 10.0,
            "reps": 13,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_1_14_pec_deck",
        "name": "Pec Deck",
        "repTarget": "12-15",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 45.0,
            "reps": 15,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 45.0,
            "reps": 14,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 45.0,
            "reps": 12,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_5_7_db_shoulder_press",
        "name": "DB shoulder press",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 12.5,
            "reps": 14,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 12.5,
            "reps": 12,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_duyanh_seated_incline_lat_raise",
        "name": "Seated Incline Lateral Raise",
        "repTarget": "15-20",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 5.0,
            "reps": 14,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 5.0,
            "reps": 12,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_5_16_reverse_pec_deck",
        "name": "Reverse Pec Deck",
        "repTarget": "15-20",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 25.0,
            "reps": 17,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 25.0,
            "reps": 18,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_7_5_decline_crunch",
        "name": "Decline Crunch",
        "repTarget": "15-20",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": null,
            "reps": 15,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": null,
            "reps": 13,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": null,
            "reps": 11,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      }
    ]
  },
  {
    "week": 1,
    "dayNum": 2,
    "code": "B2-BACK DAY",
    "tplId": "tpl_pull_a",
    "split": "Pull A",
    "name": "B2-BACK DAY (Pull A)",
    "note": "Lưu ý: khởi động Face pull 2set, 15-20 cái, RPE 6-7 OR Lat Pulldown 2set, 15-20 cái, RPE 6-7",
    "entries": [
      {
        "exerciseId": "ex_2_6_medium_grip_lat_pulldown",
        "name": "Medium Grip Lat Pulldown",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 40.0,
            "reps": 12,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 40.0,
            "reps": 11,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 40.0,
            "reps": 9,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_2_5_wide_grip_lat_pulldown",
        "name": "Wide Grip Lat Pulldown",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 35.0,
            "reps": 13,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 35.0,
            "reps": 12,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_2_8_chest_supported_row",
        "name": "Chest Supported Row",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 25.0,
            "reps": 12,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 25.0,
            "reps": 10,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 25.0,
            "reps": 9,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_2_13_seated_cable_row_lat_c_m_h_p",
        "name": "Seated Cable Row (lat - cầm hẹp)",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 40.0,
            "reps": 12,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 40.0,
            "reps": 10,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_3_2_incline_dumbbell_curl",
        "name": "Incline Dumbbell Curl",
        "repTarget": "12-15",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 7.5,
            "reps": 14,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 7.5,
            "reps": 13,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 7.5,
            "reps": 13,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 7.5,
            "reps": 12,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_3_9_spider_db_hammer_curl",
        "name": "Spider DB Hammer Curl",
        "repTarget": "12-15",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 7.5,
            "reps": 13,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 7.5,
            "reps": 12,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 7.5,
            "reps": 12,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 7.5,
            "reps": 11,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      }
    ]
  },
  {
    "week": 1,
    "dayNum": 4,
    "code": "B4-CHEST DAY",
    "tplId": "tpl_push_b",
    "split": "Push B",
    "name": "B4-CHEST DAY (Push B)",
    "note": "Lưu ý: khởi động Pec Deck 2set, 15-20 cái, RPE 6-7",
    "entries": [
      {
        "exerciseId": "ex_ext_incline_db_press",
        "name": "Incline Dumbbell Bench Press",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 15.0,
            "reps": 10,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 15.0,
            "reps": 9.5,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_1_10_dumbbell_bench_press",
        "name": "Dumbbell Bench Press",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 20.0,
            "reps": 13,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 20.0,
            "reps": 11,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_1_14_pec_deck",
        "name": "Pec Deck",
        "repTarget": "15-20",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 45.0,
            "reps": 15,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 45.0,
            "reps": 13,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_1_4_low_to_high_cable_fly",
        "name": "Low-to-High Cable Fly",
        "repTarget": "12-15",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 10.0,
            "reps": 16,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 10.0,
            "reps": 16,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 10.0,
            "reps": 14,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 10.0,
            "reps": 13,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_5_14_upright_row_r_ng_tay",
        "name": "Upright Row (rộng tay)",
        "repTarget": "12-15",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 20.0,
            "reps": 15,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 20.0,
            "reps": 14.5,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_duyanh_seated_incline_lat_raise",
        "name": "Seated Incline Lateral Raise",
        "repTarget": "12-15",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 5.0,
            "reps": 15,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 5.0,
            "reps": 14.5,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_5_9_seated_front_raise",
        "name": "Seated Front Raise",
        "repTarget": "12-15",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 5.0,
            "reps": 13,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 5.0,
            "reps": 13,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_5_16_reverse_pec_deck",
        "name": "Reverse Pec Deck",
        "repTarget": "15-20",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 25.0,
            "reps": 17,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 25.0,
            "reps": 16,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      }
    ]
  },
  {
    "week": 1,
    "dayNum": 5,
    "code": "B5-BACK DAY",
    "tplId": "tpl_pull_b",
    "split": "Pull B",
    "name": "B5-BACK DAY (Pull B)",
    "note": "Lưu ý: khởi động Pull up 2set, 15-20 cái, RPE 6-7 (  có trợ lực gối hoặc chân ) OR Lat Pulldown 2set, 15-20 cái, RPE 6-7",
    "entries": [
      {
        "exerciseId": "ex_2_2_pull_up",
        "name": "Pull-up",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": null,
            "reps": 12,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": null,
            "reps": 11,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": null,
            "reps": 11,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_2_13_seated_cable_row_lat_c_m_h_p",
        "name": "Seated Cable Row (lat - cầm hẹp)",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 40.0,
            "reps": 12,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 40.0,
            "reps": 11.5,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_2_8_chest_supported_row",
        "name": "Chest Supported Row",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 25.0,
            "reps": 12,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 25.0,
            "reps": 12,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_2_5_wide_grip_lat_pulldown",
        "name": "Wide Grip Lat Pulldown",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 35.0,
            "reps": 14,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 35.0,
            "reps": 13,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_4_6_straight_bar_pushdown",
        "name": "Straight Bar Pushdown",
        "repTarget": "12-15",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 45.0,
            "reps": 15,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 45.0,
            "reps": 14,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 45.0,
            "reps": 14,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_4_8_cable_rope_tricep_extension",
        "name": "Cable Rope Tricep Extension",
        "repTarget": "12-15",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 40.0,
            "reps": 13,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 40.0,
            "reps": 12,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 40.0,
            "reps": 12.5,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_7_2_cable_crunch",
        "name": "Cable Crunch",
        "repTarget": "15-20",
        "rest": 60,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 50.0,
            "reps": 18,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 50.0,
            "reps": 18,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 50.0,
            "reps": 17,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      }
    ]
  },
  {
    "week": 2,
    "dayNum": 1,
    "code": "B1-CHEST DAY",
    "tplId": "tpl_push_a",
    "split": "Push A",
    "name": "B1-CHEST DAY (Push A)",
    "note": "Lưu ý: khởi động Pec Deck 2set, 15-20 cái, RPE 6-7",
    "entries": [
      {
        "exerciseId": "ex_ext_incline_db_press",
        "name": "Incline Dumbbell Bench Press",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 15.0,
            "reps": 12,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 15.0,
            "reps": 11,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_1_12_machine_chest_press",
        "name": "Machine Chest Press",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 20.0,
            "reps": 11,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 20.0,
            "reps": 10,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_1_4_low_to_high_cable_fly",
        "name": "Low-to-High Cable Fly",
        "repTarget": "12-15",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 10.0,
            "reps": 14,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 10.0,
            "reps": 12,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 10.0,
            "reps": 12,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_1_14_pec_deck",
        "name": "Pec Deck",
        "repTarget": "12-15",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 45.0,
            "reps": 15,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 45.0,
            "reps": 15,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 45.0,
            "reps": 13,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_5_7_db_shoulder_press",
        "name": "DB shoulder press",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 12.5,
            "reps": 12,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 12.5,
            "reps": 11,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_duyanh_seated_incline_lat_raise",
        "name": "Seated Incline Lateral Raise",
        "repTarget": "15-20",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 5.0,
            "reps": 16,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 5.0,
            "reps": 14,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 5.0,
            "reps": 13,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_5_16_reverse_pec_deck",
        "name": "Reverse Pec Deck",
        "repTarget": "15-20",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 25.0,
            "reps": 18,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 25.0,
            "reps": 16,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_7_5_decline_crunch",
        "name": "Decline Crunch",
        "repTarget": "15-20",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": null,
            "reps": null,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "",
            "note": "",
            "done": false
          },
          {
            "weight": null,
            "reps": null,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "",
            "note": "",
            "done": false
          },
          {
            "weight": null,
            "reps": null,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "",
            "note": "",
            "done": false
          }
        ]
      }
    ]
  },
  {
    "week": 2,
    "dayNum": 2,
    "code": "B2-BACK DAY",
    "tplId": "tpl_pull_a",
    "split": "Pull A",
    "name": "B2-BACK DAY (Pull A)",
    "note": "Lưu ý: khởi động Face pull 2set, 15-20 cái, RPE 6-7 OR Lat Pulldown 2set, 15-20 cái, RPE 6-7",
    "entries": [
      {
        "exerciseId": "ex_2_6_medium_grip_lat_pulldown",
        "name": "Medium Grip Lat Pulldown",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 40.0,
            "reps": 12,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "Cần kiểm tra lại rep từ Excel",
            "done": true,
            "needsReview": true
          },
          {
            "weight": 40.0,
            "reps": 11,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "Cần kiểm tra lại rep từ Excel",
            "done": true,
            "needsReview": true
          },
          {
            "weight": 40.0,
            "reps": 9,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "Cần kiểm tra lại rep từ Excel",
            "done": true,
            "needsReview": true
          }
        ]
      },
      {
        "exerciseId": "ex_2_5_wide_grip_lat_pulldown",
        "name": "Wide Grip Lat Pulldown",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 35.0,
            "reps": 12,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 35.0,
            "reps": 11,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_2_8_chest_supported_row",
        "name": "Chest Supported Row",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 25.0,
            "reps": 11,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "Cần kiểm tra lại rep từ Excel",
            "done": true,
            "needsReview": true
          },
          {
            "weight": 25.0,
            "reps": 9,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "Cần kiểm tra lại rep từ Excel",
            "done": true,
            "needsReview": true
          },
          {
            "weight": 25.0,
            "reps": 7,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "Cần kiểm tra lại rep từ Excel",
            "done": true,
            "needsReview": true
          }
        ]
      },
      {
        "exerciseId": "ex_2_13_seated_cable_row_lat_c_m_h_p",
        "name": "Seated Cable Row (lat - cầm hẹp)",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 40.0,
            "reps": 12,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 40.0,
            "reps": 11,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_3_2_incline_dumbbell_curl",
        "name": "Incline Dumbbell Curl",
        "repTarget": "12-15",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 7.5,
            "reps": 15,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 7.5,
            "reps": 14,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 7.5,
            "reps": 14,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 7.5,
            "reps": 12,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_3_9_spider_db_hammer_curl",
        "name": "Spider DB Hammer Curl",
        "repTarget": "12-15",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 7.5,
            "reps": 18,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 7.5,
            "reps": 17,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 7.5,
            "reps": 16,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 7.5,
            "reps": 17,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      }
    ]
  },
  {
    "week": 2,
    "dayNum": 4,
    "code": "B4-CHEST DAY",
    "tplId": "tpl_push_b",
    "split": "Push B",
    "name": "B4-CHEST DAY (Push B)",
    "note": "Lưu ý: khởi động Pec Deck 2set, 15-20 cái, RPE 6-7",
    "entries": [
      {
        "exerciseId": "ex_ext_incline_db_press",
        "name": "Incline Dumbbell Bench Press",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 15.0,
            "reps": 9.5,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 15.0,
            "reps": 8,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_1_10_dumbbell_bench_press",
        "name": "Dumbbell Bench Press",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 20.0,
            "reps": 12.5,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 20.0,
            "reps": 11,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_1_14_pec_deck",
        "name": "Pec Deck",
        "repTarget": "15-20",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 45.0,
            "reps": 15,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 45.0,
            "reps": 13,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_1_4_low_to_high_cable_fly",
        "name": "Low-to-High Cable Fly",
        "repTarget": "12-15",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 10.0,
            "reps": 16,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 10.0,
            "reps": 15,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 10.0,
            "reps": 15,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 10.0,
            "reps": 13,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_5_14_upright_row_r_ng_tay",
        "name": "Upright Row (rộng tay)",
        "repTarget": "12-15",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 20.0,
            "reps": 17,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 20.0,
            "reps": 15,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_duyanh_seated_incline_lat_raise",
        "name": "Seated Incline Lateral Raise",
        "repTarget": "12-15",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 5.0,
            "reps": 16,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 5.0,
            "reps": 15,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_5_9_seated_front_raise",
        "name": "Seated Front Raise",
        "repTarget": "12-15",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 5.0,
            "reps": 17,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 5.0,
            "reps": 15,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_5_16_reverse_pec_deck",
        "name": "Reverse Pec Deck",
        "repTarget": "15-20",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 30.0,
            "reps": null,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "",
            "note": "",
            "done": false
          },
          {
            "weight": 30.0,
            "reps": null,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "",
            "note": "",
            "done": false
          },
          {
            "weight": 30.0,
            "reps": null,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "",
            "note": "",
            "done": false
          }
        ]
      }
    ]
  },
  {
    "week": 2,
    "dayNum": 5,
    "code": "B5-BACK DAY",
    "tplId": "tpl_pull_b",
    "split": "Pull B",
    "name": "B5-BACK DAY (Pull B)",
    "note": "Lưu ý: khởi động Pull up 2set, 15-20 cái, RPE 6-7 (  có trợ lực gối hoặc chân ) OR Lat Pulldown 2set, 15-20 cái, RPE 6-7",
    "entries": [
      {
        "exerciseId": "ex_2_2_pull_up",
        "name": "Pull-up",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": null,
            "reps": 12,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": null,
            "reps": 11,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": null,
            "reps": 11,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_2_13_seated_cable_row_lat_c_m_h_p",
        "name": "Seated Cable Row (lat - cầm hẹp)",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 40.0,
            "reps": 12,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 40.0,
            "reps": 12,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_2_8_chest_supported_row",
        "name": "Chest Supported Row",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 25.0,
            "reps": 13,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 25.0,
            "reps": 12,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 25.0,
            "reps": 12,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_2_5_wide_grip_lat_pulldown",
        "name": "Wide Grip Lat Pulldown",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 35.0,
            "reps": 12,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 35.0,
            "reps": 12,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_4_6_straight_bar_pushdown",
        "name": "Straight Bar Pushdown",
        "repTarget": "12-15",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 45.0,
            "reps": 15,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 45.0,
            "reps": 14,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 45.0,
            "reps": 14,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_4_8_cable_rope_tricep_extension",
        "name": "Cable Rope Tricep Extension",
        "repTarget": "12-15",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 40.0,
            "reps": 13,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 40.0,
            "reps": 12,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 40.0,
            "reps": 12,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_7_2_cable_crunch",
        "name": "Cable Crunch",
        "repTarget": "15-20",
        "rest": 60,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": null,
            "reps": null,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "",
            "note": "",
            "done": false
          },
          {
            "weight": null,
            "reps": null,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "",
            "note": "",
            "done": false
          },
          {
            "weight": null,
            "reps": null,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "",
            "note": "",
            "done": false
          }
        ]
      }
    ]
  },
  {
    "week": 2,
    "dayNum": 6,
    "code": "B6-LEG DAY",
    "tplId": "tpl_legs_b",
    "split": "Legs B",
    "name": "B6-LEG DAY (Legs B)",
    "note": "Lưu ý: khởi động Leg curl 2set, 15-20 cái, RPE 6-7 và Machine hip adduction 2set, 15-20 cái, RPE 6-7",
    "entries": [
      {
        "exerciseId": "ex_6_2_bb_hip_thrust",
        "name": "BB Hip Thrust",
        "repTarget": "10-12",
        "rest": 120,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 40.0,
            "reps": 12,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 40.0,
            "reps": 12,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_6_4_romanian_deadlift",
        "name": "Romanian Deadlift",
        "repTarget": "12-15",
        "rest": 120,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 45.0,
            "reps": 15,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 45.0,
            "reps": 14,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 45.0,
            "reps": 14,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_6_31_leg_curl",
        "name": "Leg Curl",
        "repTarget": "15-20",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 35.0,
            "reps": 16,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 35.0,
            "reps": 14,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 35.0,
            "reps": 14,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_6_10_cable_hip_adduction",
        "name": "Cable Hip Adduction",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 60.0,
            "reps": 11,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 60.0,
            "reps": 11,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 60.0,
            "reps": 10,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_6_9_cable_hip_abduction",
        "name": "Cable Hip Abduction",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 65.0,
            "reps": 15,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 65.0,
            "reps": 15,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 65.0,
            "reps": 14,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_6_28_leg_press",
        "name": "Leg Press",
        "repTarget": "15-20",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 37.5,
            "reps": 17,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 37.5,
            "reps": 16,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_6_29_leg_extension",
        "name": "Leg Extension",
        "repTarget": "15-20",
        "rest": 60,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 70.0,
            "reps": 15,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 70.0,
            "reps": 15,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_7_2_cable_crunch",
        "name": "Cable Crunch",
        "repTarget": "15-20",
        "rest": 60,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 45.0,
            "reps": 17,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 45.0,
            "reps": 18,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 45.0,
            "reps": 17,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      }
    ]
  },
  {
    "week": 3,
    "dayNum": 1,
    "code": "B1-CHEST DAY",
    "tplId": "tpl_push_a",
    "split": "Push A",
    "name": "B1-CHEST DAY (Push A)",
    "note": "Lưu ý: khởi động Pec Deck 2set, 15-20 cái, RPE 6-7",
    "entries": [
      {
        "exerciseId": "ex_ext_incline_db_press",
        "name": "Incline Dumbbell Bench Press",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 15.0,
            "reps": 12,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 15.0,
            "reps": 11,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_1_12_machine_chest_press",
        "name": "Machine Chest Press",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 20.0,
            "reps": 12,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 20.0,
            "reps": 11.5,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_1_4_low_to_high_cable_fly",
        "name": "Low-to-High Cable Fly",
        "repTarget": "12-15",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 10.0,
            "reps": 13,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 10.0,
            "reps": 12,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 10.0,
            "reps": 12,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_1_14_pec_deck",
        "name": "Pec Deck",
        "repTarget": "12-15",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 45.0,
            "reps": 15,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 45.0,
            "reps": 15,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 45.0,
            "reps": 12,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_5_7_db_shoulder_press",
        "name": "DB shoulder press",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 12.5,
            "reps": 13,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 12.5,
            "reps": 10,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_duyanh_seated_incline_lat_raise",
        "name": "Seated Incline Lateral Raise",
        "repTarget": "15-20",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 5.0,
            "reps": 16,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 5.0,
            "reps": 15,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 5.0,
            "reps": 15,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_5_16_reverse_pec_deck",
        "name": "Reverse Pec Deck",
        "repTarget": "15-20",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 25.0,
            "reps": 19,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 25.0,
            "reps": 18,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 25.0,
            "reps": 18,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_7_5_decline_crunch",
        "name": "Decline Crunch",
        "repTarget": "15-20",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": null,
            "reps": 15,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": null,
            "reps": 13,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": null,
            "reps": 12,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      }
    ]
  },
  {
    "week": 3,
    "dayNum": 2,
    "code": "B2-BACK DAY",
    "tplId": "tpl_pull_a",
    "split": "Pull A",
    "name": "B2-BACK DAY (Pull A)",
    "note": "Lưu ý: khởi động Face pull 2set, 15-20 cái, RPE 6-7 OR Lat Pulldown 2set, 15-20 cái, RPE 6-7",
    "entries": [
      {
        "exerciseId": "ex_2_6_medium_grip_lat_pulldown",
        "name": "Medium Grip Lat Pulldown",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 40.0,
            "reps": 12,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 40.0,
            "reps": 10,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 40.0,
            "reps": 9,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_2_5_wide_grip_lat_pulldown",
        "name": "Wide Grip Lat Pulldown",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 35.0,
            "reps": 12,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 35.0,
            "reps": 12,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_2_8_chest_supported_row",
        "name": "Chest Supported Row",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 25.0,
            "reps": 12,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 25.0,
            "reps": 9,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 25.0,
            "reps": 8,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_2_13_seated_cable_row_lat_c_m_h_p",
        "name": "Seated Cable Row (lat - cầm hẹp)",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 40.0,
            "reps": 9,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 40.0,
            "reps": 8,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_3_2_incline_dumbbell_curl",
        "name": "Incline Dumbbell Curl",
        "repTarget": "12-15",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": null,
            "reps": null,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "",
            "note": "",
            "done": false
          },
          {
            "weight": null,
            "reps": null,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "",
            "note": "",
            "done": false
          },
          {
            "weight": null,
            "reps": null,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "",
            "note": "",
            "done": false
          },
          {
            "weight": null,
            "reps": null,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "",
            "note": "",
            "done": false
          }
        ]
      },
      {
        "exerciseId": "ex_3_9_spider_db_hammer_curl",
        "name": "Spider DB Hammer Curl",
        "repTarget": "12-15",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": null,
            "reps": null,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "",
            "note": "",
            "done": false
          },
          {
            "weight": null,
            "reps": null,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "",
            "note": "",
            "done": false
          },
          {
            "weight": null,
            "reps": null,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "",
            "note": "",
            "done": false
          },
          {
            "weight": null,
            "reps": null,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "",
            "note": "",
            "done": false
          }
        ]
      }
    ]
  },
  {
    "week": 3,
    "dayNum": 3,
    "code": "B3-LEG DAY",
    "tplId": "tpl_legs_a",
    "split": "Legs A",
    "name": "B3-LEG DAY (Legs A)",
    "note": "Lưu ý: khởi động Leg curl 2set, 15-20 cái, RPE 6-7 và Machine hip adduction 2set, 15-20 cái, RPE 6-7",
    "entries": [
      {
        "exerciseId": "ex_6_23_back_squat",
        "name": "Back Squat",
        "repTarget": "10-12",
        "rest": 120,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 10.0,
            "reps": 11,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 10.0,
            "reps": 9,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_6_28_leg_press",
        "name": "Leg Press",
        "repTarget": "12-15",
        "rest": 120,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 35.0,
            "reps": 13,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 35.0,
            "reps": 11,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 35.0,
            "reps": 10,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_6_29_leg_extension",
        "name": "Leg Extension",
        "repTarget": "15-20",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 65.0,
            "reps": 18,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 65.0,
            "reps": 18,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 65.0,
            "reps": 16,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_6_33_glute_ham_raise",
        "name": "Glute Ham Raise",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 20.0,
            "reps": 13,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 20.0,
            "reps": 13,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 20.0,
            "reps": 12,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_6_31_leg_curl",
        "name": "Leg Curl",
        "repTarget": "15-20",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 35.0,
            "reps": 17,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 35.0,
            "reps": 16,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 35.0,
            "reps": 16,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_ext_smith_standing_calf",
        "name": "Smith Machine Standing Calf Raise",
        "repTarget": "15-20",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 40.0,
            "reps": 15,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 40.0,
            "reps": 15,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 40.0,
            "reps": 14,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_7_2_cable_crunch",
        "name": "Cable Crunch",
        "repTarget": "15-20",
        "rest": 60,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 45.0,
            "reps": 17,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 45.0,
            "reps": 17,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 45.0,
            "reps": 15,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      }
    ]
  },
  {
    "week": 3,
    "dayNum": 4,
    "code": "B4-CHEST DAY",
    "tplId": "tpl_push_b",
    "split": "Push B",
    "name": "B4-CHEST DAY (Push B)",
    "note": "Lưu ý: khởi động Pec Deck 2set, 15-20 cái, RPE 6-7",
    "entries": [
      {
        "exerciseId": "ex_ext_incline_db_press",
        "name": "Incline Dumbbell Bench Press",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 15.0,
            "reps": 12,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 15.0,
            "reps": 8,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_1_10_dumbbell_bench_press",
        "name": "Dumbbell Bench Press",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 20.0,
            "reps": 13,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 20.0,
            "reps": 11,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_1_14_pec_deck",
        "name": "Pec Deck",
        "repTarget": "15-20",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 45.0,
            "reps": 14,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 45.0,
            "reps": 13,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_1_4_low_to_high_cable_fly",
        "name": "Low-to-High Cable Fly",
        "repTarget": "12-15",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 10.0,
            "reps": 16,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 10.0,
            "reps": 16,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 10.0,
            "reps": 15,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 10.0,
            "reps": 13,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_5_14_upright_row_r_ng_tay",
        "name": "Upright Row (rộng tay)",
        "repTarget": "12-15",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 25.0,
            "reps": 13,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 25.0,
            "reps": 12,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_duyanh_seated_incline_lat_raise",
        "name": "Seated Incline Lateral Raise",
        "repTarget": "12-15",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 5.0,
            "reps": 16,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 5.0,
            "reps": 15,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_5_9_seated_front_raise",
        "name": "Seated Front Raise",
        "repTarget": "12-15",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 5.0,
            "reps": 17,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 5.0,
            "reps": 16,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_5_16_reverse_pec_deck",
        "name": "Reverse Pec Deck",
        "repTarget": "15-20",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": null,
            "reps": null,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "",
            "note": "",
            "done": false
          },
          {
            "weight": null,
            "reps": null,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "",
            "note": "",
            "done": false
          },
          {
            "weight": null,
            "reps": null,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "",
            "note": "",
            "done": false
          }
        ]
      }
    ]
  },
  {
    "week": 3,
    "dayNum": 5,
    "code": "B5-BACK DAY",
    "tplId": "tpl_pull_b",
    "split": "Pull B",
    "name": "B5-BACK DAY (Pull B)",
    "note": "Lưu ý: khởi động Pull up 2set, 15-20 cái, RPE 6-7 (  có trợ lực gối hoặc chân ) OR Lat Pulldown 2set, 15-20 cái, RPE 6-7",
    "entries": [
      {
        "exerciseId": "ex_2_2_pull_up",
        "name": "Pull-up",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": null,
            "reps": 13,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": null,
            "reps": 11,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": null,
            "reps": 10,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_2_13_seated_cable_row_lat_c_m_h_p",
        "name": "Seated Cable Row (lat - cầm hẹp)",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 40.0,
            "reps": 14,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 40.0,
            "reps": 13,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_2_8_chest_supported_row",
        "name": "Chest Supported Row",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 25.0,
            "reps": 13,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 25.0,
            "reps": 11,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 25.0,
            "reps": 10,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_2_5_wide_grip_lat_pulldown",
        "name": "Wide Grip Lat Pulldown",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 35.0,
            "reps": 14,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 35.0,
            "reps": 13,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_4_6_straight_bar_pushdown",
        "name": "Straight Bar Pushdown",
        "repTarget": "12-15",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 45.0,
            "reps": 15,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 45.0,
            "reps": 15,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 45.0,
            "reps": 13,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_4_8_cable_rope_tricep_extension",
        "name": "Cable Rope Tricep Extension",
        "repTarget": "12-15",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 40.0,
            "reps": 12,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 40.0,
            "reps": 12,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 40.0,
            "reps": 11,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_7_2_cable_crunch",
        "name": "Cable Crunch",
        "repTarget": "15-20",
        "rest": 60,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 45.0,
            "reps": 17,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 45.0,
            "reps": 16,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 45.0,
            "reps": 16,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      }
    ]
  },
  {
    "week": 4,
    "dayNum": 1,
    "code": "B1-CHEST DAY",
    "tplId": "tpl_push_a",
    "split": "Push A",
    "name": "B1-CHEST DAY (Push A)",
    "note": "Lưu ý: khởi động Pec Deck 2set, 15-20 cái, RPE 6-7",
    "entries": [
      {
        "exerciseId": "ex_ext_incline_db_press",
        "name": "Incline Dumbbell Bench Press",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 15.0,
            "reps": 13,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 15.0,
            "reps": 12,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_1_12_machine_chest_press",
        "name": "Machine Chest Press",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 20.0,
            "reps": 13,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 20.0,
            "reps": 13,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_1_4_low_to_high_cable_fly",
        "name": "Low-to-High Cable Fly",
        "repTarget": "12-15",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 10.0,
            "reps": 16,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 10.0,
            "reps": 16,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 10.0,
            "reps": 15,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_1_14_pec_deck",
        "name": "Pec Deck",
        "repTarget": "12-15",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 45.0,
            "reps": 13,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 45.0,
            "reps": 11,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 45.0,
            "reps": 10,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_5_7_db_shoulder_press",
        "name": "DB shoulder press",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 12.5,
            "reps": 14,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 12.5,
            "reps": 11,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_duyanh_seated_incline_lat_raise",
        "name": "Seated Incline Lateral Raise",
        "repTarget": "15-20",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 5.0,
            "reps": 16,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 5.0,
            "reps": 16,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 5.0,
            "reps": 16,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_5_16_reverse_pec_deck",
        "name": "Reverse Pec Deck",
        "repTarget": "15-20",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 30.0,
            "reps": 18,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 30.0,
            "reps": 17,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 30.0,
            "reps": 17,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_7_5_decline_crunch",
        "name": "Decline Crunch",
        "repTarget": "15-20",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": null,
            "reps": null,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "",
            "note": "",
            "done": false
          },
          {
            "weight": null,
            "reps": null,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "",
            "note": "",
            "done": false
          },
          {
            "weight": null,
            "reps": null,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "",
            "note": "",
            "done": false
          }
        ]
      }
    ]
  },
  {
    "week": 4,
    "dayNum": 2,
    "code": "B2-BACK DAY",
    "tplId": "tpl_pull_a",
    "split": "Pull A",
    "name": "B2-BACK DAY (Pull A)",
    "note": "Lưu ý: khởi động Face pull 2set, 15-20 cái, RPE 6-7 OR Lat Pulldown 2set, 15-20 cái, RPE 6-7",
    "entries": [
      {
        "exerciseId": "ex_2_6_medium_grip_lat_pulldown",
        "name": "Medium Grip Lat Pulldown",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 40.0,
            "reps": 11,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "Cần kiểm tra lại rep từ Excel",
            "done": true,
            "needsReview": true
          },
          {
            "weight": 40.0,
            "reps": 11,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "Cần kiểm tra lại rep từ Excel",
            "done": true,
            "needsReview": true
          },
          {
            "weight": 40.0,
            "reps": 12,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "Cần kiểm tra lại rep từ Excel",
            "done": true,
            "needsReview": true
          }
        ]
      },
      {
        "exerciseId": "ex_2_5_wide_grip_lat_pulldown",
        "name": "Wide Grip Lat Pulldown",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 35.0,
            "reps": 14,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 35.0,
            "reps": 13,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_2_8_chest_supported_row",
        "name": "Chest Supported Row",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 25.0,
            "reps": 14,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 25.0,
            "reps": 13,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 25.0,
            "reps": 13,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_2_13_seated_cable_row_lat_c_m_h_p",
        "name": "Seated Cable Row (lat - cầm hẹp)",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 40.0,
            "reps": 13,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 40.0,
            "reps": 12,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_3_2_incline_dumbbell_curl",
        "name": "Incline Dumbbell Curl",
        "repTarget": "12-15",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 7.5,
            "reps": 12,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 7.5,
            "reps": 12,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 7.5,
            "reps": 11,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 7.5,
            "reps": 10,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_3_9_spider_db_hammer_curl",
        "name": "Spider DB Hammer Curl",
        "repTarget": "12-15",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 10.0,
            "reps": 14,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 10.0,
            "reps": 13,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 10.0,
            "reps": 12,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 10.0,
            "reps": 13,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      }
    ]
  },
  {
    "week": 4,
    "dayNum": 3,
    "code": "B3-LEG DAY",
    "tplId": "tpl_legs_a",
    "split": "Legs A",
    "name": "B3-LEG DAY (Legs A)",
    "note": "Lưu ý: khởi động Leg curl 2set, 15-20 cái, RPE 6-7 và Machine hip adduction 2set, 15-20 cái, RPE 6-7",
    "entries": [
      {
        "exerciseId": "ex_6_23_back_squat",
        "name": "Back Squat",
        "repTarget": "10-12",
        "rest": 120,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 10.0,
            "reps": 13,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 10.0,
            "reps": 12,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_6_28_leg_press",
        "name": "Leg Press",
        "repTarget": "12-15",
        "rest": 120,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 35.0,
            "reps": 14,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 35.0,
            "reps": 13,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 35.0,
            "reps": 13,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_6_29_leg_extension",
        "name": "Leg Extension",
        "repTarget": "15-20",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 65.0,
            "reps": 17,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 65.0,
            "reps": 18,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 65.0,
            "reps": 18,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_6_33_glute_ham_raise",
        "name": "Glute Ham Raise",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 20.0,
            "reps": 15,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 20.0,
            "reps": 15,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 20.0,
            "reps": 14,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_6_31_leg_curl",
        "name": "Leg Curl",
        "repTarget": "15-20",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 30.0,
            "reps": 18,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 30.0,
            "reps": 18,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 30.0,
            "reps": 17,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_ext_smith_standing_calf",
        "name": "Smith Machine Standing Calf Raise",
        "repTarget": "15-20",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 45.0,
            "reps": 19,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 45.0,
            "reps": 19,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 45.0,
            "reps": 18,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_7_2_cable_crunch",
        "name": "Cable Crunch",
        "repTarget": "15-20",
        "rest": 60,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 40.0,
            "reps": 16,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 40.0,
            "reps": 17,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 40.0,
            "reps": 17,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      }
    ]
  },
  {
    "week": 4,
    "dayNum": 4,
    "code": "B4-CHEST DAY",
    "tplId": "tpl_push_b",
    "split": "Push B",
    "name": "B4-CHEST DAY (Push B)",
    "note": "Lưu ý: khởi động Pec Deck 2set, 15-20 cái, RPE 6-7",
    "entries": [
      {
        "exerciseId": "ex_ext_incline_db_press",
        "name": "Incline Dumbbell Bench Press",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 15.0,
            "reps": 12,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 15.0,
            "reps": 11,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_1_10_dumbbell_bench_press",
        "name": "Dumbbell Bench Press",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 20.0,
            "reps": 13,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 20.0,
            "reps": 12,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_1_14_pec_deck",
        "name": "Pec Deck",
        "repTarget": "15-20",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 45.0,
            "reps": 15,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 45.0,
            "reps": 13,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_1_4_low_to_high_cable_fly",
        "name": "Low-to-High Cable Fly",
        "repTarget": "12-15",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 10.0,
            "reps": 14,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 10.0,
            "reps": 12,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 10.0,
            "reps": 10,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 10.0,
            "reps": 10,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_5_14_upright_row_r_ng_tay",
        "name": "Upright Row (rộng tay)",
        "repTarget": "12-15",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 25.0,
            "reps": 13,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 25.0,
            "reps": 13,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_duyanh_seated_incline_lat_raise",
        "name": "Seated Incline Lateral Raise",
        "repTarget": "12-15",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 5.0,
            "reps": 16,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 5.0,
            "reps": 16,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_5_9_seated_front_raise",
        "name": "Seated Front Raise",
        "repTarget": "12-15",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 5.0,
            "reps": 16,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 5.0,
            "reps": 15,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_5_16_reverse_pec_deck",
        "name": "Reverse Pec Deck",
        "repTarget": "15-20",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": null,
            "reps": null,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "",
            "note": "",
            "done": false
          },
          {
            "weight": null,
            "reps": null,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "",
            "note": "",
            "done": false
          },
          {
            "weight": null,
            "reps": null,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "",
            "note": "",
            "done": false
          }
        ]
      }
    ]
  },
  {
    "week": 4,
    "dayNum": 5,
    "code": "B5-BACK DAY",
    "tplId": "tpl_pull_b",
    "split": "Pull B",
    "name": "B5-BACK DAY (Pull B)",
    "note": "Lưu ý: khởi động Pull up 2set, 15-20 cái, RPE 6-7 (  có trợ lực gối hoặc chân ) OR Lat Pulldown 2set, 15-20 cái, RPE 6-7",
    "entries": [
      {
        "exerciseId": "ex_2_2_pull_up",
        "name": "Pull-up",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": null,
            "reps": 13,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": null,
            "reps": 11,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": null,
            "reps": 12,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_2_13_seated_cable_row_lat_c_m_h_p",
        "name": "Seated Cable Row (lat - cầm hẹp)",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 40.0,
            "reps": 13,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 40.0,
            "reps": 12,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_2_8_chest_supported_row",
        "name": "Chest Supported Row",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 25.0,
            "reps": 14,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 25.0,
            "reps": 12,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 25.0,
            "reps": 13,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_2_5_wide_grip_lat_pulldown",
        "name": "Wide Grip Lat Pulldown",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 35.0,
            "reps": 14,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 35.0,
            "reps": 13,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_4_6_straight_bar_pushdown",
        "name": "Straight Bar Pushdown",
        "repTarget": "12-15",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 45.0,
            "reps": 13,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 45.0,
            "reps": 12,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 45.0,
            "reps": 12,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_4_8_cable_rope_tricep_extension",
        "name": "Cable Rope Tricep Extension",
        "repTarget": "12-15",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 40.0,
            "reps": 12,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 40.0,
            "reps": 11,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 40.0,
            "reps": 10,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_7_2_cable_crunch",
        "name": "Cable Crunch",
        "repTarget": "15-20",
        "rest": 60,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 45.0,
            "reps": 17,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 45.0,
            "reps": 17,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 45.0,
            "reps": 15,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      }
    ]
  },
  {
    "week": 4,
    "dayNum": 6,
    "code": "B6-LEG DAY",
    "tplId": "tpl_legs_b",
    "split": "Legs B",
    "name": "B6-LEG DAY (Legs B)",
    "note": "Lưu ý: khởi động Leg curl 2set, 15-20 cái, RPE 6-7 và Machine hip adduction 2set, 15-20 cái, RPE 6-7",
    "entries": [
      {
        "exerciseId": "ex_6_2_bb_hip_thrust",
        "name": "BB Hip Thrust",
        "repTarget": "10-12",
        "rest": 120,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 40.0,
            "reps": 12,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 40.0,
            "reps": 11,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_6_4_romanian_deadlift",
        "name": "Romanian Deadlift",
        "repTarget": "12-15",
        "rest": 120,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 45.0,
            "reps": 14,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 45.0,
            "reps": 12,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 45.0,
            "reps": 11,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_6_31_leg_curl",
        "name": "Leg Curl",
        "repTarget": "15-20",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 35.0,
            "reps": 13,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 35.0,
            "reps": 13,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 35.0,
            "reps": 11,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_6_10_cable_hip_adduction",
        "name": "Cable Hip Adduction",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": null,
            "reps": null,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "",
            "note": "",
            "done": false
          },
          {
            "weight": null,
            "reps": null,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "",
            "note": "",
            "done": false
          },
          {
            "weight": null,
            "reps": null,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "",
            "note": "",
            "done": false
          }
        ]
      },
      {
        "exerciseId": "ex_6_9_cable_hip_abduction",
        "name": "Cable Hip Abduction",
        "repTarget": "10-12",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 40.0,
            "reps": 15,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 40.0,
            "reps": 13,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          },
          {
            "weight": 40.0,
            "reps": 13,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "ok",
            "note": "",
            "done": true
          }
        ]
      },
      {
        "exerciseId": "ex_6_28_leg_press",
        "name": "Leg Press",
        "repTarget": "15-20",
        "rest": 90,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": 65.0,
            "reps": null,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "",
            "note": "",
            "done": false
          },
          {
            "weight": 65.0,
            "reps": null,
            "rpe": 9.0,
            "tempo": "2-0-3-0",
            "feel": "",
            "note": "",
            "done": false
          }
        ]
      },
      {
        "exerciseId": "ex_6_29_leg_extension",
        "name": "Leg Extension",
        "repTarget": "15-20",
        "rest": 60,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": null,
            "reps": null,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "",
            "note": "",
            "done": false
          },
          {
            "weight": null,
            "reps": null,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "",
            "note": "",
            "done": false
          }
        ]
      },
      {
        "exerciseId": "ex_7_2_cable_crunch",
        "name": "Cable Crunch",
        "repTarget": "15-20",
        "rest": 60,
        "tempoTarget": "2-0-3-0",
        "sets": [
          {
            "weight": null,
            "reps": null,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "",
            "note": "",
            "done": false
          },
          {
            "weight": null,
            "reps": null,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "",
            "note": "",
            "done": false
          },
          {
            "weight": null,
            "reps": null,
            "rpe": 8.0,
            "tempo": "2-0-3-0",
            "feel": "",
            "note": "",
            "done": false
          }
        ]
      }
    ]
  }
];

/** Tìm ngày Thứ 7 gần nhất (<= today) để neo buổi chân cuối B6-LEG DAY của Tuần 4 theo đúng vòng PPLPPLO (T2–T7 tập, CN Off). */
export function latestSaturdayOnOrBefore(todayIso = L.toISODate()) {
  const dt = L.parseISODate(todayIso);
  const dow = dt.getDay(); // 0=CN, 1=T2 ... 6=T7
  const diffBack = dow === 6 ? 0 : (dow + 1); // CN->-1, T2->-2, ..., T6->-6
  return L.addDays(todayIso, -diffBack);
}

/**
 * Tạo danh sách 20 buổi tập IndexedDB từ dữ liệu 4 tuần của Duy Anh.
 * - Tuần 4 Ngày 6 (B6-LEG DAY) neo tại Thứ 7 gần nhất (<= today).
 * - Các buổi trống hoàn toàn ở Tuần 1–3 không tạo buổi giả; các ô trống trong buổi giữ reps: null, done: false.
 */
export function buildDuyAnhSessions(todayIso = L.toISODate()) {
  const w4Sat = latestSaturdayOnOrBefore(todayIso);
  // Tuần 1 Ngày 1 (Thứ 2) cách Tuần 4 Thứ 7 đúng 26 ngày (3 tuần * 7 + 5 ngày)
  const w1Mon = L.addDays(w4Sat, -26);

  return DUYANH_WEEKLY_SESSIONS.map((item) => {
    const offsetDays = (item.week - 1) * 7 + (item.dayNum - 1);
    const date = L.addDays(w1Mon, offsetDays);
    const baseTs = L.parseISODate(date).getTime() + 18 * 3600000; // 18:00 ngày tập
    const entries = item.entries.map((en) => {
      const rpeTarget = en.sets.find((x) => x.rpe !== null && x.rpe !== undefined)?.rpe ?? 8;
      return {
        exerciseId: en.exerciseId,
        name: en.name,
        target: {
          sets: en.sets.length,
          reps: en.repTarget,
          rest: en.rest,
          tempo: en.tempoTarget,
          rpe: rpeTarget,
        },
        sets: en.sets.map((st) => ({
          ...st,
          feel: st.done ? (st.feel === 'ok' ? 'medium' : st.feel) : '',
        })),
      };
    });
    return {
      id: `ses_duyanh_w${item.week}_d${item.dayNum}`,
      date,
      templateId: item.tplId,
      name: item.name,
      notes: item.note || '',
      source: 'gym_duy_anh_xlsx',
      cycleWeek: item.week,
      cycleDay: item.dayNum,
      startedAt: baseTs,
      finishedAt: baseTs + 68 * 60000,
      entries,
    };
  });
}

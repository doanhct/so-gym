// data_extended.js — Kho mở rộng bài tập (gồm trọn bộ Máy Smith, Machine, Cable, Unilateral)
// và kho mở rộng thực phẩm Việt Nam + Gym + hệ số quy đổi Sống–Chín + Bữa ăn ruột mẫu.

const EX = (id, name, muscle, group, rest = 90, beginner = false) => ({
  id: `ex_ext_${id}`,
  name,
  muscle,
  group,
  rest,
  beginner,
});

export const EXTRA_EXERCISES = [
  // ================= NGỰC (CHEST) — gồm Smith & biến thể =================
  EX('smith_decline_press', 'Smith Machine Decline Bench Press', 'Ngực', 'Chest', 120),
  EX('smith_wide_press', 'Smith Machine Wide-Grip Bench Press', 'Ngực', 'Chest', 120),
  EX('smith_guillotine', 'Smith Machine Guillotine Press', 'Ngực', 'Chest', 120),
  EX('incline_db_press', 'Incline Dumbbell Bench Press', 'Ngực', 'Chest', 120),
  EX('decline_bb_press', 'Decline Barbell Bench Press', 'Ngực', 'Chest', 120),
  EX('decline_db_press', 'Decline Dumbbell Bench Press', 'Ngực', 'Chest', 120),
  EX('flat_db_squeeze', 'Dumbbell Squeeze / Crush Press', 'Ngực', 'Chest', 90),
  EX('incline_db_fly', 'Incline Dumbbell Fly', 'Ngực', 'Chest', 60),
  EX('seated_cable_fly', 'Seated Cable Chest Fly', 'Ngực', 'Chest', 60),
  EX('single_arm_cable_fly', 'Single-Arm Cable Chest Fly', 'Ngực', 'Chest', 60),
  EX('chest_dip', 'Chest Dip (nghiêng người)', 'Ngực', 'Chest', 120),
  EX('weighted_chest_dip', 'Weighted Chest Dip', 'Ngực', 'Chest', 120),
  EX('assisted_chest_dip', 'Assisted Dip Machine (Ngực)', 'Ngực', 'Chest', 90, true),
  EX('converging_chest_press', 'Converging Machine Chest Press (Hammer Strength)', 'Ngực', 'Chest', 120),
  EX('plate_loaded_incline', 'Plate-Loaded Incline Chest Press', 'Ngực', 'Chest', 120),
  EX('svend_press', 'Svend Plate Press', 'Ngực', 'Chest', 60),
  EX('deficit_push_up', 'Deficit Push-up', 'Ngực', 'Chest', 90),
  EX('landmine_chest_press', 'Landmine Chest Press', 'Ngực', 'Chest', 90),

  // ================= LƯNG (BACK) — gồm Smith & Machine =================
  EX('smith_bent_row', 'Smith Machine Bent-Over Row', 'Lưng', 'Back', 120),
  EX('smith_pendlay_row', 'Smith Machine Pendlay Row', 'Lưng', 'Back', 120),
  EX('smith_inverted_row', 'Smith Machine Inverted Row (Bodyweight Row)', 'Lưng', 'Back', 90, true),
  EX('smith_shrug', 'Smith Machine Shrug', 'Lưng', 'Back', 90),
  EX('smith_behind_shrug', 'Smith Machine Behind-the-Back Shrug', 'Lưng', 'Back', 90),
  EX('conv_deadlift', 'Conventional Deadlift', 'Lưng', 'Back', 180),
  EX('rack_pull', 'Rack Pull (Block Pull)', 'Lưng', 'Back', 180),
  EX('tbar_row', 'Chest-Supported T-Bar Row', 'Lưng', 'Back', 120),
  EX('landmine_tbar_row', 'Landmine T-Bar Row', 'Lưng', 'Back', 120),
  EX('seal_row', 'Seal Row (Barbell / Dumbbell)', 'Lưng', 'Back', 120),
  EX('meadows_row', 'Meadows Row (Landmine Single-Arm)', 'Lưng', 'Back', 90),
  EX('kroc_row', 'Kroc Row (Heavy One-Arm DB Row)', 'Lưng', 'Back', 120),
  EX('single_arm_pulldown', 'Single-Arm Iliac Cable Lat Pulldown', 'Lưng', 'Back', 90),
  EX('neutral_pulldown', 'Neutral-Grip Lat Pulldown', 'Lưng', 'Back', 90),
  EX('underhand_pulldown', 'Reverse-Grip (Underhand) Lat Pulldown', 'Lưng', 'Back', 90),
  EX('assisted_pull_up', 'Assisted Pull-up Machine', 'Lưng', 'Back', 90, true),
  EX('weighted_pull_up', 'Weighted Pull-up', 'Lưng', 'Back', 150),
  EX('machine_pullover', 'Nautilus / Machine Pullover', 'Lưng', 'Back', 90),
  EX('db_pullover', 'Dumbbell Pullover', 'Lưng', 'Back', 90),
  EX('back_extension', '45° Back Extension (Hyperextension)', 'Lưng', 'Back', 90),
  EX('kelso_shrug', 'Chest-Supported Kelso Shrug', 'Lưng', 'Back', 90),

  // ================= VAI (SHOULDER) — gồm Smith & biến thể =================
  EX('smith_behind_neck_press', 'Smith Machine Behind-the-Neck Press (cần vai linh hoạt)', 'Vai', 'Shoulder', 120),
  EX('smith_upright_row', 'Smith Machine Upright Row', 'Vai', 'Shoulder', 90),
  EX('machine_shoulder_press', 'Machine Shoulder Press (Hammer Strength)', 'Vai', 'Shoulder', 120),
  EX('landmine_shoulder_press', 'Single-Arm Landmine Shoulder Press', 'Vai', 'Shoulder', 90),
  EX('push_press', 'Barbell Push Press', 'Vai', 'Shoulder', 150),
  EX('egyptian_lateral', 'Behind-the-Back / Egyptian Cable Lateral Raise', 'Vai', 'Shoulder', 60),
  EX('lu_raise', 'Lu Raise (Full-Range Lateral Raise)', 'Vai', 'Shoulder', 60),
  EX('face_pull', 'Cable Rope Face Pull', 'Vai', 'Shoulder', 60),
  EX('cable_y_raise', 'Cable Y-Raise', 'Vai', 'Shoulder', 60),
  EX('band_pull_apart', 'Band Pull-Apart', 'Vai', 'Shoulder', 45, true),

  // ================= TAY TRƯỚC & CẲNG TAY (BICEPS) =================
  EX('smith_drag_curl', 'Smith Machine Drag Curl', 'Tay trước', 'Biceps', 60),
  EX('bb_bicep_curl', 'Barbell Bicep Curl', 'Tay trước', 'Biceps', 90),
  EX('ez_bar_curl', 'EZ-Bar Standing Curl', 'Tay trước', 'Biceps', 90),
  EX('cable_bar_curl', 'Cable Straight-Bar Curl', 'Tay trước', 'Biceps', 60),
  EX('cable_rope_curl', 'Cable Rope Curl', 'Tay trước', 'Biceps', 60),
  EX('concentration_curl', 'Concentration Dumbbell Curl', 'Tay trước', 'Biceps', 60),
  EX('zottman_curl', 'Zottman Curl', 'Tay trước', 'Biceps', 60),
  EX('high_cable_curl', 'High Cable Double Bicep Curl', 'Tay trước', 'Biceps', 60),
  EX('wrist_curl', 'Barbell / DB Wrist Curl (Cẳng tay)', 'Tay trước', 'Biceps', 45),
  EX('reverse_wrist_curl', 'Reverse Wrist Curl (Cẳng tay ngoài)', 'Tay trước', 'Biceps', 45),
  EX('farmers_walk', "Farmer's Walk (Cầm tạ đi bộ · Cẳng tay & Core)", 'Tay trước', 'Biceps', 90),

  // ================= TAY SAU (TRICEPS) — gồm Smith =================
  EX('smith_close_grip', 'Smith Machine Close-Grip Bench Press', 'Tay sau', 'Triceps', 120),
  EX('smith_jm_press', 'Smith Machine JM Press', 'Tay sau', 'Triceps', 90),
  EX('close_grip_bench', 'Barbell Close-Grip Bench Press', 'Tay sau', 'Triceps', 120),
  EX('katana_extension', 'Cable Katana Tricep Extension', 'Tay sau', 'Triceps', 60),
  EX('single_arm_pushdown', 'Single-Arm Cable Tricep Pushdown', 'Tay sau', 'Triceps', 60),
  EX('cross_body_tricep', 'Cross-Body Cable Tricep Extension', 'Tay sau', 'Triceps', 60),
  EX('tate_press', 'Dumbbell Tate Press', 'Tay sau', 'Triceps', 60),
  EX('machine_dip', 'Seated Dip Machine (Tay sau)', 'Tay sau', 'Triceps', 90),
  EX('diamond_push_up', 'Diamond Push-up', 'Tay sau', 'Triceps', 60),

  // ================= CHÂN & MÔNG (LEGS & GLUTES) — TRỌN BỘ SMITH & MACHINE =================
  EX('smith_back_squat', 'Smith Machine Squat (Đùi trước / Mông)', 'Chân & Mông', 'Legs', 150),
  EX('smith_front_squat', 'Smith Machine Front Squat', 'Chân & Mông', 'Legs', 150),
  EX('smith_hack_squat', 'Smith Machine Hack Squat (Chân đặt trước)', 'Chân & Mông', 'Legs', 150),
  EX('smith_bulgarian', 'Smith Machine Bulgarian Split Squat', 'Chân & Mông', 'Legs', 120),
  EX('smith_split_squat', 'Smith Machine Split Squat / Reverse Lunge', 'Chân & Mông', 'Legs', 120),
  EX('smith_rdl', 'Smith Machine Romanian Deadlift (RDL)', 'Chân & Mông', 'Legs', 150),
  EX('smith_hip_thrust', 'Smith Machine Hip Thrust', 'Chân & Mông', 'Legs', 120),
  EX('smith_good_morning', 'Smith Machine Good Morning', 'Chân & Mông', 'Legs', 120),
  EX('smith_sumo_squat', 'Smith Machine Sumo Squat', 'Chân & Mông', 'Legs', 120),
  EX('smith_standing_calf', 'Smith Machine Standing Calf Raise', 'Chân & Mông', 'Legs', 60),
  EX('smith_seated_calf', 'Smith Machine Seated Calf Raise', 'Chân & Mông', 'Legs', 60),
  EX('hack_squat_machine', 'Hack Squat Machine', 'Chân & Mông', 'Legs', 150),
  EX('pendulum_squat', 'Pendulum Squat Machine', 'Chân & Mông', 'Legs', 150),
  EX('belt_squat', 'Belt Squat Machine', 'Chân & Mông', 'Legs', 150),
  EX('v_squat', 'V-Squat Machine', 'Chân & Mông', 'Legs', 150),
  EX('single_leg_press', 'Single-Leg Press', 'Chân & Mông', 'Legs', 120),
  EX('seated_leg_curl', 'Seated Leg Curl Machine', 'Chân & Mông', 'Legs', 60),
  EX('lying_leg_curl', 'Lying Leg Curl Machine', 'Chân & Mông', 'Legs', 60),
  EX('nordic_curl', 'Nordic Hamstring Curl', 'Chân & Mông', 'Legs', 120),
  EX('reverse_nordic', 'Reverse Nordic Curl (Đùi trước)', 'Chân & Mông', 'Legs', 90),
  EX('trap_bar_deadlift', 'Trap Bar (Hex Bar) Deadlift', 'Chân & Mông', 'Legs', 180),
  EX('cable_pull_through', 'Cable Pull-Through', 'Chân & Mông', 'Legs', 90),
  EX('reverse_lunge', 'Dumbbell / Barbell Reverse Lunge', 'Chân & Mông', 'Legs', 120),
  EX('curtsy_lunge', 'Curtsy Lunge (Mông nhỡ)', 'Chân & Mông', 'Legs', 90),
  EX('kas_glute_bridge', 'KAS Glute Bridge', 'Chân & Mông', 'Legs', 120),
  EX('leg_press_calf', 'Leg Press Calf Raise', 'Chân & Mông', 'Legs', 60),
  EX('tibialis_raise', 'Tibialis Raise (Cơ chày trước)', 'Chân & Mông', 'Legs', 45),

  // ================= BỤNG (CORE) =================
  EX('dragon_flag', 'Dragon Flag', 'Bụng (Core)', 'ABS', 90),
  EX('copenhagen_plank', 'Copenhagen Plank (Cơ khép & Core)', 'Bụng (Core)', 'ABS', 60),
  EX('hollow_body_hold', 'Hollow Body Hold', 'Bụng (Core)', 'ABS', 60),
  EX('suitcase_carry', 'Suitcase Carry (Cầm tạ 1 tay · Liên sườn)', 'Bụng (Core)', 'ABS', 60),
  EX('toes_to_bar', 'Toes-to-Bar', 'Bụng (Core)', 'ABS', 90),
  EX('v_up', 'V-Up', 'Bụng (Core)', 'ABS', 60),
  EX('mountain_climber', 'Mountain Climber', 'Bụng (Core)', 'ABS', 45, true),

  // ================= LINH HOẠT & PHỤC HỒI (MOBILITY) =================
  EX('worlds_greatest', "World's Greatest Stretch (Toàn thân)", 'Linh hoạt & Phục hồi', 'Cải thiện linh hoạt', 45, true),
  EX('thoracic_foam_roll', 'Thoracic Extension on Foam Roller (Lưng trên)', 'Linh hoạt & Phục hồi', 'Cải thiện linh hoạt', 45, true),
  EX('dead_hang', 'Dead Hang (Treo xà giãn vai & cột sống)', 'Linh hoạt & Phục hồi', 'Cải thiện linh hoạt', 45, true),
  EX('band_external_rot', 'Cable / Band External Rotation (Chóp xoay vai)', 'Linh hoạt & Phục hồi', 'Cải thiện linh hoạt', 45, true),
  EX('pigeon_stretch', 'Pigeon Pose Stretch (Giãn mông & khớp háng)', 'Linh hoạt & Phục hồi', 'Cải thiện linh hoạt', 45, true),

  // ================= CARDIO & CONDITIONING =================
  EX('assault_bike', 'Assault / Air Bike (HIIT & Zone 2)', 'Cardio', 'Cardio', 60),
  EX('ski_erg', 'SkiErg', 'Cardio', 'Cardio', 60),
  EX('elliptical', 'Elliptical Trainer (Xe trượt tuyết)', 'Cardio', 'Cardio', 60, true),
  EX('sled_push', 'Sled Push (Đẩy xe tạ)', 'Cardio', 'Cardio', 90),
  EX('sled_pull', 'Sled Pull (Kéo xe tạ)', 'Cardio', 'Cardio', 90),
  EX('battle_ropes', 'Battle Ropes (Dây thừng)', 'Cardio', 'Cardio', 60),
  EX('kettlebell_swing', 'Kettlebell Swing', 'Cardio', 'Cardio', 90),
  EX('box_jump', 'Box Jump', 'Cardio', 'Cardio', 90),
];

/* ========================================================================
   MỞ RỘNG KHO THỰC PHẨM VIỆT NAM & GYM (130+ MÓN MỚI → TỔNG 315+ MÓN)
   ======================================================================== */

const FD = (id, name, cat, kcal, p, c, f, fiber = 0, unit = '100g', serving = null, stateMeta = null) => ({
  id: `ext_fd_${id}`,
  name,
  cat,
  unit,
  kcal,
  p,
  c,
  f,
  fiber,
  serving,
  custom: false,
  ...(stateMeta || {}),
});

export const EXTRA_FOODS = [
  // ================= GIÀU ĐẠM (THỊT, CÁ, HẢI SẢN, TRỨNG, SỮA, ĐẬU) =================
  FD('lon_nac_mong', 'Thịt lợn nạc mông', 'Giàu đạm', 143, 21, 0, 6.5, 0, '100g', { g: 150, label: '1 phần' }, { baseState: 'raw', yield: 0.74 }),
  FD('lon_nac_dam', 'Thịt lợn nạc dăm', 'Giàu đạm', 185, 19.5, 0, 11.8, 0, '100g', { g: 150, label: '1 phần' }, { baseState: 'raw', yield: 0.73 }),
  FD('lon_xay_nac', 'Thịt lợn xay nạc (90/10)', 'Giàu đạm', 176, 20, 0, 10.5, 0, '100g', { g: 150, label: '1 phần' }, { baseState: 'raw', yield: 0.75 }),
  FD('suon_non', 'Sườn non lợn (bỏ xương)', 'Giàu đạm', 248, 17, 0, 20, 0, '100g', { g: 150, label: '1 phần' }, { baseState: 'raw', yield: 0.70 }),
  FD('gio_lua', 'Giò lụa (Chả lụa)', 'Giàu đạm', 168, 21.5, 2, 8.2, 0, '100g', { g: 100, label: '1 khoanh' }, { baseState: 'cooked', yield: 1.0 }),
  FD('gio_bo', 'Giò bò', 'Giàu đạm', 175, 22, 2, 8.5, 0, '100g', { g: 100, label: '1 khoanh' }, { baseState: 'cooked', yield: 1.0 }),
  FD('cha_que', 'Chả quế', 'Giàu đạm', 245, 17, 5, 17.5, 0, '100g', { g: 80, label: '1 miếng' }, { baseState: 'cooked', yield: 1.0 }),
  FD('ruoc_lon', 'Ruốc (Chà bông) thịt lợn', 'Giàu đạm', 369, 53, 10, 13, 0, '100g', { g: 30, label: '1 phần nhỏ' }, { baseState: 'cooked', yield: 0.40 }),
  FD('bo_bap_hoa', 'Thịt bò bắp hoa', 'Giàu đạm', 135, 22, 0, 5.2, 0, '100g', { g: 150, label: '1 phần' }, { baseState: 'raw', yield: 0.70 }),
  FD('bo_xay_nac', 'Thịt bò xay nạc (90/10)', 'Giàu đạm', 176, 20, 0, 10, 0, '100g', { g: 150, label: '1 phần' }, { baseState: 'raw', yield: 0.74 }),
  FD('bo_ba_chi', 'Ba chỉ bò Mỹ (nhúng lẩu)', 'Giàu đạm', 298, 16, 0, 26, 0, '100g', { g: 150, label: '1 đĩa nhỏ' }, { baseState: 'raw', yield: 0.68 }),
  FD('bo_tai_chin', 'Thịt bò luộc / hấp chín', 'Giàu đạm', 192, 29, 0, 8.2, 0, '100g', { g: 120, label: '1 phần chín' }, { baseState: 'cooked', yield: 0.72 }),
  FD('uc_ga_luoc', 'Ức gà luộc / áp chảo (chín)', 'Giàu đạm', 140, 31, 0, 1.5, 0, '100g', { g: 120, label: '1 phần chín' }, { baseState: 'cooked', yield: 0.75 }),
  FD('dui_ga_chin', 'Đùi gà bỏ da luộc/nướng (chín)', 'Giàu đạm', 162, 27, 0, 5.8, 0, '100g', { g: 120, label: '1 phần chín' }, { baseState: 'cooked', yield: 0.74 }),
  FD('ga_ta_bo_da', 'Thịt gà ta (bỏ da)', 'Giàu đạm', 124, 22.5, 0, 3.8, 0, '100g', { g: 150, label: '1 phần' }, { baseState: 'raw', yield: 0.75 }),
  FD('vit_bo_da', 'Thịt vịt (bỏ da)', 'Giàu đạm', 135, 20, 0, 6, 0, '100g', { g: 150, label: '1 phần' }, { baseState: 'raw', yield: 0.72 }),
  FD('vit_ca_da', 'Thịt vịt (cả da)', 'Giàu đạm', 267, 17, 0, 22, 0, '100g', { g: 150, label: '1 phần' }, { baseState: 'raw', yield: 0.70 }),
  FD('ca_thu', 'Cá thu tươi', 'Giàu đạm', 184, 21, 0, 11, 0, '100g', { g: 150, label: '1 khúc' }, { baseState: 'raw', yield: 0.78 }),
  FD('ca_ngu_tuoi', 'Cá ngừ tươi (Tuna)', 'Giàu đạm', 109, 24.4, 0, 1.0, 0, '100g', { g: 150, label: '1 phần' }, { baseState: 'raw', yield: 0.78 }),
  FD('ca_ngu_hop', 'Cá ngừ ngâm nước (đóng hộp)', 'Giàu đạm', 116, 25.5, 0, 1.2, 0, '100g', { g: 120, label: '1 hộp ráo' }, { baseState: 'cooked', yield: 0.85 }),
  FD('ca_loc', 'Cá lóc (Cá quả)', 'Giàu đạm', 97, 18.2, 0, 2.7, 0, '100g', { g: 150, label: '1 khúc' }, { baseState: 'raw', yield: 0.78 }),
  FD('ca_dieu_hong', 'Cá diêu hồng', 'Giàu đạm', 104, 20.5, 0, 2.4, 0, '100g', { g: 150, label: '1 phần' }, { baseState: 'raw', yield: 0.78 }),
  FD('ca_trich', 'Cá trích', 'Giàu đạm', 158, 18, 0, 9, 0, '100g', { g: 150, label: '1 phần' }, { baseState: 'raw', yield: 0.78 }),
  FD('ca_hoi_chin', 'Cá hồi áp chảo không dầu (chín)', 'Giàu đạm', 208, 25.5, 0, 11.5, 0, '100g', { g: 120, label: '1 miếng chín' }, { baseState: 'cooked', yield: 0.80 }),
  FD('tom_su', 'Tôm sú bóc vỏ', 'Giàu đạm', 85, 20.1, 0.2, 0.5, 0, '100g', { g: 150, label: '1 phần' }, { baseState: 'raw', yield: 0.76 }),
  FD('tom_luoc', 'Tôm luộc chín bóc vỏ', 'Giàu đạm', 106, 24, 0.2, 0.9, 0, '100g', { g: 120, label: '1 phần chín' }, { baseState: 'cooked', yield: 0.76 }),
  FD('cua_bien', 'Thịt cua biển / Ghẹ', 'Giàu đạm', 87, 18.1, 0, 1.1, 0, '100g', { g: 150, label: '1 phần' }, { baseState: 'raw', yield: 0.78 }),
  FD('ngheu_ngao', 'Thịt nghêu / Ngao', 'Giàu đạm', 74, 12.8, 2.6, 1.0, 0, '100g', { g: 150, label: '1 phần' }, { baseState: 'raw', yield: 0.75 }),
  FD('hau_sua', 'Hàu sữa (tách vỏ)', 'Giàu đạm', 68, 7.0, 3.9, 2.5, 0, '100g', { g: 150, label: '4–5 con' }, { baseState: 'raw', yield: 0.80 }),
  FD('bach_tuoc', 'Bạch tuộc tươi', 'Giàu đạm', 82, 14.9, 2.2, 1.0, 0, '100g', { g: 150, label: '1 phần' }, { baseState: 'raw', yield: 0.72 }),
  FD('trung_cut', 'Trứng cút luộc', 'Giàu đạm', 158, 13.1, 0.4, 11.1, 0, '100g', { g: 50, label: '5 quả' }, { baseState: 'cooked', yield: 0.95 }),
  FD('trung_vit_luoc', 'Trứng vịt luộc', 'Giàu đạm', 185, 12.8, 1.5, 13.8, 0, '100g', { g: 70, label: '1 quả' }, { baseState: 'cooked', yield: 0.95 }),
  FD('dau_phu_trang', 'Đậu phụ trắng (Đậu hũ tươi)', 'Giàu đạm', 78, 8.2, 1.9, 4.2, 0.5, '100g', { g: 150, label: '1 bìa' }, { baseState: 'raw', yield: 0.90 }),
  FD('dau_hu_non', 'Đậu hũ non (Silken Tofu)', 'Giàu đạm', 55, 5.2, 1.8, 2.8, 0.3, '100g', { g: 150, label: '½ hộp' }, { baseState: 'raw', yield: 0.95 }),
  FD('dau_nanh_luoc', 'Đậu nành Nhật luộc (Edamame)', 'Giàu đạm', 121, 11.9, 8.9, 5.2, 5.2, '100g', { g: 100, label: '1 chén' }, { baseState: 'cooked', yield: 1.0 }),
  FD('sua_chua_hy_lap', 'Sữa chua Hy Lạp không đường (Greek Yogurt)', 'Giàu đạm', 63, 10.0, 3.6, 0.7, 0, '100g', { g: 150, label: '1 hũ' }, { baseState: 'cooked', yield: 1.0 }),
  FD('sua_chua_ko_duong', 'Sữa chua Vinamilk không đường', 'Giàu đạm', 62, 3.7, 4.8, 3.0, 0, '100g', { g: 100, label: '1 hộp' }, { baseState: 'cooked', yield: 1.0 }),
  FD('sua_chua_it_duong', 'Sữa chua ít đường', 'Giàu đạm', 82, 3.5, 11.0, 2.6, 0, '100g', { g: 100, label: '1 hộp' }, { baseState: 'cooked', yield: 1.0 }),
  FD('sua_tuoi_ko_duong', 'Sữa tươi không đường', 'Giàu đạm', 61, 3.1, 4.7, 3.3, 0, '100g', { g: 180, label: '1 hộp' }, { baseState: 'cooked', yield: 1.0 }),
  FD('sua_tach_beo', 'Sữa tươi tách béo (Skim Milk)', 'Giàu đạm', 35, 3.4, 5.0, 0.2, 0, '100g', { g: 200, label: '1 ly' }, { baseState: 'cooked', yield: 1.0 }),
  FD('sua_dau_nanh_kd', 'Sữa đậu nành không đường', 'Giàu đạm', 33, 3.3, 1.8, 1.6, 0.6, '100g', { g: 200, label: '1 hộp' }, { baseState: 'cooked', yield: 1.0 }),
  FD('cottage_cheese', 'Phô mai Cottage ít béo', 'Giàu đạm', 82, 11.1, 3.4, 2.3, 0, '100g', { g: 100, label: '1 phần' }, { baseState: 'cooked', yield: 1.0 }),

  // ================= TINH BỘT & NGŨ CỐC =================
  FD('bun_tuoi', 'Bún tươi', 'Tinh bột', 110, 1.7, 25.5, 0.1, 0.5, '100g', { g: 200, label: '1 bát vừa' }, { baseState: 'cooked', yield: 2.6 }),
  FD('banh_pho_tuoi', 'Bánh phở tươi', 'Tinh bột', 140, 3.1, 31.2, 0.3, 0.4, '100g', { g: 180, label: '1 bát' }, { baseState: 'cooked', yield: 2.4 }),
  FD('mien_dong_kho', 'Miến dong khô', 'Tinh bột', 332, 0.7, 82.0, 0.1, 1.5, '100g', { g: 50, label: '1 vắt' }, { baseState: 'raw', yield: 2.8 }),
  FD('hu_tieu_tuoi', 'Sợi hủ tiếu tươi', 'Tinh bột', 155, 3.2, 34.5, 0.4, 0.5, '100g', { g: 150, label: '1 phần' }, { baseState: 'cooked', yield: 2.4 }),
  FD('banh_trang', 'Bánh tráng cuốn (khô)', 'Tinh bột', 330, 3.5, 78.0, 0.2, 0.8, '100g', { g: 40, label: '4–5 lá' }, { baseState: 'raw', yield: 1.4 }),
  FD('chao_trang', 'Cháo trắng nấu loãng', 'Tinh bột', 52, 1.0, 11.5, 0.1, 0.2, '100g', { g: 300, label: '1 tô' }, { baseState: 'cooked', yield: 6.5 }),
  FD('xoi_trang', 'Xôi trắng (Gạo nếp đồ)', 'Tinh bột', 175, 3.5, 38.0, 0.8, 1.0, '100g', { g: 150, label: '1 nắm vừa' }, { baseState: 'cooked', yield: 2.1 }),
  FD('xoi_dau_xanh', 'Xôi đậu xanh', 'Tinh bột', 205, 5.8, 40.5, 2.2, 2.4, '100g', { g: 150, label: '1 gói' }, { baseState: 'cooked', yield: 2.1 }),
  FD('ngo_luoc', 'Ngô (Bắp) nếp luộc (hạt)', 'Tinh bột', 112, 3.4, 22.5, 1.2, 2.7, '100g', { g: 150, label: '1 trái vừa' }, { baseState: 'cooked', yield: 0.95 }),
  FD('khoai_lang_luoc', 'Khoai lang luộc / hấp (chín)', 'Tinh bột', 92, 2.0, 21.0, 0.1, 3.2, '100g', { g: 150, label: '1 củ vừa' }, { baseState: 'cooked', yield: 0.92 }),
  FD('khoai_lang_nuong', 'Khoai lang mật nướng', 'Tinh bột', 112, 2.1, 26.0, 0.2, 3.5, '100g', { g: 150, label: '1 củ vừa' }, { baseState: 'cooked', yield: 0.78 }),
  FD('khoai_tay_luoc', 'Khoai tây luộc (chín)', 'Tinh bột', 86, 1.9, 20.0, 0.1, 1.8, '100g', { g: 150, label: '1 củ vừa' }, { baseState: 'cooked', yield: 0.92 }),
  FD('banh_mi_nguyen_cam', 'Bánh mì nguyên cám (Whole Wheat)', 'Tinh bột', 247, 12.5, 41.3, 3.4, 6.8, '100g', { g: 60, label: '2 lát' }, { baseState: 'cooked', yield: 1.0 }),
  FD('banh_mi_sandwich', 'Bánh mì gối trắng (Sandwich)', 'Tinh bột', 265, 8.8, 49.4, 3.2, 2.7, '100g', { g: 55, label: '2 lát' }, { baseState: 'cooked', yield: 1.0 }),
  FD('banh_mi_o_vn', 'Bánh mì ổ Việt Nam (không nhân)', 'Tinh bột', 250, 8.0, 51.0, 1.5, 2.2, '100g', { g: 90, label: '1 ổ vừa' }, { baseState: 'cooked', yield: 1.0 }),
  FD('spaghetti_chin', 'Mì Ý (Spaghetti) đã luộc chín', 'Tinh bột', 158, 5.8, 30.9, 0.9, 1.8, '100g', { g: 200, label: '1 đĩa' }, { baseState: 'cooked', yield: 2.4 }),
  FD('nui_luoc', 'Nui luộc chín', 'Tinh bột', 155, 5.5, 30.5, 0.9, 1.6, '100g', { g: 200, label: '1 bát' }, { baseState: 'cooked', yield: 2.4 }),
  FD('mi_udon', 'Mì Udon tươi (đã trụng)', 'Tinh bột', 132, 4.0, 27.5, 0.4, 1.0, '100g', { g: 200, label: '1 gói' }, { baseState: 'cooked', yield: 2.2 }),
  FD('mi_soba', 'Mì Soba kiều mạch (đã luộc)', 'Tinh bột', 100, 5.1, 21.4, 0.1, 1.6, '100g', { g: 180, label: '1 phần' }, { baseState: 'cooked', yield: 2.4 }),
  FD('granola_it_duong', 'Granola yến mạch ít đường', 'Tinh bột', 425, 11.5, 58.0, 16.0, 8.0, '100g', { g: 45, label: '1 nắm vừa' }, { baseState: 'cooked', yield: 1.0 }),
  FD('quinoa_chin', 'Hạt Diêm mạch (Quinoa) nấu chín', 'Tinh bột', 120, 4.4, 21.3, 1.9, 2.8, '100g', { g: 150, label: '1 bát nhỏ' }, { baseState: 'cooked', yield: 2.8 }),
  FD('dau_xanh_chin', 'Đậu xanh nấu chín', 'Tinh bột', 105, 7.0, 19.2, 0.4, 7.6, '100g', { g: 150, label: '1 chén' }, { baseState: 'cooked', yield: 2.5 }),
  FD('dau_den_chin', 'Đậu đen nấu chín', 'Tinh bột', 132, 8.9, 23.7, 0.5, 8.7, '100g', { g: 150, label: '1 chén' }, { baseState: 'cooked', yield: 2.5 }),
  FD('dau_ga_chin', 'Đậu gà (Chickpeas) luộc chín', 'Tinh bột', 164, 8.9, 27.4, 2.6, 7.6, '100g', { g: 120, label: '1 phần' }, { baseState: 'cooked', yield: 2.4 }),

  // ================= CHẤT BÉO TỐT & GIA VỊ =================
  FD('hat_oc_cho', 'Hạt óc chó (Walnut)', 'Chất béo tốt', 654, 15.2, 13.7, 65.2, 6.7, '100g', { g: 25, label: '1 nắm nhỏ' }),
  FD('hat_chia', 'Hạt chia (Chia Seeds)', 'Chất béo tốt', 486, 16.5, 42.1, 30.7, 34.4, '100g', { g: 15, label: '1 thìa canh' }),
  FD('hat_bi_xanh', 'Hạt bí xanh tách vỏ', 'Chất béo tốt', 559, 30.2, 10.7, 49.0, 6.0, '100g', { g: 25, label: '1 nắm nhỏ' }),
  FD('hat_huong_duong', 'Hạt hướng dương tách vỏ', 'Chất béo tốt', 584, 20.8, 20.0, 51.5, 8.6, '100g', { g: 25, label: '1 nắm nhỏ' }),
  FD('me_rang', 'Mè (Vừng) rang', 'Chất béo tốt', 573, 17.7, 23.4, 49.7, 11.8, '100g', { g: 10, label: '1 thìa' }),
  FD('dau_me', 'Dầu mè / Dầu lạc', 'Chất béo tốt', 884, 0, 0, 100, 0, '100g', { g: 5, label: '1 thìa cafe' }),
  FD('sot_me_rang', 'Sốt mè rang (Kewpie)', 'Chất béo tốt', 410, 2.5, 11.5, 39.0, 0.5, '100g', { g: 15, label: '1 thìa canh' }),
  FD('mayonnaise', 'Sốt Mayonnaise', 'Chất béo tốt', 680, 1.0, 2.5, 75.0, 0, '100g', { g: 15, label: '1 thìa canh' }),

  // ================= RAU CỦ =================
  FD('dau_bap', 'Đậu bắp luộc', 'Rau củ', 33, 1.9, 7.5, 0.2, 3.2, '100g', { g: 150, label: '1 đĩa' }),
  FD('dau_que', 'Đậu que (Đậu cô ve)', 'Rau củ', 31, 1.8, 7.0, 0.2, 2.7, '100g', { g: 150, label: '1 đĩa' }),
  FD('muop_dang', 'Mướp đắng (Khổ qua)', 'Rau củ', 17, 1.0, 3.7, 0.2, 2.8, '100g', { g: 150, label: '1 đĩa' }),
  FD('cai_thia', 'Cải thìa (Cải chíp)', 'Rau củ', 15, 1.5, 2.2, 0.2, 1.0, '100g', { g: 150, label: '1 đĩa' }),
  FD('cai_ngot', 'Cải ngọt', 'Rau củ', 18, 1.8, 2.8, 0.2, 1.5, '100g', { g: 150, label: '1 đĩa' }),
  FD('rau_mong_toi', 'Rau mồng tơi', 'Rau củ', 19, 1.8, 3.4, 0.3, 2.1, '100g', { g: 150, label: '1 bát canh' }),
  FD('rau_den', 'Rau dền', 'Rau củ', 23, 2.5, 4.0, 0.3, 2.0, '100g', { g: 150, label: '1 bát' }),
  FD('ot_chuong', 'Ớt chuông (Đỏ/Vàng/Xanh)', 'Rau củ', 28, 1.0, 6.0, 0.3, 2.1, '100g', { g: 120, label: '1 quả' }),
  FD('hanh_tay', 'Hành tây', 'Rau củ', 40, 1.1, 9.3, 0.1, 1.7, '100g', { g: 100, label: '1 củ vừa' }),
  FD('nam_kim_cham', 'Nấm kim châm / Nấm đùi gà', 'Rau củ', 37, 2.7, 7.8, 0.3, 2.7, '100g', { g: 100, label: '1 gói nhỏ' }),

  // ================= TRÁI CÂY =================
  FD('dua_thom', 'Dứa (Thơm)', 'Trái cây', 50, 0.5, 13.1, 0.1, 1.4, '100g', { g: 150, label: '1 đĩa nhỏ' }),
  FD('mit_chin', 'Mít chín (bỏ hạt)', 'Trái cây', 95, 1.7, 23.2, 0.6, 1.5, '100g', { g: 100, label: '5–6 múi' }),
  FD('chanh_day', 'Chanh dây (Ruột)', 'Trái cây', 97, 2.2, 23.4, 0.7, 10.4, '100g', { g: 60, label: '2 quả' }),
  FD('viet_quat', 'Việt quất (Blueberry)', 'Trái cây', 57, 0.7, 14.5, 0.3, 2.4, '100g', { g: 80, label: '1 nắm' }),
  FD('cam_sanh', 'Cam sành / Cam vàng', 'Trái cây', 47, 0.9, 11.8, 0.1, 2.4, '100g', { g: 180, label: '1 quả' }),
  FD('dua_luoi', 'Dưa lưới', 'Trái cây', 34, 0.8, 8.2, 0.2, 0.9, '100g', { g: 200, label: '2 miếng' }),

  // ================= BỔ SUNG (SUPP) =================
  FD('whey_conc', 'Whey Protein Concentrate', 'Bổ sung (Supp)', 390, 76, 10, 5.5, 0, '100g', { g: 32, label: '1 muỗng' }),
  FD('whey_blend', 'Whey Protein Blend (Gold Standard…)', 'Bổ sung (Supp)', 387, 77.4, 9.7, 4.8, 0, '100g', { g: 31, label: '1 muỗng' }),
  FD('mass_gainer', 'Mass Gainer (tăng cân)', 'Bổ sung (Supp)', 380, 16, 75, 2.5, 2.0, '100g', { g: 100, label: '100g (~1 muỗng)' }),
  FD('protein_bar', 'Thanh Protein Bar', 'Bổ sung (Supp)', 355, 33, 35, 11, 8.0, '100g', { g: 60, label: '1 thanh' }),
  FD('protein_shake_rtd', 'Sữa đạm đóng hộp (Protein Shake)', 'Bổ sung (Supp)', 58, 9.0, 3.0, 1.0, 0.5, '100g', { g: 330, label: '1 chai/hộp' }),

  // ================= MÓN ĂN VIỆT & MÓN NGOÀI (THEO PHẦN/BÁT) =================
  FD('com_tam_suon', 'Cơm tấm sườn nướng', 'Món ăn ngoài / Vặt', 560, 28, 72, 18, 2, 'serving', { g: 1, label: '1 đĩa' }),
  FD('com_tam_sbc', 'Cơm tấm sườn bì chả trứng', 'Món ăn ngoài / Vặt', 740, 36, 78, 31, 2, 'serving', { g: 1, label: '1 đĩa đầy đủ' }),
  FD('com_ga_xoi_mo', 'Cơm gà xối mỡ', 'Món ăn ngoài / Vặt', 690, 32, 76, 28, 1.5, 'serving', { g: 1, label: '1 đĩa' }),
  FD('com_ga_luoc', 'Cơm gà luộc (bỏ da)', 'Món ăn ngoài / Vặt', 485, 34, 64, 10, 2, 'serving', { g: 1, label: '1 đĩa' }),
  FD('com_rang_dua_bo', 'Cơm rang dưa bò', 'Món ăn ngoài / Vặt', 650, 26, 82, 24, 2.5, 'serving', { g: 1, label: '1 đĩa' }),
  FD('com_rang_dc', 'Cơm rang Dương Châu', 'Món ăn ngoài / Vặt', 620, 22, 80, 23, 2, 'serving', { g: 1, label: '1 đĩa' }),
  FD('com_ca_kho_to', 'Cơm niêu cá kho tộ', 'Món ăn ngoài / Vặt', 540, 30, 68, 16, 2, 'serving', { g: 1, label: '1 phần' }),
  FD('thit_kho_tau', 'Thịt kho tàu (1 phần ~150g + 1 trứng)', 'Món ăn ngoài / Vặt', 420, 26, 8, 31, 0, 'serving', { g: 1, label: '1 phần' }),
  FD('ca_kho_to_mon', 'Cá kho tộ (1 khúc ~150g)', 'Món ăn ngoài / Vặt', 265, 27, 9, 13, 0, 'serving', { g: 1, label: '1 khúc' }),
  FD('suon_xao_cn', 'Sườn xào chua ngọt (1 phần ~150g)', 'Món ăn ngoài / Vặt', 380, 22, 18, 24, 0.5, 'serving', { g: 1, label: '1 phần' }),
  FD('bo_luc_lac', 'Bò lúc lắc (1 phần ~150g bò)', 'Món ăn ngoài / Vặt', 310, 32, 8, 16, 1.5, 'serving', { g: 1, label: '1 phần' }),
  FD('ga_rang_gung', 'Gà rang gừng (1 phần ~150g)', 'Món ăn ngoài / Vặt', 255, 28, 6, 13, 0.5, 'serving', { g: 1, label: '1 phần' }),
  FD('dau_sot_ca', 'Đậu phụ sốt cà chua (1 phần)', 'Món ăn ngoài / Vặt', 210, 12, 11, 13, 2, 'serving', { g: 1, label: '1 phần' }),
  FD('dau_nhoi_thit', 'Đậu phụ nhồi thịt (2 miếng)', 'Món ăn ngoài / Vặt', 290, 19, 10, 19, 1.5, 'serving', { g: 1, label: '2 miếng' }),
  FD('canh_chua_ca', 'Canh chua cá lóc (1 tô)', 'Món ăn ngoài / Vặt', 195, 20, 15, 6, 2.5, 'serving', { g: 1, label: '1 tô' }),
  FD('canh_rau_ngot', 'Canh rau ngót thịt băm (1 bát)', 'Món ăn ngoài / Vặt', 110, 11, 6, 4.5, 2.5, 'serving', { g: 1, label: '1 bát' }),
  FD('bun_cha_hn', 'Bún chả Hà Nội', 'Món ăn ngoài / Vặt', 540, 26, 62, 21, 3, 'serving', { g: 1, label: '1 suất' }),
  FD('bun_dau_mt', 'Bún đậu mắm tôm đầy đủ', 'Món ăn ngoài / Vặt', 690, 30, 68, 33, 3, 'serving', { g: 1, label: '1 mẹt' }),
  FD('bun_bo_hue', 'Bún bò Huế (tô thường)', 'Món ăn ngoài / Vặt', 495, 27, 56, 18, 2, 'serving', { g: 1, label: '1 tô' }),
  FD('bun_thit_nuong', 'Bún thịt nướng', 'Món ăn ngoài / Vặt', 480, 25, 60, 15, 3.5, 'serving', { g: 1, label: '1 tô' }),
  FD('hu_tieu_nv', 'Hủ tiếu Nam Vang', 'Món ăn ngoài / Vặt', 430, 24, 54, 13, 1.5, 'serving', { g: 1, label: '1 tô' }),
  FD('mi_quang', 'Mì Quảng tôm thịt', 'Món ăn ngoài / Vặt', 475, 25, 58, 16, 2.5, 'serving', { g: 1, label: '1 tô' }),
  FD('banh_canh_cua', 'Bánh canh cua', 'Món ăn ngoài / Vặt', 410, 22, 55, 11, 1.5, 'serving', { g: 1, label: '1 tô' }),
  FD('mien_ga', 'Miến gà (bỏ da)', 'Món ăn ngoài / Vặt', 330, 24, 46, 5.5, 1.5, 'serving', { g: 1, label: '1 tô' }),
  FD('chao_ga', 'Cháo gà xé', 'Món ăn ngoài / Vặt', 310, 22, 42, 6, 1, 'serving', { g: 1, label: '1 tô' }),
  FD('chao_long', 'Cháo lòng', 'Món ăn ngoài / Vặt', 390, 20, 44, 15, 1, 'serving', { g: 1, label: '1 tô' }),
  FD('banh_cuon', 'Bánh cuốn nhân thịt chả (1 đĩa)', 'Món ăn ngoài / Vặt', 385, 18, 52, 11, 1.5, 'serving', { g: 1, label: '1 đĩa' }),
  FD('banh_xeo', 'Bánh xèo tôm thịt (1 cái)', 'Món ăn ngoài / Vặt', 340, 14, 34, 16, 2.5, 'serving', { g: 1, label: '1 cái' }),
  FD('goi_cuon', 'Gỏi cuốn tôm thịt (1 cuốn)', 'Món ăn ngoài / Vặt', 85, 6.5, 12, 1.2, 1.2, 'serving', { g: 1, label: '1 cuốn' }),
  FD('nem_ran', 'Nem rán / Chả giò (1 cái)', 'Món ăn ngoài / Vặt', 115, 5, 9, 6.5, 0.5, 'serving', { g: 1, label: '1 cái' }),
  FD('banh_bao', 'Bánh bao nhân thịt trứng cút', 'Món ăn ngoài / Vặt', 310, 13, 44, 9, 1.5, 'serving', { g: 1, label: '1 cái' }),
  FD('banh_mi_thit', 'Bánh mì thịt nguội pate đầy đủ', 'Món ăn ngoài / Vặt', 460, 19, 55, 18, 3, 'serving', { g: 1, label: '1 ổ' }),
  FD('banh_mi_opla', 'Bánh mì ốp la 2 trứng', 'Món ăn ngoài / Vặt', 420, 19, 50, 16, 2.5, 'serving', { g: 1, label: '1 ổ' }),
  FD('mi_goi_1', 'Mì ăn liền (1 gói 75g)', 'Món ăn ngoài / Vặt', 350, 7.5, 50, 13.5, 2, 'serving', { g: 1, label: '1 gói' }),
  FD('cf_sua_da', 'Cà phê sữa đá (1 ly)', 'Món ăn ngoài / Vặt', 145, 2.5, 23, 4.5, 0, 'serving', { g: 1, label: '1 ly' }),
  FD('cf_den_da', 'Cà phê đen đá không đường', 'Món ăn ngoài / Vặt', 5, 0.2, 0.5, 0, 0, 'serving', { g: 1, label: '1 ly' }),
  FD('bac_xiu', 'Bạc xỉu đá (1 ly)', 'Món ăn ngoài / Vặt', 210, 4, 31, 7.5, 0, 'serving', { g: 1, label: '1 ly' }),
  FD('tra_sua_50', 'Trà sữa trân châu (50% đường, size M)', 'Món ăn ngoài / Vặt', 310, 3, 56, 8, 0.5, 'serving', { g: 1, label: '1 ly M' }),
  FD('nuoc_dua', 'Nước dừa tươi (1 quả ~300ml)', 'Món ăn ngoài / Vặt', 60, 2, 12, 0.5, 1, 'serving', { g: 1, label: '1 quả' }),
  FD('bia_lon', 'Bia lon (330ml)', 'Món ăn ngoài / Vặt', 142, 1.5, 12, 0, 0, 'serving', { g: 1, label: '1 lon' }),
];

/* ========================================================================
   HỆ SỐ QUY ĐỔI SỐNG ↔ CHÍN (yield = trọng lượng chín / trọng lượng sống)
   - Thịt / cá mất nước khi nấu → yield < 1 (vd ức gà 0.75: 100g sống ≈ 75g chín)
   - Gạo / mì khô / yến mạch hút nước khi nấu → yield > 1 (vd gạo 2.7: 100g gạo sống ≈ 270g cơm chín)
   ======================================================================== */

const normVi = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase();

export function getRawCookedMeta(food) {
  if (!food) return { baseState: 'raw', yield: 1, convertible: false, note: '' };
  if (food.unit === 'serving') {
    return { baseState: 'cooked', yield: 1, convertible: false, note: 'Tính theo phần/bát ăn liền' };
  }
  if (food.baseState && food.yield) {
    return {
      baseState: food.baseState,
      yield: food.yield,
      convertible: Math.abs(food.yield - 1) > 0.02,
      note: food.yield < 1
        ? `Nấu chín còn ~${Math.round(food.yield * 100)}% trọng lượng sống`
        : food.yield > 1
          ? `Nấu chín nở gấp ×${food.yield} trọng lượng khô/sống`
          : 'Dùng trực tiếp',
    };
  }

  const n = normVi(food.name);
  const cat = food.cat || '';

  // Đã chín sẵn
  if (/\b(com trang|com lut|com tam)\b/.test(n)) return { baseState: 'cooked', yield: 2.7, convertible: true, note: '100g gạo sống ≈ 270g cơm chín' };
  if (/\bxoi\b/.test(n)) return { baseState: 'cooked', yield: 2.1, convertible: true, note: '100g nếp sống ≈ 210g xôi chín' };
  if (/\bchao\b/.test(n)) return { baseState: 'cooked', yield: 6.0, convertible: true, note: '100g gạo ≈ 600g cháo' };
  if (/\b(bun tuoi|banh pho|hu tieu)\b/.test(n)) return { baseState: 'cooked', yield: 2.5, convertible: true, note: '100g sợi khô ≈ 250g sợi tươi' };
  if (/\btrung\b/.test(n) && /\b(luoc|ran|omelet|kho|rim)\b/.test(n)) return { baseState: 'cooked', yield: 0.95, convertible: true, note: 'Hao hụt nước nhẹ ~5%' };

  // Ngũ cốc / tinh bột khô sống
  if (/\b(gao trang|gao nau|gao lut|gao nep)\b/.test(n)) return { baseState: 'raw', yield: 2.7, convertible: true, note: '100g gạo sống ≈ 270g cơm chín' };
  if (/\byen mach\b/.test(n)) return { baseState: 'raw', yield: 3.0, convertible: true, note: '100g yến mạch khô ≈ 300g nấu cháo' };
  if (/\b(spaghetti|mien|nui|mi kho)\b/.test(n) && !/\b(luoc|chin)\b/.test(n)) return { baseState: 'raw', yield: 2.5, convertible: true, note: '100g khô ≈ 250g đã luộc chín' };

  // Các món đã ghi rõ cách chế biến chín
  if (/\b(luoc|chin|hap|nuong|ap chao|ran|xao)\b/.test(n)) {
    const y = /\bkhoai\b/.test(n) ? 0.9 : /\b(mi|spaghetti|nui|udon|soba)\b/.test(n) ? 2.4 : /\bdau\b/.test(n) ? 2.4 : 0.75;
    return { baseState: 'cooked', yield: y, convertible: true, note: y < 1 ? `Hao hụt ~${Math.round((1 - y) * 100)}% khi nấu` : `Nở ×${y} khi luộc` };
  }

  if (/\bkhoai\b/.test(n)) return { baseState: 'raw', yield: 0.9, convertible: true, note: '100g khoai sống ≈ 90g hấp/luộc chín' };

  // Thịt / Gia cầm / Hải sản sống
  if (/\b(uc ga|dui ga|canh ga|chan ga|co ga|thit ga)\b/.test(n)) return { baseState: 'raw', yield: 0.75, convertible: true, note: '100g thịt gà sống ≈ 75g chín' };
  if (/\b(ba chi|suon|chan lon)\b/.test(n)) return { baseState: 'raw', yield: 0.68, convertible: true, note: 'Thịt nhiều mỡ hao ~32% khi nấu' };
  if (/\b(lon|heo|vai nac|than lon)\b/.test(n)) return { baseState: 'raw', yield: 0.74, convertible: true, note: '100g thịt lợn sống ≈ 74g chín' };
  if (/\b(bo|de)\b/.test(n) && cat === 'Giàu đạm') return { baseState: 'raw', yield: 0.72, convertible: true, note: '100g thịt bò sống ≈ 72g chín' };
  if (/\b(ca|tom|muc|oc|cua|ghe|ngheu|hau|bach tuoc)\b/.test(n) && cat === 'Giàu đạm') return { baseState: 'raw', yield: 0.78, convertible: true, note: '100g cá/hải sản sống ≈ 78g chín' };
  if (/\btrung\b/.test(n)) return { baseState: 'raw', yield: 0.95, convertible: true, note: 'Trứng luộc/ốp hao ~5%' };
  if (/\b(dau phu|dau hu)\b/.test(n)) return { baseState: 'raw', yield: 0.90, convertible: true, note: 'Đậu phụ nấu hao ~10%' };

  if (cat === 'Rau củ') return { baseState: 'raw', yield: 0.85, convertible: true, note: '100g rau sống ≈ 85g luộc chín' };
  return { baseState: 'cooked', yield: 1.0, convertible: false, note: 'Thực phẩm ăn liền / không đổi trọng lượng' };
}

/* ========================================================================
   THƯ VIỆN BỮA ĂN RUỘT MẪU (MEAL PRESETS — CÓ THỂ THÊM/XOÁ TÙY Ý)
   ======================================================================== */

export const DEFAULT_MEAL_PRESETS = [
  {
    id: 'mp_cut_lunch',
    name: 'Trưa Siết mỡ chuẩn (Cơm + Ức gà + Bông cải)',
    tag: 'Siết mỡ',
    defaultMeal: 'lunch',
    items: [
      { foodId: 'hfi_24', name: 'Cơm trắng', grams: 150, unit: '100g' },
      { foodId: 'hfi_103', name: 'Ức gà thịt', grams: 150, unit: '100g' },
      { foodId: 'hfi_144', name: 'Súp lơ xanh (Broccoli)', grams: 150, unit: '100g' },
    ],
  },
  {
    id: 'mp_breakfast_oats',
    name: 'Sáng nhanh (Yến mạch + Whey + Chuối)',
    tag: 'Bữa sáng',
    defaultMeal: 'breakfast',
    items: [
      { foodId: 'hfi_29', name: 'Yến mạch', grams: 50, unit: '100g' },
      { foodId: 'hfi_171', name: 'Whey Protein Isolate', grams: 30, unit: '100g' },
      { foodId: 'hfi_43', name: 'Chuối', grams: 120, unit: '100g' },
    ],
  },
  {
    id: 'mp_beef_sweetpotato',
    name: 'Trước tập (Khoai lang + Thăn bò + Rau)',
    tag: 'Pre-workout',
    defaultMeal: 'lunch',
    items: [
      { foodId: 'hfi_35', name: 'Khoai lang', grams: 200, unit: '100g' },
      { foodId: 'hfi_82', name: 'Thịt thăn bò(nạc)', grams: 150, unit: '100g' },
      { foodId: 'hfi_146', name: 'Dưa chuột (Cucumber)', grams: 120, unit: '100g' },
    ],
  },
  {
    id: 'mp_salmon_dinner',
    name: 'Tối Đạm + Omega-3 (Cá hồi + Cơm lứt + Măng tây)',
    tag: 'Bữa tối',
    defaultMeal: 'dinner',
    items: [
      { foodId: 'hfi_90', name: 'Cá hồi file', grams: 150, unit: '100g' },
      { foodId: 'hfi_25', name: 'Cơm lứt', grams: 150, unit: '100g' },
      { foodId: 'hfi_148', name: 'Măng tây (Asparagus)', grams: 120, unit: '100g' },
    ],
  },
  {
    id: 'mp_snack_greek',
    name: 'Bữa phụ Giàu đạm (Sữa chua Hy Lạp + Chuối + Hạnh nhân)',
    tag: 'Bữa phụ',
    defaultMeal: 'snack',
    items: [
      { foodId: 'ext_fd_sua_chua_hy_lap', name: 'Sữa chua Hy Lạp không đường (Greek Yogurt)', grams: 150, unit: '100g' },
      { foodId: 'hfi_43', name: 'Chuối', grams: 100, unit: '100g' },
      { foodId: 'hfi_126', name: 'Hạnh nhân', grams: 15, unit: '100g' },
    ],
  },
  {
    id: 'mp_bulk_power',
    name: 'Xả cơ (250g Cơm + 180g Đùi gà + 2 Trứng luộc)',
    tag: 'Tăng cơ',
    defaultMeal: 'dinner',
    items: [
      { foodId: 'hfi_24', name: 'Cơm trắng', grams: 250, unit: '100g' },
      { foodId: 'hfi_98', name: 'Đùi gà thịt', grams: 180, unit: '100g' },
      { foodId: 'hfi_75', name: 'Trứng gà luộc', grams: 100, unit: '100g' },
    ],
  },
];

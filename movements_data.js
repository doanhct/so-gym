// movements_data.js — Hệ thống Chuyển động giải phẫu (Movement Patterns) chuẩn PT
// Định dạng thống nhất: "Tiếng Anh (Tiếng Việt)" cho 9 nhóm cơ,
// kèm sinh hướng dẫn kỹ thuật chi tiết, tìm bài tập tương đồng & 75+ bài tạ mới (nâng tổng lên 355+ bài).

export const MOVEMENT_PATTERNS = {
  // Ngực
  HORIZONTAL_ADDUCTION: 'Horizontal Adduction (Khép ngang)',
  HORIZONTAL_PUSH: 'Horizontal Push (Đẩy ngang)',
  INCLINE_PRESS: 'Incline Press / Shoulder Flexion (Đẩy dốc lên / Gập vai)',
  DECLINE_PRESS: 'Decline Press / Shoulder Adduction (Đẩy dốc xuống / Khép vai)',
  // Lưng
  VERTICAL_PULL: 'Vertical Pull / Shoulder Adduction (Kéo dọc / Khép vai)',
  HORIZONTAL_PULL: 'Horizontal Pull / Scapular Retraction (Kéo ngang / Kéo xương bả vai ra sau)',
  SHOULDER_EXTENSION: 'Shoulder Extension (Duỗi vai)',
  SCAPULAR_ELEVATION: 'Scapular Elevation (Nâng xương bả vai)',
  SPINAL_EXTENSION: 'Spinal Extension (Duỗi cột sống)',
  // Vai
  OVERHEAD_PUSH: 'Overhead Push (Đẩy qua đầu)',
  SHOULDER_FLEXION: 'Shoulder Flexion (Gập vai)',
  SHOULDER_ABDUCTION: 'Shoulder Abduction (Dạng vai)',
  HORIZONTAL_ABDUCTION: 'Horizontal Abduction (Dạng ngang)',
  EXTERNAL_ROTATION: 'External Rotation (Xoay ngoài)',
  INTERNAL_ROTATION: 'Internal Rotation (Xoay trong)',
  // Chân & Mông
  SQUAT: 'Squat / Knee-Dominant (Squat / Ưu thế gối)',
  KNEE_EXTENSION: 'Knee Extension (Duỗi gối)',
  KNEE_FLEXION: 'Knee Flexion (Gập gối)',
  HIP_HINGE: 'Hip Hinge / Hip Extension (Gập hông / Duỗi hông)',
  UNILATERAL_LUNGE: 'Unilateral Lunge / Split Squat (Chân đơn / Lunge)',
  HIP_ABDUCTION: 'Hip Abduction (Dạng hông)',
  HIP_ADDUCTION: 'Hip Adduction (Khép hông)',
  ANKLE_PLANTARFLEXION: 'Ankle Plantarflexion (Gập gan bàn chân)',
  ANKLE_DORSIFLEXION: 'Ankle Dorsiflexion (Gập mu bàn chân)',
  // Tay trước & Cẳng tay
  ELBOW_FLEXION: 'Elbow Flexion (Gập khuỷu)',
  BRACHIALIS_FLEXION: 'Neutral / Brachialis Flexion (Gập khuỷu búa / Cơ cánh tay)',
  WRIST_FLEX_EXT: 'Wrist Flexion / Extension (Gập / Duỗi cổ tay)',
  GRIP_CARRY: 'Grip / Loaded Carry (Lực nắm / Xách tạ)',
  // Tay sau
  ELBOW_EXTENSION: 'Elbow Extension (Duỗi khuỷu)',
  OVERHEAD_ELBOW_EXT: 'Overhead Elbow Extension (Duỗi khuỷu qua đầu)',
  CLOSE_GRIP_PUSH: 'Close-Grip / Dip Push (Đẩy hẹp tay / Xà kép)',
  // Bụng (Core)
  SPINAL_FLEXION: 'Spinal Flexion (Gập bụng)',
  HIP_FLEXION_CORE: 'Hip Flexion / Leg Raise (Nâng chân / Gập hông)',
  ANTI_EXTENSION: 'Anti-Extension (Chống võng lưng)',
  ANTI_ROTATION: 'Anti-Rotation (Chống xoay)',
  SPINAL_ROTATION: 'Spinal Rotation (Xoay thân)',
  ANTI_LATERAL_FLEXION: 'Anti-Lateral Flexion (Chống nghiêng thân)',
  // Linh hoạt & Phục hồi
  SHOULDER_MOBILITY: 'Shoulder Mobility (Linh hoạt khớp vai)',
  SCAPULAR_CONTROL: 'Scapular Control (Kiểm soát xương bả vai)',
  THORACIC_MOBILITY: 'Thoracic / Spinal Mobility (Linh hoạt cột sống)',
  HIP_MOBILITY: 'Hip Mobility (Linh hoạt khớp háng)',
  ANKLE_MOBILITY: 'Ankle Mobility (Linh hoạt cổ chân)',
  // Cardio
  STEADY_CARDIO: 'Steady-State Cardio (Cardio nhịp đều)',
  HIIT_CONDITIONING: 'HIIT / Conditioning (Cường độ cao / Thể lực)',
};

const M = MOVEMENT_PATTERNS;

export const MOVEMENTS_BY_MUSCLE = {
  'Ngực': [M.HORIZONTAL_PUSH, M.HORIZONTAL_ADDUCTION, M.INCLINE_PRESS, M.DECLINE_PRESS],
  'Lưng': [M.VERTICAL_PULL, M.HORIZONTAL_PULL, M.SHOULDER_EXTENSION, M.SCAPULAR_ELEVATION, M.SPINAL_EXTENSION],
  'Vai': [M.OVERHEAD_PUSH, M.SHOULDER_FLEXION, M.SHOULDER_ABDUCTION, M.HORIZONTAL_ABDUCTION, M.EXTERNAL_ROTATION, M.INTERNAL_ROTATION, M.SCAPULAR_ELEVATION],
  'Chân & Mông': [M.SQUAT, M.KNEE_EXTENSION, M.KNEE_FLEXION, M.HIP_HINGE, M.UNILATERAL_LUNGE, M.HIP_ABDUCTION, M.HIP_ADDUCTION, M.ANKLE_PLANTARFLEXION, M.ANKLE_DORSIFLEXION],
  'Tay trước': [M.ELBOW_FLEXION, M.BRACHIALIS_FLEXION, M.WRIST_FLEX_EXT, M.GRIP_CARRY],
  'Tay sau': [M.ELBOW_EXTENSION, M.OVERHEAD_ELBOW_EXT, M.CLOSE_GRIP_PUSH],
  'Bụng (Core)': [M.SPINAL_FLEXION, M.HIP_FLEXION_CORE, M.ANTI_EXTENSION, M.ANTI_ROTATION, M.SPINAL_ROTATION, M.ANTI_LATERAL_FLEXION],
  'Linh hoạt & Phục hồi': [M.SHOULDER_MOBILITY, M.EXTERNAL_ROTATION, M.INTERNAL_ROTATION, M.SCAPULAR_CONTROL, M.THORACIC_MOBILITY, M.HIP_MOBILITY, M.ANKLE_MOBILITY],
  'Cardio': [M.STEADY_CARDIO, M.HIIT_CONDITIONING],
};

const norm = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase();

/**
 * Tự động gán danh sách chuyển động giải phẫu (1 hoặc nhiều) cho bất kỳ bài tập nào.
 */
export function inferMovements(ex) {
  if (!ex) return [];
  if (Array.isArray(ex.movements) && ex.movements.length > 0) return ex.movements;

  const n = norm(ex.name);
  const m = ex.muscle || '';
  const out = [];
  const add = (mv) => { if (mv && !out.includes(mv)) out.push(mv); };

  if (m === 'Ngực') {
    if (/incline|doc len|nguc tren|low-to-high|low to high|reverse-grip|reverse grip|guillotine/.test(n)) {
      add(M.INCLINE_PRESS);
      if (/fly|pec|cable|crossover|ep/.test(n)) add(M.HORIZONTAL_ADDUCTION);
      else add(M.HORIZONTAL_PUSH);
    } else if (/decline|doc xuong|nguc duoi|dip|high-to-low|high to low/.test(n)) {
      add(M.DECLINE_PRESS);
      add(M.HORIZONTAL_ADDUCTION);
    } else if (/fly|pec deck|ep nguc|svend|pullover/.test(n)) {
      add(M.HORIZONTAL_ADDUCTION);
      if (/pullover/.test(n)) add(M.SHOULDER_EXTENSION);
    } else {
      add(M.HORIZONTAL_PUSH);
      add(M.HORIZONTAL_ADDUCTION);
    }
  } else if (m === 'Lưng') {
    if ((/pulldown|pull-up|pull up|chin-up|chin up|keo doc|keo xo|xa don/.test(n)) && !/straight-arm|straight arm|thang tay/.test(n)) {
      add(M.VERTICAL_PULL);
      if (/close|neutral|underhand|reverse|iliac|chin|hep/.test(n)) add(M.SHOULDER_EXTENSION);
    } else if (/straight-arm|straight arm|thang tay|pullover|prayer/.test(n)) {
      add(M.SHOULDER_EXTENSION);
      add(M.VERTICAL_PULL);
    } else if (/shrug|nhun vai/.test(n)) {
      add(M.SCAPULAR_ELEVATION);
      if (/kelso/.test(n)) add(M.HORIZONTAL_PULL);
    } else if (/deadlift|rack pull|back extension|hyperextension|good morning|duoi lung/.test(n)) {
      add(M.SPINAL_EXTENSION);
      add(M.HIP_HINGE);
    } else if (/y raise|y-raise/.test(n)) {
      add(M.HORIZONTAL_PULL);
      add(M.EXTERNAL_ROTATION);
    } else {
      add(M.HORIZONTAL_PULL);
      if (/lat|one-arm|single-arm|mot tay|meadows|kroc|yates|low row/.test(n)) add(M.SHOULDER_EXTENSION);
    }
  } else if (m === 'Vai') {
    if (/overhead|shoulder press|day vai|arnold|push press|z-press|behind-the-neck/.test(n)) {
      add(M.OVERHEAD_PUSH);
      add(M.SHOULDER_ABDUCTION);
      if (/arnold|front|truoc/.test(n)) add(M.SHOULDER_FLEXION);
    } else if (/front raise|nang truoc|vai truoc/.test(n)) {
      add(M.SHOULDER_FLEXION);
    } else if (/lateral|dang ngang vai|vai giua|lu raise|upright|egyptian|lean-away|lean away/.test(n)) {
      add(M.SHOULDER_ABDUCTION);
      if (/upright/.test(n)) add(M.SCAPULAR_ELEVATION);
    } else if (/external rotation|xoay ngoai|cuban/.test(n)) {
      add(M.EXTERNAL_ROTATION);
      if (/cuban/.test(n)) add(M.SHOULDER_ABDUCTION);
    } else if (/internal rotation|xoay trong/.test(n)) {
      add(M.INTERNAL_ROTATION);
    } else if (/face pull|rear delt|vai sau|reverse pec|reverse fly|pull-apart|y-raise|reverse cable/.test(n)) {
      add(M.HORIZONTAL_ABDUCTION);
      if (/face pull|y-raise/.test(n)) add(M.EXTERNAL_ROTATION);
    } else {
      add(M.SHOULDER_ABDUCTION);
    }
  } else if (m === 'Chân & Mông') {
    if (/calf|donkey calf|bap chuoi/.test(n)) {
      add(M.ANKLE_PLANTARFLEXION);
    } else if (/tibialis|ong dong/.test(n)) {
      add(M.ANKLE_DORSIFLEXION);
    } else if (/abduction|dang hong|mo hang|lateral walk|clamshell|side lying/.test(n)) {
      add(M.HIP_ABDUCTION);
    } else if (/adduction|khep dui|khep hong/.test(n)) {
      add(M.HIP_ADDUCTION);
    } else if (/leg extension|da dui|duoi goi|sissy|reverse nordic/.test(n)) {
      add(M.KNEE_EXTENSION);
    } else if (/leg curl|moc dui|gap goi|nordic|glute ham/.test(n)) {
      add(M.KNEE_FLEXION);
      if (/glute ham/.test(n)) add(M.HIP_HINGE);
    } else if (/lunge|bulgarian|split squat|step-up|step up|chan don/.test(n)) {
      add(M.UNILATERAL_LUNGE);
      add(M.KNEE_EXTENSION);
      add(M.HIP_HINGE);
    } else if (/squat|leg press|dap dui/.test(n)) {
      add(M.SQUAT);
      add(M.KNEE_EXTENSION);
      if (!/leg press|dap dui/.test(n)) add(M.HIP_HINGE);
    } else if (/hip thrust|day hong|glute bridge|kickback|da mong|donkey kick|rdl|deadlift|good morning|pull-through|b-stance|frog pump|back extension|reverse hyper/.test(n)) {
      add(M.HIP_HINGE);
      if (/kickback|donkey/.test(n)) add(M.HIP_ABDUCTION);
    } else {
      add(M.SQUAT);
    }
  } else if (m === 'Tay trước') {
    if (/wrist|co tay/.test(n)) {
      add(M.WRIST_FLEX_EXT);
    } else if (/farmer|pinch|grip|xach ta/.test(n)) {
      add(M.GRIP_CARRY);
    } else if (/hammer|bua|reverse|zottman/.test(n)) {
      add(M.BRACHIALIS_FLEXION);
      add(M.ELBOW_FLEXION);
    } else {
      add(M.ELBOW_FLEXION);
    }
  } else if (m === 'Tay sau') {
    if (/dip|xa kep|close-grip|close grip|hep tay|jm press|floor press|diamond/.test(n)) {
      add(M.CLOSE_GRIP_PUSH);
      add(M.ELBOW_EXTENSION);
    } else if (/overhead|qua dau|katana|skull|incline/.test(n)) {
      add(M.OVERHEAD_ELBOW_EXT);
      add(M.ELBOW_EXTENSION);
    } else {
      add(M.ELBOW_EXTENSION);
    }
  } else if (m === 'Bụng (Core)') {
    if (/wood chop|xoay|russian|bicycle|landmine|wiper|around-the-world/.test(n)) {
      add(M.SPINAL_ROTATION);
    } else if (/pallof|chong xoay/.test(n)) {
      add(M.ANTI_ROTATION);
    } else if (/side plank|suitcase|copenhagen|side bend|nghieng/.test(n)) {
      add(M.ANTI_LATERAL_FLEXION);
    } else if (/plank|ab wheel|dead bug|bird dog|hollow|vacuum/.test(n)) {
      add(M.ANTI_EXTENSION);
    } else if (/leg raise|nang chan|knee raise|garhammer|toes-to-bar|toes to bar|v-up|mountain/.test(n)) {
      add(M.HIP_FLEXION_CORE);
      add(M.SPINAL_FLEXION);
    } else {
      add(M.SPINAL_FLEXION);
    }
  } else if (m === 'Linh hoạt & Phục hồi') {
    if (/sleeper/.test(n)) add(M.INTERNAL_ROTATION);
    if (/external|facefull|mini band/.test(n)) add(M.EXTERNAL_ROTATION);
    if (/shoulder|pass-through|dislocate|wall slide|landmine|dead hang|sleeper/.test(n)) add(M.SHOULDER_MOBILITY);
    if (/scap/.test(n)) add(M.SCAPULAR_CONTROL);
    if (/open book|cat-cow|thoracic|lying lg|b-stance/.test(n)) add(M.THORACIC_MOBILITY);
    if (/90\/90|couch|sumo|frog|pigeon|world/.test(n)) add(M.HIP_MOBILITY);
    if (/ankle|calf|deep squat/.test(n)) add(M.ANKLE_MOBILITY);
    if (!out.length) add(M.SHOULDER_MOBILITY);
  } else if (m === 'Cardio') {
    if (/assault|air bike|sled|battle|kettlebell|box jump|jump rope|ski/.test(n)) add(M.HIIT_CONDITIONING);
    else add(M.STEADY_CARDIO);
  }

  return out.length ? out : [M.HORIZONTAL_PUSH];
}

export function enrichExercise(ex) {
  if (!ex) return ex;
  const movements = inferMovements(ex);
  return { ...ex, movements };
}

/**
 * Sinh thông tin hướng dẫn kỹ thuật ngắn gọn, chuẩn PT theo đúng bài tập, dụng cụ và chuyển động.
 */
export function getExerciseGuide(ex) {
  const e = enrichExercise(ex);
  const n = norm(e.name);
  const mvs = e.movements;
  const primary = e.muscle || 'Toàn thân';

  // Thiết bị
  let equip = 'Tạ tự do / Tự trọng';
  if (/smith/.test(n)) equip = 'Máy Smith (Quỹ đạo cố định)';
  else if (/cable|pulldown|pushdown|push down|face pull|pallof/.test(n)) equip = 'Máy cáp (Cable)';
  else if (/machine|pec deck|leg press|leg extension|leg curl|hack squat|pendulum|belt squat|v-squat|assisted|nautilus/.test(n)) equip = 'Máy tập (Machine)';
  else if (/barbell|bb |ez-bar|ez bar|skull crusher|trap bar|ssb|zercher|pendlay|yates|spoto/.test(n)) equip = 'Thanh đòn (Barbell / EZ)';
  else if (/dumbbell|db |arnold|hammer|concentration|kroc|tate|lu raise|goblet/.test(n)) equip = 'Tạ đơn (Dumbbell)';
  else if (/kettlebell/.test(n)) equip = 'Tạ ấm (Kettlebell)';
  else if (/landmine|meadows/.test(n)) equip = 'Thanh đòn Landmine';
  else if (/band/.test(n)) equip = 'Dây kháng lực (Band)';

  // Nhóm cơ phụ
  let secondary = 'Cơ ổn định thân (Core)';
  if (primary === 'Ngực') secondary = 'Vai trước, Tay sau';
  else if (primary === 'Lưng') secondary = 'Tay trước, Vai sau, Cẳng tay';
  else if (primary === 'Vai') secondary = 'Cầu vai (Traps), Tay sau';
  else if (primary === 'Chân & Mông') secondary = /calf|tibialis/.test(n) ? 'Cổ chân, Bàn chân' : 'Core, Lưng dưới';
  else if (primary === 'Tay trước') secondary = 'Cẳng tay, Vai trước';
  else if (primary === 'Tay sau') secondary = 'Vai trước, Ngực dưới (nếu là bài đẩy)';
  else if (primary === 'Bụng (Core)') secondary = 'Cơ gập hông, Lưng dưới';

  // Hướng dẫn setup / quỹ đạo / lưu ý theo chuyển động chính
  let setup = 'Giữ cột sống trung lập, siết nhẹ bụng (bracing) và đặt chân vững trên sàn trước khi phát lực.';
  let execution = 'Hạ tạ có kiểm soát 2–3 giây để kéo giãn cơ tối đa, đẩy/kéo dứt khoát và siết 0.5–1 giây ở điểm co cơ.';
  let cue = 'Ưu tiên biên độ đầy đủ (Full ROM) và kiểm soát tạ — không dùng quán tính giật lưng.';

  if (mvs.includes(M.HORIZONTAL_PUSH) || mvs.includes(M.INCLINE_PRESS) || mvs.includes(M.DECLINE_PRESS)) {
    setup = /smith/.test(n)
      ? 'Đặt ghế sao cho thanh Smith hạ xuống đúng giữa ngực (hoặc ngực trên nếu ghế dốc 30°); ép nhẹ xương bả vai và ưỡn ngực.'
      : 'Khép nhẹ xương bả vai vào ghế, đặt bàn chân bám chắc sàn, góc khuỷu tay mở 45–60° (không bành ngang 90°).';
    execution = 'Hạ tạ chậm 2–3 giây sát ngực/điểm căng sâu nhất, dừng nhẹ 0.5–1 giây rồi đẩy lên theo vòng cung tự nhiên.';
    cue = 'Giữ cổ tay thẳng hàng cẳng tay, không nhấc mông khỏi ghế và không nảy tạ trên ngực.';
  } else if (mvs.includes(M.HORIZONTAL_ADDUCTION)) {
    setup = 'Ưỡn ngực, hạ vai xuống xa tai, khuỷu tay hơi gập cố định khoảng 15–20° xuyên suốt động tác.';
    execution = 'Mở tay chậm đến khi cảm thấy cơ ngực căng sâu, sau đó ép 2 cánh tay khép về phía trước ngực (tập trung đẩy khuỷu tay vào nhau).';
    cue = 'Không gập/duỗi khuỷu tay như động tác đẩy; siết rõ cơ ngực 1 giây ở vị trí khép.';
  } else if (mvs.includes(M.VERTICAL_PULL)) {
    setup = 'Ngồi cố định đùi dưới đệm (hoặc treo người ổn định trên xà), hạ vai xuống (depress scapula) trước khi kéo.';
    execution = 'Kéo khuỷu tay đi thẳng xuống về phía hông/ngực trên, giữ ngực hơi mở rồi thả tay giãn hết xô có kiểm soát.';
    cue = 'Nghĩ đến việc kéo bằng khuỷu tay thay vì bắp tay; không ngả lưng quá sâu thành bài kéo ngang.';
  } else if (mvs.includes(M.HORIZONTAL_PULL)) {
    setup = 'Giữ thân trên cố định, lưng thẳng tự nhiên, kéo nhẹ vai về phía sau và xuống dưới.';
    execution = 'Kéo tay cầm về vùng bụng dưới (ưu tiên xô) hoặc ngang ngực (ưu tiên lưng trên/cơ trám), siết chặt 2 xương bả vai 1 giây.';
    cue = 'Kiểm soát pha thả ra để xương bả vai mở rộng hết cỡ, tránh giật thân lấy đà.';
  } else if (mvs.includes(M.OVERHEAD_PUSH)) {
    setup = 'Siết bụng và mông để không bị võng lưng dưới; cẳng tay thẳng đứng dưới thanh đòn/tạ đơn, khuỷu tay hơi chếch về trước ~30°.';
    execution = 'Đẩy thẳng lên qua đỉnh đầu (đưa đầu hơi tiến nhẹ qua dưới thanh ở đỉnh), hạ chậm ngang cằm/vai trên.';
    cue = 'Không ưỡn thắt lưng khi đẩy rep nặng; giữ cổ tay thẳng.';
  } else if (mvs.includes(M.SHOULDER_ABDUCTION)) {
    setup = 'Đứng hơi đổ người về trước 10°, hạ cầu vai xuống, cánh tay hơi chếch về mặt phẳng xương bả vai (~30° trước thân).';
    execution = 'Nâng cánh tay sang ngang bằng khuỷu tay lên ngang vai (không nhún cầu vai), hạ chậm 2–3 giây không thả rơi.';
    cue = 'Chọn mức tạ vừa đủ kiểm soát sạch 12–15 rep, tránh vung lưng hoặc nâng cao hơn vai quá nhiều.';
  } else if (mvs.includes(M.HORIZONTAL_ABDUCTION)) {
    setup = 'Khóa thân trên vững, kéo nhẹ vai xuống xa tai, đặt góc cánh tay ngang hoặc thấp hơn vai một chút.';
    execution = 'Kéo/mở cánh tay ra sau theo phương ngang bằng cơ vai sau, giữ cẳng tay vuông góc và siết nhẹ 1 giây.';
    cue = 'Tránh ép quá mạnh xương bả vai nếu muốn cô lập tối đa vai sau (rear delt).';
  } else if (mvs.includes(M.SQUAT)) {
    setup = /smith/.test(n)
      ? 'Đặt chân hơi tiến về phía trước thanh Smith (15–25cm) để thân trên thẳng và vào sâu đùi trước/mông, mở mũi chân nhẹ.'
      : 'Đặt thanh đòn chắc trên vai/lưng trên, hít sâu nén hơi vào bụng (brace), chân rộng bằng hoặc hơn vai nhẹ.';
    execution = 'Hạ hông và đẩy gối đi theo hướng mũi chân xuống tối thiểu ngang song song sàn, sau đó đạp mạnh cả bàn chân đứng lên.';
    cue = 'Giữ trọng tâm giữa bàn chân, không để gối chụm vào trong và không gù lưng dưới ở đáy.';
  } else if (mvs.includes(M.HIP_HINGE)) {
    setup = 'Đứng chân rộng bằng hông, giữ lưng thẳng tuyệt đối, đầu gối hơi chùng nhẹ (15°) và khóa góc gối cố định (với RDL/Good Morning).';
    execution = /hip thrust|bridge/.test(n)
      ? 'Tựa lưng trên chắc lên ghế, đẩy hông thẳng lên cao bằng gót chân, siết mạnh mông 1 giây ở đỉnh (cằm hơi thu).'
      : 'Đẩy hông thẳng ra phía sau (bản lề hông) đến khi đùi sau căng hết cỡ, sau đó siết mông đẩy hông về trước đứng thẳng.';
    cue = 'Giữ thanh tạ sát dọc ống chân/đùi; dừng ngay biên độ khi hông không còn lùi thêm được để tránh gù lưng.';
  } else if (mvs.includes(M.UNILATERAL_LUNGE)) {
    setup = 'Bước chân vững trên 2 đường ray song song (không đứng trên 1 đường thẳng dễ mất thăng bằng), giữ hông cân bằng.';
    execution = 'Hạ gối sau thẳng xuống gần chạm sàn có kiểm soát (2–3 giây), sau đó đạp mạnh chân trước đứng lên.';
    cue = 'Đổ người nhẹ về trước để ưu tiên mông, giữ thân thẳng hơn để ưu tiên đùi trước; luôn bắt đầu bằng chân yếu hơn.';
  } else if (mvs.includes(M.KNEE_EXTENSION) || mvs.includes(M.KNEE_FLEXION)) {
    setup = 'Chỉnh trục xoay máy khớp đúng tâm đầu gối, đệm chân đặt ngay trên cổ chân và khóa chắc lưng/đùi vào ghế.';
    execution = 'Thực hiện hết biên độ, giữ siết đỉnh 1 giây rồi thả chậm 2–3 giây không để tạ đập vào nhau.';
    cue = 'Giữ hông bám chặt ghế (không nhấc mông khi tập Leg Curl hoặc Leg Extension).';
  } else if (mvs.includes(M.ELBOW_FLEXION) || mvs.includes(M.BRACHIALIS_FLEXION)) {
    setup = 'Cố định cánh tay trên sát sườn (hoặc tựa chặt lên đệm Preacher/ghế dốc), vai thả lỏng không rút lên.';
    execution = 'Gập khuỷu đưa tạ lên siết chặt bắp tay trước, sau đó hạ chậm 3 giây tới khi gần duỗi hết khuỷu.';
    cue = 'Không đánh lưng hoặc đưa khuỷu tay vung quá mạnh ra trước ở pha lên.';
  } else if (mvs.includes(M.ELBOW_EXTENSION) || mvs.includes(M.OVERHEAD_ELBOW_EXT) || mvs.includes(M.CLOSE_GRIP_PUSH)) {
    setup = 'Khóa cố định cánh tay trên (sát thân khi pushdown, hoặc dọc mang tai khi overhead), giữ vai ổn định.';
    execution = 'Chỉ xoay quanh khớp khuỷu: giãn hết cơ tay sau ở pha xuống rồi duỗi thẳng siết 1 giây ở điểm cuối.';
    cue = 'Không để khuỷu tay bành rộng ra hai bên; ưu tiên cảm nhận độ giãn sâu của đầu dài tay sau.';
  } else if (mvs.includes(M.ANKLE_PLANTARFLEXION)) {
    setup = 'Đặt phần ức bàn chân lên bục, giữ gối thẳng (ưu tiên cơ bụng chân) hoặc gối gập 90° (ưu tiên cơ dép).';
    execution = 'Hạ gót sâu hết cỡ và dừng 1–2 giây ở đáy (triệt tiêu lực nảy gân Achilles), rồi nhón cao nhất có thể và siết 1 giây.';
    cue = 'Tuyệt đối không nhún nhanh theo quán tính — điểm dừng đáy 1 giây quyết định 70% hiệu quả bài bắp chân.';
  } else if (primary === 'Bụng (Core)') {
    setup = 'Cuộn nhẹ xương chậu (posterior pelvic tilt) để dán lưng dưới ổn định, siết core như chuẩn bị đỡ cú đấm.';
    execution = 'Thở ra mạnh khi gập/co bụng (hoặc giữ nhịp thở đều chậm với các bài chống võng/chống xoay), không kéo cổ bằng tay.';
    cue = 'Cảm nhận sự co ngắn khoảng cách giữa xương sườn và xương chậu thay vì chỉ gập hông.';
  }

  return { equip, primary, secondary, movements: mvs, setup, execution, cue };
}

/**
 * Tìm danh sách bài tập tương đồng theo mức độ trùng khớp chuyển động (và cùng nhóm cơ).
 */
export function findSimilarExercises(targetEx, allExercises, { limit = 18 } = {}) {
  if (!targetEx || !Array.isArray(allExercises)) return [];
  const t = enrichExercise(targetEx);
  const tSet = new Set(t.movements);

  const scored = [];
  for (const raw of allExercises) {
    if (!raw || raw.id === t.id) continue;
    const c = enrichExercise(raw);
    const shared = c.movements.filter((mv) => tSet.has(mv));
    if (!shared.length) continue;
    const sameMuscle = c.muscle === t.muscle ? 1 : 0;
    const score = shared.length * 100 + sameMuscle * 45 - Math.abs(c.movements.length - t.movements.length) * 5;
    scored.push({ exercise: c, shared, sharedCount: shared.length, sameMuscle: Boolean(sameMuscle), score });
  }

  scored.sort((a, b) => b.score - a.score || a.exercise.name.localeCompare(b.exercise.name, 'vi'));
  return scored.slice(0, limit);
}

/* ========================================================================
   MỞ RỘNG THÊM 75+ BÀI TẬP TẠ CHẤT LƯỢNG (NÂNG TỔNG THƯ VIỆN LÊN 355+ BÀI)
   ======================================================================== */

const EX25 = (id, name, muscle, group, rest, movements, beginner = false) => ({
  id: `ex_v25_${id}`,
  name,
  muscle,
  group,
  rest,
  beginner,
  movements,
});

export const EXTRA_EXERCISES_V25 = [
  // ================= NGỰC (10 bài mới) =================
  EX25('weighted_pushup', 'Weighted Push-up (Chống đẩy đeo tạ)', 'Ngực', 'Chest', 90, [M.HORIZONTAL_PUSH, M.HORIZONTAL_ADDUCTION]),
  EX25('low_incline_db_press', 'Low-Incline Dumbbell Press (Ghế dốc 15°)', 'Ngực', 'Chest', 120, [M.INCLINE_PRESS, M.HORIZONTAL_PUSH]),
  EX25('spoto_press', 'Barbell Spoto Press (Dừng trên ngực 2cm)', 'Ngực', 'Chest', 150, [M.HORIZONTAL_PUSH, M.HORIZONTAL_ADDUCTION]),
  EX25('bb_floor_press', 'Barbell Floor Press', 'Ngực', 'Chest', 120, [M.HORIZONTAL_PUSH, M.CLOSE_GRIP_PUSH]),
  EX25('db_floor_press', 'Dumbbell Floor Press', 'Ngực', 'Chest', 90, [M.HORIZONTAL_PUSH, M.HORIZONTAL_ADDUCTION]),
  EX25('flat_cable_press', 'Seated / Standing Cable Chest Press', 'Ngực', 'Chest', 90, [M.HORIZONTAL_PUSH, M.HORIZONTAL_ADDUCTION]),
  EX25('incline_cable_press', 'Incline Cable Chest Press', 'Ngực', 'Chest', 90, [M.INCLINE_PRESS, M.HORIZONTAL_PUSH]),
  EX25('decline_cable_fly', 'Decline Bench Cable Fly', 'Ngực', 'Chest', 60, [M.DECLINE_PRESS, M.HORIZONTAL_ADDUCTION]),
  EX25('single_arm_pec_deck', 'Single-Arm Pec Deck Machine Fly', 'Ngực', 'Chest', 60, [M.HORIZONTAL_ADDUCTION]),
  EX25('kb_floor_press', 'Kettlebell Floor Press', 'Ngực', 'Chest', 90, [M.HORIZONTAL_PUSH]),

  // ================= LƯNG (12 bài mới) =================
  EX25('pendlay_row', 'Barbell Pendlay Row (Tạ chạm sàn mỗi rep)', 'Lưng', 'Back', 150, [M.HORIZONTAL_PULL, M.SPINAL_EXTENSION]),
  EX25('yates_row', 'Barbell Yates Row (Cầm ngửa tay)', 'Lưng', 'Back', 120, [M.HORIZONTAL_PULL, M.SHOULDER_EXTENSION]),
  EX25('db_chest_supported_row', 'Incline Bench Dumbbell Chest-Supported Row', 'Lưng', 'Back', 90, [M.HORIZONTAL_PULL]),
  EX25('machine_high_row', 'Plate-Loaded High Row (Hammer Strength)', 'Lưng', 'Back', 120, [M.VERTICAL_PULL, M.HORIZONTAL_PULL]),
  EX25('machine_low_row', 'Plate-Loaded Low Row (Hammer Strength)', 'Lưng', 'Back', 120, [M.HORIZONTAL_PULL, M.SHOULDER_EXTENSION]),
  EX25('single_arm_cable_row', 'Single-Arm Seated Cable Row (Lat focus)', 'Lưng', 'Back', 90, [M.HORIZONTAL_PULL, M.SHOULDER_EXTENSION]),
  EX25('lat_prayer', 'Kneeling Rope Lat Prayer (Cable Pullover)', 'Lưng', 'Back', 60, [M.SHOULDER_EXTENSION, M.VERTICAL_PULL]),
  EX25('weighted_chin_up', 'Weighted Chin-up (Xà đơn ngửa tay đeo tạ)', 'Lưng', 'Back', 150, [M.VERTICAL_PULL, M.SHOULDER_EXTENSION]),
  EX25('snatch_grip_deadlift', 'Snatch-Grip Deadlift (Kéo rộng tay)', 'Lưng', 'Back', 180, [M.SPINAL_EXTENSION, M.HIP_HINGE]),
  EX25('deficit_deadlift', 'Deficit Deadlift (Đứng bục)', 'Lưng', 'Back', 180, [M.SPINAL_EXTENSION, M.HIP_HINGE]),
  EX25('weighted_inverted_row', 'Weighted Inverted Row', 'Lưng', 'Back', 90, [M.HORIZONTAL_PULL]),
  EX25('trap_bar_shrug', 'Trap Bar (Hex Bar) Shrug', 'Lưng', 'Back', 90, [M.SCAPULAR_ELEVATION]),

  // ================= VAI (11 bài mới) =================
  EX25('seated_bb_ohp', 'Seated Barbell Overhead Press', 'Vai', 'Shoulder', 150, [M.OVERHEAD_PUSH, M.SHOULDER_ABDUCTION]),
  EX25('z_press', 'Seated Barbell / DB Z-Press (Ngồi sàn)', 'Vai', 'Shoulder', 120, [M.OVERHEAD_PUSH, M.SHOULDER_ABDUCTION]),
  EX25('single_arm_db_ohp', 'Single-Arm Standing DB Overhead Press', 'Vai', 'Shoulder', 90, [M.OVERHEAD_PUSH, M.SHOULDER_ABDUCTION]),
  EX25('kb_ohp', 'Kettlebell Overhead Press', 'Vai', 'Shoulder', 90, [M.OVERHEAD_PUSH, M.SHOULDER_FLEXION]),
  EX25('cable_upright_row', 'Cable Upright Row (Dây thừng / Thanh thẳng)', 'Vai', 'Shoulder', 60, [M.SHOULDER_ABDUCTION, M.SCAPULAR_ELEVATION]),
  EX25('db_upright_row', 'Dumbbell Upright Row', 'Vai', 'Shoulder', 60, [M.SHOULDER_ABDUCTION, M.SCAPULAR_ELEVATION]),
  EX25('lying_incline_lateral', 'Incline Side-Lying DB Lateral Raise', 'Vai', 'Shoulder', 60, [M.SHOULDER_ABDUCTION]),
  EX25('reverse_cable_cross', 'Reverse Cable Crossover (Vai sau)', 'Vai', 'Shoulder', 60, [M.HORIZONTAL_ABDUCTION]),
  EX25('cable_ext_rotation', 'Standing Cable External Rotation (Xoay ngoài vai)', 'Vai', 'Shoulder', 45, [M.EXTERNAL_ROTATION], true),
  EX25('cable_int_rotation', 'Standing Cable Internal Rotation (Xoay trong vai)', 'Vai', 'Shoulder', 45, [M.INTERNAL_ROTATION], true),
  EX25('db_cuban_press', 'Dumbbell Cuban Press (Xoay ngoài + Đẩy)', 'Vai', 'Shoulder', 60, [M.EXTERNAL_ROTATION, M.OVERHEAD_PUSH]),

  // ================= CHÂN & MÔNG (20 bài mới) =================
  EX25('pause_squat', 'Barbell Pause Back Squat (Dừng đáy 2s)', 'Chân & Mông', 'Legs', 180, [M.SQUAT, M.KNEE_EXTENSION, M.HIP_HINGE]),
  EX25('box_squat', 'Barbell Box Squat', 'Chân & Mông', 'Legs', 150, [M.SQUAT, M.HIP_HINGE]),
  EX25('zercher_squat', 'Barbell Zercher Squat', 'Chân & Mông', 'Legs', 150, [M.SQUAT, M.KNEE_EXTENSION]),
  EX25('ssb_squat', 'Safety Bar Squat (SSB)', 'Chân & Mông', 'Legs', 180, [M.SQUAT, M.KNEE_EXTENSION, M.HIP_HINGE]),
  EX25('kb_goblet_squat', 'Kettlebell Goblet Squat (Kê gót)', 'Chân & Mông', 'Legs', 90, [M.SQUAT, M.KNEE_EXTENSION], true),
  EX25('kb_sumo_squat', 'Kettlebell / DB Sumo Squat', 'Chân & Mông', 'Legs', 90, [M.SQUAT, M.HIP_ADDUCTION]),
  EX25('db_rdl', 'Dumbbell Romanian Deadlift (DB RDL)', 'Chân & Mông', 'Legs', 120, [M.HIP_HINGE]),
  EX25('sl_db_rdl', 'Single-Leg Dumbbell RDL (Bám tay hỗ trợ)', 'Chân & Mông', 'Legs', 90, [M.HIP_HINGE, M.UNILATERAL_LUNGE]),
  EX25('bb_walking_lunge', 'Barbell Walking Lunge', 'Chân & Mông', 'Legs', 150, [M.UNILATERAL_LUNGE, M.KNEE_EXTENSION, M.HIP_HINGE]),
  EX25('db_split_squat', 'Dumbbell Split Squat (Chân trước kê bục)', 'Chân & Mông', 'Legs', 90, [M.UNILATERAL_LUNGE, M.KNEE_EXTENSION]),
  EX25('deficit_rev_lunge', 'Deficit Reverse Lunge (Đứng bục cao)', 'Chân & Mông', 'Legs', 120, [M.UNILATERAL_LUNGE, M.HIP_HINGE]),
  EX25('bb_step_up', 'Barbell / DB High Box Step-up', 'Chân & Mông', 'Legs', 120, [M.UNILATERAL_LUNGE, M.HIP_HINGE]),
  EX25('sl_hip_thrust', 'Single-Leg Hip Thrust (Tạ đơn / Máy)', 'Chân & Mông', 'Legs', 90, [M.HIP_HINGE]),
  EX25('bstance_hip_thrust', 'B-Stance Barbell / Smith Hip Thrust', 'Chân & Mông', 'Legs', 120, [M.HIP_HINGE]),
  EX25('glute_back_ext', '45° Glute-Focused Back Extension (Gù lưng trên)', 'Chân & Mông', 'Legs', 90, [M.HIP_HINGE]),
  EX25('weighted_frog_pump', 'Weighted Frog Pump (Tạ đơn / Đòn)', 'Chân & Mông', 'Legs', 60, [M.HIP_HINGE, M.HIP_ABDUCTION]),
  EX25('reverse_hyper', 'Reverse Hyperextension Machine', 'Chân & Mông', 'Legs', 90, [M.HIP_HINGE, M.SPINAL_EXTENSION]),
  EX25('sl_leg_ext', 'Single-Leg Extension Machine', 'Chân & Mông', 'Legs', 60, [M.KNEE_EXTENSION]),
  EX25('sl_leg_curl', 'Single-Leg Seated / Lying Leg Curl', 'Chân & Mông', 'Legs', 60, [M.KNEE_FLEXION]),
  EX25('smith_sl_calf', 'Smith Machine Single-Leg Calf Raise', 'Chân & Mông', 'Legs', 60, [M.ANKLE_PLANTARFLEXION]),

  // ================= TAY TRƯỚC & CẲNG TAY (8 bài mới) =================
  EX25('alt_db_curl', 'Standing Alternating Dumbbell Curl', 'Tay trước', 'Biceps', 60, [M.ELBOW_FLEXION]),
  EX25('seated_db_curl', 'Seated Dumbbell Bicep Curl', 'Tay trước', 'Biceps', 60, [M.ELBOW_FLEXION]),
  EX25('cable_preacher_curl', 'Cable Preacher Curl (1 tay / 2 tay)', 'Tay trước', 'Biceps', 60, [M.ELBOW_FLEXION]),
  EX25('machine_bicep_curl', 'Machine Bicep Curl', 'Tay trước', 'Biceps', 60, [M.ELBOW_FLEXION]),
  EX25('ez_reverse_curl', 'EZ-Bar Reverse-Grip Curl (Cẳng tay & Cơ cánh tay)', 'Tay trước', 'Biceps', 60, [M.BRACHIALIS_FLEXION, M.ELBOW_FLEXION]),
  EX25('behind_back_wrist', 'Behind-the-Back Barbell Wrist Curl', 'Tay trước', 'Biceps', 45, [M.WRIST_FLEX_EXT]),
  EX25('plate_pinch', 'Weight Plate Pinch Hold (Cầm đĩa tạ rèn lực nắm)', 'Tay trước', 'Biceps', 45, [M.GRIP_CARRY]),
  EX25('kb_bottoms_up_carry', 'Kettlebell Bottoms-Up Carry (Cổ tay & Vai)', 'Tay trước', 'Biceps', 60, [M.GRIP_CARRY, M.SHOULDER_MOBILITY]),

  // ================= TAY SAU (8 bài mới) =================
  EX25('weighted_tricep_dip', 'Weighted Tricep Dip (Thân thẳng đeo tạ)', 'Tay sau', 'Triceps', 120, [M.CLOSE_GRIP_PUSH, M.ELBOW_EXTENSION]),
  EX25('db_skull_crusher', 'Dumbbell Lying Tricep Extension (DB Skull Crusher)', 'Tay sau', 'Triceps', 60, [M.OVERHEAD_ELBOW_EXT, M.ELBOW_EXTENSION]),
  EX25('incline_ez_skull', 'Incline EZ-Bar Skull Crusher', 'Tay sau', 'Triceps', 90, [M.OVERHEAD_ELBOW_EXT, M.ELBOW_EXTENSION]),
  EX25('sl_cable_oh_ext', 'Single-Arm Cable Overhead Tricep Extension', 'Tay sau', 'Triceps', 60, [M.OVERHEAD_ELBOW_EXT, M.ELBOW_EXTENSION]),
  EX25('rev_grip_pushdown', 'Reverse-Grip Cable Tricep Pushdown', 'Tay sau', 'Triceps', 60, [M.ELBOW_EXTENSION]),
  EX25('machine_tricep_ext', 'Machine Tricep Extension', 'Tay sau', 'Triceps', 60, [M.ELBOW_EXTENSION]),
  EX25('db_tricep_kickback', 'Dumbbell / Bench Tricep Kickback', 'Tay sau', 'Triceps', 60, [M.ELBOW_EXTENSION]),
  EX25('smith_floor_press', 'Smith Machine Close-Grip Floor Press', 'Tay sau', 'Triceps', 120, [M.CLOSE_GRIP_PUSH, M.ELBOW_EXTENSION]),

  // ================= BỤNG (CORE) (6 bài mới) =================
  EX25('weighted_plank', 'Weighted Plank (Đặt đĩa tạ lưng)', 'Bụng (Core)', 'ABS', 60, [M.ANTI_EXTENSION]),
  EX25('weighted_decline_situp', 'Weighted Decline Bench Sit-up', 'Bụng (Core)', 'ABS', 60, [M.SPINAL_FLEXION, M.HIP_FLEXION_CORE]),
  EX25('db_side_bend', 'Dumbbell / Cable Side Bend (Liên sườn)', 'Bụng (Core)', 'ABS', 60, [M.ANTI_LATERAL_FLEXION]),
  EX25('cable_woodchop_low_high', 'Cable Low-to-High Wood Chop', 'Bụng (Core)', 'ABS', 60, [M.SPINAL_ROTATION]),
  EX25('hanging_wiper', 'Hanging Windshield Wiper', 'Bụng (Core)', 'ABS', 90, [M.SPINAL_ROTATION, M.HIP_FLEXION_CORE]),
  EX25('kb_around_world', 'Kettlebell Around-the-World (Core ổn định)', 'Bụng (Core)', 'ABS', 60, [M.ANTI_ROTATION, M.ANTI_LATERAL_FLEXION]),
];

// Exercise content and movement. `a` and `b` are the two end poses of a rep
// (see figure3d.js for the pose format), `mid` an optional halfway pose; `lift` says which way is the effort.
// Muscles: `main` is highlighted red, `helps` orange.

export const MUSCLE_NAMES = {
  chest: 'อก', frontDelt: 'ไหล่หน้า', sideDelt: 'ไหล่ข้าง', rearDelt: 'ไหล่หลัง', biceps: 'หน้าแขน', triceps: 'หลังแขน',
  forearm: 'ปลายแขน', traps: 'บ่า', midBack: 'หลังกลาง', lats: 'ปีกหลัง', lowerBack: 'หลังล่าง', abs: 'หน้าท้อง',
  obliques: 'ข้างลำตัว', glutes: 'ก้น', quads: 'หน้าขา', hamstrings: 'หลังขา', calves: 'น่อง', adductors: 'ขาด้านใน', shin: 'หน้าแข้ง'
};
export const PARTS = [
  { id: 'chest', name: 'อก' }, { id: 'back', name: 'หลัง' }, { id: 'shoulders', name: 'ไหล่' }, { id: 'arms', name: 'แขน' },
  { id: 'core', name: 'หน้าท้อง' }, { id: 'legs', name: 'ขา' }, { id: 'glutes', name: 'ก้น' }
];
// Where tapping a muscle leads.
export const MUSCLE_PART = {
  chest: 'chest', frontDelt: 'shoulders', sideDelt: 'shoulders', rearDelt: 'shoulders', biceps: 'arms', triceps: 'arms', forearm: 'arms',
  traps: 'back', midBack: 'back', lats: 'back', lowerBack: 'back', abs: 'core', obliques: 'core', glutes: 'glutes',
  quads: 'legs', hamstrings: 'legs', calves: 'legs', adductors: 'legs', shin: 'legs'
};

const sin = d => Math.sin(d * Math.PI / 180), cos = d => Math.cos(d * Math.PI / 180);
// Straight body propped on the toes, `slope` degrees above the floor.
function plank(slope, arm) {
  const foot = 72, ball = [.09, .022, -.76], pitch = 90 - slope;
  const ankle = [ball[1] + .061 * cos(foot) + .092 * sin(foot), ball[2] + .061 * sin(foot) - .092 * cos(foot)];
  const y = .843 * cos(pitch) + .027 * sin(pitch), z = .843 * sin(pitch) - .027 * cos(pitch);
  return { pelvis: [0, ankle[0] + y - .93, ankle[1] + z - .02], pitch, neck: -8, arm, leg: { ball, pitch: foot, yaw: 0, pole: [0, -1, .2] } };
}
const feet = (x, yaw = 10, z = .085, more) => ({ ball: [x, .022, z], pitch: 0, yaw, pole: [sin(yaw), 0, cos(yaw)], ...more });
const hang = { up: [.17, -.98, .02], fore: [.08, -.99, .12], palm: [-1, 0, 0], pole: [.3, 0, -1] };
const bench = { type: 'box', at: [0, .39, -.33], size: [.30, .06, 1.12], legs: true };
const lying = { pelvis: [0, -.405, -.02], pitch: -90, neck: 6, leg: feet(.25, 12, .47) };
const hinge = { pelvis: [0, -.085, -.2], pitch: 58, neck: -22, leg: feet(.14) };
const supine = { pelvis: [0, -.815, -.02], pitch: -90 };
const tall = { leg: feet(.12) };
const barHands = { hang: 1, grip: [.245, .845, .135], palm: [0, 0, -1], pole: [.6, 0, -1] };

export const EXERCISES = [
  // ------------------------------------------------------------------ chest
  { id: 'push-up', part: 'chest', name: 'วิดพื้น', en: 'Push-up', gear: 'น้ำหนักตัว', dose: '3 เซต × 8–15 ครั้ง',
    main: ['chest'], helps: ['triceps', 'frontDelt', 'abs'], view: 62, lift: 'ba',
    steps: ['วางมือกว้างกว่าไหล่เล็กน้อย ลำตัวตรงตั้งแต่หัวถึงส้นเท้า', 'หย่อนตัวลงจนอกเกือบแตะพื้น ศอกเฉียงจากลำตัวราว 45°', 'ดันพื้นขึ้นจนแขนเกือบสุด เกร็งท้องไว้ตลอด'],
    avoid: ['สะโพกตกหรือยกโด่ง', 'กางศอกตั้งฉากกับลำตัว'],
    a: plank(12.4, { wrist: [.27, .035, .45], hd: [0, 0, 1], palm: [0, -1, 0], pole: [.7, .3, -.7] }),
    b: plank(4, { wrist: [.27, .035, .45], hd: [0, 0, 1], palm: [0, -1, 0], pole: [.7, .3, -.7] }), hands: 'open', props: [{ type: 'mat', at: [0, 0, -.12], size: [.7, 1.9] }] },
  { id: 'bench-press', part: 'chest', name: 'เบนช์เพรส', en: 'Barbell bench press', gear: 'บาร์เบล + ม้านอน', dose: '3–4 เซต × 6–10 ครั้ง',
    main: ['chest'], helps: ['triceps', 'frontDelt'], view: 58, tilt: 16, lift: 'ba',
    steps: ['นอนราบ เท้าเต็มพื้น บีบสะบักเข้าหากัน จับบาร์กว้างกว่าไหล่', 'ลดบาร์ลงช้าๆ มาที่อกส่วนล่าง ข้อมือตรงเหนือศอก', 'ดันบาร์ขึ้นจนเหนือไหล่ โดยไม่ยกก้นจากม้านอน'],
    avoid: ['กระแทกบาร์กับอก', 'เล่นหนักโดยไม่มีคนช่วยหรือที่กั้น'],
    a: { ...lying, arm: { grip: [.30, .965, -.38], palm: [0, 0, 1], pole: [.8, -.5, .4] } },
    b: { ...lying, arm: { grip: [.30, .70, -.31], palm: [0, 0, 1], pole: [.8, -.5, .4] } }, props: [bench, { type: 'barbell' }] },
  { id: 'dumbbell-fly', part: 'chest', name: 'ดัมเบลฟลาย', en: 'Dumbbell fly', gear: 'ดัมเบล + ม้านอน', dose: '3 เซต × 10–15 ครั้ง',
    main: ['chest'], helps: ['frontDelt', 'biceps'], view: 28, tilt: 20, lift: 'ba',
    steps: ['นอนราบ ถือดัมเบลเหนืออก ฝ่ามือหันเข้าหากัน งอศอกเล็กน้อย', 'กางแขนออกเป็นวงโค้งจนรู้สึกตึงที่อก', 'หนีบอกพาแขนกลับขึ้น โดยคงมุมศอกเท่าเดิม'],
    avoid: ['งอเหยียดศอกจนกลายเป็นท่าดัน', 'กางแขนต่ำเกินระดับม้านอน'],
    a: { ...lying, arm: { up: [.22, .97, .08], fore: [-.12, .99, .02], palm: [-1, -.1, 0], pole: [1, -.2, 0] } },
    b: { ...lying, arm: { up: [.98, .05, .16], fore: [.72, .69, .06], palm: [-.69, .72, 0], pole: [.4, -1, 0] } }, props: [bench, { type: 'dumbbells' }] },

  // ------------------------------------------------------------------- back
  { id: 'pull-up', part: 'back', name: 'ดึงข้อ', en: 'Pull-up', gear: 'บาร์โหน', dose: '3 เซต × 4–10 ครั้ง',
    main: ['lats'], helps: ['biceps', 'midBack', 'rearDelt', 'forearm'], view: 152, lift: 'ab',
    steps: ['โหนบาร์ คว่ำมือกว้างกว่าไหล่ แขนเหยียด เกร็งท้อง', 'กดสะบักลง ดึงศอกลงข้างลำตัวจนคางพ้นบาร์', 'หย่อนตัวลงช้าๆ จนแขนเหยียดสุด'],
    avoid: ['เหวี่ยงตัวหรือเตะขาช่วย', 'ลงไม่สุดช่วง'],
    a: { pelvis: [0, .178, .13], pitch: -2, neck: -8, arm: { grip: [.31, 2.05, .2], palm: [0, 0, 1], pole: [1, -.3, .1] }, leg: { ankle: [.09, .36, -.12], point: 35, pole: [.05, 0, 1] } },
    b: { pelvis: [0, .555, .06], pitch: -14, neck: -4, arm: { grip: [.31, 2.05, .2], palm: [0, 0, 1], pole: [1, -.5, -.1] }, leg: { ankle: [.09, .76, -.1], point: 35, pole: [.05, 0, 1] } }, props: [{ type: 'highbar', at: [0, 2.05, .2] }] },
  { id: 'lat-pulldown', part: 'back', name: 'ดึงเคเบิลลงหน้าอก', en: 'Lat pulldown', gear: 'เครื่องเคเบิล', dose: '3 เซต × 8–12 ครั้ง',
    main: ['lats'], helps: ['biceps', 'midBack', 'rearDelt'], view: 148, lift: 'ab',
    steps: ['นั่งให้ต้นขาอยู่กับที่ จับบาร์กว้างกว่าไหล่', 'ยืดอก เอนหลังเล็กน้อย ดึงบาร์ลงมาที่อกบน', 'ผ่อนบาร์ขึ้นช้าๆ จนปีกหลังยืดเต็มที่'],
    avoid: ['ดึงบาร์ลงหลังคอ', 'เอนหลังโยกช่วยดึง'],
    a: { pelvis: [0, -.36, -.02], pitch: -3, neck: -6, arm: { grip: [.32, 1.465, .12], palm: [0, 0, 1], pole: [1, -.3, .1] }, leg: feet(.17, 10, .46) },
    b: { pelvis: [0, -.36, -.02], pitch: -14, neck: -2, arm: { grip: [.32, 1.06, .15], palm: [0, 0, 1], pole: [.8, -.6, -.4] }, leg: feet(.17, 10, .46) },
    props: [{ type: 'box', at: [0, .435, .0], size: [.34, .06, .34], legs: true }, { type: 'cable', from: [0, 2.05, .16], bar: .46 }] },
  { id: 'barbell-row', part: 'back', name: 'โรว์บาร์เบล', en: 'Bent-over barbell row', gear: 'บาร์เบล', dose: '3–4 เซต × 8–12 ครั้ง',
    main: ['midBack', 'lats'], helps: ['rearDelt', 'biceps', 'lowerBack'], view: 128, lift: 'ab',
    steps: ['พับสะโพกไปด้านหลัง หลังตรง เข่างอเล็กน้อย', 'ดึงบาร์เข้าหาหน้าท้อง ศอกชิดลำตัว บีบสะบัก', 'ผ่อนบาร์ลงจนแขนเหยียด โดยหลังยังนิ่ง'],
    avoid: ['หลังโก่ง', 'ยกตัวขึ้นลงเพื่อเหวี่ยงบาร์'],
    a: { ...hinge, arm: { grip: [.235, .59, .15], palm: [0, 0, -1], pole: [.4, .6, -1] } },
    b: { ...hinge, arm: { grip: [.235, .765, .075], palm: [0, -.2, -1], pole: [.35, 1, -.5] } }, props: [{ type: 'barbell' }] },
  { id: 'deadlift', part: 'back', name: 'เดดลิฟต์', en: 'Deadlift', gear: 'บาร์เบล', dose: '3 เซต × 4–8 ครั้ง',
    main: ['lowerBack', 'glutes', 'hamstrings'], helps: ['quads', 'traps', 'lats', 'forearm'], view: 118, lift: 'ab',
    steps: ['ยืนให้บาร์อยู่เหนือกลางเท้า ย่อสะโพกลงจับบาร์นอกเข่า', 'ยืดอก หลังตรง ดันพื้นด้วยเท้า บาร์เลียดขาขึ้นมา', 'ยืนตรงบีบก้น แล้วพับสะโพกวางบาร์ลงทางเดิม'],
    avoid: ['หลังโก่งตอนเริ่มยก', 'บาร์ห่างจากขา', 'แอ่นหลังตอนยืนสุด'],
    a: { pelvis: [0, -.40, -.255], pitch: 70, neck: -30, arm: { hang: 1, grip: [.265, .2, .18], palm: [0, 0, -1], pole: [.6, 0, -1] }, leg: feet(.12, 10) },
    // Knees open first so the bar can pass them, then the hips drive through.
    mid: { pelvis: [0, -.115, -.21], pitch: 58, neck: -25, arm: { hang: 1, grip: [.265, .5, .175], palm: [0, 0, -1], pole: [.6, 0, -1] }, leg: feet(.12, 10) },
    b: { ...tall, pelvis: [0, -.006, 0], arm: { ...barHands, grip: [.265, .845, .145] } }, props: [{ type: 'barbell' }] },

  // -------------------------------------------------------------- shoulders
  { id: 'overhead-press', part: 'shoulders', name: 'ดันบาร์เหนือศีรษะ', en: 'Overhead press', gear: 'บาร์เบล', dose: '3–4 เซต × 6–10 ครั้ง',
    main: ['frontDelt', 'sideDelt'], helps: ['triceps', 'traps', 'abs'], view: 32, lift: 'ab',
    steps: ['ยืนเท้ากว้างเท่าสะโพก บาร์อยู่ระดับไหปลาร้า ศอกใต้บาร์', 'เกร็งท้องและก้น ดันบาร์ผ่านหน้าขึ้นตรงๆ', 'สุดแขนเหนือกลางศีรษะ แล้วลดลงทางเดิม'],
    avoid: ['แอ่นหลังส่วนล่าง', 'ดันบาร์อ้อมไปข้างหน้าไกล'],
    a: { ...tall, neck: -6, arm: { grip: [.25, 1.385, .185], palm: [0, 0, 1], pole: [.35, -1, .25], bow: [0, 0, .075] } },
    b: { ...tall, neck: 0, arm: { grip: [.25, 1.86, .03], palm: [0, 0, 1], pole: [.6, -.4, .5] } }, props: [{ type: 'barbell' }] },
  { id: 'lateral-raise', part: 'shoulders', name: 'กางแขนข้าง', en: 'Lateral raise', gear: 'ดัมเบล', dose: '3 เซต × 12–15 ครั้ง',
    main: ['sideDelt'], helps: ['frontDelt', 'traps'], view: 24, tilt: 24, lift: 'ab',
    steps: ['ยืนตรง ถือดัมเบลข้างตัว งอศอกเล็กน้อย', 'กางแขนขึ้นด้านข้างจนเสมอไหล่ นำด้วยศอก', 'ลดลงช้าๆ โดยไม่ปล่อยทิ้ง'],
    avoid: ['ยักบ่าช่วยยก', 'เหวี่ยงลำตัว', 'ยกสูงเกินไหล่มาก'],
    a: { ...tall, arm: { up: [.2, -.98, .04], fore: [.1, -.97, .2], palm: [-1, 0, 0], pole: [.4, 0, -1] } },
    b: { ...tall, arm: { up: [.97, -.12, .2], fore: [.93, -.06, .36], palm: [0, -1, 0], pole: [.2, .3, -1] } }, props: [{ type: 'dumbbells' }] },
  { id: 'rear-delt-fly', part: 'shoulders', name: 'กางแขนหลัง', en: 'Rear delt fly', gear: 'ดัมเบล', dose: '3 เซต × 12–15 ครั้ง',
    main: ['rearDelt'], helps: ['midBack', 'traps'], view: 148, tilt: 18, lift: 'ab',
    steps: ['พับสะโพกจนลำตัวเกือบขนานพื้น หลังตรง', 'กางแขนออกด้านข้างจนเสมอลำตัว บีบไหล่หลัง', 'ลดดัมเบลลงช้าๆ กลับมาใต้ไหล่'],
    avoid: ['ใช้น้ำหนักมากจนต้องเหวี่ยง', 'หลังโก่ง'],
    a: { ...hinge, pitch: 68, arm: { up: [.06, -.99, .04], fore: [-.06, -.99, .08], palm: [-1, 0, 0], pole: [.8, .3, -.4] } },
    b: { ...hinge, pitch: 68, arm: { up: [.97, .12, .12], fore: [.93, -.1, .3], palm: [0, -1, -.1], pole: [.2, 1, -.4] } }, props: [{ type: 'dumbbells' }] },

  // ------------------------------------------------------------------- arms
  { id: 'biceps-curl', part: 'arms', name: 'งอแขนบาร์เบล', en: 'Barbell curl', gear: 'บาร์เบล', dose: '3 เซต × 8–12 ครั้ง',
    main: ['biceps'], helps: ['forearm'], view: 36, lift: 'ab',
    steps: ['ยืนตรง หงายมือจับบาร์กว้างเท่าไหล่', 'งอศอกยกบาร์ขึ้น โดยต้นแขนแนบลำตัว', 'เกร็งค้างครู่หนึ่ง แล้วลดลงจนแขนเกือบสุด'],
    avoid: ['โยกตัวช่วยยก', 'ดันศอกไปข้างหน้า'],
    a: { ...tall, arm: { up: [.12, -.99, .02], fore: [.05, -.93, .36], palm: [0, .36, .93], pole: [.1, 0, -1] } },
    b: { ...tall, arm: { up: [.12, -.98, .14], fore: [.05, .84, .54], palm: [0, .54, -.84], pole: [.1, 0, -1] } }, props: [{ type: 'barbell', plate: .11, half: .5 }] },
  { id: 'hammer-curl', part: 'arms', name: 'งอแขนแบบค้อน', en: 'Hammer curl', gear: 'ดัมเบล', dose: '3 เซต × 10–12 ครั้ง',
    main: ['biceps', 'forearm'], helps: [], view: 40, lift: 'ab',
    steps: ['ถือดัมเบลข้างตัว ฝ่ามือหันเข้าหาลำตัว', 'งอศอกยกขึ้น โดยนิ้วโป้งชี้ขึ้นตลอด', 'ลดลงช้าๆ จนแขนเกือบเหยียด'],
    avoid: ['บิดข้อมือระหว่างยก', 'เหวี่ยงดัมเบล'],
    a: { ...tall, arm: { up: [.14, -.99, .02], fore: [.06, -.97, .22], palm: [-1, 0, 0], pole: [.1, 0, -1] } },
    b: { ...tall, arm: { up: [.14, -.98, .1], fore: [.06, .82, .57], palm: [-1, 0, 0], pole: [.1, 0, -1] } }, props: [{ type: 'dumbbells' }] },
  { id: 'triceps-pushdown', part: 'arms', name: 'กดเคเบิลหลังแขน', en: 'Triceps pushdown', gear: 'เครื่องเคเบิล', dose: '3 เซต × 10–15 ครั้ง',
    main: ['triceps'], helps: ['forearm'], view: 124, lift: 'ab',
    steps: ['ยืนหันหน้าเข้าเครื่อง ศอกแนบข้างลำตัว', 'กดบาร์ลงจนแขนเหยียดสุด บีบหลังแขน', 'ผ่อนขึ้นจนศอกงอราว 90° โดยศอกไม่ขยับ'],
    avoid: ['ศอกเลื่อนไปมา', 'โน้มตัวทิ้งน้ำหนักช่วยกด'],
    a: { ...tall, pelvis: [0, -.01, -.03], pitch: 8, arm: { up: [.03, -.99, .10], fore: [-.28, .30, .9], palm: [0, -.95, .3], pole: [.1, 0, -1] } },
    b: { ...tall, pelvis: [0, -.01, -.03], pitch: 8, arm: { up: [.03, -.99, .06], fore: [-.26, -.92, .28], palm: [0, -.28, -.95], pole: [.1, 0, -1] } },
    props: [{ type: 'cable', from: [0, 1.98, .36], bar: .24 }] },
  { id: 'overhead-extension', part: 'arms', name: 'เหยียดแขนหลังศีรษะ', en: 'Overhead triceps extension', gear: 'ดัมเบล 1 ลูก', dose: '3 เซต × 10–12 ครั้ง',
    main: ['triceps'], helps: ['abs'], view: 118, lift: 'ab',
    steps: ['ประคองดัมเบลด้วยสองมือเหนือศีรษะ', 'งอศอกลดดัมเบลลงหลังศีรษะ ต้นแขนชี้ขึ้น', 'เหยียดศอกยกกลับขึ้นจนเกือบสุด'],
    avoid: ['ศอกบานออก', 'แอ่นหลัง'],
    a: { ...tall, neck: 6, arm: { grip: [.045, 1.56, -.19], palm: [-.8, .5, 0], pole: [.4, 1, .5] } },
    b: { ...tall, neck: 6, arm: { grip: [.045, 1.86, -.03], palm: [-.9, .3, 0], pole: [.6, .2, 1] } }, props: [{ type: 'dumbbell' }] },

  // ------------------------------------------------------------------- core
  { id: 'crunch', part: 'core', name: 'ครันช์', en: 'Crunch', gear: 'เสื่อ', dose: '3 เซต × 12–20 ครั้ง',
    main: ['abs'], helps: ['obliques'], view: 74, lift: 'ab',
    steps: ['นอนหงาย ชันเข่า มือแตะข้างศีรษะเบาๆ', 'หายใจออก ม้วนไหล่ขึ้นจากพื้น หลังล่างยังติดพื้น', 'เกร็งค้างครู่หนึ่ง แล้วค่อยๆ ลดลง'],
    avoid: ['ใช้มือดึงคอ', 'กระชากตัวขึ้น'],
    a: { ...supine, flex: 0, neck: 4, arm: { frame: 'chest', up: [.86, .30, .08], fore: [-.95, .30, .02], palm: [0, -.1, 1], pole: [1, 0, 0] }, leg: feet(.13, 4, .47) },
    b: { ...supine, flex: 46, neck: 12, arm: { frame: 'chest', up: [.86, .30, .16], fore: [-.95, .30, -.04], palm: [0, -.1, 1], pole: [1, 0, 0] }, leg: feet(.13, 4, .47) }, hands: 'open', props: [{ type: 'mat', at: [0, 0, -.05], size: [.7, 1.75] }] },
  { id: 'plank', part: 'core', name: 'แพลงก์', en: 'Forearm plank', gear: 'น้ำหนักตัว', dose: '3 เซต × ค้าง 20–60 วินาที', hold: true,
    main: ['abs'], helps: ['obliques', 'glutes', 'frontDelt', 'quads'], view: 66, lift: 'ab',
    steps: ['วางศอกใต้ไหล่พอดี ปลายแขนราบกับพื้น', 'ยกตัวเป็นเส้นตรงจากหัวถึงส้นเท้า', 'เกร็งท้องและก้น หายใจสม่ำเสมอตลอดที่ค้าง'],
    avoid: ['สะโพกตกหรือยกสูง', 'กลั้นหายใจ'],
    a: plank(6.2, { up: [.05, -1, .0], fore: [-.22, -.02, .97], palm: [0, -1, 0], pole: [.1, 0, -1] }),
    b: plank(6.8, { up: [.05, -1, .02], fore: [-.22, -.05, .97], palm: [0, -1, 0], pole: [.1, 0, -1] }), hands: 'open', props: [{ type: 'mat', at: [0, 0, -.12], size: [.7, 1.9] }] },
  { id: 'leg-raise', part: 'core', name: 'นอนยกขา', en: 'Lying leg raise', gear: 'เสื่อ', dose: '3 เซต × 10–15 ครั้ง',
    main: ['abs'], helps: ['quads', 'obliques'], view: 72, lift: 'ab',
    steps: ['นอนหงาย แขนวางข้างลำตัว กดหลังล่างติดพื้น', 'ยกขาตรงขึ้นจนตั้งฉากกับพื้น', 'ลดขาลงช้าๆ หยุดก่อนแตะพื้น'],
    avoid: ['หลังล่างแอ่นลอยจากพื้น', 'ปล่อยขาตกเร็ว'],
    a: { ...supine, neck: 4, arm: { up: [.2, -.13, .97], fore: [.06, -.07, .99], palm: [0, -1, 0], pole: [1, .1, 0] }, leg: { dir: [.0, .07, 1], point: 28, pole: [0, 1, .1] } },
    b: { ...supine, neck: 4, arm: { up: [.2, -.13, .97], fore: [.06, -.07, .99], palm: [0, -1, 0], pole: [1, .1, 0] }, leg: { dir: [.0, 1, .08], point: 28, pole: [0, .1, -1] } }, hands: 'open', props: [{ type: 'mat', at: [0, 0, .02], size: [.7, 1.85] }] },
  { id: 'russian-twist', part: 'core', name: 'รัสเซียนทวิสต์', en: 'Russian twist', gear: 'ดัมเบล 1 ลูก', dose: '3 เซต × 10–16 ครั้งต่อข้าง', swing: true,
    main: ['obliques'], helps: ['abs'], view: 28, tilt: 14, lift: 'ab',
    steps: ['นั่งชันเข่า เอนหลังเล็กน้อย หลังตรง', 'ถือดัมเบลหน้าอก หมุนลำตัวช่วงอกไปด้านข้าง', 'หมุนกลับผ่านกลางไปอีกข้างด้วยจังหวะคงที่'],
    avoid: ['หลังงอ', 'เหวี่ยงแขนโดยลำตัวไม่หมุน'],
    a: { pelvis: [0, -.805, -.05], pitch: -34, flex: 8, neck: 8, twist: -46, arm: { frame: 'chest', grip: [.045, 1.17, .34], palm: [-1, 0, 0], pole: [1, -.6, -.3] }, leg: feet(.12, 5, .50) },
    b: { pelvis: [0, -.805, -.05], pitch: -34, flex: 8, neck: 8, twist: 46, arm: { frame: 'chest', grip: [.045, 1.17, .34], palm: [-1, 0, 0], pole: [1, -.6, -.3] }, leg: feet(.12, 5, .50) }, props: [{ type: 'mat', at: [0, 0, .1], size: [.7, 1.5] }, { type: 'dumbbell', flat: true }] },

  // ------------------------------------------------------------------- legs
  { id: 'squat', part: 'legs', name: 'สควอต', en: 'Barbell back squat', gear: 'บาร์เบล', dose: '3–4 เซต × 6–10 ครั้ง',
    main: ['quads', 'glutes'], helps: ['hamstrings', 'adductors', 'lowerBack', 'abs'], view: 42, lift: 'ba',
    steps: ['วางบาร์บนบ่า เท้ากว้างเท่าไหล่ ปลายเท้าเปิดเล็กน้อย', 'ดันสะโพกไปหลังแล้วย่อลงจนต้นขาขนานพื้น', 'ดันพื้นเต็มฝ่าเท้ายืนกลับขึ้น อกตั้งตลอด'],
    avoid: ['เข่าหุบเข้าหากัน', 'ส้นเท้าลอย', 'หลังโก่งตอนลงลึก'],
    a: { pelvis: [0, -.02, 0], pitch: 3, arm: { frame: 'chest', grip: [.33, 1.385, -.115], palm: [0, 0, 1], pole: [.2, -1, -.3] }, leg: feet(.19, 20) },
    b: { pelvis: [0, -.44, -.22], pitch: 38, neck: -20, arm: { frame: 'chest', grip: [.33, 1.385, -.115], palm: [0, 0, 1], pole: [.2, -1, -.3] }, leg: feet(.19, 20, .085, { pole: [.42, 0, 1] }) }, props: [{ type: 'barbell' }] },
  { id: 'split-squat', part: 'legs', name: 'ลันจ์อยู่กับที่', en: 'Split squat', gear: 'ดัมเบล', dose: '3 เซต × 8–12 ครั้งต่อข้าง',
    main: ['quads', 'glutes'], helps: ['hamstrings', 'adductors', 'calves'], view: 68, lift: 'ba',
    steps: ['ก้าวเท้าหนึ่งไปข้างหน้า ส้นเท้าหลังยก ลำตัวตั้งตรง', 'ย่อลงตรงๆ จนเข่าหลังเกือบแตะพื้น', 'ดันผ่านส้นเท้าหน้ากลับขึ้น ครบแล้วสลับข้าง'],
    avoid: ['เข่าหน้าหุบเข้าใน', 'เท้าอยู่ในแนวเส้นเดียวกันจนเสียหลัก'],
    a: { pelvis: [0, -.15, 0], pitch: 3, arm: hang, leg: feet(.1, 3, .47), legR: { ball: [-.1, .022, -.37], pitch: 48, yaw: 0, pole: [0, -.2, 1] } },
    b: { pelvis: [0, -.40, .02], pitch: 6, arm: hang, leg: feet(.1, 3, .47), legR: { ball: [-.1, .022, -.37], pitch: 62, yaw: 0, pole: [0, -.6, 1] } }, props: [{ type: 'dumbbells' }] },
  { id: 'romanian-deadlift', part: 'legs', name: 'โรมาเนียนเดดลิฟต์', en: 'Romanian deadlift', gear: 'บาร์เบล', dose: '3 เซต × 8–12 ครั้ง',
    main: ['hamstrings'], helps: ['glutes', 'lowerBack', 'forearm'], view: 122, lift: 'ba',
    steps: ['ยืนถือบาร์ชิดต้นขา เข่างอเล็กน้อย', 'ดันสะโพกไปหลัง ให้บาร์เลื่อนเลียดขาจนหลังขาตึง', 'ดันสะโพกกลับมาข้างหน้า ยืนตรงบีบก้น'],
    avoid: ['ย่อเข่าจนกลายเป็นสควอต', 'หลังโก่งเพื่อให้บาร์ลงต่ำ'],
    a: { ...tall, pelvis: [0, -.01, 0], arm: barHands },
    b: { ...tall, pelvis: [0, -.07, -.23], pitch: 70, neck: -25, arm: { hang: 1, grip: [.245, .54, .125], palm: [0, 0, -1], pole: [.6, 0, -1] } }, props: [{ type: 'barbell' }] },
  { id: 'calf-raise', part: 'legs', name: 'เขย่งน่อง', en: 'Standing calf raise', gear: 'ดัมเบล', dose: '3–4 เซต × 12–20 ครั้ง',
    main: ['calves'], helps: [], view: 142, lift: 'ab',
    steps: ['ยืนตรง น้ำหนักลงที่โคนนิ้วเท้า', 'เขย่งขึ้นให้สูงที่สุด บีบน่องค้าง 1 วินาที', 'ลดส้นเท้าลงช้าๆ จนสุด'],
    avoid: ['เด้งตัวเร็วๆ', 'ข้อเท้าล้มออกด้านนอก'],
    a: { pelvis: [0, -.006, 0], arm: hang, leg: feet(.11, 4) },
    b: { pelvis: [0, .044, .052], arm: hang, leg: feet(.11, 4, .085, { pitch: 38 }) }, props: [{ type: 'dumbbells' }] },

  // ----------------------------------------------------------------- glutes
  { id: 'hip-thrust', part: 'glutes', name: 'ฮิปทรัสต์', en: 'Barbell hip thrust', gear: 'บาร์เบล + ม้านอน', dose: '3–4 เซต × 8–12 ครั้ง',
    main: ['glutes'], helps: ['hamstrings', 'quads', 'abs'], view: 58, tilt: 3, lift: 'ab',
    steps: ['พิงสะบักกับขอบม้านอน วางบาร์บนข้อพับสะโพก', 'ดันส้นเท้ายกสะโพกจนลำตัวขนานพื้น หน้าแข้งตั้งตรง', 'บีบก้นค้าง 1 วินาที แล้วลดสะโพกลง'],
    avoid: ['แอ่นหลังล่างแทนการบีบก้น', 'วางเท้าไกลหรือใกล้เกินไป'],
    a: { pin: [0, .47, -.27], pitch: -48, neck: 18, arm: { grip: [.27, .36, .03], palm: [0, -.8, -.6], pole: [1, .2, -.3] }, leg: feet(.17, 10, .54) },
    b: { pin: [0, .50, -.25], pitch: -92, neck: 30, arm: { grip: [.27, .655, .03], palm: [0, -1, 0], pole: [1, .2, -.3] }, leg: feet(.17, 10, .54) }, props: [{ type: 'box', at: [0, .35, -.50], size: [1.0, .07, .32], legs: true }, { type: 'barbell', plate: .13 }] },
  { id: 'glute-bridge', part: 'glutes', name: 'สะพานก้น', en: 'Glute bridge', gear: 'เสื่อ', dose: '3 เซต × 12–20 ครั้ง',
    main: ['glutes'], helps: ['hamstrings', 'abs'], view: 66, tilt: 2, lift: 'ab',
    steps: ['นอนหงาย ชันเข่า เท้ากว้างเท่าสะโพก', 'กดส้นเท้ายกสะโพกจนไหล่ถึงเข่าเป็นเส้นตรง', 'บีบก้นค้างครู่หนึ่ง แล้วลดลงช้าๆ'],
    avoid: ['แอ่นหลังล่าง', 'ดันด้วยปลายเท้า'],
    a: { pin: [0, .115, -.24], pitch: -90, flex: 0, neck: 4, arm: { up: [.2, -.13, .97], fore: [.06, -.07, .99], palm: [0, -1, 0], pole: [1, .1, 0] }, leg: feet(.13, 4, .47) },
    b: { pin: [0, .125, -.24], pitch: -122, flex: 32, neck: 4, arm: { up: [.2, -.13, .97], fore: [.06, -.07, .99], palm: [0, -1, 0], pole: [1, .1, 0] }, leg: feet(.13, 4, .47) }, hands: 'open', props: [{ type: 'mat', at: [0, 0, -.05], size: [.7, 1.75] }] }
];

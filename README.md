# Body Tracker

เว็บจดสัดส่วนและคำนวณ % Body Fat แบบ local-first สำหรับ GitHub Pages

## Features
- บันทึก Weight, Waist, Neck, Hip, Chest, Arm, Thigh
- ตัวช่วยอ่านสายวัดแบบเลื่อนซ้าย–ขวา ขีดละ 1/8 นิ้ว แปลงเป็นทศนิยมและใส่ในช่องสัดส่วนที่เลือก
- คำนวณ BMI
- ประมาณ % Body Fat ด้วย U.S. Navy formula
- คำนวณ Lean Mass / Fat Mass
- History + Edit / Delete
- กราฟ Weight / Body Fat / รอบสัดส่วน
- Export / Import backup JSON
- PWA / Add to Home Screen
- ข้อมูลเก็บใน localStorage ของอุปกรณ์ผู้ใช้

## Deploy on GitHub Pages
1. สร้าง Public repository ใหม่
2. อัปโหลดไฟล์ทั้งหมดในโฟลเดอร์นี้ไว้ที่ root ของ repo
3. ไปที่ Settings > Pages
4. Build and deployment > Deploy from a branch
5. Branch: main / root
6. Save
7. เปิด URL `https://USERNAME.github.io/REPOSITORY/`

## Privacy
ข้อมูลการวัดไม่ได้ถูกส่งไปยัง GitHub หรือ backend ของแอป
แต่ source code ของเว็บจะเป็น public หากใช้ public repository

## Important
ค่า Body Fat เป็นค่าประมาณ ไม่ใช่ผลตรวจทางการแพทย์

## Measurement guide

The guide opens on a rotatable 3D mannequin with a tape drawn around the selected spot: neck, chest, waist, hip, upper arm, or thigh. Drag sideways to rotate (vertical drags still scroll the page), use Front / Side / Back, zoom up to 2×, or tap the body to pick a spot. With the canvas focused, Left/Right rotate and Home returns to the front. The figure follows the sex chosen in Settings; female settings move the waist tape to the natural waist. It is a reference figure and does not change with your measurements.

A switch shows the owner's anatomy illustration instead, and the choice is remembered on the device. If WebGL or the model is unavailable, the guide falls back to the illustration. Three.js and the model (about 375 KB) load only when the guide comes on screen, and the service worker caches them for offline use.

The mannequin is sculpted by `tools/build-mannequin.py` with Blender's Python module: `pip install bpy numpy`, then `python tools/build-mannequin.py`. Add `--preview DIR` to render it without replacing the asset.

## Exercise guide

`exercises.html` (linked from the tracker's header, in Thai) shows 24 exercises in seven body parts on an animated 3D figure. Primary muscles are red and assisting muscles orange. Drag to rotate, scrub or slow the rep, or tap a muscle to see its name and jump to exercises for it. `exercises.html#squat` links straight to one exercise.

- `exercises-data.js` holds the text, muscles, and the two end poses of every rep. `figure3d.js` turns poses into joint rotations with two-bone IK, so planted hands and feet stay put. `exercise-stage.js` draws the scene and equipment.
- `assets/figure.glb` is built from `mannequin.glb` by `python tools/build-figure.py` (Blender's Python module).
- `node tools/check-exercises.mjs` checks the content and samples 21 poses per exercise: reach, planted feet, bone lengths, floor, and level bars.

Movements are simplified for teaching and are not a substitute for coaching or medical advice.

Existing local data, Thai/English, height in cm, circumferences in inches, weight in kg, history editing, charts, backups, and PWA functionality are retained. The high-DPI chart height fix remains.

## Tape measure helper

Open Add measurement and use the helper below the form, or its shortcut above the calculation preview. Drag the tape horizontally to match a reading, use the ±1/8 buttons, or enter the whole-inch number and choose one of the eight fraction marks. For example, `39 2/8` becomes `39.25 in`; `39 1/8` becomes `39.125 in`. The ruler supports 0–120 inches and keyboard arrows, Page Up/Down, and Home/End. It is enlarged for reading a real tape, not calibrated for physically measuring objects on the screen.

Choose a circumference field and apply the decimal value, then save the measurement using the existing form. The helper respects each field's range and the female-only hip field. Circumference inputs, home/history values, and chart summaries retain up to three decimal places. Cache version 6 includes the helper for offline use.

### Checks

- `node --check app.js`, `node --check units.js`, `node --check studio.js`, `node --check body3d.js`, `node --check tape.js`, `node --check sw.js` — active JavaScript syntax checks.
- `node tools/check-tape.cjs` verifies all eighth-inch conversions, inch boundaries, and invalid readings.
- Image provenance and earlier model licenses: [assets/ATTRIBUTION.md](assets/ATTRIBUTION.md).
- `node tools/check-guide.mjs` validates the mannequin mesh and that all 12 tapes (6 spots × 2 figures) sit on the body at plausible sizes.

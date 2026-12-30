// Body Tracker V3 enhancement layer
// Height: cm | Circumferences: inches | Weight: kg | Thai/English UI | 3D measurement guide
(function(){
  const UNIT_VERSION_KEY='bodyTrackerUnitVersion';
  const LANG_KEY='bodyTrackerLangV1';
  const IN_PER_CM=1/2.54;
  let lang=localStorage.getItem(LANG_KEY)||'th';
  let selectedGuide='waist';

  const TEXT={
    th:{"exercisesLink":"ท่าออกกำลังกาย","model3dSubtitle":"หมุนดูรอบตัว เห็นแนวสายวัดครบทุกด้าน","guide3d":"หุ่น 3D","guideImage":"ภาพกายวิภาค","guideSwitch":"รูปแบบคู่มือ","model3dTitle":"หุ่น 3D หมุนได้","model3dHint":"ลากซ้าย–ขวาเพื่อหมุน แตะที่หุ่นเพื่อเลือกจุดวัด","model3dLabel":"หุ่น 3D หมุนได้ แสดงตำแหน่งสายวัด ใช้ปุ่มลูกศรซ้ายขวาเพื่อหมุน","loading3d":"กำลังโหลดหุ่น 3D…","model3dFallback":"อุปกรณ์นี้เปิดหุ่น 3D ไม่ได้ จึงแสดงภาพกายวิภาคแทน","viewFront":"หน้า","viewSide":"ข้าง","viewBack":"หลัง","viewAngles":"มุมมองหุ่น","tapeEyebrow":"อ่านสายวัดให้เป็นตัวเลข","tapeTitle":"ตัวช่วยอ่านสายวัด","tapeIntro":"เลื่อนซ้าย–ขวา ให้ขีดตรงกลางตรงกับค่าที่อ่านได้จากสายวัดจริง","tapeStepBadge":"ขีดละ 1/8 นิ้ว","tapeReading":"ค่าบนสายวัด","tapeDecimalLabel":"ทศนิยมสำหรับคำนวณ","inches":"นิ้ว","tapeScaleNote":"1 นิ้วมี 8 ช่องเล็ก · ขีดละ 0.125 นิ้ว ภาพบนจอขยายเพื่อช่วยอ่านค่า ไม่ใช่ขนาดจริงสำหรับทาบวัด","tapeWholeLabel":"เลขนิ้วเต็มบนสายวัด","tapeFractionLabel":"ขีดเล็กถัดจากเลขนั้น","tapeTargetLabel":"ใส่ค่าในช่อง","tapeShortcut":"ไม่แน่ใจขีด 1/8 นิ้ว? เปิดตัวช่วยอ่านสายวัด","tapeUse":"ใช้ค่า {value} นิ้ว","tapeApplied":"ใส่ {value} นิ้วในช่อง{part}แล้ว กดบันทึกการวัดเมื่อตรวจข้อมูลครบ","tapeInvalidWhole":"กรอกเลขนิ้วเต็ม 0–120","tapeFieldRange":"ช่อง{part}รับค่า {min}–{max} นิ้ว กรุณาเลื่อนไปยังค่าที่วัดได้","tapePrevious":"ลดลง 1/8 นิ้ว","tapeNext":"เพิ่มขึ้น 1/8 นิ้ว","tapeAriaValue":"{whole} กับ {fraction}/8 นิ้ว เท่ากับ {value} นิ้ว","anatomyHint":"เลือกจุดวัดเพื่อดูตำแหน่งสายวัด","anatomyAlt":"ภาพกายวิภาคเต็มตัว แสดงกล้ามเนื้อและโครงสร้างภายใน","zoomIn":"ขยายภาพ","zoomOut":"ย่อภาพ","resetZoom":"ดูเต็มตัว","overview":"ภาพรวมของคุณ","latestMeasurement":"การวัดล่าสุด","estimateLabel":"ค่าประมาณจากสูตร U.S. Navy","anatomyModel":"คู่มือกายวิภาค","loadingModel":"กำลังโหลดภาพกายวิภาค…","modelError":"โหลดภาพไม่สำเร็จ คุณยังอ่านวิธีวัดและบันทึกข้อมูลได้","retryModel":"ลองอีกครั้ง","frontView":"ด้านหน้า","sideView":"ด้านข้าง","backView":"ด้านหลัง","autoRotate":"หมุนอัตโนมัติ","modelNote":"ภาพประกอบใช้ช่วยหาตำแหน่งวัด ให้พันสายวัดรอบผิวด้านนอกร่างกาย","yourMeasurements":"ข้อมูลสัดส่วนของคุณ","recordToday":"บันทึกวันนี้","canvasLabel":"คู่มือตำแหน่งวัด เลือกส่วนของร่างกายเพื่อดูตำแหน่งสายวัด","viewControls":"การขยายภาพ",appTitle:'ทุกการเปลี่ยนแปลง ของคุณ',install:'ติดตั้ง',bodyFat:'เปอร์เซ็นต์ไขมัน',bodyFatTitle:'Body Fat',weight:'น้ำหนัก',waist:'รอบเอว',leanMass:'มวลไร้ไขมัน',progress:'ความคืบหน้า',addMeasurement:'+ เพิ่มการวัด',new:'ใหม่',measurement:'บันทึกสัดส่วน',measurementGuide:'คู่มือวัดสัดส่วน',guideSubtitle:'เห็นโครงสร้างข้างใน ชัดเจนว่าต้องวัดตรงไหน',dragRotate:'ลากแนวนอนเพื่อหมุน · ใช้สองนิ้วเพื่อซูม',neck:'รอบคอ',chest:'รอบอก',hip:'รอบสะโพก',arm:'รอบต้นแขน',thigh:'รอบต้นขา',where:'วัดตรงไหน?',date:'วันที่',estimatedBodyFat:'Body fat โดยประมาณ',fatMass:'มวลไขมัน',formulaNote:'% Body Fat เป็นค่าประมาณจากสูตร U.S. Navy โดยส่วนสูงกรอกเป็น cm และรอบสัดส่วนกรอกเป็นนิ้ว',saveMeasurement:'บันทึกการวัด',your:'ของคุณ',history:'ประวัติ',charts:'กราฟ',app:'แอป',settings:'ตั้งค่า',height:'ส่วนสูง',sexFormula:'เพศสำหรับสูตร U.S. Navy',male:'ชาย',female:'หญิง',saveSettings:'บันทึกการตั้งค่า',data:'ข้อมูล',exportBackup:'ส่งออก Backup',importBackup:'นำเข้า Backup',deleteAll:'ลบข้อมูลทั้งหมด',privacy:'ความเป็นส่วนตัว',privacyNote:'ข้อมูลสัดส่วนเก็บอยู่ในอุปกรณ์นี้ผ่าน localStorage และไม่ถูกส่งไปยัง GitHub หรือเซิร์ฟเวอร์ของแอป',home:'หน้าแรก',editMeasurement:'แก้ไขการวัด',cancel:'ยกเลิก',save:'บันทึก',noData:'ยังไม่มีข้อมูล',firstEntry:'บันทึกครั้งแรกแล้ว',sinceFirst:'จากครั้งแรก',emptyHistory:'ยังไม่มีข้อมูล<br>กด + เพื่อเพิ่มการวัดครั้งแรก',edit:'แก้ไข',delete:'ลบ',chartNoData:'ยังไม่มีข้อมูลสำหรับกราฟ',inSelectedRange:'ในช่วงที่เลือก',heightRequired:'กรุณากรอกส่วนสูง',settingsSaved:'บันทึกการตั้งค่าแล้ว',importSuccess:'นำเข้าข้อมูลสำเร็จ',invalidBackup:'ไฟล์ backup ไม่ถูกต้อง',confirmDeleteAll:'ลบข้อมูลการวัดทั้งหมด? การกระทำนี้ย้อนกลับไม่ได้',allDeleted:'ลบข้อมูลทั้งหมดแล้ว',confirmDeleteOne:'ลบรายการนี้ใช่ไหม?',requiredMale:'กรุณากรอก Waist, Neck และตั้งค่า Height',requiredFemale:'กรุณากรอก Waist, Neck, Hip และตั้งค่า Height',navyUsed:'ใช้คำนวณ Body Fat',trackingOnly:'ใช้ติดตามสัดส่วน',guide:{neck:'พันสายวัดรอบคอใต้กล่องเสียงเล็กน้อย ให้สายวัดแนบผิวแต่ไม่รัดแน่น และวางเอียงลงเล็กน้อยทางด้านหน้า',chest:'วัดรอบอกบริเวณที่กว้างที่สุด ให้สายวัดขนานกับพื้น หายใจตามปกติและไม่เกร็งอก',waist:'ผู้ชาย: วัดรอบท้องระดับสะดือสำหรับสูตร Navy • ผู้หญิง: วัดบริเวณเอวที่คอดที่สุด โดยให้สายวัดขนานกับพื้น',hip:'วัดรอบส่วนที่กว้างที่สุดของสะโพกและก้น ให้สายวัดขนานกับพื้น ใช้ในสูตร Navy สำหรับผู้หญิง',arm:'วัดรอบต้นแขนบริเวณที่ใหญ่ที่สุด ปล่อยแขนสบาย ไม่เกร็งกล้ามเนื้อ และใช้จุดเดิมทุกครั้ง',thigh:'วัดรอบต้นขาบริเวณที่ใหญ่ที่สุด และใช้จุดเดิมทุกครั้งเพื่อเทียบแนวโน้มได้แม่นขึ้น'}},
    en:{"exercisesLink":"Exercises (Thai)","model3dSubtitle":"Turn the figure to see the tape from every side.","guide3d":"3D model","guideImage":"Anatomy","guideSwitch":"Guide type","model3dTitle":"3D GUIDE","model3dHint":"Drag sideways to rotate, tap the body to pick a spot","model3dLabel":"Rotatable 3D mannequin showing the tape position. Use the left and right arrow keys to rotate.","loading3d":"Loading 3D mannequin…","model3dFallback":"3D is unavailable on this device, so the anatomy image is shown instead.","viewFront":"Front","viewSide":"Side","viewBack":"Back","viewAngles":"Viewing angle","tapeEyebrow":"READ YOUR TAPE","tapeTitle":"Tape measure helper","tapeIntro":"Slide left or right until the center mark matches the reading on your real tape.","tapeStepBadge":"1/8 inch per mark","tapeReading":"On your tape","tapeDecimalLabel":"Decimal for calculation","inches":"in","tapeScaleNote":"One inch has 8 small spaces · Each mark adds 0.125 in. The screen is enlarged for reading, not for measuring your body.","tapeWholeLabel":"Whole-inch number","tapeFractionLabel":"Small marks after it","tapeTargetLabel":"Use for","tapeShortcut":"Unsure about 1/8-inch marks? Open the tape helper","tapeUse":"Use {value} in","tapeApplied":"Added {value} in to {part}. Save the measurement when all entries are ready.","tapeInvalidWhole":"Enter a whole-inch number from 0 to 120.","tapeFieldRange":"{part} accepts {min}–{max} in. Select the reading from your real tape.","tapePrevious":"Decrease by 1/8 inch","tapeNext":"Increase by 1/8 inch","tapeAriaValue":"{whole} and {fraction}/8 inches, equal to {value} inches","anatomyHint":"Select a measurement to see the tape position","anatomyAlt":"Full-body anatomical illustration showing muscles and internal structures","zoomIn":"Zoom in","zoomOut":"Zoom out","resetZoom":"Show full body","overview":"YOUR OVERVIEW","latestMeasurement":"LATEST MEASUREMENT","estimateLabel":"U.S. Navy estimate","anatomyModel":"ANATOMY GUIDE","loadingModel":"Loading anatomy illustration…","modelError":"The illustration is unavailable. You can still read the guide and save measurements.","retryModel":"Try again","frontView":"Front","sideView":"Side","backView":"Back","autoRotate":"Auto rotate","modelNote":"Illustration for locating measurements. Wrap the tape around the outside of your body.","yourMeasurements":"YOUR MEASUREMENTS","recordToday":"Record today","canvasLabel":"Measurement guide. Select a body part to see where the tape goes.","viewControls":"Image zoom",appTitle:'Progress Tracker',install:'Install',bodyFat:'BODY FAT',bodyFatTitle:'Body Fat',weight:'Weight',waist:'Waist',leanMass:'Lean mass',progress:'Progress',addMeasurement:'+ Add measurement',new:'NEW',measurement:'Measurement',measurementGuide:'Measurement Guide',guideSubtitle:'See beneath the surface. Find where the tape goes.',dragRotate:'Drag to rotate · Pinch to zoom',neck:'Neck',chest:'Chest',hip:'Hip',arm:'Arm',thigh:'Thigh',where:'Where?',date:'Date',estimatedBodyFat:'Estimated body fat',fatMass:'Fat mass',formulaNote:'Body fat is an estimate using the U.S. Navy formula. Height is entered in cm; circumferences are entered in inches.',saveMeasurement:'Save measurement',your:'YOUR',history:'History',charts:'Charts',app:'APP',settings:'Settings',height:'Height',sexFormula:'Sex for U.S. Navy formula',male:'Male',female:'Female',saveSettings:'Save settings',data:'Data',exportBackup:'Export backup',importBackup:'Import backup',deleteAll:'Delete all data',privacy:'Privacy',privacyNote:'Measurements are stored locally on this device and are not sent to GitHub or an app server.',home:'Home',editMeasurement:'Edit measurement',cancel:'Cancel',save:'Save',noData:'No data yet',firstEntry:'First entry saved',sinceFirst:'since first entry',emptyHistory:'No data yet<br>Tap + to add your first measurement',edit:'Edit',delete:'Delete',chartNoData:'No data for this chart yet',inSelectedRange:'in selected range',heightRequired:'Please enter your height',settingsSaved:'Settings saved',importSuccess:'Data imported successfully',invalidBackup:'Invalid backup file',confirmDeleteAll:'Delete all measurements? This cannot be undone.',allDeleted:'All data deleted',confirmDeleteOne:'Delete this entry?',requiredMale:'Enter Waist, Neck and set Height first',requiredFemale:'Enter Waist, Neck, Hip and set Height first',navyUsed:'Used for Body Fat',trackingOnly:'Tracking only',guide:{neck:'Wrap the tape just below the larynx. Keep it snug without compressing the skin, with a slight downward angle at the front.',chest:'Measure around the fullest part of the chest. Keep the tape level with the floor and breathe normally without flexing.',waist:'Men: measure the abdomen at navel level for the Navy formula. Women: measure the natural waist at its narrowest point, keeping the tape level.',hip:'Measure around the widest part of the hips and buttocks, keeping the tape level. This is used in the Navy formula for women.',arm:'Measure around the largest part of the upper arm with the arm relaxed. Use the same spot each time.',thigh:'Measure around the largest part of the thigh. Use the same landmark each time for consistent trend tracking.'}}
  };

  const t=key=>key.split('.').reduce((o,k)=>o?.[k],TEXT[lang])??key;

  function migrate(){
    const version=localStorage.getItem(UNIT_VERSION_KEY);
    if(version==='in-v2'){
      if(Number(settings.height)>0&&Number(settings.height)<100) settings.height=+(Number(settings.height)*2.54).toFixed(1);
    }else if(version!=='mixed-v3'){
      measurements=measurements.map(m=>{
        const copy={...m};
        ['waist','neck','hip','chest','arm','thigh'].forEach(k=>{if(Number(copy[k])>0)copy[k]=+(Number(copy[k])*IN_PER_CM).toFixed(2)});
        return copy;
      });
    }
    saveSettingsData(); saveMeasurements(); localStorage.setItem(UNIT_VERSION_KEY,'mixed-v3');
  }
  migrate();

  calcBodyFat=function({sex,height,waist,neck,hip}){
    if(!height||!waist||!neck)return null;
    const h=Number(height)*IN_PER_CM,w=Number(waist),n=Number(neck); let bf;
    if(sex==='female'){
      if(!hip)return null; const x=w+Number(hip)-n; if(x<=0)return null;
      bf=163.205*Math.log10(x)-97.684*Math.log10(h)-78.387;
    }else{
      const x=w-n;if(x<=0)return null;
      bf=86.010*Math.log10(x)-70.041*Math.log10(h)+36.76;
    }
    return Number.isFinite(bf)?Math.max(2,Math.min(75,bf)):null;
  };

  metricMeta=function(metric){return{weight:{label:t('weight'),unit:'kg'},bodyFat:{label:t('bodyFatTitle'),unit:'%'},waist:{label:t('waist'),unit:'in'},chest:{label:t('chest'),unit:'in'},arm:{label:t('arm'),unit:'in'},thigh:{label:t('thigh'),unit:'in'}}[metric]};

  renderHome=function(){
    const l=latest();
    if(!l){$('heroBodyFat').textContent='--%';$('heroBodyFatChange').textContent=t('noData');$('homeWeight').textContent='-- kg';$('homeWaist').textContent='-- in';$('homeBmi').textContent='--';$('homeLeanMass').textContent='-- kg'}
    else{
      $('heroBodyFat').textContent=l.bodyFat!=null?`${fmt(l.bodyFat)}%`:'--%';
      const arr=sorted().map(enrich).filter(x=>x.bodyFat!=null);
      if(arr.length>=2){const diff=arr[arr.length-1].bodyFat-arr[0].bodyFat;$('heroBodyFatChange').textContent=`${diff>0?'+':''}${fmt(diff)}% ${t('sinceFirst')}`}else $('heroBodyFatChange').textContent=t('firstEntry');
      $('homeWeight').textContent=`${fmt(l.weight)} kg`;$('homeWaist').textContent=`${fmtInches(l.waist)} in`;$('homeBmi').textContent=fmt(l.bmi);$('homeLeanMass').textContent=l.leanMass!=null?`${fmt(l.leanMass)} kg`:'-- kg';
    }
    drawChart($('homeChart'),$('homeChartMetric').value,90);
  };

  renderHistory=function(){
    const list=$('historyList'),arr=sorted().reverse().map(enrich);
    if(!arr.length){list.innerHTML=`<div class="empty">${t('emptyHistory')}</div>`;return}
    const locale=lang==='th'?'th-TH':'en-US';
    list.innerHTML=arr.map(m=>`<div class="history-item"><div class="history-top"><div><div class="history-date">${new Date(m.date+'T00:00:00').toLocaleDateString(locale,{day:'numeric',month:'short',year:'numeric'})}</div><div class="history-meta">${t('waist')} ${fmtInches(m.waist)} in · ${t('neck')} ${fmtInches(m.neck)} in${m.chest?` · ${t('chest')} ${fmtInches(m.chest)} in`:''}</div></div><div class="history-values"><div><strong>${fmt(m.weight)}</strong><span>kg</span></div><div><strong>${m.bodyFat!=null?fmt(m.bodyFat):'--'}</strong><span>% fat</span></div></div></div><div class="history-actions"><button class="secondary" onclick="openEdit('${m.id}')">${t('edit')}</button><button class="danger" onclick="deleteMeasurement('${m.id}')">${t('delete')}</button></div></div>`).join('');
  };

  drawChart=function(canvas,metric,range){
    if(!canvas)return;const ctx=canvas.getContext('2d'),dpr=window.devicePixelRatio||1,cssW=canvas.clientWidth||320,cssH=Number(canvas.dataset.chartHeight)||(canvas.id==='mainChart'?260:220);canvas.dataset.chartHeight=cssH;
    canvas.width=cssW*dpr;canvas.height=cssH*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,cssW,cssH);
    const pts=filterByRange(sorted(),range).map(m=>({date:m.date,value:getMetricValue(m,metric)})).filter(x=>Number.isFinite(x.value));ctx.font='12px -apple-system, sans-serif';ctx.fillStyle='#a1afa5';
    if(!pts.length){ctx.textAlign='center';ctx.fillText(t('chartNoData'),cssW/2,cssH/2);return}
    const pad={l:44,r:14,t:20,b:34},values=pts.map(p=>p.value);let min=Math.min(...values),max=Math.max(...values);if(min===max){min-=1;max+=1}const margin=(max-min)*.15;min-=margin;max+=margin;
    const x=i=>pad.l+(pts.length===1?(cssW-pad.l-pad.r)/2:i*(cssW-pad.l-pad.r)/(pts.length-1)),y=v=>pad.t+(max-v)*(cssH-pad.t-pad.b)/(max-min);
    ctx.strokeStyle='#344236';ctx.lineWidth=1;ctx.beginPath();for(let i=0;i<4;i++){const yy=pad.t+i*(cssH-pad.t-pad.b)/3;ctx.moveTo(pad.l,yy);ctx.lineTo(cssW-pad.r,yy);const val=max-i*(max-min)/3;ctx.fillStyle='#a1afa5';ctx.textAlign='right';ctx.fillText(val.toFixed(1),pad.l-8,yy+4)}ctx.stroke();
    const fill=ctx.createLinearGradient(0,pad.t,0,cssH-pad.b);fill.addColorStop(0,'rgba(196,239,135,.16)');fill.addColorStop(1,'rgba(196,239,135,0)');ctx.fillStyle=fill;ctx.beginPath();ctx.moveTo(x(0),cssH-pad.b);pts.forEach((p,i)=>ctx.lineTo(x(i),y(p.value)));ctx.lineTo(x(pts.length-1),cssH-pad.b);ctx.closePath();ctx.fill();
    ctx.strokeStyle='#c4ef87';ctx.lineWidth=2.5;ctx.beginPath();pts.forEach((p,i)=>i===0?ctx.moveTo(x(i),y(p.value)):ctx.lineTo(x(i),y(p.value)));ctx.stroke();ctx.fillStyle='#c4ef87';pts.forEach((p,i)=>{ctx.beginPath();ctx.arc(x(i),y(p.value),4,0,Math.PI*2);ctx.fill()});
    const locale=lang==='th'?'th-TH':'en-US',first=pts[0],last=pts[pts.length-1];ctx.fillStyle='#a1afa5';ctx.textAlign='left';ctx.fillText(new Date(first.date+'T00:00:00').toLocaleDateString(locale,{day:'numeric',month:'short'}),pad.l,cssH-10);if(pts.length>1){ctx.textAlign='right';ctx.fillText(new Date(last.date+'T00:00:00').toLocaleDateString(locale,{day:'numeric',month:'short'}),cssW-pad.r,cssH-10)}
  };

  renderMainChart=function(){
    const metric=$('chartMetric').value,range=$('chartRange').value;drawChart($('mainChart'),metric,range);
    const arr=filterByRange(sorted(),range).map(m=>({date:m.date,value:getMetricValue(m,metric)})).filter(x=>Number.isFinite(x.value)),meta=metricMeta(metric),format=meta.unit==='in'?fmtInches:fmt;
    if(arr.length>=2){const diff=arr[arr.length-1].value-arr[0].value;$('chartSummary').textContent=`${meta.label}: ${diff>0?'+':''}${format(diff)} ${meta.unit} ${t('inSelectedRange')}`}
    else if(arr.length===1)$('chartSummary').textContent=`${meta.label}: ${format(arr[0].value)} ${meta.unit}`;else $('chartSummary').textContent=t('noData');
  };

  deleteMeasurement=function(id){if(!confirm(t('confirmDeleteOne')))return;measurements=measurements.filter(x=>x.id!==id);saveMeasurements();refreshMeasurementViews()};
  window.deleteMeasurement=deleteMeasurement;

  function updateGuide(part){
    selectedGuide=part||'waist';
    $('anatomyGuide').dataset.part=selectedGuide;
    $('anatomyGuide').dataset.sex=settings.sex;
    $('stagePartLabel').textContent=t(selectedGuide);
    $('guideStep').textContent=String(['neck','chest','waist','hip','arm','thigh'].indexOf(selectedGuide)+1).padStart(2,'0');
    document.querySelectorAll('.measure-label').forEach(el=>el.classList.toggle('active-measure',el.querySelector('input')?.id===selectedGuide));
    document.querySelectorAll('.guide-chip').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.guide===selectedGuide)));
    document.dispatchEvent(new CustomEvent('body-guide-change',{detail:{part:selectedGuide,sex:settings.sex}}));
    document.querySelectorAll('.guide-chip').forEach(b=>b.classList.toggle('active',b.dataset.guide===selectedGuide));
    if($('guidePartTitle'))$('guidePartTitle').textContent=t(selectedGuide);
    if($('guidePartText'))$('guidePartText').textContent=t(`guide.${selectedGuide}`);
    if($('guideUnitTag'))$('guideUnitTag').textContent='in';
    const used=['neck','waist'].includes(selectedGuide)||(selectedGuide==='hip'&&settings.sex==='female');if($('guideUseTag'))$('guideUseTag').textContent=t(used?'navyUsed':'trackingOnly');
  }

  function applyLanguage(){
    document.documentElement.lang=lang;
    document.querySelectorAll('[data-i18n]').forEach(el=>{const value=t(el.dataset.i18n);if(typeof value==='string')el.textContent=value});
    $('langToggle').textContent=lang==='th'?'EN':'TH';
    $('langToggle').setAttribute('aria-label',lang==='th'?'Switch to English':'เปลี่ยนเป็นภาษาไทย');
    $('anatomyGuide').setAttribute('aria-label',t('canvasLabel'));
    document.querySelector('.zoom-buttons').setAttribute('aria-label',t('viewControls'));
    document.querySelector('.guide-switch').setAttribute('aria-label',t('guideSwitch'));
    $('viewButtons').setAttribute('aria-label',t('viewAngles'));
    $('bodyCanvas').setAttribute('aria-label',t('model3dLabel'));
    $('anatomyImage').alt=t('anatomyAlt');
    $('anatomyZoomIn').setAttribute('aria-label',t('zoomIn'));
    $('anatomyZoomOut').setAttribute('aria-label',t('zoomOut'));
    $('anatomyZoomReset').setAttribute('aria-label',t('resetZoom'));
    document.dispatchEvent(new CustomEvent('body-language-change'));
    renderHome();renderHistory();renderMainChart();updateGuide(selectedGuide);
  }

  window.selectBodyGuide=updateGuide;
  window.bodyTrackerText=t;
  document.querySelectorAll('.guide-chip').forEach(btn=>btn.addEventListener('click',()=>updateGuide(btn.dataset.guide)));
  document.querySelectorAll('[data-show-guide]').forEach(btn=>btn.addEventListener('click',()=>{updateGuide(btn.dataset.showGuide);$('anatomyGuide')?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'center'})}));
  ['waist','neck','hip','chest','arm','thigh'].forEach(id=>$(id)?.addEventListener('focus',()=>updateGuide(id)));

  $('langToggle').addEventListener('click',()=>{lang=lang==='th'?'en':'th';localStorage.setItem(LANG_KEY,lang);applyLanguage()});
  $('homeChartMetric').addEventListener('change',renderHome);$('chartMetric').addEventListener('change',renderMainChart);$('chartRange').addEventListener('change',renderMainChart);

  $('saveSettings').addEventListener('click',e=>{
    e.stopImmediatePropagation();e.preventDefault();const height=num($('height').value);if(!height){alert(t('heightRequired'));return}
    settings={height,sex:$('sex').value};saveSettingsData();updateFemaleFields();updateGuide(selectedGuide);alert(t('settingsSaved'));refreshMeasurementViews();
  },true);

  $('measurementForm').addEventListener('submit',e=>{
    const test=enrich({weight:num($('weight').value),waist:num($('waist').value),neck:num($('neck').value),hip:num($('hip').value)});
    if(test.bodyFat==null){e.preventDefault();e.stopImmediatePropagation();alert(settings.sex==='female'?t('requiredFemale'):t('requiredMale'))}
  },true);

  $('deleteAllBtn').addEventListener('click',e=>{
    e.stopImmediatePropagation();e.preventDefault();if(!confirm(t('confirmDeleteAll')))return;measurements=[];saveMeasurements();refreshMeasurementViews();alert(t('allDeleted'));
  },true);

  $('importInput').addEventListener('change',async e=>{
    e.stopImmediatePropagation();const file=e.target.files?.[0];if(!file)return;
    try{const data=JSON.parse(await file.text());if(!Array.isArray(data.measurements))throw new Error('invalid');measurements=data.measurements;settings=data.settings||settings;if(Number(settings.height)>0&&Number(settings.height)<100)settings.height=+(Number(settings.height)*2.54).toFixed(1);saveMeasurements();saveSettingsData();localStorage.setItem(UNIT_VERSION_KEY,'mixed-v3');alert(t('importSuccess'));renderSettings();applyLanguage()}catch{alert(t('invalidBackup'))}e.target.value='';
  },true);

  window.addEventListener('resize',()=>{if($('homePage').classList.contains('active'))renderHome();if($('chartsPage').classList.contains('active'))renderMainChart()});
  renderSettings();applyLanguage();updateGuide('waist');
})();

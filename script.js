const status = document.getElementById('status');
const flames = Array.from(document.querySelectorAll('.flame'));
let audioCtx=null, analyser=null, dataArray=null, source=null, rafId=null, micStream=null;
let THRESHOLD = 0.06, REQUIRED_MS=300, aboveSince=null, extinguished=false;

function setStatus(txt){ status.textContent = 'สถานะ: ' + txt; }
function computeRMS(buf){
  let sum=0;
  for(let i=0;i<buf.length;i++) sum += buf[i]*buf[i];
  return Math.sqrt(sum/buf.length);
}
function extinguishCandles(){
  if (extinguished) return;
  extinguished = true;
  setStatus('เป่าได้! — เทียนกำลังดับ 🎉');
  flames.forEach((f,i)=>{
    setTimeout(()=>{
      f.classList.remove('alive');
      f.style.transition='transform 160ms, opacity 160ms';
      f.classList.add('out');
    }, i*80);
  });
}
function loop(){
  if (!analyser) return;
  analyser.getFloatTimeDomainData(dataArray);
  const rms = computeRMS(dataArray);
  if (rms > THRESHOLD && !extinguished){
    if (!aboveSince) aboveSince = performance.now();
    else if (performance.now() - aboveSince >= REQUIRED_MS) extinguishCandles();
  } else aboveSince = null;
  setStatus(`กำลังฟัง... (RMS ${rms.toFixed(3)}). ${extinguished ? 'เทียนดับแล้ว' : 'ยังไม่ดับ'}`);
  rafId = requestAnimationFrame(loop);
}
async function startMic(){
  try{
    micStream = await navigator.mediaDevices.getUserMedia({ audio: true, video:false });
  }catch(e){
    setStatus('ไม่สามารถเข้าถึงไมโครโฟน — อนุญาตการใช้งานหรือรีเฟรชหน้า');
    console.error(e);
    return;
  }
  audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  analyser = audioCtx.createAnalyser();
  analyser.fftSize = 1024;
  dataArray = new Float32Array(analyser.fftSize);
  source = audioCtx.createMediaStreamSource(micStream);
  source.connect(analyser);
  setStatus('กำลังฟัง... เป่าลองดู');
  rafId = requestAnimationFrame(loop);
}
function stopMic(){
  if (rafId) cancelAnimationFrame(rafId);
  if (source) source.disconnect();
  if (analyser) analyser.disconnect();
  if (micStream) micStream.getTracks().forEach(t=>t.stop());
  if (audioCtx) audioCtx.close();
  audioCtx = analyser = dataArray = source = rafId = micStream = null;
  aboveSince = null;
  setStatus('ไมโครโฟนถูกหยุดแล้ว');
}

// พยายามเริ่มอัตโนมัติหรือใช้ gesture
const overlay = document.getElementById('startOverlay');
async function tryAutoStartOrBindGesture(){
  if (navigator.permissions && navigator.permissions.query){
    try{
      const perm = await navigator.permissions.query({ name: 'microphone' });
      if (perm.state === 'granted'){
        overlay.classList.add('hidden');
        await startMic();
        return;
      }
      perm.onchange = () => {
        if (perm.state === 'granted'){
          overlay.classList.add('hidden');
          startMic();
        }
      };
    }catch(e){ console.warn(e); }
  }
  const startHandler = async () => {
    overlay.classList.add('hidden');
    if (audioCtx && audioCtx.state === 'suspended') {
      await audioCtx.resume().catch(()=>{});
    }
    await startMic();
    window.removeEventListener('pointerdown', startHandler);
  };
  window.addEventListener('pointerdown', startHandler, { once: true, passive: true });
  window.addEventListener('keydown', function kd(){
    overlay.classList.add('hidden');
    startMic();
    window.removeEventListener('keydown', kd);
  }, { once:true });
}
tryAutoStartOrBindGesture();

// ปุ่มทดสอบ
const demoBlow = document.getElementById('demoBlow');
if (demoBlow) demoBlow.addEventListener('click', ()=>{ if (!extinguished) extinguishCandles(); });
// ปุ่ม reset
const resetBtn = document.getElementById('resetBtn');
if (resetBtn) resetBtn.addEventListener('click', ()=>{
  extinguished = false; aboveSince = null;
  flames.forEach(f=>{
    f.classList.remove('out');
    requestAnimationFrame(()=> f.classList.add('alive'));
  });
  setStatus('จุดเทียนใหม่แล้ว — พร้อมเป่าอีกครั้ง');
});

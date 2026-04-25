// avsTCcore.mjs — TC/FPS core (CFR implemented; DF hooks ready)

const CANON_FPS = [23.976, 24, 25, 29.97, 30, 50, 59.94, 60];

function nearly(a, b, tol = 1e-6) { return Math.abs(a - b) <= tol; }
function roundFpsInt(fps) { return Math.round((+fps || 0) * 1000) / 1000; }

export function isDropFrame(fps) {
  const f = roundFpsInt(fps);
  return nearly(f, 29.97, 0.02) || nearly(f, 59.94, 0.02);
}

export function snapFps(value) {
  const v = +value;
  if (!isFinite(v)) return null;
  let best = null, dm = 1e9;
  for (const c of CANON_FPS) {
    const d = Math.abs(v - c);
    if (d < dm) { dm = d; best = c; }
  }
  const tol = (nearly(best, 23.976, 0.001) || nearly(best, 24, 0.001)) ? 0.05
            : (nearly(best, 29.97, 0.001) || nearly(best, 59.94, 0.001)) ? 0.15
            : 0.05;
  return dm <= tol ? best : null;
}

export function describeFps(fps, dropFrame = false) {
  const f = roundFpsInt(fps);
  if (nearly(f, 23.976, 0.02)) return '23.976 (24000/1001)';
  if (nearly(f, 29.97, 0.02)) return dropFrame ? '29.97 DF' : '29.97 (30000/1001)';
  if (nearly(f, 59.94, 0.02)) return dropFrame ? '59.94 DF' : '59.94 (60000/1001)';
  return String(f);
}

// ---- CFR conversions ----

export function secondsToFrames(seconds, fps) {
  const f = roundFpsInt(fps);
  return Math.round(Math.max(0, +seconds || 0) * f);
}

export function framesToSeconds(frames, fps) {
  const f = roundFpsInt(fps);
  return (Math.max(0, Math.floor(+frames || 0))) / (f || 1);
}

export function framesToTC(frames, fps, dropFrame = false) {
  const fInt = Math.max(1, Math.round(roundFpsInt(fps)));
  const frTotal = Math.max(0, Math.floor(+frames || 0));

  if (dropFrame && isDropFrame(fps)) {
    const is5994 = nearly(roundFpsInt(fps), 59.94, 0.02);
    const nominal = is5994 ? 60 : 30;
    const df = is5994 ? 4 : 2; // drop-frames per drop-minute
    const f10 = nominal * 60 * 10 - df * 9; // frames per 10-minute block

    let fr = frTotal;
    const tenMinBlocks = Math.floor(fr / f10);
    fr = fr % f10;
    // minutes within block (0..9)
    let minInBlock = 0;
    for (let i = 0; i < 9; i++) { // first 9 minutes are drop minutes
      const framesInMinute = nominal * 60 - df;
      if (fr >= framesInMinute) { fr -= framesInMinute; minInBlock++; }
      else break;
    }
    if (minInBlock === 9) { // 10th minute (no drop)
      const framesInMinute10 = nominal * 60;
      if (fr >= framesInMinute10) { fr -= framesInMinute10; minInBlock++; }
    }
    const totalMinutes = tenMinBlocks * 10 + minInBlock;
    const hh = Math.floor(totalMinutes / 60);
    const mm = totalMinutes % 60;
    const ss = Math.floor(fr / nominal);
    const ff = fr % nominal;
    const p2 = (n) => String(n).padStart(2, '0');
    const p2f = (n) => String(n).padStart(2, '0');
    return `${p2(hh)}:${p2(mm)}:${p2(ss)}:${p2f(ff)}`;
  }

  // CFR path
  const totalSec = Math.floor(frTotal / fInt);
  const ff = frTotal % fInt;
  const hh = Math.floor(totalSec / 3600);
  const mm = Math.floor((totalSec % 3600) / 60);
  const ss = totalSec % 60;
  const p2 = (n) => String(n).padStart(2, '0');
  const p2f = (n) => String(n).padStart(2, '0');
  return `${p2(hh)}:${p2(mm)}:${p2(ss)}:${p2f(ff)}`;
}

export function tcToFrames(tc, fps, dropFrame = false) {
  const s = String(tc || '').trim();
  const m = s.match(/^(\d{2}):(\d{2}):(\d{2}):(\d{2})$/);
  if (!m) throw new Error(`Neispravan TC: ${tc}`);
  const hh = +m[1], mm = +m[2], ss = +m[3], ff = +m[4];
  if (!isFinite(hh + mm + ss + ff)) throw new Error(`Neispravan TC: ${tc}`);

  if (dropFrame && isDropFrame(fps)) {
    const is5994 = nearly(roundFpsInt(fps), 59.94, 0.02);
    const nominal = is5994 ? 60 : 30;
    const df = is5994 ? 4 : 2;
    const totalMinutes = hh * 60 + mm;
    const dropped = df * (totalMinutes - Math.floor(totalMinutes / 10));
    return (((hh * 3600) + (mm * 60) + ss) * nominal) + Math.min(Math.max(0, ff), nominal - 1) - dropped;
  }

  const f = Math.max(1, Math.round(roundFpsInt(fps)));
  return (((hh * 3600) + (mm * 60) + ss) * f) + Math.min(Math.max(0, ff), f - 1);
}

export function convertTC(tc, fpsSrc, fpsDst, dropSrc = false, dropDst = false) {
  const fr = tcToFrames(tc, fpsSrc, dropSrc && isDropFrame(fpsSrc));
  // Computing via the seconds domain is "more accurate" for CFR→CFR; for DF
  // we still map via frames, since framesToSeconds for DF is not a precise
  // model (nominal fps != real timebase)
  const frDst = Math.round(fr * (roundFpsInt(fpsDst) / roundFpsInt(fpsSrc)));
  return framesToTC(frDst, fpsDst, dropDst && isDropFrame(fpsDst));
}

export function durationTC(startTC, endTC, fps, dropFrame = false) {
  const a = tcToFrames(startTC, fps, dropFrame);
  const b = tcToFrames(endTC, fps, dropFrame);
  const d = Math.max(0, b - a);
  return framesToTC(d, fps, dropFrame);
}

export function addFrames(tc, deltaFrames, fps, dropFrame = false) {
  const base = tcToFrames(tc, fps, dropFrame);
  const total = Math.max(0, base + Math.floor(+deltaFrames || 0));
  return framesToTC(total, fps, dropFrame);
}

// Named export bundle (optional common import style)
export default {
  framesToTC,
  tcToFrames,
  secondsToFrames,
  framesToSeconds,
  isDropFrame,
  snapFps,
  describeFps,
  convertTC,
  durationTC,
  addFrames,
};

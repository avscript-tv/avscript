/* MP4Box.js-based header FPS scan (fast, robust, no decode). */
try { importScripts('mp4box.all.min.js'); } catch (e) {
  try { importScripts('mp4box.js'); } catch (_) {}
}

self.onmessage = function(ev){
  const { cmd, file } = ev.data || {};
  if(cmd !== 'scan' || !file){ self.postMessage({ ok:false, error:'bad-cmd' }); return; }
  if (typeof MP4Box === 'undefined' || !MP4Box || !MP4Box.createFile){
    self.postMessage({ ok:false, error:'mp4box-not-loaded' });
    return;
  }
  try{
    const mp4box = MP4Box.createFile();
    let ready = false; let done = false;
    const CHUNK = 1024*1024; // 1MB
    const reader = new FileReaderSync();
    mp4box.onReady = function(info){
      try{
        ready = true;
        // Find first video track
        const vt = (info && info.tracks || []).find(t => t.video || t.type === 'video');
        if(!vt){ self.postMessage({ ok:false, error:'no-video-track' }); done = true; return; }
        const timescale = vt.timescale || info.timescale || 0;
        const duration = vt.duration || info.duration || 0; // in timescale units
        const nb = vt.nb_samples || 0;
        let fps = null, durationSec = null;
        if(timescale && duration>0 && nb>0){ durationSec = duration / timescale; fps = nb / durationSec; }
        // Dimensions
        let w = vt.video && (vt.video.width || vt.video.display_width) || vt.track_width || null;
        let h = vt.video && (vt.video.height || vt.video.display_height) || vt.track_height || null;
        // Basic sanity
        if (fps && (fps<1 || fps>240)) fps = null;
        if (w && (w<8 || w>10000)) w = null;
        if (h && (h<8 || h>10000)) h = null;
        const snapped = (function(f){ if(!f) return null; const cand=[23.976,24,25,29.97,30,50,59.94,60]; let best=null, dm=1e9; for(const c of cand){ const d=Math.abs(f-c); if(d<dm){dm=d; best=c;} } return dm<=0.05?best:null; })(fps);
        self.postMessage({ ok:true, result:{ fps, snappedFps:snapped, vfrHint:false, width:w, height:h, duration:durationSec } });
        done = true;
      }catch(e){ self.postMessage({ ok:false, error:(e&&e.message)||String(e) }); done = true; }
    };
    mp4box.onError = function(e){ if(!done){ self.postMessage({ ok:false, error:(e&&e.message)||String(e) }); done = true; } };

    let offset = 0; const total = file.size||0; let loops=0;
    while(!done && offset < total && loops < 2048){
      const blob = file.slice(offset, Math.min(offset+CHUNK, total));
      const buf = reader.readAsArrayBuffer(blob); buf.fileStart = offset;
      mp4box.appendBuffer(buf);
      offset += buf.byteLength; loops++;
      if (ready) break; // we have moov
    }
    if(!done){
      try { mp4box.flush(); } catch(_){}
    }
    if(!done){ self.postMessage({ ok:false, error:'no-moov-or-parse' }); }
  }catch(e){ self.postMessage({ ok:false, error:(e&&e.message)||String(e) }); }
};

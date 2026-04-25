/* Quick MP4 header parser to estimate FPS without full decode.
 * Strategy: scan top-level atoms to find 'moov', then parse video trak mdia(mdhd, hdlr), stbl(stts), tkhd for width/height.
 * Returns { fps, vfrHint, snappedFps, width, height, duration } or error.
 */

function readSlice(file, start, len){
  const fr = new FileReaderSync();
  const blob = file.slice(start, start+len);
  return new DataView(fr.readAsArrayBuffer(blob));
}

function readUint32(dv, off){ return dv.getUint32(off, false); }
function readUint64(dv, off){ const hi = dv.getUint32(off, false), lo = dv.getUint32(off+4, false); return hi*4294967296 + lo; }
function readStr(dv, off, n){ let s=''; for(let i=0;i<n;i++){ s+= String.fromCharCode(dv.getUint8(off+i)); } return s; }

function readAtomHeader(file, pos){
  if(pos+8>file.size) return null;
  const h = readSlice(file, pos, 8);
  let size = readUint32(h,0);
  const type = readStr(h,4,4);
  if(size === 1){ // extended
    const eh = readSlice(file, pos+8, 8);
    size = readUint64(eh,0);
    return { size, type, header: 16 };
  }
  return { size, type, header: 8 };
}

function findMoov(file){
  let pos = 0; const maxIter = 100000;
  for(let i=0;i<maxIter && pos+8<=file.size;i++){
    const h = readAtomHeader(file, pos);
    if(!h || !h.size || h.size<8) return null;
    if(h.type === 'moov'){ return { offset: pos, size: h.size, header: h.header}; }
    // guard against insane sizes
    if(pos + h.size > file.size) return null;
    pos += h.size;
  }
  return null;
}

function walkAtoms(dv, off, len, cb){
  let p = off, end = off + len;
  while(p + 8 <= end){
    const size = dv.getUint32(p, false); const type = readStr(dv, p+4, 4);
    if(size < 8) break;
    const hdr = 8;
    cb({type, offset:p, size, header:hdr});
    p += size;
  }
}

function parseMoov(buf){
  // Find video trak
  const dv = buf; let video = null; let mvhd = null;
  walkAtoms(dv, 0, dv.byteLength, (moov)=>{
    if(moov.type==='mvhd'){ mvhd = moov; }
    if(moov.type==='trak'){
      // inside trak
      let handler = null, mdhd = null, stts = null, tkhd=null;
      walkAtoms(dv, moov.offset+8, moov.size-8, (trakChild)=>{
        if(trakChild.type==='tkhd'){ tkhd = trakChild; }
        if(trakChild.type==='mdia'){
          walkAtoms(dv, trakChild.offset+8, trakChild.size-8, (mdiaChild)=>{
            if(mdiaChild.type==='hdlr'){ handler = mdiaChild; }
            if(mdiaChild.type==='mdhd'){ mdhd = mdiaChild; }
            if(mdiaChild.type==='minf'){
              walkAtoms(dv, mdiaChild.offset+8, mdiaChild.size-8, (minfChild)=>{
                if(minfChild.type==='stbl'){
                  walkAtoms(dv, minfChild.offset+8, minfChild.size-8, (stblChild)=>{
                    if(stblChild.type==='stts'){ stts = stblChild; }
                  });
                }
              });
            }
          });
        }
      });
      if(handler){
        const ver = dv.getUint8(handler.offset+8);
        const nameType = readStr(dv, handler.offset+16, 4); // handler_type
        const isVideo = (nameType==='vide');
        if(isVideo){ video = { tkhd, mdhd, stts }; }
      }
    }
  });
  // Extract width/height from tkhd (fixed-point 16.16)
  let width=null, height=null;
  if(video && video.tkhd){
    const off = video.tkhd.offset; const ver = dv.getUint8(off+8);
    let p = off + 12; // after version+flags
    // creation_time, modification_time
    if (ver===1){ p += 8 + 8; } else { p += 4 + 4; }
    p += 4; // track_ID
    p += 4; // reserved
    // duration
    if (ver===1){ p += 8; } else { p += 4; }
    p += 8; // reserved (2x4)
    p += 2 + 2; // layer, alternate_group
    p += 2; // volume
    p += 2; // reserved
    p += 36; // matrix
    if (p + 8 <= off + video.tkhd.size){
      width  = dv.getUint32(p,   false) / 65536;
      height = dv.getUint32(p+4, false) / 65536;
    }
  }
  // Timescale and duration from mdhd
  let timescale=null, durationTicks=null;
  if(video && video.mdhd){
    const off = video.mdhd.offset; const ver = dv.getUint8(off+8);
    let p = off + 12; // after version+flags
    if (ver===1){
      p += 8 + 8; // creation, modification
      timescale = dv.getUint32(p, false); p += 4;
      durationTicks = readUint64(dv, p);
    } else {
      p += 4 + 4; // creation, modification
      timescale = dv.getUint32(p, false); p += 4;
      durationTicks = dv.getUint32(p, false);
    }
  }
  // STTS to compute frames and duration
  let frames=0, ticks=0, vfrHint=false;
  if(video && video.stts){
    const off = video.stts.offset; const ver = dv.getUint8(off+8); const entryCount = dv.getUint32(off+12,false); let p=off+16; let lastDelta=null;
    for(let i=0;i<entryCount;i++){
      if(p+8>off+video.stts.size) break;
      const count = dv.getUint32(p,false); const delta = dv.getUint32(p+4,false);
      frames += count; ticks += count * delta; if(lastDelta!==null && lastDelta!==delta) vfrHint=true; lastDelta=delta; p+=8;
    }
  }
  let fps=null; let durationSec=null;
  // Prefer mdhd duration if available; otherwise derive from stts ticks
  if (timescale && durationTicks && durationTicks>0){ durationSec = durationTicks / timescale; }
  else if (timescale && ticks>0){ durationSec = ticks / timescale; }
  if (durationSec && frames>0){ fps = frames / durationSec; }
  // Basic sanity clamps
  if (fps && (fps<1 || fps>240)) fps = null;
  if (width && (width<8 || width>10000)) width = null;
  if (height && (height<8 || height>10000)) height = null;
  return { fps, width, height, durationSec, vfrHint };
}

self.onmessage = function(ev){
  const { cmd, file } = ev.data || {};
  if(cmd!=='scan' || !file) return;
  try{
    const moov = findMoov(file);
    if(!moov){ self.postMessage({ ok:false, error:'no-moov' }); return; }
    const moovBuf = readSlice(file, moov.offset+moov.header, moov.size - moov.header);
    const res = parseMoov(moovBuf);
    if(res && res.fps){
      const snapped = (function(f){const cand=[23.976,24,25,29.97,30,50,59.94,60]; let best=null,dm=1e9; for(let c of cand){const d=Math.abs(f-c); if(d<dm){dm=d;best=c;}} return dm<=0.05?best:null;})(res.fps);
      self.postMessage({ ok:true, result:{ fps:res.fps, snappedFps:snapped, vfrHint:!!res.vfrHint, width:res.width, height:res.height, duration:res.durationSec } });
    } else {
      self.postMessage({ ok:false, error:'parse-failed' });
    }
  }catch(e){ self.postMessage({ ok:false, error:(e&&e.message)||String(e) }); }
};

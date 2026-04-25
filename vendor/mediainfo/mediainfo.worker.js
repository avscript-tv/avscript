/* Dedicated worker to run MediaInfo without blocking the UI. */
// Load WASM build only — MediaInfo.js (5MB asm.js) is intentionally skipped:
// it overwrites MediaInfoWasm.js and takes >7s to JIT-compile, exceeding the idle timeout.
try { importScripts('MediaInfoWasm.js'); } catch (e) {}

async function instantiateMI() {
  const factories = [];
  if (typeof MediaInfo === 'function') factories.push({ name: 'MediaInfo', fn: MediaInfo });
  if (typeof MediaInfoWasm === 'function') factories.push({ name: 'MediaInfoWasm', fn: MediaInfoWasm });
  if (typeof MediaInfoModule === 'function') factories.push({ name: 'MediaInfoModule', fn: MediaInfoModule });
  if (typeof MediaInfoLib === 'function') factories.push({ name: 'MediaInfoLib', fn: MediaInfoLib });
  let lastErr = null;
  for (const f of factories) {
    try {
      if (f.name === 'MediaInfoLib') {
        const mod = f.fn({ locateFile: (p) => p });
        const inst = (typeof Promise !== 'undefined' && mod instanceof Promise) ? await mod : mod;
        return { factory: f.name, module: inst };
      } else {
        const inst = await f.fn({ format: 'object', locateFile: (p) => p });
        return { factory: f.name, module: inst };
      }
    } catch (e) { lastErr = e; }
  }
  throw lastErr || new Error('No MediaInfo factory available');
}

function analyzeWithLib(Module, file) {
  return new Promise((resolve) => {
    const CHUNK = 1024 * 1024;
    const mi = new Module.MediaInfo();
    let finished = false;
    const total = file.size || 0;
    function cleanup() { try { mi.Close(); } catch (e) {} try { mi.delete && mi.delete(); } catch (e) {} }
    try { mi.Option('Output', 'JSON'); } catch (e) {}
    try { mi.Option('File_FileName', file.name || ''); } catch (e) {}
    mi.Open_Buffer_Init(total, 0);
    const reader = new FileReaderSync();
    let offset = 0;
    while (!finished) {
      const blob = file.slice(offset, Math.min(offset + CHUNK, total));
      const buf = reader.readAsArrayBuffer(blob);
      const state = mi.Open_Buffer_Continue(buf);
      const seekTo = mi.Open_Buffer_Continue_Goto_Get();
      if (seekTo !== -1) {
        offset = seekTo;
        mi.Open_Buffer_Init(total, seekTo);
      } else {
        offset += (buf ? buf.byteLength : 0);
      }
      // send progress each chunk
      self.postMessage({ type: 'progress', loaded: offset, total });
      if ((state & 0x08) || (buf && buf.byteLength === 0) || offset >= total) {
        mi.Open_Buffer_Finalize();
        const json = mi.Inform();
        cleanup();
        try { resolve(JSON.parse(json)); } catch (e) { resolve(null); }
        finished = true;
      }
    }
  });
}

self.onmessage = async (ev) => {
  const { cmd, file } = ev.data || {};
  if (cmd === 'ping') {
    try {
      const { factory } = await instantiateMI();
      self.postMessage({ type: 'ready', ok: true, factory });
    } catch (e) {
      self.postMessage({ type: 'ready', ok: false, error: (e && e.message) || String(e) });
    }
    return;
  }
  if (cmd !== 'analyze' || !file) return;
  try {
    const { factory, module } = await instantiateMI();
    let result = null;
    if (factory === 'MediaInfoLib') {
      result = await analyzeWithLib(module, file);
    } else {
      // npm-style API exposes analyzeData; fall back to lib-style if not present
      if (typeof module.analyzeData === 'function') {
        const res = await module.analyzeData(file.size, (chunkSize, offset) => file.slice(offset, offset + chunkSize).arrayBuffer());
        result = res;
      } else if (module && module.MediaInfo) {
        result = await analyzeWithLib(module, file);
      }
    }
    self.postMessage({ type: 'result', ok: true, result, factory });
  } catch (e) {
    self.postMessage({ type: 'result', ok: false, error: (e && e.message) || String(e) });
  }
};

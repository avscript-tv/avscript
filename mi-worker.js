/* MediaInfo worker: runs MediaInfoLib in a Web Worker to keep UI responsive. */
self.MI_STATE = { base: null, Module: null };

async function loadScripts(candidates) {
  for (const url of candidates) {
    try { self.importScripts(url); return url; } catch (e) { /* try next */ }
  }
  return null;
}

self.onmessage = async function (ev) {
  const msg = ev.data || {};
  if (msg.type === 'init') {
    try {
      const base = (msg.base || '').replace(/\/?$/, '/');
      const scripts = [
        base + 'MediaInfoWasm.js',
        base + 'MediaInfo.js',
      ];
      const ok = await loadScripts(scripts);
      if (!ok || typeof self.MediaInfoLib !== 'function') {
        self.postMessage({ type: 'init-error', error: 'MediaInfoLib not available' });
        return;
      }
      // Create Module with locateFile so .wasm/.mem load from base
      const mod = self.MediaInfoLib({ locateFile: function (p) { return base + p; } });
      const Module = (typeof Promise !== 'undefined' && mod instanceof Promise) ? await mod : mod;
      self.MI_STATE.base = base; self.MI_STATE.Module = Module;
      self.postMessage({ type: 'inited' });
    } catch (err) {
      self.postMessage({ type: 'init-error', error: (err && err.message) || String(err) });
    }
    return;
  }

  if (msg.type === 'start') {
    try {
      const Module = self.MI_STATE.Module; if (!Module) throw new Error('Module not initialized');
      const inst = new Module.MediaInfo();
      inst.Option('Output', 'JSON');
      try { inst.Option('File_FileName', msg.name || ''); } catch (e) {}
      inst.Open_Buffer_Init(msg.size || 0, 0);
      self.MI_STATE.inst = inst; self.MI_STATE.offset = 0; self.MI_STATE.size = msg.size || 0;
      self.postMessage({ type: 'started' });
    } catch (err) {
      self.postMessage({ type: 'error', error: (err && err.message) || String(err) });
    }
    return;
  }

  if (msg.type === 'chunk') {
    try {
      const inst = self.MI_STATE.inst; if (!inst) throw new Error('Not started');
      const buf = msg.buf || new ArrayBuffer(0);
      const state = inst.Open_Buffer_Continue(buf);
      const seekTo = inst.Open_Buffer_Continue_Goto_Get();
      if (seekTo !== -1) {
        inst.Open_Buffer_Init(self.MI_STATE.size || 0, seekTo);
        self.MI_STATE.offset = seekTo;
        self.postMessage({ type: 'seek', offset: seekTo });
        return;
      } else {
        self.MI_STATE.offset += buf.byteLength || 0;
      }
      // Bit 3 set means finalized
      if ((state & 0x08) || (buf && buf.byteLength === 0) || (self.MI_STATE.offset >= (self.MI_STATE.size || 0))) {
        inst.Open_Buffer_Finalize();
        const json = inst.Inform();
        try { inst.Close(); } catch (e) {}
        try { inst.delete && inst.delete(); } catch (e) {}
        delete self.MI_STATE.inst;
        self.postMessage({ type: 'done', result: json });
        return;
      }
      self.postMessage({ type: 'progress', offset: self.MI_STATE.offset, size: self.MI_STATE.size });
    } catch (err) {
      self.postMessage({ type: 'error', error: (err && err.message) || String(err) });
    }
    return;
  }
};


const TYPES = ['video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];

// Plays the letter once and records it. Aborting `signal` stops early.
export function record(engine, { signal, onProgress }) {
  return new Promise((resolve, reject) => {
    const type = TYPES.find((m) => window.MediaRecorder?.isTypeSupported(m));
    if (!type || !engine.canvas.captureStream) return reject(new Error('unsupported'));
    if (signal.aborted) return reject(new Error('cancel'));

    const stream = engine.canvas.captureStream(30);
    const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 9e6 });
    const parts = [];
    let failed = null;
    const stop = () => { if (rec.state !== 'inactive') rec.stop(); };
    const abort = () => { engine.pause(); if (rec.state === 'inactive') { finish(); reject(new Error('cancel')); } else stop(); };
    // Browsers stop drawing hidden tabs, so hold the recording until it's back.
    const visibility = () => {
      if (rec.state === 'inactive') return;
      if (document.hidden) { rec.pause(); engine.pause(); } else { rec.resume(); engine.play(); }
    };
    const timer = setInterval(() => {
      const { t, duration } = engine.getSnapshot();
      onProgress(Math.round((t / duration) * 100));
    }, 250);
    const finish = () => {
      clearInterval(timer);
      engine.clearEnd();
      signal.removeEventListener('abort', abort);
      document.removeEventListener('visibilitychange', visibility);
      stream.getTracks().forEach((track) => track.stop());
    };

    rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    rec.onerror = (e) => { failed = e.error || new Error('recorder'); engine.pause(); stop(); };
    rec.onstop = () => {
      finish();
      if (failed) reject(failed);
      else if (signal.aborted) reject(new Error('cancel'));
      else resolve({ blob: new Blob(parts, { type: type.split(';')[0] }), ext: type.includes('mp4') ? 'mp4' : 'webm' });
    };
    signal.addEventListener('abort', abort);
    document.addEventListener('visibilitychange', visibility);
    engine.seek(0);
    rec.start(500);
    engine.play({ from: 0, done: () => setTimeout(stop, 250) });
  });
}

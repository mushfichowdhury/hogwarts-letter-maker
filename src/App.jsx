import { useEffect, useRef, useState } from 'react';
import JSZip from 'jszip';
import Player, { usePlayback } from './Player';
import { createEngine, loadAssets, MOMENTS } from './engine';
import { parseGuests } from './guests';
import { PRESETS, SHAPES, WAX } from './presets';
import { record } from './recorder';
import { canSave, letterName, saveFile } from './saveFile';
import { store } from './storage';

const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

function Field({ id, label, rows, ...rest }) {
  const Tag = rows ? 'textarea' : 'input';
  return (
    <>
      <label htmlFor={id}>{label}</label>
      <Tag id={id} {...(rows ? { rows } : { type: 'text' })} {...rest} />
    </>
  );
}

export default function App({ initial }) {
  const [letter, setLetter] = useState(initial);
  const [engine, setEngine] = useState(null);
  const [job, setJob] = useState(null);
  const [saving, setSaving] = useState(true);
  const [message, setMessage] = useState('Videos record at playing speed, about 15 to 20 seconds each. Keep this tab open.');
  const canvasRef = useRef(null);
  const { capped } = usePlayback(engine);
  const guests = parseGuests(letter.names);
  const busy = !!job;

  useEffect(() => {
    let live = true;
    const e = createEngine(canvasRef.current, initial);
    e.seek(calm ? MOMENTS.end : 1.6);
    setEngine(e);
    loadAssets().then(() => {
      if (!live) return;
      e.refresh();
      const { t, playing } = e.getSnapshot();
      if (!calm && !playing && t === 1.6) e.play({ from: 0 });
    });
    canSave.then((ok) => {
      if (!live || ok) return;
      setSaving(false);
      setMessage('Saving is not available in this view. You can still play letters full screen.');
    });
    return () => { live = false; e.destroy(); };
  }, [initial]);

  useEffect(() => {
    store(letter);
    window.claude?.hot?.snapshot?.(() => ({ S: letter }));
  }, [letter]);

  // Apply a change and jump to the moment of the animation where it shows.
  const change = (patch, moment) => {
    const next = { ...letter, ...patch };
    next.who = Math.min(next.who, parseGuests(next.names).length - 1);
    setLetter(next);
    engine?.update(next);
    if (moment !== undefined) engine?.seek(moment);
  };
  const field = (key, moment = MOMENTS.end) => ({
    id: key, value: letter[key], disabled: busy, onChange: (e) => change({ [key]: e.target.value }, moment),
  });
  const pickGuest = (who) => {
    change({ who }, calm ? MOMENTS.end : 0);
    if (!calm) engine.play();
  };

  const run = async (work) => {
    const abort = new AbortController();
    setJob(abort);
    try {
      setMessage(await work(abort.signal));
    } catch (e) {
      setMessage(
        e.message === 'cancel' ? 'Recording cancelled.'
          : e.message === 'unsupported' ? 'This browser can’t record video. Try a current Chrome, Edge or Safari, or save a picture.'
            : 'Something went wrong while recording. Please try again.');
    } finally {
      setJob(null);
      engine.update(letter);
    }
  };
  const progress = (label) => (percent) => setMessage(`${label} ${percent}%. Keep this tab in view.`);

  const saveVideo = () => run(async (signal) => {
    const name = guests[letter.who][0];
    const { blob, ext } = await record(engine, { signal, onProgress: progress(`Recording ${name}’s letter:`) });
    return saveFile(letterName(name, ext), blob);
  });
  const saveAll = () => run(async (signal) => {
    const zip = new JSZip();
    const seen = new Map();
    for (const [i, [name]] of guests.entries()) {
      engine.update({ ...letter, who: i });
      const { blob, ext } = await record(engine, { signal, onProgress: progress(`Recording letter ${i + 1} of ${guests.length}:`) });
      const n = (seen.get(name) ?? 0) + 1;
      seen.set(name, n);
      zip.file(letterName(n > 1 ? `${name} ${n}` : name, ext), blob);
    }
    setMessage('Packing the letters…');
    return saveFile('Hogwarts letters.zip', await zip.generateAsync({ type: 'blob' }));
  });
  const savePicture = () => {
    engine.seek(MOMENTS.end);
    engine.canvas.toBlob(async (blob) => setMessage(await saveFile(letterName(guests[letter.who][0], 'png'), blob)), 'image/png');
  };

  return (
    <main>
      <Player canvasRef={canvasRef} engine={engine} busy={busy} />
      <div>
        <h1>Hogwarts letter maker</h1>
        <p className="soft" style={{ marginBottom: 20 }}>Add your guests, write the invitation, and send each of them their own letter by owl.</p>

        <section>
          <h2>Guests</h2>
          <Field label="One guest per line. Add an address after a comma if you like." rows={4} {...field('names', MOMENTS.address)} />
          <p className="soft" style={{ margin: '12px 0 6px' }}>Show the letter for</p>
          <div id="chips" className="row">
            {guests.map(([name], i) => (
              <button key={i} disabled={busy} aria-pressed={i === letter.who} onClick={() => pickGuest(i)}>{name}</button>
            ))}
          </div>
        </section>

        <section>
          <h2>Invitation</h2>
          <p className="soft" style={{ marginBottom: 8 }}>Start from sample wording, then make it yours.</p>
          <div id="presets" className="row">
            {Object.entries(PRESETS).map(([name, words]) => (
              <button key={name} disabled={busy} onClick={() => change(words, MOMENTS.end)}>{name}</button>
            ))}
          </div>
          <Field label="Letterhead" maxLength={60} {...field('school')} />
          <Field label="Line under the letterhead" maxLength={90} {...field('sub')} />
          <Field label="Your message. {name} becomes the guest’s name." rows={11} {...field('body')} />
          <p id="warn" role="status">{capped && 'This message is too long for one page, so the end is cut off. Try trimming it.'}</p>
          <div className="two">
            <div><Field label="Signed by" maxLength={40} {...field('sign')} /></div>
            <div><Field label="Their title" maxLength={60} {...field('role')} /></div>
          </div>
        </section>

        <section>
          <h2>Look</h2>
          <p className="soft" style={{ marginBottom: 8 }}>Wax seal</p>
          <div id="waxes" className="row">
            {Object.entries(WAX).map(([name, colour]) => (
              <button key={name} className="sw" style={{ background: colour }} title={name} aria-label={name}
                aria-pressed={name === letter.wax} disabled={busy} onClick={() => change({ wax: name }, MOMENTS.seal)} />
            ))}
          </div>
          <p className="soft" style={{ margin: '14px 0 8px' }}>Shape</p>
          <div id="shapes" className="row">
            {Object.keys(SHAPES).map((name) => (
              <button key={name} aria-pressed={name === letter.shape} disabled={busy} onClick={() => change({ shape: name })}>{name}</button>
            ))}
          </div>
        </section>

        <section>
          <h2>Save</h2>
          <div className="row">
            {saving && <>
              <button id="vid" className="main" disabled={busy} onClick={saveVideo}>Save video</button>
              <button id="pic" disabled={busy} onClick={savePicture}>Save picture</button>
              <button id="all" disabled={busy} onClick={saveAll}>Save every guest’s video</button>
            </>}
            {busy && <button id="stop" onClick={() => job.abort()}>Cancel</button>}
          </div>
          <p id="msg" className="soft" role="status">{message}</p>
        </section>
      </div>
    </main>
  );
}

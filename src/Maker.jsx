import { useEffect, useRef, useState } from 'react';
import Letter from './Letter';
import { ADDRESS_LINES, LIMITS, linkFor } from './link';
import { conjureRoom } from './rooms';
import { STANDARD_BODY } from './standard';
import { ADDRESS_MAX, restore, ROOM_MAX, store } from './storage';

const local = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);

// Phone keyboards cover the page instead of resizing it. Follow the part that
// can still be seen, so the letter stays in view while typing.
function useVisibleArea() {
  useEffect(() => {
    const view = window.visualViewport;
    if (!view) return undefined;
    const root = document.documentElement;
    const update = () => {
      if (view.scale > 1.05) return;
      root.style.setProperty('--seen', `${view.height}px`);
      root.style.setProperty('--seen-top', `${view.offsetTop}px`);
      const typing = document.activeElement?.matches('input:not([readonly]),textarea');
      root.classList.toggle('typing', !!typing && matchMedia('(pointer: coarse)').matches && view.height < 560);
    };
    update();
    const events = [[view, 'resize'], [view, 'scroll'], [document, 'focusin'], [document, 'focusout']];
    const later = () => requestAnimationFrame(update);
    events.forEach(([on, name]) => on.addEventListener(name, later));
    return () => {
      events.forEach(([on, name]) => on.removeEventListener(name, later));
      root.classList.remove('typing');
    };
  }, []);
}

// Has anything been written beyond the greeting?
const written = (draft) => draft.body.trim() && draft.body.trim() !== `Dear ${draft.greeted},`;

// Start the letter with "Dear ..." and the standard text, and keep that line in step if the name changes later.
function greet(draft) {
  const name = draft.name.trim(), old = `Dear ${draft.greeted},`;
  if (!written(draft)) return { ...draft, greeted: name, body: `Dear ${name},\n\n${STANDARD_BODY}` };
  if (draft.greeted && draft.body.startsWith(old)) {
    return { ...draft, greeted: name, body: `Dear ${name},${draft.body.slice(old.length)}`.slice(0, LIMITS.body) };
  }
  return draft;
}

const letterFrom = ({ name, room, address, body, sign }) => ({
  name, body, sign, address: [room.trim(), address].filter((part) => part.trim()).join('\n'),
});

function LinkStep({ draft, onEdit }) {
  const link = linkFor(letterFrom(draft));
  const field = useRef(null);
  const [note, setNote] = useState('');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setNote('Link copied.');
    } catch {
      field.current.focus();
      field.current.select();
      setNote(document.execCommand('copy') ? 'Link copied.' : 'Copy the selected link.');
    }
  };
  const share = () => navigator.share({ title: 'A letter for you', url: link }).catch((e) => {
    if (e.name !== 'AbortError') setNote('Sharing didn’t work here. Copy the link instead.');
  });
  return (
    <>
      <h1 tabIndex={-1}>Ready to send</h1>
      <label htmlFor="link">Anyone with this link can read the letter</label>
      <input id="link" ref={field} className="link" readOnly value={link} onFocus={(e) => e.target.select()} />
      {local && <p className="hint">This link opens only on this computer until the site is online.</p>}
      <div className="buttons">
        <button className="main" onClick={copy}>Copy link</button>
        {navigator.share && <button onClick={share}>Share</button>}
        <a className="button" href={link} target="_blank" rel="noreferrer">Preview</a>
        <button onClick={onEdit}>Edit</button>
      </div>
      <p className="note" role="status">{note}</p>
    </>
  );
}

export default function Maker() {
  const [draft, setDraft] = useState(restore);
  const [step, setStep] = useState('front');
  const [caret, setCaret] = useState(null);
  const [note, setNote] = useState('');
  const panel = useRef(null);
  const moved = useRef(false);
  useVisibleArea();

  useEffect(() => { store(draft); }, [draft]);
  useEffect(() => { document.title = 'Hogwarts letter maker'; }, []);
  // Start typing after the greeting, not before it.
  useEffect(() => {
    const body = panel.current.querySelector('#body');
    body?.setSelectionRange(body.value.length, body.value.length);
  }, [step]);
  // Move focus with the step, but to the heading: focusing a field would open the phone keyboard.
  useEffect(() => {
    if (moved.current) panel.current.querySelector('h1').focus({ preventScroll: true });
    moved.current = true;
    panel.current.scrollTop = 0;
  }, [step]);

  const change = (patch) => { setNote(''); setDraft((d) => ({ ...d, ...patch })); };
  const go = (next) => { setNote(''); setCaret(null); setStep(next); };

  const goInside = (e) => {
    e.preventDefault();
    if (!draft.name.trim()) {
      setNote('Who is the letter for? Add their name first.');
      panel.current.querySelector('#name').focus();
      return;
    }
    setDraft(greet);
    go('inside');
  };
  const sealIt = (e) => {
    e.preventDefault();
    if (!written(draft)) {
      setNote('The letter is still empty. Write something first.');
      panel.current.querySelector('#body').focus();
      return;
    }
    go('sealed');
  };
  const track = (e) => setCaret(e.target.selectionStart);

  return (
    <main className="maker">
      <div className="panel" ref={panel}>
        {step === 'front' && (
          <form onSubmit={goInside} noValidate>
            <h1 tabIndex={-1}>Address the letter</h1>
            <label htmlFor="name">Recipient’s name</label>
            <input id="name" type="text" autoComplete="off" autoCapitalize="words" enterKeyHint="next" maxLength={LIMITS.name}
              value={draft.name} aria-invalid={!!note} aria-describedby="note" onChange={(e) => change({ name: e.target.value })} />
            <div className="with-button">
              <label htmlFor="room">Where they sleep</label>
              <button type="button" onClick={() => change({ room: conjureRoom(draft.room) })}>Conjure</button>
            </div>
            <input id="room" type="text" autoComplete="off" autoCapitalize="words" enterKeyHint="next" maxLength={ROOM_MAX}
              placeholder="Or type your own" value={draft.room} onChange={(e) => change({ room: e.target.value })} />
            <label htmlFor="address">Rest of the address</label>
            <textarea id="address" rows={3} autoComplete="off" autoCapitalize="words" maxLength={ADDRESS_MAX}
              placeholder={'4 Privet Drive\nLittle Whinging\nSURREY'}
              value={draft.address} onChange={(e) => change({ address: e.target.value.split('\n').slice(0, ADDRESS_LINES - 1).join('\n') })} />
            <p className="note" id="note" role="alert">{note}</p>
            <div className="buttons"><button className="main">Go inside the letter</button></div>
          </form>
        )}
        {step === 'inside' && (
          <form onSubmit={sealIt} noValidate>
            <h1 tabIndex={-1}>Inside the letter</h1>
            <label htmlFor="body">Your letter</label>
            <textarea id="body" className="long" maxLength={LIMITS.body} value={draft.body} aria-invalid={!!note} aria-describedby="note"
              onChange={(e) => { change({ body: e.target.value }); track(e); }} onSelect={track} />
            <label htmlFor="sign">Signed by</label>
            <input id="sign" type="text" autoComplete="off" autoCapitalize="words" maxLength={LIMITS.sign} value={draft.sign}
              onFocus={() => setCaret('sign')} onChange={(e) => change({ sign: e.target.value })} />
            <p className="note" id="note" role="alert">{note}</p>
            <div className="buttons">
              <button className="main">Seal the letter</button>
              <button type="button" onClick={() => go('front')}>Back to the front</button>
            </div>
          </form>
        )}
        {step === 'sealed' && <LinkStep draft={draft} onEdit={() => go('inside')} />}
      </div>
      <Letter letter={letterFrom(draft)} open={step === 'inside'} speed={1.35} ghost caret={step === 'inside' ? caret : null} />
    </main>
  );
}

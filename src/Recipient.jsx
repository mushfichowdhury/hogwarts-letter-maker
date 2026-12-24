import { useEffect, useMemo, useState } from 'react';
import Letter from './Letter';
import { readLink } from './link';

// Hold the envelope back until its handwriting has loaded, so the font doesn't swap in view.
function useHandwriting() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const show = () => setReady(true);
    const timer = setTimeout(show, 2500);
    document.fonts.load('40px "4 Privet Drive"').then(show, show);
    return () => clearTimeout(timer);
  }, []);
  return ready;
}

export default function Recipient({ hash }) {
  const letter = useMemo(() => readLink(hash), [hash]);
  const [open, setOpen] = useState(false);
  const ready = useHandwriting();

  useEffect(() => { document.title = 'A letter for you'; }, []);

  if (!letter) {
    return (
      <main className="lost">
        <h1>This letter was lost in the post</h1>
        <p>Part of the link is missing. Ask the sender to copy the whole link and send it again.</p>
      </main>
    );
  }
  return (
    <main className={`recipient${ready ? ' is-ready' : ''}`}>
      <Letter letter={letter} open={open} onRest={() => document.querySelector('.recipient .sheet')?.focus({ preventScroll: true })}>
        {!open && <button className="prompt" onClick={() => setOpen(true)}><span>Open your letter</span></button>}
      </Letter>
    </main>
  );
}

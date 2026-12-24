import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ADDRESS_LINES } from './link';
import paper from './assets/paper.webp';
import crest from './assets/crest.webp';
import front from './assets/env-front.webp';
import inside from './assets/env-inside.webp';
import pocket from './assets/env-pocket.webp';
import flap from './assets/env-flap.webp';
import flapInside from './assets/env-flap-inside.webp';
import seal from './assets/seal.webp';
import './letter.css';

const FOLD = 0.43; // height of a folded panel, as a share of the paper's width
const OPENING = 3900; // ms

// 4 Privet Drive only has straight apostrophes. Titles and initials also stay on
// the same line as the name after them. Neither change alters the length.
const handwritten = (s) => s.replace(/[\u2018\u2019]/g, "'").replace(/\b(Mrs?|Ms|Dr|Prof|[A-Z])\. (?=[A-Z])/g, '$1.\u00a0');

const addressLines = (address) =>
  address.split('\n').map((l) => handwritten(l.trim())).filter(Boolean).slice(0, ADDRESS_LINES);

// How far each line steps to the right, as a share of the envelope's width.
const STEPS = [0, 0.03, 0.13, 0.18, 0.24, 0.27];
const PITCH = 0.0755; // distance between lines at normal size, same units as above

// The address is written at one size, as large as the envelope allows. Only a line
// much longer than the rest gets smaller writing, or runs on to a second line.
function layOut(address) {
  const lines = [...address.children];
  const e = address.parentElement.clientWidth, room = address.clientWidth;
  if (!e || !lines.length) return;
  for (const el of lines) { el.classList.remove('wraps'); el.style.setProperty('--fit', 1); el.style.marginLeft = 0; }
  const widths = lines.map((el) => el.offsetWidth);
  const wraps = widths.map((w, i) => w * 0.62 > room && /\s/.test(lines[i].textContent));
  const longest = Math.max(...widths.filter((_, i) => !wraps[i]), room * 0.6);
  const rows = lines.length + wraps.filter(Boolean).length;
  const size = Math.min(1.25, Math.max(0.82, room / longest), address.clientHeight / (rows * PITCH * e));
  lines.forEach((el, i) => {
    const fit = wraps[i] ? Math.min(size, 0.8, (room * 1.7) / widths[i]) : Math.min(size, room / widths[i]);
    el.classList.toggle('wraps', wraps[i]);
    el.style.setProperty('--fit', fit);
  });
  // Step the lines, but never past the edge, then centre them as one block.
  const placed = lines.map((el) => el.offsetWidth);
  const steps = placed.map((w, i) => Math.max(0, Math.min(STEPS[i] * e, room - w)));
  const spare = Math.max(0, room - Math.max(...placed.map((w, i) => w + steps[i]))) / 2;
  lines.forEach((el, i) => { el.style.marginLeft = `calc(var(--e) * ${(spare + steps[i]) / e})`; });
}

function Front({ name, address, ghost }) {
  const ref = useRef(null);
  const lines = [handwritten(name.trim()), ...addressLines(address)].filter(Boolean);
  const text = lines.map((l, i) => (i < lines.length - 1 && !/[,.;:!?]$/.test(l) ? `${l},` : l));
  const shown = text.length || !ghost ? text : ['Their name,', 'Their address'];
  const key = shown.join('\n');
  useLayoutEffect(() => {
    const fit = () => layOut(ref.current);
    fit();
    document.fonts.addEventListener('loadingdone', fit);
    return () => document.fonts.removeEventListener('loadingdone', fit);
  }, [key]);
  return (
    <div className={`address${text.length ? '' : ' ghost'}`} ref={ref}>
      {shown.map((l, i) => <span key={i} className="line">{l}</span>)}
    </div>
  );
}

// `caret` puts an invisible marker in the text, so the maker can keep the
// words being typed in view.
function Sheet({ name, address, body, sign, ghost, caret, markRef, ...rest }) {
  // Same length as what was typed, so the marker still lands in the right spot.
  const text = handwritten(body);
  const at = typeof caret === 'number' ? Math.min(caret, body.length) : null;
  const mark = <span ref={markRef} />;
  return (
    <div className="sheet" tabIndex={-1} {...rest}>
      <img className="crest" src={crest} alt="" />
      <div className="recipient-block">
        <span>To:</span>
        <div>{[handwritten(name.trim()), ...addressLines(address)].map((l, i) => <div key={i}>{l}</div>)}</div>
      </div>
      <div className="body">
        {body.trim() ? <>{text.slice(0, at ?? undefined)}{at !== null && <>{mark}{text.slice(at)}</>}</>
          : ghost && <span className="ghost">Your letter will be written here.</span>}
      </div>
      {sign.trim() ? <><p className="sign" aria-hidden="true">{sign.trim()}</p><p className="printed">{handwritten(sign.trim())}</p></>
        : ghost && <><p className="sign ghost">Your name</p><p className="printed ghost">Your name</p></>}
      {caret === 'sign' && mark}
      <footer className="foot">
        <p>Hogwarts School <i>of</i> Witchcraft &amp; Wizardry</p>
        <p>Headmaster: Albus Dumbledore</p>
        <p>(Order of Merlin, First Class, Grand Sorc., Chf. Warlock, Supreme Mugwump, International Confed. of Wizards)</p>
      </footer>
    </div>
  );
}

// Every step of the opening, on one shared clock. Closing plays it backwards.
function choreograph(stage, letter) {
  const $ = (s) => letter.querySelector(s);
  const all = [];
  const run = (el, frames) => all.push(el.animate(frames, { duration: OPENING, fill: 'both' }));
  const seen = (el, from, to = 2) => {
    const f = [{ offset: 0, opacity: from > 0 ? 0 : 1 }];
    if (from > 0) f.push({ offset: from, opacity: 0 }, { offset: from, opacity: 1 });
    if (to <= 1) f.push({ offset: to, opacity: 1 }, { offset: to, opacity: 0 });
    f.push({ offset: 1, opacity: to <= 1 ? 0 : 1 });
    run(el, f);
  };
  const soft = 'cubic-bezier(.45,0,.3,1)', out = 'cubic-bezier(.2,.7,.3,1)';
  const view = 'perspective(1500px)';

  const env = $('.env-front'), paper = $('.paper');
  const e = env.offsetWidth, top = env.offsetTop, w = paper.offsetWidth, home = paper.offsetTop;
  const s = (0.9 * e) / w;
  const drop = stage.clientHeight - top + e * 0.4;

  // 1. Turn the envelope over
  run(env, [
    { offset: 0, transform: `${view} rotateY(0deg)`, easing: 'ease-in' },
    { offset: 0.09, transform: `${view} rotateY(90deg)` },
    { offset: 1, transform: `${view} rotateY(90deg)` },
  ]);
  seen(env, 0, 0.09);

  const turned = (deg, y) => `translateY(${y}px) ${view} rotateY(${deg}deg)`;
  for (const el of [$('.env-rear'), $('.env-fore')]) {
    run(el, [
      { offset: 0, transform: turned(-90, 0) },
      { offset: 0.09, transform: turned(-90, 0), easing: 'ease-out' },
      { offset: 0.19, transform: turned(0, 0) },
      { offset: 0.63, transform: turned(0, 0), easing: 'ease-in' },
      { offset: 0.78, transform: turned(0, drop) },
      { offset: 1, transform: turned(0, drop) },
    ]);
    seen(el, 0.09, 0.78);
  }

  // 2. Crack the seal
  for (const [el, m] of [[$('.seal-left'), -1], [$('.seal-right'), 1]]) {
    run(el, [
      { offset: 0, transform: 'none', opacity: 1 },
      { offset: 0.23, transform: 'none', opacity: 1, easing: out },
      { offset: 0.27, transform: `translate(${m * 0.012 * e}px,0) rotate(${m * 3}deg)`, opacity: 1, easing: 'ease-in' },
      { offset: 0.31, transform: `translate(${m * 0.014 * e}px,0) rotate(${m * 3}deg)`, opacity: 1, easing: 'ease-in' },
      { offset: 0.41, transform: `translate(${m * 0.13 * e}px,${0.42 * e}px) rotate(${m * 52}deg)`, opacity: 0 },
      { offset: 1, transform: `translate(${m * 0.13 * e}px,${0.42 * e}px) rotate(${m * 52}deg)`, opacity: 0 },
    ]);
  }

  // 3. Lift the flap: the outside half way, then the inside the rest
  run($('.flap'), [
    { offset: 0, transform: `${view} rotateX(0deg)` },
    { offset: 0.36, transform: `${view} rotateX(0deg)`, easing: 'ease-in' },
    { offset: 0.44, transform: `${view} rotateX(90deg)` },
    { offset: 1, transform: `${view} rotateX(90deg)` },
  ]);
  seen($('.flap'), 0, 0.44);
  run($('.flap-inside'), [
    { offset: 0, transform: `${view} rotateX(90deg)` },
    { offset: 0.44, transform: `${view} rotateX(90deg)`, easing: 'ease-out' },
    { offset: 0.52, transform: `${view} rotateX(180deg)` },
    { offset: 1, transform: `${view} rotateX(180deg)` },
  ]);
  seen($('.flap-inside'), 0.44);

  // 4. Draw out the letter and settle it in place
  const at = (y, k) => `translateY(${y - home}px) scale(${k})`;
  run(paper, [
    { offset: 0, transform: at(top + 0.05 * e, s) },
    { offset: 0.5, transform: at(top + 0.05 * e, s), easing: soft },
    { offset: 0.65, transform: at(top - 0.34 * e, s), easing: soft },
    { offset: 0.78, transform: at(home, 1) },
    { offset: 1, transform: at(home, 1) },
  ]);
  seen(paper, 0.2);

  // 5. Unfold it
  for (const [el, a, b] of [[$('.fold-2'), 0.76, 0.88], [$('.fold-3'), 0.87, 1]]) {
    run(el, [
      { offset: 0, transform: `${view} rotateX(-90deg)` },
      { offset: a, transform: `${view} rotateX(-90deg)`, easing: 'cubic-bezier(.3,.6,.35,1)' },
      { offset: b, transform: `${view} rotateX(0deg)` },
      ...(b < 1 ? [{ offset: 1, transform: `${view} rotateX(0deg)` }] : []),
    ]);
    seen(el, a);
    run(el.querySelector('.shade'), [
      { offset: 0, opacity: 0.55 }, { offset: a, opacity: 0.55 }, { offset: b, opacity: 0 }, ...(b < 1 ? [{ offset: 1, opacity: 0 }] : []),
    ]);
  }
  return all;
}

// For people who ask their device for less motion: a plain cross-fade.
function crossFade(letter) {
  const fade = (el, from, to) => el.animate([{ opacity: from }, { opacity: to }], { duration: 400, fill: 'both' });
  const hide = (s) => letter.querySelector(s).animate([{ opacity: 0 }, { opacity: 0 }], { duration: 400, fill: 'both' });
  return [fade(letter.querySelector('.env-front'), 1, 0), hide('.env-rear'), hide('.env-fore'), hide('.fold-2'), hide('.fold-3'),
    fade(letter.querySelector('.paper'), 0, 1)];
}

const PARTS = [paper, inside, pocket, flap, flapInside, seal, crest];
const readyParts = () => Promise.race([
  Promise.allSettled(PARTS.map((src) => { const i = new Image(); i.src = src; return i.decode(); })),
  new Promise((r) => setTimeout(r, 2000)),
]);

export default function Letter({ letter, open, speed = 1, ghost = false, caret = null, onRest, children }) {
  const [phase, setPhase] = useState(open ? 'open' : 'closed');
  const stageRef = useRef(null), letterRef = useRef(null), markRef = useRef(null);
  const rest = useRef(onRest);
  rest.current = onRest;

  const settled = phase === (open ? 'open' : 'closed');
  useEffect(() => {
    if (!settled) setPhase('moving');
  }, [settled]);

  useLayoutEffect(() => {
    if (phase !== 'moving') return undefined;
    let live = true;
    const stage = stageRef.current;
    stage.scrollTop = 0;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const all = calm ? crossFade(letterRef.current) : choreograph(stage, letterRef.current);
    all.forEach((a) => { a.pause(); a.currentTime = open ? 0 : a.effect.getTiming().duration; });
    readyParts().then(() => {
      if (!live) return;
      all.forEach((a) => { a.playbackRate = (open ? 1 : -1.5) * (calm ? 1 : speed); a.play(); });
      Promise.all(all.map((a) => a.finished)).then(() => {
        if (!live) return;
        setPhase(open ? 'open' : 'closed');
        rest.current?.(open);
      }, () => {});
    });
    return () => { live = false; all.forEach((a) => a.cancel()); };
  }, [phase, open]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep the words being typed in view, also when the phone keyboard opens.
  useEffect(() => {
    if (phase !== 'open' || caret === null) return undefined;
    const stage = stageRef.current;
    const follow = () => {
      if (!markRef.current) return;
      const box = stage.getBoundingClientRect(), y = markRef.current.getBoundingClientRect().bottom - box.top;
      if (y < box.height * 0.2 || y > box.height * 0.8) stage.scrollTop += y - box.height * 0.6;
    };
    follow();
    const observer = new ResizeObserver(follow);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [phase, caret, letter.body, letter.sign]);

  const sheet = { name: letter.name, address: letter.address, body: letter.body, sign: letter.sign, ghost };
  const fold = (n) => (
    <div className={`fold fold-${n}`} aria-hidden="true"><Sheet {...sheet} /><div className="shade" /></div>
  );
  return (
    <div className={`stage${phase === 'open' ? ' can-scroll' : ''}`} ref={stageRef}>
      <div className={`letter is-${phase}`} ref={letterRef} style={{ '--fold': FOLD }}>
        <div className="env env-rear" aria-hidden="true">
          <img src={inside} alt="" />
          <img className="flap-inside" src={flapInside} alt="" />
        </div>
        <div className="paper">
          <Sheet {...sheet} caret={caret} markRef={markRef} />
          {phase === 'moving' && fold(2)}
          {phase === 'moving' && fold(3)}
        </div>
        <div className="env env-fore" aria-hidden="true">
          <img src={pocket} alt="" />
          <img className="flap" src={flap} alt="" />
          <img className="seal seal-left" src={seal} alt="" />
          <img className="seal seal-right" src={seal} alt="" />
        </div>
        <div className="env env-front">
          <img src={front} alt="" />
          <Front name={letter.name} address={letter.address} ghost={ghost} />
        </div>
        {children}
      </div>
    </div>
  );
}

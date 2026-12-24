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
import sealBack from './assets/seal-back.webp';
import sealGlow from './assets/seal-glow.webp';
import './letter.css';

const FOLD = 0.43; // height of a folded panel, as a share of the paper's width
const LONG = 3.5; // a letter more than this many panels tall is folded one more time
const DEPTH = 1200; // px from the reader's eye to the paper, as in letter.css
const THICK = 0.02; // the filled envelope's thickness, as a share of its width
const OPENING = 5000; // ms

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
    // Measure again whenever the envelope or the writing changes size. The first try can
    // come before the page is laid out or the font is in, and Safari may not say so.
    const address = ref.current;
    let frame = 0;
    const fit = () => address.isConnected && layOut(address);
    const again = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(fit); };
    fit();
    const observer = new ResizeObserver(again);
    [address, ...address.children].forEach((el) => observer.observe(el));
    document.fonts.addEventListener('loadingdone', again);
    document.fonts.ready.then(again);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.fonts.removeEventListener('loadingdone', again);
    };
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

// The folded letter below its top panel, as [distance from the top, height] pieces: one
// folded panel (two for a long letter), then short strips that can bend, so the rest
// uncurls like paper. Little is made for the part of a long letter below the screen.
function piecesOf(stage, paper) {
  const w = paper.offsetWidth, fold = w * FOLD, tall = paper.offsetHeight;
  const panels = tall > fold * LONG ? 2 : 1, below = fold * (panels + 1);
  const end = Math.min(tall, Math.max(stage.clientHeight + w * 0.1, below + fold * 0.6));
  const rest = Math.max(end - below, 0), strips = Math.min(5, Math.max(1, Math.round(rest / (w * 0.27))));
  return [
    ...Array.from({ length: panels }, (_, i) => ({ from: fold * (i + 1), height: fold, panel: true })),
    ...Array.from({ length: strips }, (_, i) => ({ from: below + (rest / strips) * i, height: rest / strips })),
  ];
}

const clamp = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => { const t = clamp(x); return t * t * t * (t * (t * 6 - 15) + 10); };

// The angle at each fold of the letter, `u` running from 0 (folded) to 1 (flat).
// Sharp folds go back and forth, then the strips curl away behind. The first fold opens
// first and pulls the next. Every angle only ever eases one way.
const foldAngle = (panels) => (i, count, u) => {
  const way = i % 2 ? 1 : -1, curl = panels % 2 ? -1 : 1;
  const from = i <= panels ? way * (i ? 176 : 178) : curl * Math.min(62, 230 / (count - panels));
  const delay = i <= panels ? i * 0.12 : panels * 0.12 + 0.1 + (i - panels - 1) * 0.045;
  return from * (1 - smooth((u - delay) / (0.98 - delay)));
};

// The flap peels from its tip: the tip turns over first and the bend travels up to
// the hinge. Pieces are [distance from the hinge, height] in envelope widths. The
// last one is stiff, because the wax is on it.
const TIP = 0.262, BENDS = 9;
const FLAP = [...Array.from({ length: BENDS }, (_, i) => [(TIP / BENDS) * i, TIP / BENDS]), [TIP, 0.187]];
const LAG = 0.85;
const peeled = (i, u) => 180 * smooth(u * (1 + LAG) - (1 - i / (FLAP.length - 1)) * LAG);
const peelAngle = (i, count, u) => peeled(i, u) - (i ? peeled(i - 1, u) : 0);

const radians = (deg) => (deg * Math.PI) / 180;
// How dark paper is when it faces `deg` away from the reader, lit from above.
const darkness = (deg) => Math.min(0.68, Math.max(0, 0.42 * (1 - Math.cos(radians(deg))) - 0.4 * Math.sin(radians(deg))));

// Every step of the opening, on one shared clock. Closing plays it backwards.
// Each part makes a single smooth movement: nothing bounces, tilts or doubles back.
function choreograph(stage, letter) {
  const $ = (q) => letter.querySelector(q);
  const all = [];
  const run = (el, frames) => all.push(el.animate(frames, { duration: OPENING, fill: 'both' }));
  // Each stop is [time, value, easing to the next one]; the ends are filled in.
  const track = (el, name, stops) => {
    const frames = stops.map(([offset, value, easing = 'linear']) => ({ offset, [name]: value, easing }));
    if (frames[0].offset > 0) frames.unshift({ ...frames[0], offset: 0, easing: 'linear' });
    if (frames.at(-1).offset < 1) frames.push({ ...frames.at(-1), offset: 1 });
    run(el, frames);
  };
  const seen = (el, from, to = 2) => track(el, 'opacity', [
    ...(from > 0 ? [[from, 0], [from, 1]] : [[0, 1]]), ...(to <= 1 ? [[to, 1], [to, 0]] : []),
  ]);
  const gentle = 'cubic-bezier(.5,0,.25,1)';

  // Bends a chain of pieces between two moments. Each piece is placed by itself, from the
  // sum of the folds above it, and shows whichever side faces the reader. (Nesting the
  // pieces in CSS 3D would do the same, but browsers don't all draw that alike.)
  // Angles are sampled, so each piece can be lit by the direction it really faces.
  // `eye` is the height the reader looks from, `start` where the chain hangs from.
  // `creases` is how many of the first joints are sharp folds; shade runs smoothly across
  // the others. Returns how far the chain reaches down the page, for its shadow.
  const bend = (joints, from, to, angle, creases, start, eye) => {
    const steps = Array.from({ length: 65 }, (_, k) => k / 64), last = joints.length - 1;
    const when = (u) => Math.min(1, from + (to - from) * u);
    const heights = joints.map((el) => parseFloat(getComputedStyle(el).height));
    const facing = steps.map((u) => { let sum = 0; return joints.map((_, i) => (sum += angle(i, joints.length, u))); });
    // Where each piece starts, [down the page, towards the reader], plus the chain's end
    const spots = facing.map((g) => g.reduce((all, deg, i) => {
      const [y, z] = all[i];
      return [...all, [y + heights[i] * Math.cos(radians(deg)), z + heights[i] * Math.sin(radians(deg))]];
    }, [[start, 0]]));
    const onScreen = ([y, z]) => eye + ((y - eye) * DEPTH) / (DEPTH - z);
    const shade = (el, q, value) => {
      const target = el.querySelector(`:scope > ${q}`);
      if (target) track(target, 'opacity', steps.map((u, k) => [when(u), value(facing[k]).toFixed(3)]));
    };
    joints.forEach((el, i) => {
      el.style.transformOrigin = `50% ${eye}px`;
      track(el, 'transform', steps.map((u, k) => {
        const [y, z] = spots[k][i];
        return [when(u), `perspective(${DEPTH}px) translate3d(0,${(y - eye).toFixed(2)}px,${z.toFixed(2)}px) rotateX(${facing[k][i].toFixed(2)}deg) translateY(${eye}px)`];
      }));
      const front = spots.map((spot) => onScreen(spot[i + 1]) >= onScreen(spot[i]));
      for (const [side, flip] of [['.face', 0], ['.back', 180]]) {
        track(el.querySelector(`:scope > ${side}`), 'opacity', steps.map((u, k) => [when(u), front[k] === !flip ? 1 : 0, 'step-end']));
        const own = (g) => darkness(g[i] + flip);
        shade(el, `${side} .shade-top`, (g) => (i >= creases && i > 0 ? (darkness(g[i - 1] + flip) + own(g)) / 2 : own(g)));
        shade(el, `${side} .shade-foot`, (g) => (i >= creases - 1 && i < last ? (own(g) + darkness(g[i + 1] + flip)) / 2 : own(g)));
      }
    });
    return steps.map((u, k) => [when(u), Math.max(0, ...spots[k].slice(1).map(onScreen)) - start]);
  };

  const front = $('.env-front'), paper = $('.paper');
  const e = front.offsetWidth, top = front.offsetTop, w = paper.offsetWidth, home = paper.offsetTop;
  const s = (0.9 * e) / w;
  const drop = stage.clientHeight - top + e * 0.55;
  // On a short screen the envelope sinks while the flap opens, so the seal stays in view.
  const sink = Math.max(0, e * 0.533 + 10 - top);

  // 1. Turn the envelope over. It is a slab: front, back and a paper edge between them.
  const thick = e * THICK;
  const env = (y, turn) => `translateY(${y}px) perspective(1300px) translateZ(${-thick / 2}px) rotateY(${turn}deg) translateZ(${thick / 2}px)`;
  const side = (turn) => `perspective(1300px) translateZ(${-thick / 2}px) rotateY(${turn}deg) translateX(${-e / 2}px) rotateY(-90deg)`;
  track(front, 'transform', [[0, env(0, 0), 'ease-in'], [0.08, env(0, 90)]]);
  seen(front, 0, 0.08);
  track($('.env-side'), 'transform', [[0, side(0), 'ease-in'], [0.08, side(90), 'ease-out'], [0.16, side(180)]]);
  seen($('.env-side'), 0, 0.16);
  for (const el of [$('.env-rear'), $('.env-fore')]) {
    // It later slides down and away, leaving the letter behind
    track(el, 'transform', [[0.08, env(0, -90), 'ease-out'], [0.16, env(0, 0)], [0.27, env(0, 0), 'ease-in-out'], [0.5, env(sink, 0)], [0.55, env(sink, 0), 'cubic-bezier(.55,0,.6,1)'], [0.78, env(drop, 0)]]);
    seen(el, 0.08, 0.78);
  }

  // 2. The crest glows
  track($('.seal-glow'), 'opacity', [[0.16, 0, 'ease-in-out'], [0.25, 1, 'ease-in-out'], [0.38, 0]]);

  // 3. The flap peels open, and the shadow under it draws back as it goes
  const peel = bend([...letter.querySelectorAll('.flap .joint')], 0.27, 0.56, peelAngle, 0, 0, e * 0.314);
  const whole = peel[0][1];
  track($('.flap-shadow'), 'transform', peel.map(([t, far]) => [t, `scaleY(${Math.max(0.02, far / whole).toFixed(4)})`]));
  track($('.flap-shadow'), 'opacity', [[0.27, 0.55], [0.5, 0.35], [0.56, 0]]);
  // Once open it belongs behind the letter, so an identical flap there takes over
  seen($('.flap'), 0, 0.56);
  seen($('.flap-inside'), 0.56);

  // 4. The letter rises as the envelope leaves, then comes closer
  const inside = top + 0.05 * e - home;
  track(paper, 'translate', [[0.27, `0 ${inside}px`, 'ease-in-out'], [0.5, `0 ${inside + sink}px`], [0.55, `0 ${inside + sink}px`, gentle], [0.8, '0 0px']]);
  track(paper, 'scale', [[0.67, `${s}`, gentle], [0.82, '1']]);
  seen(paper, 0.16);

  // 5. It falls open, with a shadow that reaches exactly as far as the paper does
  const START = 0.7;
  const panels = letter.querySelectorAll('.chain .folded').length;
  const unfold = bend([...letter.querySelectorAll('.chain .joint')], START, 1, foldAngle(panels), panels + 1, w * FOLD, w * FOLD);
  seen($('.chain'), START);
  seen($('.layers'), 0.16, START + 0.05);
  const tall = paper.offsetHeight;
  track($('.cast'), 'transform', unfold.map(([t, far]) => [t, `scaleY(${Math.min(1, (w * FOLD + far) / tall).toFixed(4)})`]));
  track($('.cast'), 'opacity', [[0.6, 0], [0.78, 0.7], [1, 1]]);
  return all;
}

const isCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// For people who ask their device for less motion: a plain cross-fade.
function crossFade(letter) {
  const fade = (el, from, to) => el.animate([{ opacity: from }, { opacity: to }], { duration: 400, fill: 'both' });
  const hide = (s) => letter.querySelector(s).animate([{ opacity: 0 }, { opacity: 0 }], { duration: 400, fill: 'both' });
  return [fade(letter.querySelector('.env-front'), 1, 0), hide('.env-rear'), hide('.env-fore'), hide('.chain'), hide('.layers'),
    fade(letter.querySelector('.paper'), 0, 1)];
}

const PARTS = [paper, sealGlow, sealBack, inside, pocket, flap, flapInside, seal, crest];
let ready;
const readyParts = () => (ready ??= Promise.race([
  Promise.allSettled(PARTS.map((src) => { const i = new Image(); i.src = src; return i.decode(); })),
  new Promise((r) => setTimeout(r, 2000)),
]));

export default function Letter({ letter, open, speed = 1, ghost = false, caret = null, onRest, children }) {
  const [phase, setPhase] = useState(open ? 'open' : 'closed');
  const [pieces, setPieces] = useState([]);
  const stageRef = useRef(null), letterRef = useRef(null), markRef = useRef(null);
  const rest = useRef(onRest);
  rest.current = onRest;

  const settled = phase === (open ? 'open' : 'closed');
  useEffect(() => {
    if (settled || phase === 'moving') return undefined;
    const stage = stageRef.current;
    const start = () => {
      setPieces(piecesOf(stage, letterRef.current.querySelector('.paper')));
      setPhase('moving');
    };
    if (stage.scrollTop < 2) { start(); return undefined; }
    // Glide back to the top of a long letter before folding it up
    stage.scrollTo({ top: 0, behavior: isCalm() ? 'instant' : 'smooth' });
    const began = performance.now();
    let frame = requestAnimationFrame(function look() {
      if (stage.scrollTop < 2 || performance.now() - began > 700) start();
      else frame = requestAnimationFrame(look);
    });
    return () => cancelAnimationFrame(frame);
  }, [settled, phase]);

  // Where the animation has got to, so that turning back halfway, or a change of size
  // (the phone keyboard closing), carries on from there.
  const clock = useRef(null);
  useLayoutEffect(() => {
    if (phase !== 'moving') { clock.current = null; return undefined; }
    let live = true;
    const stage = stageRef.current;
    stage.scrollTop = 0;
    const calm = isCalm();
    const all = calm ? crossFade(letterRef.current) : choreograph(stage, letterRef.current);
    const length = all[0].effect.getTiming().duration;
    all.forEach((a) => { a.pause(); a.currentTime = clock.current ?? (open ? 0 : length); });
    readyParts().then(() => {
      if (!live) return;
      all.forEach((a) => { a.playbackRate = (open ? 1 : -1.5) * (calm ? 1 : speed); a.play(); });
      Promise.all(all.map((a) => a.finished)).then(() => {
        if (!live) return;
        setPhase(open ? 'open' : 'closed');
        rest.current?.(open);
      }, () => {});
    });
    const width = stage.clientWidth, height = stage.clientHeight;
    const observer = new ResizeObserver(() => {
      if (stage.clientWidth === width && stage.clientHeight === height) return;
      setPieces(piecesOf(stage, letterRef.current.querySelector('.paper')));
    });
    observer.observe(stage);
    return () => {
      live = false;
      observer.disconnect();
      clock.current = Math.min(length, Math.max(0, all[0].currentTime ?? 0));
      all.forEach((a) => a.cancel());
    };
  }, [phase, open, pieces]); // eslint-disable-line react-hooks/exhaustive-deps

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
  // Pieces lie on top of each other; choreograph() puts each in its place. The letter
  // folds away behind itself, so there the first piece is the nearest.
  const chain = pieces.map(({ from, height, panel }, i) => (
    <div className={`joint${panel ? ' folded' : ''}`} key={i} style={{ height, zIndex: pieces.length - i }}>
      <div className="face"><div style={{ top: -from }}><Sheet {...sheet} /></div><div className="shade-top" /><div className="shade-foot" /></div>
      <div className="back"><div className="shade-top" /><div className="shade-foot" /></div>
    </div>
  ));
  const flapPieces = FLAP.map((piece, i) => {
    const [from, height] = piece.map((x) => `calc(var(--e) * ${x})`), tip = i === FLAP.length - 1;
    const art = (src) => (
      <div className="flap-art">
        <img src={src} alt="" />
        <div className="shade-top" style={{ top: `calc(${from} - 3px)`, height: `calc(${height} + 6px)` }} />
        <div className="shade-foot" style={{ top: `calc(${from} - 3px)`, height: `calc(${height} + 6px)` }} />
      </div>
    );
    const place = { top: `calc(var(--e) * ${-piece[0]} + 1px)` }; // each piece overlaps the next by 1px
    return (
      <div className={`joint${tip ? ' tip' : ''}`} key={i} style={{ height }}>
        <div className="face">
          <div className="flap-full" style={place}>
            {art(flap)}
            {tip && <><img className="seal" src={seal} alt="" /><img className="seal-glow" src={sealGlow} alt="" /></>}
          </div>
        </div>
        <div className="back">
          <div className="flap-full" style={place}>
            {tip && <img className="seal" src={sealBack} alt="" />}
            {art(flapInside)}
          </div>
        </div>
      </div>
    );
  });
  return (
    <div className={`stage${phase === 'open' ? ' can-scroll' : ''}`} ref={stageRef}>
      <div className={`letter is-${phase}`} ref={letterRef} style={{ '--fold': FOLD, '--long': LONG }}>
        <div className="env env-rear" aria-hidden="true">
          <div className="env-edges" />
          <img className="env-sheet" src={inside} alt="" />
          <div className="flap-inside">
            <img className="seal" src={sealBack} alt="" />
            <img src={flapInside} alt="" />
          </div>
        </div>
        <div className="paper">
          <div className="cast" />
          {phase === 'moving' && <div className="chain" aria-hidden="true">{chain}</div>}
          {phase === 'moving' && <div className="layers" />}
          <Sheet {...sheet} caret={caret} markRef={markRef} />
        </div>
        <div className="env env-fore" aria-hidden="true">
          <img className="env-sheet" src={pocket} alt="" />
          <div className="bulge" />
          <img className="flap-shadow" src={flap} alt="" />
          <div className="flap">{flapPieces}</div>
        </div>
        <div className="env env-side" aria-hidden="true" style={{ '--thick': THICK }} />
        <div className="env env-front">
          <div className="env-edges" />
          <img className="env-sheet" src={front} alt="" />
          <div className="bulge" />
          <Front name={letter.name} address={letter.address} ghost={ghost} />
        </div>
        {children}
      </div>
    </div>
  );
}

import { useRef, useSyncExternalStore } from 'react';

const idle = { t: 0, duration: 1, playing: false, capped: false };
const nothing = () => () => {};

export const usePlayback = (engine) =>
  useSyncExternalStore(engine?.subscribe ?? nothing, engine?.getSnapshot ?? (() => idle));

export default function Player({ canvasRef, engine, busy }) {
  const stage = useRef(null);
  const { t, duration, playing } = usePlayback(engine);
  const ended = t >= duration;
  const toggle = () => {
    if (!engine || busy) return;
    if (playing) engine.pause();
    else engine.play(ended ? { from: 0 } : {});
  };
  const fullScreen = () => stage.current.requestFullscreen().then(() => engine.play({ from: 0 })).catch(() => {});
  return (
    <div id="left">
      <div id="stage" ref={stage} onClick={toggle}>
        <canvas id="cv" ref={canvasRef} width="1080" height="1920" role="img" aria-label="Animated letter preview" />
      </div>
      <div className="row bar">
        <button id="play" disabled={busy} onClick={toggle}>{playing ? 'Pause' : ended ? 'Replay' : 'Play'}</button>
        <input id="seek" type="range" min="0" max="1000" aria-label="Position in the animation" disabled={busy}
          value={Math.round((t / duration) * 1000)} onChange={(e) => engine?.seek((e.target.value / 1000) * duration)} />
        {document.documentElement.requestFullscreen && <button id="full" disabled={busy} onClick={fullScreen}>Full screen</button>}
      </div>
    </div>
  );
}

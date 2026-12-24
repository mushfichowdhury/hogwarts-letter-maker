import { DEFAULTS, SHAPES, WAX } from './presets';

const KEY = 'owl-post-v1';

export function restore(handedOver) {
  let saved = handedOver;
  if (!saved) try { saved = JSON.parse(localStorage.getItem(KEY)); } catch { /* storage blocked */ }
  const s = { ...DEFAULTS };
  for (const k in s) if (typeof saved?.[k] === typeof s[k]) s[k] = saved[k];
  if (!Object.hasOwn(SHAPES, s.shape)) s.shape = DEFAULTS.shape;
  if (!Object.hasOwn(WAX, s.wax)) s.wax = DEFAULTS.wax;
  return s;
}

export function store(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage blocked */ }
}

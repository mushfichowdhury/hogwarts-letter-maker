import { LIMITS } from './link';

// The maker keeps the first address line, `room`, apart from the rest.
export const ROOM_MAX = 60;
const MAX = { ...LIMITS, room: ROOM_MAX, address: LIMITS.address - ROOM_MAX - 1 };
export const ADDRESS_MAX = MAX.address;

const KEY = 'hogwarts-letter-v2';
// `greeted` is the name the opening "Dear ..." was written for.
const EMPTY = { name: '', room: '', address: '', body: '', sign: '', greeted: '' };

export function restore() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY)); } catch { /* storage blocked */ }
  const draft = { ...EMPTY };
  for (const k in draft) if (typeof saved?.[k] === 'string') draft[k] = saved[k].slice(0, MAX[k] ?? LIMITS.name);
  return draft;
}

export function store(draft) {
  try { localStorage.setItem(KEY, JSON.stringify(draft)); } catch { /* storage blocked */ }
}

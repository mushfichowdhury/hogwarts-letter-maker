// The whole letter travels inside the link, after the #, so nothing is stored
// on a server and browsers never send its contents anywhere.
import { deflateSync, inflateSync, strFromU8, strToU8 } from 'fflate';

const VERSION = 1;
const PREFIX = '#l=';

export const LIMITS = { name: 60, address: 300, body: 3000, sign: 60 };
export const ADDRESS_LINES = 5;
const FIELDS = Object.keys(LIMITS);

const toBase64Url = (bytes) =>
  btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromBase64Url = (text) =>
  Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

// Two check bytes, so a link that was cut short or altered is caught.
const checksum = (bytes) => {
  let a = 1, b = 0;
  for (const byte of bytes) { a = (a + byte) % 251; b = (b + a) % 251; }
  return [a, b];
};

export function linkFor(letter) {
  const packed = deflateSync(strToU8(JSON.stringify([VERSION, ...FIELDS.map((f) => letter[f].trim())])), { level: 9 });
  const { origin, pathname } = window.location;
  return `${origin}${pathname}${PREFIX}${toBase64Url([...checksum(packed), ...packed])}`;
}

export const hasLetter = (hash) => hash.startsWith(PREFIX);

// Returns the letter, or null if the link is damaged.
export function readLink(hash) {
  try {
    // Chat apps sometimes glue punctuation on to the end of a link.
    const [text] = hash.slice(PREFIX.length).match(/^[\w-]+/);
    const [a, b, ...rest] = fromBase64Url(text);
    const packed = Uint8Array.from(rest);
    const sum = checksum(packed);
    if (a !== sum[0] || b !== sum[1]) return null;
    const [version, ...values] = JSON.parse(strFromU8(inflateSync(packed)));
    if (version !== VERSION || values.length !== FIELDS.length) return null;
    if (values.some((v) => typeof v !== 'string') || !values[0]) return null;
    return Object.fromEntries(FIELDS.map((f, i) => [f, values[i].slice(0, LIMITS[f])]));
  } catch {
    return null;
  }
}

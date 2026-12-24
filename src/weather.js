// Current weather in Dallas, Texas, from Open-Meteo (free, no key).
const URL = 'https://api.open-meteo.com/v1/forecast?latitude=32.7767&longitude=-96.797&current=weather_code,wind_speed_10m,wind_direction_10m';
const KEY = 'dallas-weather';
export const FRESH_FOR = 10 * 60 * 1000;

// How much of each effect is in the sky, from 0 to 1.
export const SKIES = {
  clear: { stars: 1, cloud: 0, fog: 0, rain: 0, snow: 0, storm: 0 },
  partly: { stars: 0.7, cloud: 0.45, fog: 0, rain: 0, snow: 0, storm: 0 },
  cloud: { stars: 0.18, cloud: 1, fog: 0, rain: 0, snow: 0, storm: 0 },
  fog: { stars: 0.08, cloud: 0.3, fog: 1, rain: 0, snow: 0, storm: 0 },
  drizzle: { stars: 0, cloud: 0.8, fog: 0.2, rain: 0.4, snow: 0, storm: 0 },
  rain: { stars: 0, cloud: 0.9, fog: 0, rain: 0.8, snow: 0, storm: 0 },
  snow: { stars: 0.1, cloud: 0.7, fog: 0.2, rain: 0, snow: 1, storm: 0 },
  storm: { stars: 0, cloud: 1, fog: 0, rain: 1, snow: 0, storm: 1 },
};

// WMO weather codes
const kindOf = (code) => {
  if (code >= 95) return 'storm';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if ((code >= 51 && code <= 57) || code === 61 || code === 80) return 'drizzle';
  if (code >= 63 && code <= 82) return 'rain';
  if (code === 45 || code === 48) return 'fog';
  if (code === 3) return 'cloud';
  if (code === 2) return 'partly';
  return 'clear';
};

// Sideways push, from -1 to 1. The API gives the direction the wind blows from.
const pushOf = (speed, from) => Math.max(-1, Math.min(1, (-Math.sin((from * Math.PI) / 180) * speed) / 45));

export async function dallasWeather() {
  const forced = new URLSearchParams(window.location.search).get('weather');
  if (Object.hasOwn(SKIES, forced ?? '')) return { kind: forced, wind: 0.3 };
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY));
    if (saved && Date.now() - saved.at < FRESH_FOR && Object.hasOwn(SKIES, saved.kind)) return saved;
  } catch { /* storage blocked */ }
  const response = await fetch(URL, { referrerPolicy: 'no-referrer' });
  if (!response.ok) throw new Error(`weather ${response.status}`);
  const { current } = await response.json();
  const weather = {
    kind: kindOf(current.weather_code),
    wind: pushOf(current.wind_speed_10m, current.wind_direction_10m) || 0,
    at: Date.now(),
  };
  try { sessionStorage.setItem(KEY, JSON.stringify(weather)); } catch { /* storage blocked */ }
  return weather;
}

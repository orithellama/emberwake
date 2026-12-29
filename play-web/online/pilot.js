import { normalizeHero } from '../public/hero.js';
import { fail, validName } from './auth.js';

// Project only appearance choices. Titles, capes, paths and gameplay state
// cannot be granted by a character creation request or exposed in the lobby.
function appearance(name, raw) {
  return normalizeHero({}, { name, dye: raw?.dye, mask: raw?.mask, eyes: raw?.eyes });
}

export function initialHero(name, raw) {
  if (!validName(name)) fail(400, 'Choose a pilot name of 2–20 characters.');
  const hero = appearance(name, raw);
  if (hero.dye !== raw?.dye || hero.mask !== raw?.mask || hero.eyes !== raw?.eyes) {
    fail(400, 'Choose a valid pilot appearance.');
  }
  return hero;
}

export function lobbyProfile(name, raw) {
  const { dye, mask, eyes } = appearance(name, raw);
  return { name, hero: { dye, mask, eyes } };
}

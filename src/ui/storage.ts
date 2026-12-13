import { devBuild } from '../build-info.js';
import { village } from '../../content/village.js';
import { newWorld } from '../game/state.js';
import type { State } from '../game/model.js';
import { readVillageSave } from '../save.js';

const saveKey = devBuild ? 'bloodlines-content1-dev' : 'bloodlines-content1';

export function load(): State {
  try {
    const raw = localStorage.getItem(saveKey);
    const saved = readVillageSave(raw, village);
    if (saved) return saved;
    if (raw) {
      const fresh = newWorld(village);
      fresh.notice = 'Old save. New village.';
      return fresh;
    }
  } catch {}
  return newWorld(village);
}

export function storeSnapshot(state: State) {
  try {
    localStorage.setItem(saveKey, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

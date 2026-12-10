import {game} from './playtest.js';
import type {GameState} from './playtest.js';
import {devBuild} from './build-info.js';

const saveKey = devBuild ? 'bloodlines-river-crossing-dev' : 'bloodlines-river-crossing-v1';

export function loadGame(storage:Pick<Storage,'getItem'>) {
  const current = storage.getItem(saveKey);
  if (current === null) return {state:game.newGame(),status:'new' as const};
  try {
    const state = game.readSnapshot(JSON.parse(current));
    if (state) return {state,status:'loaded' as const};
  } catch {
    // Corrupt JSON follows the same reset path as an unsupported snapshot.
  }
  return {state:game.newGame(),status:'invalid' as const};
}

export function storeGame(storage:Pick<Storage,'setItem'>, state:GameState) {
  storage.setItem(saveKey,JSON.stringify(state));
}

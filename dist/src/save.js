import { game } from './playtest.js';
import { devBuild } from './build-info.js';
const saveKey = devBuild ? 'bloodlines-river-crossing-dev' : 'bloodlines-river-crossing-v1';
export function loadGame(storage) {
    const current = storage.getItem(saveKey);
    if (current === null)
        return { state: game.newGame(), status: 'new' };
    try {
        const state = game.readSnapshot(JSON.parse(current));
        if (state)
            return { state, status: 'loaded' };
    }
    catch {
        // Corrupt JSON follows the same reset path as an unsupported snapshot.
    }
    return { state: game.newGame(), status: 'invalid' };
}
export function storeGame(storage, state) {
    storage.setItem(saveKey, JSON.stringify(state));
}

import { devBuild } from '../build-info.js';
import { village } from '../../content/village.js';
import { newWorld } from '../game/state.js';
import { readVillageSave } from '../save.js';
const saveKey = devBuild ? 'bloodlines-content1-dev' : 'bloodlines-content1';
const qolKey = 'bloodlines-dev-unlock-qol';
export function load() {
    try {
        const raw = localStorage.getItem(saveKey);
        const unlocked = devBuild && localStorage.getItem(qolKey) === 'true';
        const saved = readVillageSave(raw, village, unlocked);
        if (saved)
            return saved;
        if (raw) {
            const fresh = newWorld(village);
            if (unlocked)
                fresh.devUnlockQol = true;
            fresh.notice = 'Old save. New village.';
            return fresh;
        }
        if (unlocked)
            return { ...newWorld(village), devUnlockQol: true };
    }
    catch { }
    return newWorld(village);
}
export function storeDevQol(unlocked) {
    try {
        if (devBuild)
            localStorage.setItem(qolKey, String(unlocked));
    }
    catch { }
}
export function storeSnapshot(state) {
    try {
        const { devUnlockQol, ...snapshot } = state;
        localStorage.setItem(saveKey, JSON.stringify(snapshot));
        return true;
    }
    catch {
        return false;
    }
}

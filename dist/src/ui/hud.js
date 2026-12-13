import { monthMs, village } from '../../content/village.js';
import { remainingLife } from '../game/state.js';
import { activeProgress } from '../game/planning.js';
import { actionLabel, attributeNames, duration, fmt } from './presentation.js';
const $ = (id) => document.getElementById(id);
let lastNotice = '';
let noticeTimer;
function showNotice(state, saveFailed) {
    const message = saveFailed ? 'Save failed.' : state.notice;
    if (message === lastNotice)
        return;
    lastNotice = message;
    window.clearTimeout(noticeTimer);
    const notice = $('notice');
    notice.textContent = message;
    if (!saveFailed && message && (state.active || state.life.combat || state.life.recovery)) {
        noticeTimer = window.setTimeout(() => {
            notice.textContent = '';
        }, 3500);
    }
}
function countdown(months, speed) {
    const seconds = Math.ceil((months * monthMs) / (1000 * speed));
    const minutes = Math.floor(seconds / 60);
    const pad = (n) => String(n).padStart(2, '0');
    return ('≈ ' + (minutes >= 60 ? Math.floor(minutes / 60) + ':' : '') + pad(minutes % 60) + ':' + pad(seconds % 60));
}
export function renderStatus(state, speed, paused, saveFailed) {
    const lifeLeft = remainingLife(village, state);
    $('life-number').textContent = 'Life ' + state.life.number;
    $('age').textContent = fmt(state.life.age / 12) + ' yr';
    $('life-label').textContent = lifeLeft < 0 ? 'Past estimate' : 'Est. left';
    $('life-left').textContent = state.life.ended || state.city.finished ? '—' : duration(Math.abs(lifeLeft));
    $('clock-speed').textContent = fmt((1000 * speed) / monthMs) + ' mo/s';
    $('elapsed').textContent = 'Elapsed · ' + duration(state.city.time);
    showNotice(state, saveFailed);
    const recovery = state.life.recovery;
    const active = state.active;
    const remaining = Math.max(0, recovery ? recovery.until - state.city.time : 0);
    const plan = activeProgress(village, state);
    const progress = $('active-progress');
    const target = active?.target;
    const months = plan?.months;
    progress.hidden = months == null;
    $('time-left').textContent = months == null ? '' : countdown(months, speed);
    if (plan?.bar) {
        progress.max = plan.bar.max;
        progress.value = plan.bar.value;
    }
    const title = state.life.combat
        ? 'Combat'
        : recovery
            ? 'Healing'
            : active
                ? actionLabel(village, state, active.id)
                : 'Idle';
    $('active-title').textContent = title;
    $('active-detail').textContent =
        plan?.reason ||
            (target
                ? attributeNames[target.attribute] + ' · Lv ' + target.level
                : plan?.months != null
                    ? '≈ ' + duration(Math.max(0, plan.months))
                    : active
                        ? 'Ongoing'
                        : '');
    if (recovery)
        $('active-detail').textContent = fmt(recovery.remaining) + ' rest · ' + duration(remaining) + ' min.';
    $('pause').hidden = !(state.life.combat || active || recovery);
    $('pause').textContent = paused ? '▶' : 'Ⅱ';
    $('pause').title = paused ? 'Resume' : 'Pause';
    $('pause').setAttribute('aria-label', $('pause').title);
    $('stop').hidden = !active || !!state.life.combat;
}

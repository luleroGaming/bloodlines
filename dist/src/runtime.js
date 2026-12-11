export function createRuntime(monthMs, step) {
    let paused = true;
    let anchor = 0;
    let carry = 0;
    let speed = 1;
    const elapsedAt = (now) => carry + (paused ? 0 : (now - anchor) * speed);
    function setSpeed(multiplier, now) {
        if (!Number.isFinite(multiplier) || multiplier <= 0)
            return;
        carry = elapsedAt(now);
        anchor = now;
        speed = multiplier;
    }
    function resume(now) {
        if (!paused)
            return;
        anchor = now;
        paused = false;
    }
    function pause(now) {
        carry = elapsedAt(now);
        paused = true;
    }
    function stop() {
        carry = 0;
        paused = true;
    }
    function start(now) {
        stop();
        resume(now);
    }
    function update(now) {
        if (paused)
            return;
        const elapsed = elapsedAt(now);
        if (elapsed < monthMs)
            return;
        anchor = now;
        carry = elapsed - monthMs;
        let update = step();
        while (update.running && carry >= monthMs) {
            carry -= monthMs;
            update = step();
        }
        if (!update.running)
            stop();
        return { result: update.result };
    }
    return { get paused() { return paused; }, get speed() { return speed; }, start, stop, pause, resume, setSpeed, update,
        progress: (now) => Math.min(1, elapsedAt(now) / monthMs) };
}
export function createElapsedRuntime(monthMs, advance) {
    let anchor = null;
    let speed = 1;
    function update(now) {
        if (anchor === null)
            return;
        const elapsed = Math.max(0, now - anchor);
        anchor = now;
        if (elapsed && !advance(elapsed * speed / monthMs))
            anchor = null;
    }
    return {
        get paused() { return anchor === null; },
        get speed() { return speed; },
        resume(now) { anchor = now; },
        pause(now) { update(now); anchor = null; },
        stop() { anchor = null; },
        setSpeed(next, now) { update(now); speed = next; },
        update,
    };
}

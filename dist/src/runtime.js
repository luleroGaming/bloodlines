export function createRuntime(monthMs, step) {
    let paused = true;
    let anchor = 0;
    let carry = 0;
    const elapsedAt = (now) => carry + (paused ? 0 : now - anchor);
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
        const { result, running } = step();
        if (!running)
            stop();
        return { result };
    }
    return { get paused() { return paused; }, start, stop, pause, resume, update,
        progress: (now) => Math.min(1, elapsedAt(now) / monthMs) };
}

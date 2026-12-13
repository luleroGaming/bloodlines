export function createStepRuntime(stepMs: number, step: () => boolean) {
  let paused = true;
  let anchor = 0;
  let carry = 0;

  const elapsedAt = (now: number) => carry + (paused ? 0 : now - anchor);

  function resume(now: number) {
    if (!paused) return;
    anchor = now;
    paused = false;
  }

  function pause(now: number) {
    carry = elapsedAt(now);
    paused = true;
  }

  function stop() {
    carry = 0;
    paused = true;
  }

  function start(now: number) {
    stop();
    resume(now);
  }

  function update(now: number) {
    if (paused) return;
    const elapsed = elapsedAt(now);
    if (elapsed < stepMs) return;
    anchor = now;
    carry = elapsed;
    while (carry >= stepMs) {
      carry -= stepMs;
      if (!step()) {
        stop();
        return;
      }
    }
  }

  return {
    get paused() {
      return paused;
    },
    start,
    stop,
    pause,
    resume,
    update,
  };
}

export function createElapsedRuntime(monthMs: number, advance: (months: number) => boolean) {
  let anchor: number | null = null;
  let speed = 1;
  function update(now: number) {
    if (anchor === null) return;
    const elapsed = Math.max(0, now - anchor);
    anchor = now;
    if (elapsed && !advance((elapsed * speed) / monthMs)) anchor = null;
  }
  return {
    get paused() {
      return anchor === null;
    },
    get speed() {
      return speed;
    },
    resume(now: number) {
      if (anchor === null) anchor = now;
    },
    pause(now: number) {
      update(now);
      anchor = null;
    },
    stop() {
      anchor = null;
    },
    setSpeed(next: number, now: number) {
      update(now);
      speed = next;
    },
    update,
  };
}

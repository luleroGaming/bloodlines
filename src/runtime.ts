export function createRuntime<Result>(monthMs:number, step:() => {result:Result; running:boolean}) {
  let paused = true;
  let anchor = 0;
  let carry = 0;

  const elapsedAt = (now:number) => carry + (paused ? 0 : now - anchor);

  function resume(now:number) {
    if (!paused) return;
    anchor = now;
    paused = false;
  }

  function pause(now:number) {
    carry = elapsedAt(now);
    paused = true;
  }

  function stop() {
    carry = 0;
    paused = true;
  }

  function start(now:number) {
    stop();
    resume(now);
  }

  function update(now:number) {
    if (paused) return;
    const elapsed = elapsedAt(now);
    if (elapsed < monthMs) return;
    anchor = now;
    carry = elapsed - monthMs;
    const {result,running} = step();
    if (!running) stop();
    return {result};
  }

  return {get paused() { return paused; },start,stop,pause,resume,update,
    progress:(now:number) => Math.min(1,elapsedAt(now) / monthMs)};
}

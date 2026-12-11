export function createRuntime<Result>(monthMs:number, step:() => {result:Result; running:boolean}) {
  let paused = true;
  let anchor = 0;
  let carry = 0;
  let speed = 1;

  const elapsedAt = (now:number) => carry + (paused ? 0 : (now - anchor) * speed);

  function setSpeed(multiplier:number, now:number) {
    if (!Number.isFinite(multiplier) || multiplier <= 0) return;
    carry = elapsedAt(now);
    anchor = now;
    speed = multiplier;
  }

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
    let update = step();
    while (update.running && carry >= monthMs) {
      carry -= monthMs;
      update = step();
    }
    if (!update.running) stop();
    return {result:update.result};
  }

  return {get paused() { return paused; },get speed() { return speed; },start,stop,pause,resume,setSpeed,update,
    progress:(now:number) => Math.min(1,elapsedAt(now) / monthMs)};
}

export function createElapsedRuntime(monthMs:number, advance:(months:number)=>boolean) {
  let anchor:number|null=null;
  let speed=1;
  function update(now:number) {
    if(anchor===null)return;
    const elapsed=Math.max(0,now-anchor);
    anchor=now;
    if(elapsed&&!advance(elapsed*speed/monthMs))anchor=null;
  }
  return {
    get paused(){return anchor===null;},
    get speed(){return speed;},
    resume(now:number){anchor=now;},
    pause(now:number){update(now);anchor=null;},
    stop(){anchor=null;},
    setSpeed(next:number,now:number){update(now);speed=next;},
    update,
  };
}

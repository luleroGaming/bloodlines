import {test} from 'node:test';
import assert from 'node:assert/strict';
import {village as d} from '../dist/content/village.js';
import {createElapsedRuntime,createStepRuntime} from '../dist/src/runtime.js';
import {actionOptions} from '../dist/src/game/eligibility.js';
import {advance} from '../dist/src/game/simulation.js';
import {attack,encounter,encounterStatus} from '../dist/src/game/combat.js';
import {activityChoice,start,togglePin} from '../dist/src/game/commands.js';
import {activeProgress,activityDetails,monthsToTarget} from '../dist/src/game/planning.js';
import {lifeEstimate,lifespanBreakdown,newWorld,stopActivity,threshold} from '../dist/src/game/state.js';
import {readVillageSave} from '../dist/src/save.js';

const rng=()=>.25;
const load=state=>readVillageSave(JSON.stringify(state),d);
const fresh=()=>newWorld(d,rng);
const lift={id:'train.str',mode:'P',target:{attribute:'STR',level:2}};

test('Training commands and progress agree on the next level without a browser',()=>{
  const s=fresh();
  const choice=()=>activityChoice(d,s,'train.str','P','STR');
  const estimate=()=>monthsToTarget(s,choice().target,activityDetails(d,s,lift.id,lift.mode).xp);
  assert.equal(estimate(),3);
  assert.deepEqual(choice(),lift);
  assert(start(d,s,lift.id,lift.mode,choice()));
  const {months,bar}=activeProgress(d,s);
  assert.equal(bar.max,threshold(2));
  advance(d,s,months/2,rng);
  assert.equal(estimate(),months/2);
  assert(Math.abs(activeProgress(d,s).bar.value-bar.max/2)<1e-8);
  advance(d,s,months/2+.01,rng);
  assert.equal(activeProgress(d,s),undefined);
  assert.equal(choice().target.level,3);
  assert.equal(estimate(),6);
});

test('Project details and pin commands enforce the same restrictions',()=>{
  const s=fresh();
  for(const id of ['train.str','woodshed','home']){
    const allowed=id==='home';
    assert.equal(activityDetails(d,s,id,'P').canPin,allowed);
    togglePin(d,s,id,'P');
    assert.equal(s.pinned,allowed?id:undefined);
  }
  togglePin(d,s,'home','P');
  assert.equal(s.pinned,undefined);
});

test('Elapsed clock applies speed changes only to future work and excludes paused time',()=>{
  let total=0;
  const clock=createElapsedRuntime(1000,months=>(total+=months)<10);
  clock.resume(0);
  clock.resume(250);
  clock.setSpeed(100,500);
  clock.pause(520);
  assert.equal(total,2.5);
  clock.update(1500);
  clock.resume(2000);
  clock.update(2100);
  assert.equal(total,12.5);
  assert(clock.paused);
  clock.update(3000);
  assert.equal(total,12.5);
});

test('Step clock preserves fractions, stops on completion and resets on restart',()=>{
  let hits=0;
  const clock=createStepRuntime(500,()=>++hits!==2);
  clock.start(0);
  clock.pause(300);
  clock.resume(800);
  clock.update(1000);
  assert.equal(hits,1);
  clock.update(3000);
  assert.equal(hits,2);
  assert(clock.paused);
  clock.start(4000);
  clock.update(4499);
  assert.equal(hits,2);
  clock.update(4500);
  assert.equal(hits,3);
});

test('Target and repeat rules agree with available controls',()=>{
  const s=fresh();
  const options=id=>actionOptions(d,s,id,'P');
  assert.deepEqual(options('train.str').targets,['STR']);
  assert.deepEqual(options('job.manual').targets,[]);
  assert.equal(options('home').repeat,undefined);
  s.city.mastery['job.manual']=12;
  assert(options('job.manual').targets.includes('STR'));
  assert(!options('job.manual').custom);
  s.city.mastery.home=36;
  assert.deepEqual(options('home').repeat,{min:1,max:3});
  assert(!start(d,s,'home','P',{repeat:4}));
  assert(!start(d,s,lift.id,lift.mode,{repeat:1}));
  assert(start(d,s,lift.id,lift.mode,lift));
  advance(d,s,20,rng);
  assert.equal(s.life.xp.STR,threshold(2));
  assert.equal(s.active,null);
});

test('Loading keeps active work and discards obsolete queued steps',()=>{
  const s=fresh();
  assert(start(d,s,lift.id,lift.mode,lift));
  const resumed=load({...s,sequence:[lift,{id:'home',mode:'P'}],sequenceIndex:0});
  assert.deepEqual(resumed,s);
  advance(d,resumed,30,rng);
  assert.equal(resumed.active,null);
  assert.equal(resumed.city.progress.home,undefined);
  assert(start(d,resumed,'spring.site','E'));
  advance(d,resumed,30,rng);
  assert.equal(resumed.city.levels['spring.site'],1);
});

test('Save validation rejects inconsistent clocks, equipment, choices and combat data',()=>{
  for(const mutate of [
    s=>s.city.month=999, s=>s.city.levels.home=-2, s=>s.life.modifier=null,
    s=>s.life.equipped.tool='axe', s=>s.life.cooldown.unknown=2,
    s=>s.support.gold='gather.wood', s=>s.life.progress['recruit.helper.X']=.5,
    s=>s.active={...lift,mode:'constructor'},
    s=>s.active={...lift,target:{attribute:'bad',level:2}},
    s=>s.life.combat={id:'spar'}, s=>s.life.recovery={remaining:-1,until:10}
  ]){
    const s=fresh();
    mutate(s);
    assert.equal(load(s),null,String(mutate));
  }
});

test('Recruitment, combat, recovery and cooldown survive saves',()=>{
  const s=fresh();
  assert(start(d,s,'recruit.helper','F'));
  advance(d,s,1,rng);
  assert.deepEqual(load(s),s);
  stopActivity(s);
  assert(encounterStatus(d,s,'spar').available);
  assert(encounter(d,s,'spar'));
  attack(d,s,()=>.99);
  const resumed=load(s);
  assert.deepEqual(resumed,s);
  resumed.life.combat.hero.hp=1;
  attack(d,resumed,()=>0);
  assert(resumed.life.recovery);
  assert.deepEqual(load(resumed),resumed);
  assert(!encounterStatus(d,resumed,'spar').available);
  assert(!encounter(d,resumed,'spar'));
  advance(d,resumed,100,rng);
  assert(encounterStatus(d,resumed,'spar').available);
});

test('Hero lists only active lifespan bonuses and agrees with the header',()=>{
  const s=fresh();
  assert.deepEqual(lifespanBreakdown(d,s),{base:56*12,bonuses:[],total:56*12});
  s.city.levels={home:1,spring:1,water:1,sanitation:2};
  const {bonuses,total}=lifespanBreakdown(d,s);
  assert.deepEqual(bonuses.map(b=>b.months),[18,12,24,48]);
  assert.equal(total,64.5*12);
  assert.equal(lifeEstimate(d,s),total);
});

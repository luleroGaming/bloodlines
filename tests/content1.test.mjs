import {test} from 'node:test';
import assert from 'node:assert/strict';
import {allocate} from '../dist/src/village/flows.js';
import {newWorld, advance, start, capacity, beginLife, finishLife, progressOf, workerOutput, encounter, attack, viewActions, quote, equip, retreat, runSequence} from '../dist/src/village/game.js';
import {village} from '../dist/content/village.js';
import {readVillageSave} from '../dist/src/village/save.js';

const close = (a,b) => assert(Math.abs(a-b)<1e-8, String(a)+' != '+b);

test('T02: costs per step conserve materials at different raw speeds', () => {
  for (const [speed,time] of [[4,50],[8,37.5]]) {
    const plan=allocate({use:{wood:5*speed}}, {wood:{make:{wood:20}}});
    close(100/(speed*plan.main),time);
    close(plan.supports.wood*time*20,500);
  }
});

test('T04: supports cover a viable cycle and reject an unviable one', () => {
  const valid=allocate({use:{gold:20,stamina:30}},{
    gold:{make:{gold:60},use:{stamina:30}},stamina:{make:{stamina:120},use:{gold:12}},
  });
  assert(valid);
  close(valid.main+valid.supports.gold+valid.supports.stamina,1);
  assert.equal(allocate({use:{gold:1}},{gold:{make:{gold:1},use:{stamina:1}},stamina:{make:{stamina:1},use:{gold:1}}}),null);
});

test('T01/T06/T08/T19: start, fractional completion, inheritance, and visibility', () => {
  const s=newWorld(village,()=>.5);
  assert.deepEqual(capacity(village,s),{housing:10,food:10,total:10});
  const visible=viewActions(village,s).map(action=>action.id);
  assert(visible.includes('plateau'));assert(!visible.includes('valley'));
  assert.equal(s.city.population,8);
  assert(viewActions(village,s).some(x=>x.id==='guild' && x.reason));
  assert(!viewActions(village,s).some(x=>x.id==='metrozone'));
  const instant={...village,activities:{...village.activities,quick:{
    title:'Quick',group:'town',progress:'city',effort:()=>1,modes:{P:()=>({speed:4,xp:{STR:2}})}
  }}};
  assert(start(instant,s,'quick'));
  advance(instant,s,1,()=>.9);
  close(s.city.time,.25);close(s.life.xp.STR,.5);
  assert.equal(s.city.levels.quick,1);
  assert(start(village,s,'farm.village'));
  advance(village,s,1,()=>.9);
  const worked=s.city.progress['farm.village'];assert(worked>0);
  finishLife(s);close(s.city.progress['farm.village'],worked/2);
  assert(beginLife(village,s,()=>.5));close(s.life.xp.STR,0);
  assert.equal(s.city.levels.quick,1);
});

test('T13/T14: combat uses its own clock, and a lethal hit prevents retaliation', () => {
  const s=newWorld(village,()=>.5);
  assert(encounter(village,s,'spar'));
  s.life.combat.hero.damage=100;
  attack(village,s,()=>0);
  assert.equal(s.city.time,0);
  assert.equal(s.life.combat,null);
  assert.equal(s.life.recovery,null);
});

test('T03/T05: temporal cost shrinks with speed, and a principal producer is counted once',()=>{
 const s=newWorld(village,()=>.25);
 s.support.gold='job.farm';
 assert(start(village,s,'job.manual'));
 advance(village,s,1,()=>.9);
 close(s.life.xp.STR,3*.8);close(s.city.mastery['job.manual'],.8);
 assert.equal(s.city.mastery['job.farm'],undefined);
 for(const [speed,wages] of [[4,1250],[8,625]])close(100/speed*50,wages);
});

test('T07/T09/T10: fractional levels, persistent mastery and changed life estimate',()=>{
 const s=newWorld(village,()=>.25);
 s.life.xp.STR=19;
 assert(!start(village,s,'train.str','P',{target:{attribute:'STR',level:2}}));
 s.city.mastery['train.str']=12;
 assert(start(village,s,'train.str','P',{target:{attribute:'STR',level:2}}));
 advance(village,s,10,()=>.9);
 close(s.life.xp.STR,20);assert(!s.active);assert(s.city.time<1);
 const m=s.life.modifier,age=s.life.age;s.city.levels.home=1;
 assert.equal(s.life.modifier,m);assert.equal(s.life.age,age);
 const practice=s.city.mastery['train.str'];
 finishLife(s);assert(beginLife(village,s,()=>.25));close(s.life.xp.STR,0);
 close(s.city.mastery['train.str'],practice);
});

test('T11/T12: guarantees draw from open capacity and survive hero resets',()=>{
 const s=newWorld(village,()=>.25);
 assert(start(village,s,'rest.home'));
 advance(village,s,6,()=>.99);assert.equal(s.city.population,9);
 advance(village,s,6,()=>.99);assert.equal(s.city.population,10);
 advance(village,s,6,()=>.99);assert.equal(s.city.population,10);
 s.city.levels['farm.village']=12;s.city.levels['housing.village']=12;
 s.city.population=16;s.city.levels.training=2;
 advance(village,s,10,()=>.99);assert.equal(s.city.eligible.instructor,10);
 finishLife(s);beginLife(village,s,()=>.25);assert(start(village,s,'rest.home'));
 advance(village,s,14,()=>.99);assert(s.city.unlocks.includes('instructor'));
});

test('T15/T16/T24: combat qualification, recovery, cooldown, retirement and sequence pause',()=>{
 const s=newWorld(village,()=>.25);
 s.city.levels['forest.deep']=1;
 assert(encounter(village,s,'boar'));
 s.life.combat.hero.damage=12;
 attack(village,s,()=>0);attack(village,s,()=>0);attack(village,s,()=>0);
 assert(s.life.hunt);assert.equal(s.life.hunt.speed,12);
 assert.equal(s.city.time,0);assert(s.life.recovery);
 assert(!start(village,s,'job.hunt'));
 advance(village,s,.5,()=>.25);
 assert.equal(s.life.recovery,null);assert(s.city.time<1);
 assert(!encounter(village,s,'boar'));
 assert(start(village,s,'rest.home'));advance(village,s,1,()=>.25);
 assert(encounter(village,s,'boar'));retreat(village,s);
 assert(!s.life.hunt);
 s.sequence=[{id:'job.hunt',mode:'P'}];
 assert(!runSequence(village,s));assert(!s.active);assert.match(s.notice,/Qualification/);
 s.sequence=[{id:'farm.village',mode:'P',support:{...s.support,gold:'job.hunt'}}];
 assert(!runSequence(village,s));assert(!s.active);assert.match(s.notice,/Séquence en pause/);
 assert.notEqual(s.support.gold,'job.hunt');
});

test('Content 1 round trips an active game and rejects a different save version',()=>{
 const state=newWorld(village,()=>.25);
 assert(start(village,state,'farm.village'));advance(village,state,1,()=>.25);
 const saved=readVillageSave(JSON.stringify(state),village);
 assert.deepEqual(saved,state);
 advance(village,saved,1,()=>.25);
 assert(saved.city.progress['farm.village']>state.city.progress['farm.village']);
 assert.equal(readVillageSave(JSON.stringify({...state,version:1}),village),null);
 saved.city.progress.removedProject=1;
 assert.equal(readVillageSave(JSON.stringify(saved),village),null);
});

test('T17/T18/T23: retained chantier progress, one tool, purchase recipe and a viable metal chain',()=>{
 const s=newWorld(village,()=>.25);
 s.city.tier=2;
 for(const id of ['workshop','market','communal','forge','bench'])s.city.levels[id]=4;
 s.city.unlocks.push('pass.secured');
 s.life.xp.DEX=100;
 s.life.owned=['axe','hammer'];
 assert(equip(village,s,'axe'));assert(equip(village,s,'hammer'));
 assert.equal(s.life.equipped.tool,'hammer');
 assert.equal(quote(village,s,'metalhammer','K').reason,'');
 assert.equal(quote(village,s,'buy.metalhammer','F').effort,1);
 const id='housing.valley';
 assert(start(village,s,id));advance(village,s,1,()=>.9);
 const progress=s.city.progress[id];
 assert.equal(start(village,s,id,'F'),false);
 assert(start(village,s,id));assert.equal(s.city.progress[id],progress);
 finishLife(s);beginLife(village,s,()=>.25);assert(!s.life.equipped.tool);
});

test('Capped upgrades reappear at the next tier and locked prerequisites hide downstream projects',()=>{
 const s=newWorld(village,()=>.25);
 const action=id=>viewActions(village,s).find(row=>row.id===id);
 assert(action('woodshed').reason);
 assert(!action('quarters'));
 s.city.levels.home=3;
 assert(!action('home'));
 s.city.tier=1;
 assert(action('home'));
 s.city.tier=2;
 assert(action('network').reason);
 assert(!action('quarters'));
 s.city.levels['farm.valley']=12;
 s.city.levels['housing.valley']=12;
 s.city.levels.workshop=4;
 assert(action('quarters').reason);
});

test('Lethal defeat ends the life while a sparring knockout leads to recovery',()=>{
 for(const id of ['spar','boar']){
   const s=newWorld(village,()=>.25);
   s.city.levels['forest.deep']=1;
   assert(encounter(village,s,id));
   while(s.life.combat)attack(village,s,()=>s.life.combat.turn==='hero'?1:0);
   assert.equal(s.life.ended,id==='boar');
   assert.equal(!!s.life.recovery,id==='spar');
 }
});

test('An injured boar victory gives lower net gold than a clean victory',()=>{
 function income(injured){
   const s=newWorld(village,()=>.25);
   s.city.levels['forest.deep']=1;
   assert(encounter(village,s,'boar'));
   s.life.combat.hero.damage=injured?5:20;
   while(s.life.combat)attack(village,s,()=>0);
   if(s.life.recovery)advance(village,s,12,()=>.25);
   assert.equal(s.life.recovery,null);
   const incomeFor=id=>{
     const plan=quote(village,s,id);
     return plan.make.gold*plan.parts.find(part=>part.id===id).weight;
   };
   return {hunt:incomeFor('job.hunt'),manual:incomeFor('job.manual')};
 }
 const clean=income(false), injured=income(true);
 assert(clean.hunt>clean.manual);
 assert(injured.hunt<injured.manual);
});

test('Recruitment takes time, has separate gold and Charisma paths, and lasts for the current life',()=>{
 const rng=()=>.25, s=newWorld(village,rng);
 const id='recruit.helper', recruitment=village.activities[id];
 assert(!start(village,s,'recruit.laborer','P'));
 assert(quote(village,s,'recruit.carpenter','F').reason);
 assert(start(village,s,id,'F'));
 advance(village,s,2,rng);
 assert(progressOf(s,id,recruitment,'F')>0);
 assert.equal(progressOf(s,id,recruitment,'P'),0);
 assert.equal(workerOutput(village,s),0);
 s.life.xp.CHA=120;
 assert(start(village,s,id,'P'));
 advance(village,s,quote(village,s,id,'P').months+.01,rng);
 assert.deepEqual(s.life.workers,['helper']);
 assert.equal(progressOf(s,id,recruitment,'F'),0);
 assert(!viewActions(village,s).some(row=>row.id===id));
 assert(!start(village,s,id,'F'));

 for(const project of ['home','training','guild']){
   if(project==='guild'){
     s.city.tier=4;s.city.guildAllowed=true;
     Object.assign(s.city.levels,{communal:1,network:1,reception:1,training:4});
   }
   for(const xp of [0,1100]){
     s.life.xp.STR=xp;
     const solo=quote(village,s,project,'P',0);
     const crew=quote(village,s,project);
     close(crew.speed/crew.parts[0].weight-solo.speed/solo.parts[0].weight,village.workers.helper.quality);
     assert(crew.months<solo.months);
   }
 }
 close(quote(village,s,'forest.deep','E').speed,quote(village,s,'forest.deep','E',0).speed);
 assert.deepEqual(readVillageSave(JSON.stringify(s),village).life.workers,['helper']);
 s.life.workers.push('helper');
 assert.equal(readVillageSave(JSON.stringify(s),village),null);
 finishLife(s);
 assert.equal(workerOutput(village,s),0);
 assert(beginLife(village,s,rng));
 assert(start(village,s,id,'F'));
});

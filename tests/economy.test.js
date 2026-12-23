import test from 'node:test';
import assert from 'node:assert/strict';
import {freshEconomy,normalizeEconomy,calculateEconomy,advanceDay,resolveEvent,makeEvent,scheduleFirstEvent,eventIds,familyEventIds,netWorth,saleValue,updateAchievements} from '../src/economy.js';
const state=(buildings={},cash=1e6,day=1)=>({day,cash,buildings:{...buildings},...freshEconomy()});
const developed={h:'hotel',r:'restaurant',a:'airport',m:'marina',g:'golf',c:'casino',b:'beach'};
test('no property, no visitors or passive profit',()=>{
 const s=state();const e=calculateEconomy(s);assert.equal(e.visitors,0);assert.equal(e.net,0);
 for(let i=0;i<10;i++)advanceDay(s,()=>.5);assert.equal(s.pendingEvent,null);assert.equal(s.cash,1e6);
});
test('tourists are limited by demand, access and places to stay',()=>{
 const solo=calculateEconomy(state({h:'hotel'})),linked=calculateEconomy(state({h:'hotel',r:'restaurant',a:'airport'}));
 assert.ok(linked.visitors>solo.visitors);assert.ok(linked.hotelGuests>solo.hotelGuests);
 for(const e of [solo,linked,calculateEconomy(state(developed))]){
   assert.ok(e.visitors<=e.access&&e.visitors<=e.demand&&e.visitors<=e.dayCapacity+e.roomCapacity);
   assert.equal(e.net,e.gross-e.costs);
   for(const t of Object.values(e.types)){assert.ok(t.customers<=t.capacity);assert.ok(t.utilization<=1);assert.equal(t.net,t.revenue-t.costs)}
 }
});
test('operating costs and demand change profits rather than paying fixed income',()=>{
 const a=calculateEconomy(state({a:'airport'})),b=calculateEconomy(state({h:'hotel',r:'restaurant',a:'airport'}));
 assert.ok(a.net<0);assert.ok(b.types.airport.net>a.types.airport.net);
 assert.ok(calculateEconomy(state(developed,1e6,1)).demand>calculateEconomy(state(developed,1e6,21)).demand);
});
test('legacy saves preserve negative and positive cash, day and buildings, and migrate event schedule',()=>{
 const raw={day:37,cash:154000,buildings:{h:'hotel'}};
 const migrated={...raw,...normalizeEconomy(raw,raw.buildings)};
 assert.equal(migrated.day,37);assert.equal(migrated.cash,154000);assert.deepEqual(migrated.buildings,raw.buildings);assert.equal(migrated.nextEventDay,39);
 assert.equal(normalizeEconomy({day:5,cash:-10},{}).nextEventDay,null);
});
test('end of day credits exactly the shown net forecast, first event pauses progression',()=>{
 const s=state({h:'hotel',r:'restaurant'});scheduleFirstEvent(s);
 const initial=s.cash,e=calculateEconomy(s);advanceDay(s,()=>.5);assert.equal(s.cash,initial+e.net);assert.equal(s.day,2);
 advanceDay(s,()=>.5);assert.ok(s.pendingEvent);assert.equal(s.day,3);
 const cash=s.cash;assert.equal(advanceDay(s),null);assert.equal(s.day,3);assert.equal(s.cash,cash);
 const roundTrip={...s,...normalizeEconomy(JSON.parse(JSON.stringify(s)),s.buildings)};
 assert.deepEqual(roundTrip.pendingEvent,s.pendingEvent);
 const free=roundTrip.pendingEvent.choices.find(c=>!c.cost);assert.ok(resolveEvent(roundTrip,free.id,()=>.5));assert.equal(roundTrip.pendingEvent,null);assert.ok(roundTrip.nextEventDay>=6&&roundTrip.nextEventDay<=8);
});
test('all events present a free choice and execute every option without invalid state',()=>{
 for(const id of eventIds){
   const source=state(developed);
   const ev=makeEvent(source,()=>.3,id);assert.ok(ev,id);assert.ok(ev.choices.some(c=>!c.cost),id);
   for(const option of ev.choices){
     const s=state(developed);s.pendingEvent=structuredClone(ev);const result=resolveEvent(s,option.id,()=>.5);
     assert.ok(result,id+' '+option.id);assert.equal(s.pendingEvent,null);assert.equal(s.eventCount,1);
     assert.ok(Number.isFinite(s.cash));assert.equal(s.cash,1e6+result.delta);
     assert.ok(Number.isFinite(calculateEconomy(s).net));assert.ok(s.history.length===1);
   }
 }
});
test('events cannot overspend, a free choice is possible even with negative cash',()=>{
 const s=state(developed,-1);s.pendingEvent=makeEvent(s,()=>.3,'festival');
 assert.equal(resolveEvent(s,'host'),null);assert.equal(s.cash,-1);assert.ok(s.pendingEvent);
 assert.ok(resolveEvent(s,'pass'));assert.equal(s.pendingEvent,null);assert.equal(s.cash,-1);
});
test('storm chance is saved, repair cost and temporary effects apply then expire',()=>{
 const s=state(developed);s.pendingEvent=makeEvent(s,()=>.1,'storm');
 const before=s.cash,risk=s.pendingEvent.choices[1].risk;
 const r=resolveEvent(s,'risk',()=>0);assert.equal(s.cash,before-risk.lose);assert.ok(r.result.includes('Repairs'));
 assert.ok(calculateEconomy(s).effects.length);s.nextEventDay=100;
 for(let i=0;i<3;i++)advanceDay(s,()=>.5);assert.equal(s.effects.length,0);
 const lucky=state(developed);lucky.pendingEvent=makeEvent(lucky,()=>.9,'storm');
 resolveEvent(lucky,'risk');assert.equal(lucky.cash,1e6);
});
test('investor offer actually removes selected property and pays offered amount',()=>{
 const s=state(developed);s.pendingEvent=makeEvent(s,()=>.1,'investor');const option=s.pendingEvent.choices.find(c=>c.sellSite);
 const r=resolveEvent(s,option.id);assert.ok(r.sold);assert.equal(s.buildings[option.sellSite],undefined);assert.equal(s.cash,1e6+option.gain);assert.equal(Object.keys(s.buildings).length,6);
});
test('assets contribute to net worth; milestone achieved only once',()=>{
 const s=state({h:'hotel'},4750000,11);assert.equal(netWorth(s),5000000);assert.equal(updateAchievements(s),'Resort Entrepreneur');assert.equal(s.achievements[5000000],11);assert.equal(updateAchievements(s),null);assert.equal(saleValue('hotel'),175000);
});

test('family stories alternate with standard island events and preserve pending choices',()=>{
 const s=state(developed);const first=makeEvent(s,()=>0);assert.ok(familyEventIds.includes(first.id));
 s.pendingEvent=first;assert.deepEqual(normalizeEconomy(JSON.parse(JSON.stringify(s)),s.buildings).pendingEvent,first);
 resolveEvent(s,first.choices.find(c=>!c.cost).id,()=>.5);
 assert.ok(!familyEventIds.includes(makeEvent(s,()=>0).id));
});
test('Peary’s new beach is a financially modeled property, without changing the original economy',()=>{
 const e=calculateEconomy(state({b:'beach'}));assert.ok(e.types.beach);assert.ok(e.types.beach.customers<=e.types.beach.capacity);assert.equal(e.types.beach.costs,550);
 assert.equal(calculateEconomy(state({h:'hotel'})).types.beach,undefined);
});

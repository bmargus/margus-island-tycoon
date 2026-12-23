import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeNames,nextPropertyName,cleanName,propertyName} from '../src/family.js';
import {freshEconomy,makeEvent,resolveEvent} from '../src/economy.js';
test('legacy repeated properties acquire family defaults without changing type or order',()=>{
 const buildings={west:'hotel',east:'restaurant',south:'restaurant',dock:'marina'};
 const names=normalizeNames(null,buildings);
 assert.deepEqual(names,{west:'The Grand Margus Resort',east:"Jarrett's Beach Club",south:"Vicki's Island Bistro",dock:"Quinn's Wait. What? Marina"});
 assert.equal(nextPropertyName('restaurant',names),'Margus Beach Grill');
 assert.deepEqual(normalizeNames(names,buildings),names);
});
test('user-supplied names survive migration; sold names and control characters do not',()=>{
 const buildings={hotel:'hotel',dock:'marina'};
 const names=normalizeNames({hotel:'  Margus   Retreat  ',old:'Old',dock:'\n\t'},buildings);
 assert.deepEqual(names,{hotel:'Margus Retreat',dock:"Quinn's Wait. What? Marina"});
 assert.equal(cleanName('x'.repeat(70)).length,42);
 assert.equal(propertyName({buildings,propertyNames:names},'hotel'),'Margus Retreat');
});
test('Brad’s acquisition offer removes a named property and its name, not the others',()=>{
 const s={day:25,cash:123000,buildings:{a:'hotel',b:'marina'},propertyNames:{a:'Hotel A',b:'Marina B'},...freshEconomy()};
 s.pendingEvent=makeEvent(s,()=>0,'brad_deal');assert.match(s.pendingEvent.message,/Hotel A/);
 resolveEvent(s,'sell',()=>.5);assert.deepEqual(s.propertyNames,{b:'Marina B'});assert.deepEqual(s.buildings,{b:'marina'});
});

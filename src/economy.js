// All currency here is fictional. The economy is deliberately legible rather
// than a full accounting model; forecast and end-of-day use the same function.
import { BUILDINGS } from './models.js';
import { propertyName } from './family.js';
const OPS={hotel:1650,marina:850,restaurant:650,casino:1900,golf:1050,airport:1850,beach:550};
const SEASONS=[{name:'Peak season',factor:1.18},{name:'Spring season',factor:1},{name:'Quiet season',factor:.76},{name:'Holiday season',factor:1.27}];
export const money=n=>(n<0?'−':'')+'$'+Math.abs(Math.round(n)).toLocaleString('en-US');
export const signedMoney=n=>(n>0?'+':'')+money(n);
export const milestones=[5000000,10000000,25000000,50000000,100000000];
export const milestoneNames=['Resort Entrepreneur','Island Magnate','Tourism Mogul','Resort Emperor','Ultimate Island Tycoon'];
const limit=(n,a,b)=>Math.max(a,Math.min(b,n));
const finite=(v,def=0)=>Number.isFinite(v)?v:def;
const countsOf=b=>Object.keys(BUILDINGS).reduce((o,k)=>({...o,[k]:Object.values(b||{}).filter(t=>t===k).length}),{});
export function freshEconomy(){return {nextEventDay:null,pendingEvent:null,effects:[],history:[],lastReport:null,eventCount:0,lastEventType:null,achievements:{}}}
export function normalizeEconomy(raw,buildings){
  // Preserve v1 saves, including the original cash, construction and game day.
  const e=freshEconomy();
  const day=raw.day||1;
  e.nextEventDay=Number.isInteger(raw.nextEventDay)&&raw.nextEventDay>=1?raw.nextEventDay:Object.keys(buildings).length?day+2:null;
  e.pendingEvent=raw.pendingEvent&&typeof raw.pendingEvent==='object'&&Array.isArray(raw.pendingEvent.choices)&&raw.pendingEvent.choices.length>=2&&raw.pendingEvent.choices.some(c=>!c.cost)?raw.pendingEvent:null;
  e.effects=Array.isArray(raw.effects)?raw.effects.filter(x=>x&&typeof x.label==='string'&&Number.isInteger(x.until)&&x.until>=day).slice(-16):[];
  e.history=Array.isArray(raw.history)?raw.history.filter(x=>x&&typeof x.text==='string').slice(-5):[];
  e.lastReport=raw.lastReport&&Number.isFinite(raw.lastReport.net)?raw.lastReport:null;
  e.eventCount=Math.max(0,Math.floor(finite(raw.eventCount)));
  e.lastEventType=typeof raw.lastEventType==='string'?raw.lastEventType:null;
  e.achievements=raw.achievements&&typeof raw.achievements==='object'?Object.fromEntries(milestones.filter(v=>Number.isInteger(raw.achievements[v])).map(v=>[v,raw.achievements[v]])):{};
  return e;
}
export function calculateEconomy(state){
  const c=countsOf(state.buildings);
  const season=SEASONS[Math.floor((state.day-1)/10)%SEASONS.length];
  const effects=(state.effects||[]).filter(e=>state.day<=e.until);
  const get=(field,type)=>effects.reduce((acc,e)=>e.type&&e.type!==type?acc:acc*limit(finite(e[field],1),.35,2.5),1);
  const access=Math.round((90+c.marina*85+c.airport*260)*limit(get('access'),.35,2.3));
  const roomCapacity=c.hotel*BUILDINGS.hotel.visitors;
  const dayCapacity=75+c.marina*38+c.airport*55;
  const rawDemand=35+c.hotel*110+c.marina*45+c.restaurant*30+c.casino*75+c.golf*55+c.airport*18+c.beach*47;
  const demand=Object.keys(state.buildings).length?Math.max(0,Math.round(rawDemand*season.factor*limit(get('demand'),.35,2.8))):0;
  const visitors=Math.min(demand,access,dayCapacity+roomCapacity);
  const hotelGuests=Math.min(roomCapacity,Math.max(0,visitors-dayCapacity,Math.round(visitors*Math.min(.83,.61+c.hotel*.055))));
  const dayVisitors=visitors-hotelGuests;
  // Each property's visitors are customers, not unique island arrivals.
  // Overnight visitors dine and use attractions more often than day visitors.
  const usage={
    hotel:hotelGuests,
    marina:Math.round(dayVisitors*.40+visitors*.12+(c.marina?10:0)),
    restaurant:Math.round(dayVisitors*.65+hotelGuests*1.15),
    casino:Math.round(dayVisitors*.28+hotelGuests*.52),
    golf:Math.round(dayVisitors*.13+hotelGuests*.30),
    airport:Math.round(Math.max(0,visitors-(90+c.marina*85)*.65)*.90),
    beach:Math.round(dayVisitors*.32+hotelGuests*.37)
  };
  let gross=0,costs=0;
  const types={};
  for(const [type,def] of Object.entries(BUILDINGS)){
    const count=c[type];if(!count)continue;
    const capacity=count*def.visitors;
    const customers=Math.min(capacity,usage[type]);
    const utilization=customers/capacity;
    const revenue=Math.round(count*def.income*utilization*limit(get('revenue',type),.3,2.6));
    const expense=Math.round(count*OPS[type]*limit(get('costs',type),.6,2.5));
    gross+=revenue;costs+=expense;
    types[type]={count,capacity,customers,utilization,revenue,costs:expense,net:revenue-expense};
  }
  let advice='Start with a hotel, marina or restaurant.';
  if(Object.keys(state.buildings).length){
    if(demand>access&&access<=roomCapacity+dayCapacity)advice=c.marina<2||c.airport<1?'More visitors want to come. Build a marina or airport.':'Transport is full. Special events can help you bring in extra visitors.';
    else if(demand>roomCapacity+dayCapacity&&roomCapacity+dayCapacity<access)advice=c.hotel+c.restaurant+c.casino+c.golf+c.beach<10?'Not enough places for guests. Build another hotel.':'Your land is full. Consider replacing an underused property with a hotel.';
    else if(c.hotel&&hotelGuests<roomCapacity*.48)advice='Hotel rooms are empty. Add dining, golf or entertainment.';
    else if(c.hotel===0&&visitors>=dayCapacity*.75&&c.hotel+c.restaurant+c.casino+c.golf+c.beach<10)advice='Invite visitors to stay overnight by building a hotel.';
    else if(c.restaurant===0&&visitors>=55&&c.hotel+c.restaurant+c.casino+c.golf+c.beach<10)advice='Your visitors need somewhere to eat. Build a restaurant.';
    else if(types.restaurant?.utilization>.96&&visitors>=105&&c.hotel+c.restaurant+c.casino+c.golf+c.beach<10)advice='Your restaurants are full. Another could earn more.';
    else if(gross<costs)advice='Operating costs exceed revenue. Attract more guests or sell an underused property.';
    else advice='Your resort is earning money. Look for the best next investment.';
  }
  return {season:season.name,demand,access,roomCapacity,dayCapacity,visitors,hotelGuests,dayVisitors,gross,costs,net:gross-costs,income:gross-costs,types,effects,advice};
}
export function netWorth(state){return state.cash+Object.values(state.buildings).reduce((a,t)=>a+(BUILDINGS[t]?.price||0),0)}
export function updateAchievements(state){
  let newly=null;const net=netWorth(state);
  for(let i=0;i<milestones.length;i++)if(net>=milestones[i]&&!state.achievements[milestones[i]]){state.achievements[milestones[i]]=state.day;newly=milestoneNames[i]}
  return newly;
}
export function saleValue(type){return Math.round((BUILDINGS[type]?.price||0)*.70)}
const effect=(label,days,values)=>({label,days,...values});
const choice=(id,title,detail,cost=0,result='',extra={})=>({id,title,detail,cost,result,...extra});
const definitions=[
  {id:'storm',icon:'🌪️',title:'Tropical storm',condition:s=>Object.keys(s.buildings).length>0,make(s){
    const n=Object.keys(s.buildings).length,protection=10000+3500*n,damage=18000+8500*n;
    return {message:'A tropical storm is heading for your island. Protect your properties or take a chance?',choices:[
      choice('protect','Protect the resort',money(protection)+' · avoid storm repairs',protection,'Your preparations worked. Visitor numbers dip for two days.',{effects:[effect('Storm disruption',2,{demand:.8})]}),
      choice('risk','Take the chance','Free · 48% chance of '+money(damage)+' repairs',0,'The storm passed without major damage!',{risk:{chance:.48,lose:damage,lossText:'The storm caused damage. Repairs cost '+money(damage)+'.',lossEffects:[effect('Storm recovery',3,{demand:.70})],winEffects:[effect('Storm disruption',1,{demand:.9})]}})
    ]};
  }},
  {id:'festival',icon:'🎸',title:'Music festival',condition:s=>Object.keys(s.buildings).length>0,make(){
    return {message:'A popular band wants to hold a festival on your island. Will you sponsor it?',choices:[
      choice('host','Host the festival','$12,000 · 60% more demand for 6 days',12000,'The festival is booked! Visitor demand increases for six days.',{effects:[effect('Festival visitors',6,{demand:1.60}),effect('Festival spending',6,{type:'restaurant',revenue:1.22}),effect('Festival nightlife',6,{type:'casino',revenue:1.20})]}),
      choice('pass','Pass this time','Free · keep your budget',0,'No festival this time. Your island continues as usual.')
    ]};
  }},
  {id:'celebrity',icon:'🌟',title:'Celebrity visit',condition:s=>countsOf(s.buildings).hotel>0,make(){
    return {message:'A famous movie star wants to stay at your hotel. A special reception could create a lot of publicity.',choices:[
      choice('vip','Roll out the red carpet','$10,000 · 47% more demand, 18% higher hotel rates · 5 days',10000,'The visit is a hit! Your island is getting more attention.',{effects:[effect('Celebrity publicity',5,{demand:1.47}),effect('VIP hotel rates',5,{type:'hotel',revenue:1.18})]}),
      choice('standard','Offer a normal stay','Free · 13% more demand for 2 days',0,'The star enjoyed a quiet vacation and told a few friends.',{effects:[effect('Word of mouth',2,{demand:1.13})]})
    ]};
  }},
  {id:'rival',icon:'🏨',title:'A new competitor',condition:s=>Object.keys(s.buildings).length>=2,make(){
    return {message:'A nearby resort is offering discounts. How will you keep tourists coming to your island?',choices:[
      choice('match','Match their prices','12% lower revenue · 4 days',0,'Lower prices keep your visitors coming.',{effects:[effect('Competitive prices',4,{revenue:.88})]}),
      choice('promote','Promote your island','$9,000 · 25% more demand for 5 days',9000,'Your advertising campaign is attracting tourists.',{effects:[effect('Island advertising',5,{demand:1.25})]}),
      choice('hold','Hold your prices','Free · 27% less demand for 4 days',0,'Some visitors chose the other resort.',{effects:[effect('Rival resort',4,{demand:.73})]})
    ]};
  }},
  {id:'regatta',icon:'⛵',title:'Yacht rally',condition:s=>countsOf(s.buildings).marina>0,make(){
    return {message:'A yacht club wants to visit your marina. Will you host their rally?',choices:[
      choice('host','Welcome the fleet','$8,000 · 30% more demand, 50% marina revenue boost · 5 days',8000,'The marina is welcoming yacht crews and their guests.',{effects:[effect('Yacht rally',5,{demand:1.3}),effect('Marina spending',5,{type:'marina',revenue:1.5})]}),
      choice('pass','Decline the rally','Free · regular operations',0,'The yacht club sails onward.')
    ]};
  }},
  {id:'airline',icon:'✈️',title:'Airline partnership',condition:s=>countsOf(s.buildings).airport>0,make(){
    return {message:'An airline offers new island flights. Contribute to the launch to bring in more guests.',choices:[
      choice('partner','Launch new flights','$20,000 · 35% more transport, 33% more demand · 7 days',20000,'The new flights are bringing tourists!',{effects:[effect('Extra flights',7,{access:1.35,demand:1.33}),effect('Airport partnership',7,{type:'airport',revenue:1.2})]}),
      choice('decline','Keep existing flights','Free · no changes',0,'Your existing flights continue as scheduled.')
    ]};
  }},
  {id:'maintenance',icon:'🛠️',title:'Maintenance problem',condition:s=>Object.keys(s.buildings).length>0,make(s,rng){
    const types=[...new Set(Object.values(s.buildings))],type=types[Math.floor(rng()*types.length)],name=BUILDINGS[type].name.toLowerCase();
    const repair=6000+2000*countsOf(s.buildings)[type];
    return {message:'Maintenance is needed at your '+name+'. Fix it today or operate with less capacity.',choices:[
      choice('repair','Make repairs now',money(repair)+' · normal operations',repair,'The repairs are complete. Business is back to normal.'),
      choice('defer','Delay the repairs','Free · 48% less '+name+' revenue for 5 days',0,'The facility is operating at reduced efficiency.',{effects:[effect(name.charAt(0).toUpperCase()+name.slice(1)+' maintenance',5,{type,revenue:.52})]})
    ]};
  }},
  {id:'travel',icon:'📸',title:'Travel magazine',condition:s=>Object.keys(s.buildings).length>=1,make(){
    return {message:'A travel magazine wants to feature your resort! Help their crew explore the island?',choices:[
      choice('tour','Give them a VIP tour','$7,500 · 45% more demand for 5 days',7500,'The magazine published a glowing feature!',{effects:[effect('Travel magazine feature',5,{demand:1.45})]}),
      choice('free','Offer a free interview','Free · 17% more demand for 3 days',0,'Your interview brought a few new visitors.',{effects:[effect('Travel interview',3,{demand:1.17})]})
    ]};
  }},
  {id:'rush',icon:'☀️',title:'Tourism boom',condition:s=>Object.keys(s.buildings).length>=1,make(){
    return {message:'Travel bookings are surging! Your island is more popular than usual. Should you charter extra ferries?',choices:[
      choice('extra','Charter extra ferries','$10,000 · 50% more demand, 35% extra transport · 5 days',10000,'The ferries are bringing extra guests during the rush!',{effects:[effect('Travel rush and ferries',5,{demand:1.5,access:1.35})]}),
      choice('normal','Keep regular ferries','Free · 50% more demand for 4 days',0,'Your regular routes are handling the extra demand.',{effects:[effect('Travel rush',4,{demand:1.5})]})
    ]};
  }},
  {id:'investor',icon:'💼',title:'Investor offer',condition:s=>Object.keys(s.buildings).length>=2,make(s,rng){
    const list=Object.entries(s.buildings),[site,type]=list[Math.floor(rng()*list.length)],amount=Math.round(BUILDINGS[type].price*1.28),label=BUILDINGS[type].name.toLowerCase();
    return {message:'An investor wants to buy one of your '+label+' properties for '+money(amount)+'. Sell it or keep earning income?',choices:[
      choice('sell','Accept the offer','Receive '+money(amount)+' · property removed',0,'Deal closed! The sale added '+money(amount)+' to your cash.',{gain:amount,sellSite:site,sellType:type}),
      choice('keep','Keep the property','Retain its daily profit',0,'You kept the property and its future earnings.')
    ]};
  }}
  ,{id:'colton_conference',family:true,icon:'🩺',title:'Colton’s medical conference',condition:s=>countsOf(s.buildings).hotel>0,make(){
    return {message:'Colton wants to bring a medical conference to your island. The doctors need hotel rooms and a little sunshine!',choices:[
      choice('host','Host the conference','$9,000 · 45% more demand, 30% higher hotel rates · 6 days',9000,'The doctors loved the conference. Hotel bookings and rates are up!',{effects:[effect('Medical conference',6,{demand:1.45}),effect('Conference hotel rates',6,{type:'hotel',revenue:1.3})]}),
      choice('informal','Offer a casual meetup','Free · 12% more demand for 3 days',0,'Colton’s colleagues enjoyed a relaxed gathering.',{effects:[effect('Visiting doctors',3,{demand:1.12})]})
    ]};
  }},
  {id:'cade_video',family:true,icon:'🎬',title:'Cade’s island music video',condition:s=>Object.keys(s.buildings).length>0,make(){
    return {message:'Cade wants to film a music video in paradise. Your island could become the star of the show!',choices:[
      choice('film','Produce the video','$8,000 · 55% more demand for 5 days',8000,'The music video is a hit! Fans are booking trips to your island.',{effects:[effect('Music video publicity',5,{demand:1.55})]}),
      choice('cameo','Offer a beach cameo','Free · 15% more demand for 3 days',0,'The island got a cameo and some free publicity.',{effects:[effect('Music video cameo',3,{demand:1.15})]})
    ]};
  }},
  {id:'quinn_football',family:true,icon:'🏈',title:'Quinn’s black-and-gold party',condition:s=>countsOf(s.buildings).restaurant>0,make(){
    return {message:'Quinn wants to throw a Steelers watch party. The island may run out of snacks before halftime!',choices:[
      choice('party','Host the big watch party','$5,000 · 65% higher restaurant revenue, 18% more demand · 4 days',5000,'The party is packed. Restaurant receipts are looking great!',{effects:[effect('Game-day restaurant sales',4,{type:'restaurant',revenue:1.65}),effect('Football fans',4,{demand:1.18})]}),
      choice('screen','Put the game on a TV','Free · 15% higher restaurant revenue for 2 days',0,'Fans joined Quinn for a casual watch party.',{effects:[effect('Football snacks',2,{type:'restaurant',revenue:1.15})]})
    ]};
  }},
  {id:'jarrett_tournament',family:true,icon:'🎮',title:'Jarrett’s gaming championship',condition:s=>Object.keys(s.buildings).length>0,make(){
    return {message:'Jarrett invites gamers to an island-wide tournament. Who will be crowned the champion of paradise?',choices:[
      choice('tournament','Sponsor the tournament','$7,000 · 45% more demand, 25% higher dining revenue · 5 days',7000,'The championship drew players from far and wide!',{effects:[effect('Gaming tournament',5,{demand:1.45}),effect('Tournament dining',5,{type:'restaurant',revenue:1.25})]}),
      choice('friendly','Host a friendly game','Free · 12% more demand for 3 days',0,'Jarrett’s friendly competition was a hit.',{effects:[effect('Friendly gaming meetup',3,{demand:1.12})]})
    ]};
  }},
  {id:'vicki_food',family:true,icon:'🍽️',title:'Vicki’s island food festival',condition:s=>countsOf(s.buildings).restaurant>0,make(){
    return {message:'Vicki has an idea for a gourmet food festival. The smell of dinner is already drifting across the island!',choices:[
      choice('festival','Host the food festival','$6,000 · 55% higher restaurant revenue, 25% more demand · 5 days',6000,'The food festival was delicious. Diners are lining up!',{effects:[effect('Food festival visitors',5,{demand:1.25}),effect('Festival dining',5,{type:'restaurant',revenue:1.55})]}),
      choice('special','Offer a chef’s special','Free · 20% higher restaurant revenue for 2 days',0,'Vicki’s specials are a popular addition to the menu.',{effects:[effect('Chef’s specials',2,{type:'restaurant',revenue:1.2})]})
    ]};
  }},
  {id:'peary_viral',family:true,icon:'🐕',title:'Peary goes viral!',condition:s=>Object.keys(s.buildings).length>0,make(){
    return {message:'A video of Peary on the beach has gone viral. Thousands of people want to meet the island’s white shepherd!',choices:[
      choice('meet','Host a meet-and-greet','$4,000 · 50% more demand, 55% higher dog beach revenue · 5 days',4000,'Peary is a superstar! Tourists are coming to meet her.',{effects:[effect('Peary’s fan club',5,{demand:1.5}),effect('Dog beach visits',5,{type:'beach',revenue:1.55})]}),
      choice('photos','Share a few new photos','Free · 18% more demand for 3 days',0,'Peary’s photos are making people smile around the world.',{effects:[effect('Peary’s photos',3,{demand:1.18})]})
    ]};
  }},
  {id:'brad_deal',family:true,icon:'💼',title:'Brad has a deal for you',condition:s=>Object.keys(s.buildings).length>=2,make(s,rng){
    const list=Object.entries(s.buildings),[site,type]=list[Math.floor(rng()*list.length)],amount=Math.round(BUILDINGS[type].price*1.32);
    return {message:'Brad has found an international resort buyer for '+propertyName(s,site)+'. Take the deal or hang on to your business?',choices:[
      choice('sell','Take the deal','Receive '+money(amount)+' · property sold',0,'Brad closed the deal! Your cash increased by '+money(amount)+'.',{gain:amount,sellSite:site,sellType:type}),
      choice('keep','Keep your property','Free · retain future profits',0,'You decided to keep your business and its future earnings.')
    ]};
  }},
  {id:'quinn_cruise',family:true,icon:'🛥️',title:'Wait. What? Sunset cruises',condition:s=>countsOf(s.buildings).marina>0,make(){
    return {message:'Quinn’s black-and-gray double-Bimini pontoon is ready for sunset cruises. Shall we advertise the tours?',choices:[
      choice('tour','Launch the sunset cruises','$4,000 · 50% higher marina revenue, 20% more demand · 5 days',4000,'Wait. What? cruises are fully booked!',{effects:[effect('Sunset cruise bookings',5,{type:'marina',revenue:1.5}),effect('Pontoon cruise visitors',5,{demand:1.2})]}),
      choice('regular','Offer regular rides','Free · 15% higher marina revenue for 3 days',0,'Guests are enjoying Quinn’s pontoon boat.',{effects:[effect('Pontoon rides',3,{type:'marina',revenue:1.15})]})
    ]};
  }}
];
export const familyEventIds=definitions.filter(e=>e.family).map(e=>e.id);
export const eventIds=definitions.map(e=>e.id);
export function makeEvent(state,rng=Math.random,forceId=null){
  const eligible=definitions.filter(d=>d.condition(state));
  const pool=eligible.filter(d=>d.id!==state.lastEventType);
  const choices=pool.length?pool:eligible;
  if(!choices.length)return null;
  // Alternate family stories and ordinary island challenges where possible.
  const lastFamily=familyEventIds.includes(state.lastEventType);
  const preferred=choices.filter(d=>Boolean(d.family)!==lastFamily);
  const candidates=preferred.length?preferred:choices;
  const def=forceId?eligible.find(d=>d.id===forceId):candidates[Math.floor(rng()*candidates.length)];
  if(!def)return null;
  const event=def.make(state,rng);
  return {id:def.id,title:def.title,icon:def.icon,day:state.day,roll:rng(),...event};
}
export function scheduleFirstEvent(state){
  if(!state.nextEventDay&&Object.keys(state.buildings).length)state.nextEventDay=state.day+2;
}
export function advanceDay(state,rng=Math.random){
  if(state.pendingEvent)return null;
  const report=calculateEconomy(state);
  state.cash+=report.net;
  state.lastReport={day:state.day,gross:report.gross,costs:report.costs,net:report.net,visitors:report.visitors};
  state.day++;
  state.effects=(state.effects||[]).filter(e=>e.until>=state.day);
  scheduleFirstEvent(state);
  if(Object.keys(state.buildings).length&&state.nextEventDay&&state.day>=state.nextEventDay){
    state.pendingEvent=makeEvent(state,rng);
    // No time limit: a pending choice persists until the player resolves it.
    if(!state.pendingEvent)state.nextEventDay=state.day+3;
  }
  const achievement=updateAchievements(state);
  return {report,event:state.pendingEvent,achievement};
}
export function resolveEvent(state,choiceId,rng=Math.random){
  const event=state.pendingEvent;if(!event)return null;
  const c=event.choices.find(x=>x.id===choiceId);
  if(!c||c.cost>0&&state.cash<c.cost)return null;
  if(c.sellSite&&state.buildings[c.sellSite]!==c.sellType)return null;
  state.cash-=c.cost||0;
  let result=c.result,delta=-(c.cost||0)+(c.gain||0);
  state.cash+=c.gain||0;
  if(c.sellSite){delete state.buildings[c.sellSite];if(state.propertyNames)delete state.propertyNames[c.sellSite];}
  let effects=c.effects||[];
  if(c.risk){
    if(event.roll<c.risk.chance){state.cash-=c.risk.lose;delta-=c.risk.lose;result=c.risk.lossText;effects=c.risk.lossEffects||[]}
    else effects=c.risk.winEffects||[];
  }
  for(const {days,...e} of effects)state.effects.push({...e,until:state.day+days-1});
  state.history.push({day:state.day,title:event.title,text:result,delta});state.history=state.history.slice(-5);
  state.eventCount++;state.lastEventType=event.id;state.pendingEvent=null;
  state.nextEventDay=state.day+3+Math.floor(rng()*3);
  return {result,delta,sold:!!c.sellSite,achievement:updateAchievements(state)};
}

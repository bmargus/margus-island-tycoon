import './style.css';
import { IslandView, SITES } from './world.js';
import { BUILDINGS } from './models.js';
import { ATTRACTION_DETAILS, cleanName, nextPropertyName, normalizeNames, propertyName } from './family.js';
import { freshEconomy, normalizeEconomy, calculateEconomy, scheduleFirstEvent, advanceDay, resolveEvent, money, signedMoney, saleValue, netWorth, milestones, milestoneNames, updateAchievements } from './economy.js';
const $=id=>document.getElementById(id);
const fmt=money;
const PLAYERS=['Jarrett','Quinn','Brad'];
const KEYS={Jarrett:'margus-island-jarrett-v1',Quinn:'margus-island-quinn-v1',Brad:'margus-island-brad-v1'};
const fresh=()=>({day:1,cash:1000000,buildings:{},propertyNames:{},...freshEconomy()});
let view,player=null,state=null,selectedType=null,selectedSite=null,activeProperty=null,muted=false,lastMessage='',lastSpeech='',audioCtx;
let unableToSave=false,showProperties=false,resetTarget=null,pearyTagUntil=0;
const DEMO={'garden-west':'hotel','garden-center':'restaurant','garden-east':'casino','central-east':'golf','east-harbor':'marina','airport':'airport','south-west':'hotel','south-east':'beach','central-west':'restaurant'};
try{muted=localStorage.getItem('margus-island-muted')==='yes';}catch{}
function load(name){
  try{
    const raw=JSON.parse(localStorage.getItem(KEYS[name])||'null');
    if(!raw||typeof raw!=='object'||!Number.isFinite(raw.cash)||!Number.isInteger(raw.day)||raw.day<1)return fresh();
    const buildings={};
    for(const [id,type] of Object.entries(raw.buildings||{})){
      const site=SITES.find(p=>p.id===id);
      if(site&&Object.hasOwn(BUILDINGS,type)&&BUILDINGS[type].zone===site.zone)buildings[id]=type;
    }
    return {day:raw.day,cash:Math.round(raw.cash),buildings,propertyNames:normalizeNames(raw.propertyNames,buildings),...normalizeEconomy(raw,buildings)};
  }catch{unableToSave=true;return fresh();}
}
function save(){
  if(!player||!state)return;
  try{localStorage.setItem(KEYS[player],JSON.stringify(state));unableToSave=false;$('save-text').textContent='Saved';}
  catch{unableToSave=true;$('save-text').textContent='Not saved';}
  document.querySelector('.save-dot').style.background=unableToSave?'#f4c17a':'#8ef1b3';
}
function totals(){return calculateEconomy(state||fresh());}
function speak(message,force=false,spoken=message){
  lastMessage=message;lastSpeech=spoken;$('message').textContent=message;
  if(muted&&!force)return;
  if(!('speechSynthesis' in window))return;
  try{
    window.speechSynthesis.cancel();
    const utterance=new SpeechSynthesisUtterance(spoken);utterance.lang='en-US';utterance.rate=.96;utterance.pitch=1.02;
    const voices=speechSynthesis.getVoices();
    const voice=voices.find(v=>v.lang==='en-US'&&/Alex|Daniel|Aaron|Google US English/i.test(v.name))||voices.find(v=>v.lang==='en-US');
    if(voice)utterance.voice=voice;
    utterance.onstart=()=>$('manager').classList.add('speaking');
    const finish=()=>$('manager').classList.remove('speaking');
    utterance.onend=finish;utterance.onerror=finish;
    speechSynthesis.speak(utterance);
  }catch{}
}
function soundFx(kind){
  if(muted)return;
  try{
    const AudioCtx=window.AudioContext||window.webkitAudioContext;
    if(!AudioCtx)return;
    audioCtx??=new AudioCtx();audioCtx.resume().catch(()=>{});
    const notes=kind==='build'?[392,523.25,659.25]:kind==='day'?[523.25,698.46]:[440];
    notes.forEach((freq,i)=>{
      const o=audioCtx.createOscillator(),g=audioCtx.createGain(),t=audioCtx.currentTime+i*.105;
      o.type='sine';o.frequency.value=freq;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.065,t+.025);
      g.gain.exponentialRampToValueAtTime(.001,t+.28);o.connect(g);g.connect(audioCtx.destination);o.start(t);o.stop(t+.29);
    });
  }catch{}
}
const theme=$('opening-theme');
theme.src=import.meta.env.BASE_URL+'intro-theme.mp3';
theme.volume=.75;
function updateTheme(){
  const playing=!theme.paused&&!theme.ended;
  $('theme-label').textContent=playing?'Stop opening theme':'Play opening theme';
  $('theme-icon').textContent=playing?'■':'♫';
  $('theme-button').title=muted?'Play opening theme and turn sound on':'Play or stop the opening theme';
}
function stopTheme(){theme.pause();try{theme.currentTime=0;}catch{}updateTheme();}
function playTheme(){
  if(muted||player||$('welcome').hidden)return;
  theme.play().catch(()=>updateTheme());
}
for(const event of ['play','pause','ended'])theme.addEventListener(event,updateTheme);
theme.addEventListener('error',()=>{$('theme-label').textContent='Theme unavailable';$('theme-button').disabled=true;});
$('theme-button').addEventListener('click',()=>{
  if(!theme.paused&&!theme.ended){stopTheme();return;}
  if(muted){muted=false;try{localStorage.setItem('margus-island-muted','no');}catch{}updateSound();}
  playTheme();
});
function updateSound(){
  $('sound-text').textContent=muted?'Sound off':'Sound on';
  $('sound-icon').textContent=muted?'🔇':'🔊';$('sound').setAttribute('aria-label',muted?'Unmute sound':'Mute sound');$('sound').title=muted?'Unmute sound':'Mute sound';$('sound').setAttribute('aria-pressed',String(!muted));
  $('replay').disabled=muted;updateTheme();
}
$('sound').addEventListener('click',()=>{muted=!muted;try{localStorage.setItem('margus-island-muted',muted?'yes':'no')}catch{}updateSound();
  if(muted){stopTheme();window.speechSynthesis?.cancel();$('manager').classList.remove('speaking')}else if(player)speak(lastMessage||'Sound is on.',false,lastSpeech||lastMessage||'Sound is on.');else playTheme();});
$('replay').addEventListener('click',()=>speak(lastMessage||'Welcome to your island!',false,lastSpeech||lastMessage||'Welcome to your island!'));
updateSound();
function available(type){
  return SITES.filter(s=>s.zone===BUILDINGS[type]?.zone&&!state.buildings[s.id]);
}
function refreshWelcome(){
  for(const name of PLAYERS){
    const s=load(name),count=Object.keys(s.buildings).length;
    $(name+'-progress').textContent=count||s.day>1?'Day '+s.day+' • '+fmt(s.cash):'New island • $1,000,000';
  }
}
function showWelcome(){
  hideReset();pearyTagUntil=0;$('peary-tag').hidden=true;player=null;state=null;selectedType=null;selectedSite=null;activeProperty=null;
  $('event-overlay').hidden=true;$('report-overlay').hidden=true;syncModal();
  window.speechSynthesis?.cancel();view.setBuildings(DEMO);view.showcase();
  $('welcome').hidden=false;$('dock').hidden=true;$('stats').hidden=true;$('navigation').hidden=true;
  $('manager').hidden=true;$('construction-panel').hidden=true;$('property-panel').hidden=true;
  $('profile').hidden=true;$('island-name').hidden=true;$('save-status').hidden=true;$('plot-layer').replaceChildren();refreshWelcome();playTheme();
}
function start(name){
  if(!PLAYERS.includes(name))return;
  stopTheme();hideReset();pearyTagUntil=0;$('peary-tag').hidden=true;player=name;state=load(name);showProperties=false;$('toggle-properties').setAttribute('aria-pressed','false');selectedType=null;selectedSite=null;activeProperty=null;view.setBuildings(state.buildings,null,state.propertyNames);view.reset();
  $('welcome').hidden=true;$('dock').hidden=false;$('stats').hidden=false;$('navigation').hidden=false;$('manager').hidden=false;
  $('profile').hidden=false;$('save-status').hidden=false;$('island-name').hidden=false;$('island-title').textContent=name+"'s Island";$('profile-name').textContent=name;
  $('construction-panel').hidden=true;$('property-panel').hidden=true;
  updateAchievements(state);updateUI();save();
  if(state.pendingEvent){openEvent();return;}
  if(Object.keys(state.buildings).length)speak('Welcome back, '+name+'!');
  else speak('Welcome, '+name+'! Choose your first building below.');
}
function updateUI(){
  if(!state)return;
  const {visitors,net,season}=totals();
  $('day').textContent=state.day.toLocaleString();$('cash').textContent=fmt(state.cash);$('income').textContent=signedMoney(net);$('income').classList.toggle('loss',net<0);$('cash').classList.toggle('negative',state.cash<0);$('visitors').textContent=visitors.toLocaleString();
  for(const card of $('building-grid').children){
    const id=card.dataset.type,def=BUILDINGS[id];
    card.classList.toggle('selected',selectedType===id);
    card.classList.toggle('unavailable',def.price>state.cash||!available(id).length);
    card.setAttribute('aria-pressed',String(selectedType===id));
    card.querySelector('.family-brand').textContent=nextPropertyName(id,state.propertyNames);
    const gain=forecastAddition(id);card.title=fmt(def.price)+(gain===null?' • No available plot':' • Forecast change in island profit: '+signedMoney(gain)+'/day');
  }
  $('dock-hint').textContent=selectedType?'Select a highlighted plot':'Choose a building · '+season;
  $('next-day').disabled=Boolean(selectedType||state.pendingEvent);
  buildMarkers();updateConstruction();
}
function buildMarkers(){
  $('plot-layer').replaceChildren();
  if(!state)return;
  const sites=selectedType?available(selectedType):showProperties?SITES.filter(s=>state.buildings[s.id]):[];
  for(const s of sites){
    const b=document.createElement('button');b.type='button';b.dataset.site=s.id;b.className='plot-marker';
    if(selectedType){
      b.classList.toggle('active',s.id===selectedSite);b.textContent=s.id===selectedSite?'✓':'+';
      b.setAttribute('aria-label','Select '+s.name);b.setAttribute('aria-pressed',String(s.id===selectedSite));
    }else{
      b.classList.add('occupied');b.textContent='i';b.setAttribute('aria-label','View '+propertyName(state,s.id)+' at '+s.name);b.title=propertyName(state,s.id);
      const name=document.createElement('span');name.className='property-map-name';name.textContent=propertyName(state,s.id);b.append(name);
    }
    b.addEventListener('click',()=>pick(s.id));$('plot-layer').append(b);
  }
  positionMarkers();
}
function positionMarkers(){
  const tag=$('peary-tag');
  if(player&&performance.now()<pearyTagUntil){
    const dog=view.pet.position,p=view.projectPoint(dog.x,dog.y+2.8,dog.z);
    tag.hidden=!p.visible;tag.style.left=p.x+'px';tag.style.top=p.y+'px';
  }else tag.hidden=true;
  for(const o of $('plot-layer').children){
    const s=SITES.find(s=>s.id===o.dataset.site),p=view.project(s);o.style.left=p.x+'px';o.style.top=p.y+'px';o.style.visibility=p.visible?'visible':'hidden';
  }
}
function updateConstruction(){
  if(!selectedType){$('construction-panel').hidden=true;return;}
  const sites=available(selectedType);const def=BUILDINGS[selectedType];
  $('construction-panel').hidden=false;$('construction-title').textContent=def.name;
  const site=sites.find(p=>p.id===selectedSite);
  $('plot-name').textContent=site?.name||'Choose a plot';$('plot-caption').textContent=site?'BUILD HERE':'AVAILABLE PLOTS';
  $('prev-plot').disabled=sites.length<=1;$('next-plot').disabled=sites.length<=1;
  $('confirm-build').disabled=!site||state.cash<def.price;
  $('confirm-build').textContent='Build · '+fmt(def.price);
  const delta=forecastAddition(selectedType);$('build-forecast').textContent=delta===null?'No open plot':delta===0?'No change in daily profit yet':'Profit change: '+signedMoney(delta)+' / day';$('build-forecast').classList.toggle('negative',delta<0);
}
function select(type){
  if(!player||state.pendingEvent||modalOpen())return;
  const def=BUILDINGS[type];
  if(selectedType===type){cancel();return;}
  if(state.cash<def.price){speak('You need '+fmt(def.price)+' to build a '+def.name.toLowerCase()+'.');return;}
  const sites=available(type);if(!sites.length){speak('There are no available locations for this building.');return;}
  activeProperty=null;$('property-panel').hidden=true;selectedType=type;selectedSite=sites[0].id;$('build-name').value=nextPropertyName(type,state.propertyNames);
  soundFx('select');updateUI();
  const delta=forecastAddition(type);
  const forecast=delta===0?'At today’s demand, daily profit is unchanged.':('At today’s demand, this changes daily island profit by '+(delta<0?'minus ':'plus ')+fmt(Math.abs(delta))+'.');
  speak(sites.length===1?'This is the available location. Press Build to confirm.':'Choose a location for your '+def.name.toLowerCase()+'. Then press Build.',false,forecast+' '+(sites.length===1?'Press Build to confirm.':'Choose a location, then press Build.'));
}
function pick(id){
  if(!player||!state||state.pendingEvent||modalOpen())return;
  if(selectedType){
    if(!available(selectedType).some(p=>p.id===id))return;
    selectedSite=id;updateUI();soundFx('select');return;
  }
  const type=state.buildings[id];if(!type)return;
  const def=BUILDINGS[type],site=SITES.find(s=>s.id===id);activeProperty=id;
  const m=totals().types[type],net=Math.round(m.net/m.count),used=Math.round(m.customers/m.count);
  $('property-type').textContent=propertyName(state,id);$('property-site').textContent=def.name+' · '+site.name;$('property-detail').textContent=ATTRACTION_DETAILS[type]||'';$('marina-photo').hidden=type!=='marina';if(type==='marina')$('marina-photo').src=import.meta.env.BASE_URL+'wait-what.webp';$('rename-form').hidden=true;$('rename-property').hidden=false;$('property-income').textContent=signedMoney(net)+' forecast profit/day';$('property-income').classList.toggle('negative',net<0);$('property-visitors').textContent=used+' / '+def.visitors+' customers today';$('property-panel').hidden=false;
  $('sell-property').textContent='Sell · '+fmt(saleValue(type));$('sell-property').hidden=false;$('sell-confirm').hidden=true;
  speak(propertyName(state,id)+(net<0?' is forecast to lose ':' is forecast to earn ')+fmt(Math.abs(net))+' today.');
}
function stepPlot(dir){
  if(!selectedType)return;
  const sites=available(selectedType),i=sites.findIndex(p=>p.id===selectedSite);
  if(!sites.length)return;
  selectedSite=sites[(i+dir+sites.length)%sites.length].id;updateUI();soundFx('select');
}
function cancel(announce=true){
  selectedType=null;selectedSite=null;updateUI();if(announce)speak('Choose any building to continue.');
}
function build(){
  if(!state||!selectedType||!selectedSite||state.pendingEvent||modalOpen())return;
  const def=BUILDINGS[selectedType],id=selectedSite;
  if(state.cash<def.price||!available(selectedType).some(p=>p.id===id))return;
  state.cash-=def.price;state.buildings[id]=selectedType;state.propertyNames[id]=cleanName($('build-name').value)||nextPropertyName(selectedType,state.propertyNames);scheduleFirstEvent(state);view.setBuildings(state.buildings,id,state.propertyNames);
  const name=propertyName(state,id);cancel(false);save();soundFx('build');
  speak('Congratulations, '+player+'! '+name+' is open. '+totals().advice);
}
function forecastAddition(type){
  const site=available(type)[0];if(!site)return null;
  return calculateEconomy({...state,buildings:{...state.buildings,[site.id]:type}}).net-totals().net;
}
function modalOpen(){return !$('event-overlay').hidden||!$('report-overlay').hidden;}
function syncModal(){
  const open=modalOpen();for(const element of [document.querySelector('.header'),$('stage'),$('dock')])element.inert=open;
}
function eventMessage(e){
  const sale=e.choices.find(c=>c.sellSite),site=sale&&SITES.find(s=>s.id===sale.sellSite);return site?e.message+' Property: '+propertyName(state,sale.sellSite)+', '+site.name+'.':e.message;
}
function eventSpeech(e){
  return eventMessage(e)+' '+e.choices.map((c,i)=>'Option '+(i+1)+': '+c.title+'. '+c.detail+'.').join(' ');
}
const familyArt={colton_conference:[0,0],cade_video:[1,0],quinn_football:[2,0],jarrett_tournament:[3,0],vicki_food:[0,1],peary_viral:[1,1],brad_deal:[2,1]};
function eventIllustration(e){
  const icon=$('event-icon'),cell=familyArt[e.id],cruise=e.id==='quinn_cruise';
  $('event-hero').classList.toggle('illustrated',Boolean(cell||cruise));
  icon.classList.toggle('event-art',Boolean(cell||cruise));icon.classList.toggle('cruise-art',cruise);
  icon.textContent=cell||cruise?'':e.icon;
  icon.style.backgroundImage=cell?'url("'+import.meta.env.BASE_URL+'family-events.webp")':cruise?'url("'+import.meta.env.BASE_URL+'wait-what.webp")':'';
  icon.style.backgroundSize=cell?'400% 200%':cruise?'cover':'';
  icon.style.backgroundPosition=cell?(cell[0]*100/3)+'% '+(cell[1]*100)+'%':cruise?'center':'';
}
function openEvent(){
  if(!state?.pendingEvent)return;
  const e=state.pendingEvent;
  $('report-overlay').hidden=true;$('event-overlay').hidden=false;syncModal();
  $('event-day').textContent='DAY '+state.day+' · ISLAND NEWS';eventIllustration(e);$('event-title').textContent=e.title;$('event-message').textContent=eventMessage(e);$('event-cash').textContent=fmt(state.cash);
  const container=$('event-options');container.replaceChildren();
  e.choices.forEach((c,i)=>{
    const b=document.createElement('button');b.className='event-choice'+(i===0?' featured':'');b.dataset.choice=c.id;
    b.disabled=Boolean(c.cost>0&&state.cash<c.cost);
    const copy=document.createElement('span');copy.className='choice-copy';
    const title=document.createElement('strong');title.textContent=c.title;
    const detail=document.createElement('small');detail.textContent=c.detail+(b.disabled?' · not enough cash':'');copy.append(title,detail);
    const arrow=document.createElement('span');arrow.className='choice-arrow';arrow.setAttribute('aria-hidden','true');arrow.textContent='›';b.append(copy,arrow);
    b.addEventListener('click',()=>chooseEvent(c.id));container.append(b);
  });
  speak(eventMessage(e),false,eventSpeech(e));
  // Focus the heading rather than a spending choice, so no accidental Enter purchases.
  $('event-title').tabIndex=-1;$('event-title').focus({preventScroll:true});
}
function chooseEvent(id){
  if(!state?.pendingEvent)return;
  const result=resolveEvent(state,id);
  if(!result)return;
  if(result.sold)view.setBuildings(state.buildings,null,state.propertyNames);
  $('event-overlay').hidden=true;syncModal();$('property-panel').hidden=true;activeProperty=null;
  save();updateUI();soundFx('day');
  speak(result.result+(result.achievement?' Congratulations! You reached '+result.achievement+'!':''));
  $('next-day').focus({preventScroll:true});
}
function advance(){
  if(!state||selectedType||state.pendingEvent||modalOpen())return;
  $('property-panel').hidden=true;activeProperty=null;
  const outcome=advanceDay(state);
  if(!outcome)return;
  save();updateUI();soundFx('day');
  if(outcome.event){openEvent();return;}
  const net=outcome.report.net;
  const report=net>0?'Your island earned '+fmt(net)+'.':net<0?'Your operating costs exceeded revenue by '+fmt(-net)+'.':'Your island broke even.';
  if(Object.keys(state.buildings).length)speak('Day '+state.day+'. '+report+(outcome.achievement?' Congratulations! You reached '+outcome.achievement+'!':''));
  else speak('Day '+state.day+'. Build your first attraction to get started.');
}
function reportSpeech(){
  const m=totals();
  return m.season+'. Your island expects '+m.visitors+' visitors, '+fmt(m.gross)+' in revenue, and '+fmt(m.costs)+' in operating costs. '+(m.net<0?'Projected daily loss ':'Projected daily profit ')+fmt(Math.abs(m.net))+'. '+m.advice;
}
function openReport(){
  if(!state||state.pendingEvent)return;
  hideReset();
  const m=totals(),worth=netWorth(state);
  $('report-season').textContent='Day '+state.day+' · '+m.season+' · Today’s forecast';
  $('report-advice').textContent=m.advice;
  $('report-gross').textContent=fmt(m.gross);$('report-costs').textContent=fmt(m.costs);
  $('report-net').textContent=signedMoney(m.net);$('report-net').classList.toggle('negative',m.net<0);$('report-net').classList.toggle('positive',m.net>=0);
  $('report-worth').textContent=fmt(worth);$('report-demand').textContent=m.demand.toLocaleString();
  $('report-access').textContent=m.access.toLocaleString();$('report-visitors').textContent=m.visitors.toLocaleString();
  const rows=$('report-property-list');rows.replaceChildren();$('report-property-section').hidden=!Object.keys(m.types).length;
  for(const [type,t] of Object.entries(m.types)){
    const row=document.createElement('div');row.className='report-property';
    const name=document.createElement('span');name.className='report-property-name';name.textContent=BUILDINGS[type].name+(t.count>1?' × '+t.count:'');
    const brands=document.createElement('small');brands.className='report-brand-names';brands.textContent=Object.entries(state.buildings).filter(([,kind])=>kind===type).map(([id])=>propertyName(state,id)).join(' · ');name.append(brands);
    const usage=document.createElement('div');usage.className='report-usage';usage.title=t.customers+' of '+t.capacity+' customer capacity';
    const track=document.createElement('div');track.className='usage-track';const fill=document.createElement('div');fill.className='usage-fill';fill.style.width=Math.round(t.utilization*100)+'%';track.append(fill);
    const pct=document.createElement('small');pct.textContent=Math.round(t.utilization*100)+'% full';usage.append(track,pct);
    const profit=document.createElement('span');profit.className='report-property-profit '+(t.net<0?'negative':'positive');profit.textContent=signedMoney(t.net);row.append(name,usage,profit);rows.append(row);
  }
  let idx=milestones.findIndex(v=>worth<v);if(idx<0)idx=milestones.length-1;
  const goal=milestones[idx],pct=Math.max(0,Math.min(100,Math.round(worth/goal*100)));
  $('goal-title').textContent=milestoneNames[idx];$('goal-amount').textContent=fmt(goal)+' net worth';$('goal-fill').style.width=pct+'%';$('goal-track').setAttribute('aria-valuenow',String(pct));
  const lastMilestone=[...milestones].reverse().find(v=>state.achievements[v]);$('goal-sub').textContent=(worth>=goal?'Goal reached!':pct+'% of the way to your next goal')+(lastMilestone?' · '+milestoneNames[milestones.indexOf(lastMilestone)]+' reached on Day '+state.achievements[lastMilestone]:'');
  const effectList=$('report-effect-list');effectList.replaceChildren();$('report-effects').hidden=!m.effects.length;
  for(const e of m.effects){
    const li=document.createElement('li');const label=document.createElement('span');label.textContent=e.label;
    const remain=document.createElement('strong');const days=e.until-state.day+1;remain.textContent=days+' '+(days===1?'day':'days')+' left';li.append(label,remain);effectList.append(li);
  }
  const history=$('report-history');history.replaceChildren();$('report-history-section').hidden=!state.history.length;
  for(const h of [...state.history].reverse()){
    const li=document.createElement('li'),label=document.createElement('span');label.textContent='Day '+h.day+' · '+h.title+': '+h.text;li.append(label);history.append(li);
  }
  $('report-last-section').hidden=!state.lastReport;
  if(state.lastReport){const r=state.lastReport;$('report-last').textContent='Day '+r.day+' · '+signedMoney(r.net)+' profit · '+r.visitors+' visitors';}
  $('recovery-grant').hidden=Object.keys(state.buildings).length!==0||state.cash>=BUILDINGS.restaurant.price;
  $('report-overlay').hidden=false;syncModal();$('report-title').tabIndex=-1;$('report-title').focus({preventScroll:true});
  speak(m.advice,false,reportSpeech());
}
function closeReport(){
  hideReset();$('report-overlay').hidden=true;syncModal();window.speechSynthesis?.cancel();$('island-report').focus({preventScroll:true});
}
function hideReset(){
  resetTarget=null;$('reset-confirm').hidden=true;$('report-normal-actions').hidden=false;
}
function openReset(){
  if(!player||!state||$('report-overlay').hidden)return;
  resetTarget=player;
  $('reset-title').textContent='Start a new game for '+player+'?';
  $('reset-message').textContent='This permanently clears '+player+'’s island, cash, events and history. Other players’ saved games will not change.';
  $('report-normal-actions').hidden=true;$('reset-confirm').hidden=false;
  window.speechSynthesis?.cancel();
  speak('Start a new game for '+player+'? This erases only your saved island. Choose Cancel to keep playing, or Start New Game to reset.');
  $('cancel-reset').focus({preventScroll:true});
}
function resetPlayer(){
  if(!resetTarget||resetTarget!==player||!state||$('report-overlay').hidden||$('reset-confirm').hidden)return;
  state=fresh();pearyTagUntil=0;$('peary-tag').hidden=true;selectedType=null;selectedSite=null;activeProperty=null;showProperties=false;
  $('toggle-properties').setAttribute('aria-pressed','false');$('property-panel').hidden=true;$('construction-panel').hidden=true;
  view.setBuildings(state.buildings,null,state.propertyNames);view.reset();
  save();updateUI();closeReport();speak('Welcome to your new island, '+player+'! You have one million dollars to get started.');
}
$('start-over').addEventListener('click',openReset);
$('cancel-reset').addEventListener('click',()=>{hideReset();window.speechSynthesis?.cancel();$('start-over').focus({preventScroll:true});});
$('confirm-reset').addEventListener('click',resetPlayer);
function sellProperty(){
  if(!state||!activeProperty||state.pendingEvent||modalOpen())return;
  const type=state.buildings[activeProperty];if(!type)return;
  const amount=saleValue(type);
  const name=propertyName(state,activeProperty);delete state.propertyNames[activeProperty];delete state.buildings[activeProperty];state.cash+=amount;view.setBuildings(state.buildings,null,state.propertyNames);
  $('property-panel').hidden=true;activeProperty=null;save();updateUI();
  speak(name+' has been sold for '+fmt(amount)+'.');
}
$('event-replay').addEventListener('click',()=>{if(state?.pendingEvent)speak(eventMessage(state.pendingEvent),true,eventSpeech(state.pendingEvent))});
$('event-switch').addEventListener('click',()=>{save();showWelcome()});
$('island-report').addEventListener('click',openReport);$('report-replay').addEventListener('click',()=>{if(state)speak(totals().advice,true,reportSpeech())});
$('close-report').addEventListener('click',closeReport);$('report-done').addEventListener('click',closeReport);
$('rename-property').addEventListener('click',()=>{
  if(!activeProperty||!state||!state.buildings[activeProperty])return;
  $('rename-name').value=propertyName(state,activeProperty);$('rename-form').hidden=false;$('rename-property').hidden=true;
  $('rename-name').focus();$('rename-name').select();
});
function cancelRename(){$('rename-form').hidden=true;$('rename-property').hidden=false;}
$('cancel-rename').addEventListener('click',cancelRename);
function confirmRename(){
  if(!state||!activeProperty||!state.buildings[activeProperty]||$('rename-form').hidden||modalOpen())return;
  const name=cleanName($('rename-name').value);if(!name){$('rename-name').focus();return;}
  state.propertyNames[activeProperty]=name;view.setBuildings(state.buildings,null,state.propertyNames);
  $('property-type').textContent=name;cancelRename();save();updateUI();speak('Your property is now named '+name+'.');
}
$('save-rename').addEventListener('click',confirmRename);
$('rename-name').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();confirmRename();}else if(e.key==='Escape'){e.stopPropagation();cancelRename();}});
$('find-peary').addEventListener('click',()=>{if(!player||state.pendingEvent||modalOpen())return;view.focusPeary();pearyTagUntil=performance.now()+9000;speak('There’s Peary! She’s enjoying her walk along the beach.');});
$('sell-property').addEventListener('click',()=>{
  if(!activeProperty)return;
  cancelRename();$('sell-property').hidden=true;$('sell-confirm').hidden=false;$('confirm-sale').textContent='Confirm · '+fmt(saleValue(state.buildings[activeProperty]));$('confirm-sale').focus({preventScroll:true});
});
$('cancel-sale').addEventListener('click',()=>{$('sell-confirm').hidden=true;$('sell-property').hidden=false;});
$('confirm-sale').addEventListener('click',sellProperty);
$('recovery-grant').addEventListener('click',()=>{
  if(!state||Object.keys(state.buildings).length||state.cash>=BUILDINGS.restaurant.price)return;
  state.cash=150000;state.history.push({day:state.day,title:'Recovery funding',text:'The island received emergency tourism funding.'});state.history=state.history.slice(-5);
  state.nextEventDay=null;save();updateUI();closeReport();speak('Your island received recovery funding. Start rebuilding with a restaurant.');
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!$('report-overlay').hidden){e.preventDefault();if(resetTarget){hideReset();window.speechSynthesis?.cancel();$('start-over').focus({preventScroll:true});}else closeReport();return;}
  if(e.key==='Tab'&&modalOpen()){
    const dialog=!$('event-overlay').hidden?$('event-overlay'):$('report-overlay');
    const buttons=[...dialog.querySelectorAll('button:not(:disabled)')].filter(b=>!b.hidden&&b.getClientRects().length);
    if(!buttons.length)return;
    if(e.shiftKey&&(document.activeElement===buttons[0]||!buttons.includes(document.activeElement))){e.preventDefault();buttons.at(-1).focus();}
    else if(!e.shiftKey&&document.activeElement===buttons.at(-1)){e.preventDefault();buttons[0].focus();}
  }
});
$('confirm-build').addEventListener('click',build);$('cancel-build').addEventListener('click',()=>cancel());
$('prev-plot').addEventListener('click',()=>stepPlot(-1));$('next-plot').addEventListener('click',()=>stepPlot(1));
$('next-day').addEventListener('click',advance);$('close-property').addEventListener('click',()=>{$('property-panel').hidden=true;activeProperty=null;});
$('profile').addEventListener('click',()=>{save();showWelcome()});
for(const b of document.querySelectorAll('[data-player]'))b.addEventListener('click',()=>start(b.dataset.player));
$('rotate-left').addEventListener('click',()=>view.rotate(-1));$('rotate-right').addEventListener('click',()=>view.rotate(1));
$('zoom-in').addEventListener('click',()=>view.zoomBy(1));$('zoom-out').addEventListener('click',()=>view.zoomBy(-1));
$('reset-view').addEventListener('click',()=>view.reset());
$('toggle-properties').addEventListener('click',()=>{showProperties=!showProperties;$('toggle-properties').setAttribute('aria-pressed',String(showProperties));if(!showProperties){$('property-panel').hidden=true;activeProperty=null;}buildMarkers()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&selectedType&&!modalOpen())cancel();});
function createCards(){
  for(const [type,def] of Object.entries(BUILDINGS)){
    const card=document.createElement('button');card.type='button';card.className='building-card';card.dataset.type=type;
    const img=document.createElement('img');img.src=view.thumbnails[type];img.alt='';img.draggable=false;
    const info=document.createElement('div');info.className='build-info';const label=document.createElement('strong');label.textContent=def.name;
    const price=document.createElement('span');price.className='price';price.textContent=fmt(def.price);
    const line=document.createElement('div');line.className='build-info-line';line.append(label,price);const brand=document.createElement('small');brand.className='family-brand';info.append(line,brand);card.append(img,info);card.setAttribute('aria-label','Build '+def.name+', '+fmt(def.price));card.addEventListener('click',()=>select(type));
    $('building-grid').append(card);
  }
}
function init(){
  try{
    view=new IslandView($('scene'),pick);
    view.callbacks.push(positionMarkers);createCards();const img=new Image();img.src=import.meta.env.BASE_URL+'leo.webp';img.alt='Captain Leo';img.onload=()=>$('portrait').replaceChildren(img);showWelcome();$('loading').hidden=true;
    view.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();view.running=false;$('fatal').hidden=false;});
  }catch(error){console.error(error);$('loading').hidden=true;$('fatal').hidden=false;}
}
requestAnimationFrame(()=>setTimeout(init,50));

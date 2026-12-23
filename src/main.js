import './style.css';
import { IslandView, SITES } from './world.js';
import { BUILDINGS } from './models.js';
const $=id=>document.getElementById(id);
const fmt=n=>'$'+Math.round(n).toLocaleString('en-US');
const PLAYERS=['Jarrett','Quinn','Brad'];
const KEYS={Jarrett:'margus-island-jarrett-v1',Quinn:'margus-island-quinn-v1',Brad:'margus-island-brad-v1'};
const fresh=()=>({day:1,cash:1000000,buildings:{}});
let view,player=null,state=null,selectedType=null,selectedSite=null,activeProperty=null,muted=false,lastMessage='',audioCtx;
let unableToSave=false,showProperties=false;
const DEMO={'garden-west':'hotel','garden-center':'restaurant','garden-east':'casino','central-east':'golf','east-harbor':'marina','airport':'airport','south-west':'hotel'};
try{muted=localStorage.getItem('margus-island-muted')==='yes';}catch{}
function load(name){
  try{
    const raw=JSON.parse(localStorage.getItem(KEYS[name])||'null');
    if(!raw||typeof raw!=='object'||!Number.isFinite(raw.cash)||raw.cash<0||!Number.isInteger(raw.day)||raw.day<1)return fresh();
    const buildings={};
    for(const [id,type] of Object.entries(raw.buildings||{})){
      const site=SITES.find(p=>p.id===id);
      if(site&&Object.hasOwn(BUILDINGS,type)&&BUILDINGS[type].zone===site.zone)buildings[id]=type;
    }
    return {day:raw.day,cash:Math.round(raw.cash),buildings};
  }catch{unableToSave=true;return fresh();}
}
function save(){
  if(!player||!state)return;
  try{localStorage.setItem(KEYS[player],JSON.stringify(state));unableToSave=false;$('save-text').textContent='Saved';}
  catch{unableToSave=true;$('save-text').textContent='Not saved';}
  document.querySelector('.save-dot').style.background=unableToSave?'#f4c17a':'#8ef1b3';
}
function totals(){
  let visitors=0,income=0;for(const type of Object.values(state?.buildings||{})){const b=BUILDINGS[type];visitors+=b.visitors;income+=b.income;}
  const airportCount=Object.values(state?.buildings||{}).filter(t=>t==='airport').length;
  if(airportCount)visitors=Math.round(visitors*1.2);
  return {visitors,income};
}
function speak(message,force=false){
  lastMessage=message;$('message').textContent=message;
  if(muted&&!force)return;
  if(!('speechSynthesis' in window))return;
  try{
    window.speechSynthesis.cancel();
    const utterance=new SpeechSynthesisUtterance(message);utterance.lang='en-US';utterance.rate=.96;utterance.pitch=1.02;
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
function updateSound(){
  $('sound-text').textContent=muted?'Sound off':'Sound on';
  $('sound-icon').textContent=muted?'🔇':'🔊';$('sound').setAttribute('aria-label',muted?'Unmute sound':'Mute sound');$('sound').title=muted?'Unmute sound':'Mute sound';$('sound').setAttribute('aria-pressed',String(!muted));
  $('replay').disabled=muted;
}
$('sound').addEventListener('click',()=>{muted=!muted;try{localStorage.setItem('margus-island-muted',muted?'yes':'no')}catch{}updateSound();
  if(muted){window.speechSynthesis?.cancel();$('manager').classList.remove('speaking')}else if(player)speak(lastMessage||'Sound is on.');});
$('replay').addEventListener('click',()=>speak(lastMessage||'Welcome to your island!'));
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
  player=null;state=null;selectedType=null;selectedSite=null;activeProperty=null;
  window.speechSynthesis?.cancel();view.setBuildings(DEMO);view.showcase();
  $('welcome').hidden=false;$('dock').hidden=true;$('stats').hidden=true;$('navigation').hidden=true;
  $('manager').hidden=true;$('construction-panel').hidden=true;$('property-panel').hidden=true;
  $('profile').hidden=true;$('island-name').hidden=true;$('save-status').hidden=true;$('plot-layer').replaceChildren();refreshWelcome();
}
function start(name){
  if(!PLAYERS.includes(name))return;
  player=name;state=load(name);showProperties=false;$('toggle-properties').setAttribute('aria-pressed','false');selectedType=null;selectedSite=null;activeProperty=null;view.setBuildings(state.buildings);view.reset();
  $('welcome').hidden=true;$('dock').hidden=false;$('stats').hidden=false;$('navigation').hidden=false;$('manager').hidden=false;
  $('profile').hidden=false;$('save-status').hidden=false;$('island-name').hidden=false;$('island-title').textContent=name+"'s Island";$('profile-name').textContent=name;
  $('construction-panel').hidden=true;$('property-panel').hidden=true;
  updateUI();save();
  if(Object.keys(state.buildings).length)speak('Welcome back, '+name+'!');
  else speak('Welcome, '+name+'! Choose your first building below.');
}
function updateUI(){
  if(!state)return;
  const {visitors,income}=totals();
  $('day').textContent=state.day.toLocaleString();$('cash').textContent=fmt(state.cash);$('income').textContent='+'+fmt(income);$('visitors').textContent=visitors.toLocaleString();
  for(const card of $('building-grid').children){
    const id=card.dataset.type,def=BUILDINGS[id];
    card.classList.toggle('selected',selectedType===id);
    card.classList.toggle('unavailable',def.price>state.cash||!available(id).length);
    card.setAttribute('aria-pressed',String(selectedType===id));
    card.title=fmt(def.price)+' • '+fmt(def.income)+' per day';
  }
  $('dock-hint').textContent=selectedType?'Select a highlighted plot':'Choose a building';
  $('next-day').disabled=Boolean(selectedType);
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
      b.classList.add('occupied');b.textContent='i';b.setAttribute('aria-label','View '+BUILDINGS[state.buildings[s.id]].name+' at '+s.name);
    }
    b.addEventListener('click',()=>pick(s.id));$('plot-layer').append(b);
  }
  positionMarkers();
}
function positionMarkers(){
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
}
function select(type){
  if(!player)return;
  const def=BUILDINGS[type];
  if(selectedType===type){cancel();return;}
  if(state.cash<def.price){speak('You need '+fmt(def.price)+' to build a '+def.name.toLowerCase()+'.');return;}
  const sites=available(type);if(!sites.length){speak('There are no available locations for this building.');return;}
  activeProperty=null;$('property-panel').hidden=true;selectedType=type;selectedSite=sites[0].id;
  soundFx('select');updateUI();
  speak(sites.length===1?'This is the available location. Press Build to confirm.':'Choose a location for your '+def.name.toLowerCase()+'. Then press Build.');
}
function pick(id){
  if(!player||!state)return;
  if(selectedType){
    if(!available(selectedType).some(p=>p.id===id))return;
    selectedSite=id;updateUI();soundFx('select');return;
  }
  const type=state.buildings[id];if(!type)return;
  const def=BUILDINGS[type],site=SITES.find(s=>s.id===id);activeProperty=id;
  $('property-type').textContent=def.name;$('property-site').textContent=site.name;$('property-income').textContent=fmt(def.income)+' per day';$('property-visitors').textContent=def.visitors+' visitor capacity';$('property-panel').hidden=false;
  speak('Your '+def.name.toLowerCase()+' earns '+fmt(def.income)+' each day.');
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
  if(!state||!selectedType||!selectedSite)return;
  const def=BUILDINGS[selectedType],id=selectedSite;
  if(state.cash<def.price||!available(selectedType).some(p=>p.id===id))return;
  state.cash-=def.price;state.buildings[id]=selectedType;view.setBuildings(state.buildings,id);
  const name=def.name;cancel(false);save();soundFx('build');
  speak('Congratulations, '+player+'! Your '+name.toLowerCase()+' is open.');
}
function advance(){
  if(!state||selectedType)return;
  const income=totals().income;state.day+=1;state.cash+=income;save();updateUI();soundFx('day');
  if(income)speak('Day '+state.day+'. Your island earned '+fmt(income)+' today.');
  else speak('Day '+state.day+'. Build your first attraction to start earning money.');
}
$('confirm-build').addEventListener('click',build);$('cancel-build').addEventListener('click',()=>cancel());
$('prev-plot').addEventListener('click',()=>stepPlot(-1));$('next-plot').addEventListener('click',()=>stepPlot(1));
$('next-day').addEventListener('click',advance);$('close-property').addEventListener('click',()=>{$('property-panel').hidden=true;activeProperty=null;});
$('profile').addEventListener('click',()=>{save();showWelcome()});
for(const b of document.querySelectorAll('[data-player]'))b.addEventListener('click',()=>start(b.dataset.player));
$('rotate-left').addEventListener('click',()=>view.rotate(-1));$('rotate-right').addEventListener('click',()=>view.rotate(1));
$('zoom-in').addEventListener('click',()=>view.zoomBy(1));$('zoom-out').addEventListener('click',()=>view.zoomBy(-1));
$('reset-view').addEventListener('click',()=>view.reset());
$('toggle-properties').addEventListener('click',()=>{showProperties=!showProperties;$('toggle-properties').setAttribute('aria-pressed',String(showProperties));if(!showProperties){$('property-panel').hidden=true;activeProperty=null;}buildMarkers()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&selectedType)cancel();});
function createCards(){
  for(const [type,def] of Object.entries(BUILDINGS)){
    const card=document.createElement('button');card.type='button';card.className='building-card';card.dataset.type=type;
    const img=document.createElement('img');img.src=view.thumbnails[type];img.alt='';img.draggable=false;
    const info=document.createElement('div');info.className='build-info';const label=document.createElement('strong');label.textContent=def.name;
    const price=document.createElement('span');price.className='price';price.textContent=fmt(def.price);
    info.append(label,price);card.append(img,info);card.setAttribute('aria-label','Build '+def.name+', '+fmt(def.price));card.addEventListener('click',()=>select(type));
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

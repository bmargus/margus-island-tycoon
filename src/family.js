// Property branding is separate from the economic building type. Saved games
// from earlier releases acquire names without changing any financial values.
export const FAMILY_NAMES={
  hotel:['The Grand Margus Resort','Margus Ocean Lodge','Margus Sunset Resort'],
  marina:["Quinn's Wait. What? Marina","Quinn's Yacht Club"],
  restaurant:["Jarrett's Beach Club","Vicki's Island Bistro","Margus Beach Grill","Vicki's Sunset Café"],
  casino:["Brad's Paradise Casino","Margus Gold Casino"],
  golf:['Margus Palms Golf Club','Margus Links'],
  airport:['Margus Island Airport'],
  beach:["Peary's Paradise","Peary's Beach Club"]
};
export const ATTRACTION_DETAILS={
  hotel:'An elegant tropical retreat for overnight guests.',
  marina:'Sunset cruises on Quinn’s black-and-gray pontoon, “Wait. What?”, with two Bimini tops, and the black-and-gold yacht.',
  restaurant:'Waterfront dining, island specialties and family hospitality.',
  casino:'Games and evening entertainment for island visitors.',
  golf:'Palm-lined fairways and beautiful ocean views.',
  airport:'Welcomes travelers from around the world.',
  beach:'A dog-friendly beach with shade, play areas and Peary as its mascot.'
};
export function cleanName(value){
  return typeof value==='string'?value.replace(/[\u0000-\u001f\u007f]/g,' ').trim().replace(/\s+/g,' ').slice(0,42):'';
}
export function nextPropertyName(type,names={}){
  const used=new Set(Object.values(names).map(n=>String(n).toLowerCase()));
  const options=FAMILY_NAMES[type]||['Island property'];
  for(const name of options)if(!used.has(name.toLowerCase()))return name;
  for(let i=2;;i++){const label=options[0]+' '+i;if(!used.has(label.toLowerCase()))return label;}
}
export function normalizeNames(raw,buildings){
  const names={};
  // Reserve names already chosen by the player before supplying missing names.
  for(const id of Object.keys(buildings)){const n=cleanName(raw?.[id]);if(n)names[id]=n;}
  for(const [id,type] of Object.entries(buildings))if(!names[id])names[id]=nextPropertyName(type,names);
  return names;
}
export function propertyName(state,id){
  return state.propertyNames?.[id]||FAMILY_NAMES[state.buildings[id]]?.[0]||'Island property';
}

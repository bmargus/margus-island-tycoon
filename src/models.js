import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export const materials = new Map();
export function mat(color, roughness=.8, metalness=0) {
  const key=[color,roughness,metalness].join('/');
  if(!materials.has(key)) materials.set(key,new T.MeshStandardMaterial({color,roughness,metalness}));
  return materials.get(key);
}
export const M={
  ivory:mat('#f4e9d6'), white:mat('#fff8ed'), stone:mat('#c7b89f'), roof:mat('#a74d32'), roof2:mat('#d49159'),
  glass:mat('#367d90',.28,.2), darkglass:mat('#235b69',.35,.16), pool:mat('#0aa9b9',.26,.11),
  path:mat('#c9b99c'), lawn:mat('#69a94c'), lawn2:mat('#90bf5b'), sand:mat('#e5d5aa'), wood:mat('#996b42'),
  gold:mat('#d7b45a',.35,.45), dark:mat('#263842'), black:mat('#4b5255'), sail:mat('#fff5cf'), coral:mat('#e87754'),
};
export function mesh(parent,geo,material,x=0,y=0,z=0) {
  const o=new T.Mesh(geo,material); o.position.set(x,y,z); o.castShadow=true;o.receiveShadow=true; parent.add(o);return o;
}
export function box(p,w,h,d,x,y,z,m) {return mesh(p,new T.BoxGeometry(w,h,d),m,x,y,z)}
export function cylinder(p,r1,r2,h,x,y,z,m,seg=12) {return mesh(p,new T.CylinderGeometry(r1,r2,h,seg),m,x,y,z)}
export function sphere(p,r,x,y,z,m,sx=1,sy=1,sz=1){const o=mesh(p,new T.SphereGeometry(r,10,7),m,x,y,z);o.scale.set(sx,sy,sz);return o;}
export function line(p,a,b,r,m,seg=6){
  const va=new T.Vector3(...a),vb=new T.Vector3(...b),d=vb.clone().sub(va);
  const o=cylinder(p,r,r,d.length(),...va.clone().add(vb).multiplyScalar(.5).toArray(),m,seg);
  o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return o;
}
export function horizontal(p,points,y,m){
  const sh=new T.Shape();points.forEach(([x,z],i)=>i?sh.lineTo(x,-z):sh.moveTo(x,-z));sh.closePath();
  const o=mesh(p,new T.ShapeGeometry(sh,12),m,0,y,0);o.rotation.x=-Math.PI/2;return o;
}
export function slab(p,w,d,m=M.stone,x=0,z=0,y=.13){
  box(p,w,.26,d,x,y,z,m);return p;
}
export function hipRoof(p,w,d,h,x,y,z,m=M.roof) {
  const a=w/2,b=d/2,r=Math.max(.1,(w-d)/2);
  const v=[[-a,0,-b],[a,0,-b],[a,0,b],[-a,0,b],[-r,h,0],[r,h,0]];
  const faces=[[0,4,5,1],[1,5,2],[2,5,4,3],[3,4,0]];
  const pos=[];for(const f of faces)for(let i=1;i<f.length-1;i++)for(const j of [f[0],f[i],f[i+1]])pos.push(...v[j]);
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.computeVertexNormals();
  // Roof face winding is corrected by using a double-sided tile material.
  m.side=T.DoubleSide;const roof=mesh(p,geo,m,x,y,z);
  for(let i=-Math.floor(w/0.58);i<=Math.floor(w/0.58);i+=2){
    const px=i*.29;if(Math.abs(px)>a-.05)continue;
    const top=Math.max(-r,Math.min(r,px));
    const ytop=h*(1-Math.max(0,Math.abs(px)-r)/Math.max(.1,a-r));
    const ridgeMat=mat('#8f4633');
    line(p,[x+px,y+.018,z+b],[x+top,y+ytop+.025,z],.022,ridgeMat,4);
  }
  return roof;
}
export function windows(p,w,d,floors,x,y,z,spacing=1.0,balcony=false){
  const h=.86, width=spacing*.67;
  for(let row=0;row<floors;row++){
    const wy=y+.48+row*h;
    for(let col=-(Math.floor(w/spacing)-1)/2;col<=(Math.floor(w/spacing)-1)/2+.01;col++){
      const wx=x+col*spacing;
      for(const side of [-1,1]){
        const zz=z+side*(d/2+.025);
        box(p,width,.59,.06,wx,wy,zz,M.darkglass);
        box(p,.045,.59,.08,wx,wy,zz,M.ivory);
        if(balcony){
          box(p,width+.20,.075,.48,wx,wy-.33,zz+side*.19,M.white);
          box(p,width+.12,.20,.045,wx,wy-.19,zz+side*.43,M.glass);
          box(p,width+.14,.045,.055,wx,wy-.075,zz+side*.43,M.white);
        }
      }
    }
    for(let col=-(Math.floor(d/spacing)-1)/2;col<=(Math.floor(d/spacing)-1)/2+.01;col++){
      const wz=z+col*spacing;
      for(const side of [-1,1]){
        box(p,.065,.59,width,x+side*(w/2+.025),wy,wz,M.glass);
        box(p,.09,.59,.045,x+side*(w/2+.025),wy,wz,M.ivory);
      }
    }
    box(p,w+.10,.065,d+.10,x,y+row*h,z,M.white);
  }
}
const signCache=new Map();
export function sign(p,text,w,h,x,y,z,fg='#ffe9a5',bg='#19494b'){
  const key=text+fg+bg;
  if(!signCache.has(key)){
    const c=document.createElement('canvas');c.width=512;c.height=128;const ctx=c.getContext('2d');
    ctx.fillStyle=bg;ctx.fillRect(0,0,512,128);ctx.strokeStyle=fg;ctx.lineWidth=5;ctx.strokeRect(9,9,494,110);
    ctx.font='bold 60px Georgia';ctx.fillStyle=fg;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,256,65,470);
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
    signCache.set(key,new T.MeshBasicMaterial({map:tex}));
  }
  return mesh(p,new T.PlaneGeometry(w,h),signCache.get(key),x,y,z);
}
export function umbrella(p,x,z,color='#ef7657',y=.3){
  cylinder(p,.035,.035,.9,x,y+.45,z,M.wood,6);
  const m=mat(color);const o=mesh(p,new T.ConeGeometry(.58,.23,10),m,x,y+.98,z);
  for(let i=0;i<10;i+=2){const angle=i*Math.PI/5;line(p,[x,y+1.105,z],[x+.58*Math.cos(angle),y+.87,z+.58*Math.sin(angle)],.012,M.white);}
  return o;
}
export function lounger(p,x,z,rot=0){
  const o=new T.Group();o.position.set(x,.34,z);o.rotation.y=rot;p.add(o);
  box(o,.27,.07,.75,0,.10,0,M.wood);box(o,.22,.065,.62,0,.155,0,M.white);
  const back=box(o,.24,.06,.26,0,.23,-.29,M.white);back.rotation.x=-.60;
  box(o,.31,.10,.07,0,.025,-.27,M.wood);box(o,.31,.10,.07,0,.025,.28,M.wood);
}
export function palm(p,x,z,scale=1,rot=0,y=0){
  const tree=new T.Group();p.add(tree);tree.position.set(x,y,z);tree.scale.setScalar(scale);tree.rotation.y=rot;
  const points=[new T.Vector3(0,0,0),new T.Vector3(.10,.75,0),new T.Vector3(.27,1.6,.06),new T.Vector3(.40,2.35,.12),new T.Vector3(.36,2.9,.14)];
  const curve=new T.CatmullRomCurve3(points);
  mesh(tree,new T.TubeGeometry(curve,11,.085,7,false),mat('#928061'));
  for(let i=0;i<10;i++){let v=curve.getPoint(i/11);let ring=cylinder(tree,.09,.097,.045,v.x,v.y+.03,v.z,mat('#76694d'),7);ring.rotation.z=-.12;}
  const leafMats=[mat('#397f42'),mat('#509747'),mat('#77aa50'),mat('#2f783b')];leafMats.forEach(m=>m.side=T.DoubleSide);
  for(let leaf=0;leaf<9;leaf++){
    const a=leaf*Math.PI*2/9+.18; const length=1.38+(leaf%3)*.16;
    const d=new T.Vector3(Math.cos(a),0,Math.sin(a)); const across=new T.Vector3(-d.z,0,d.x);
    function spine(t) {return new T.Vector3(.36,2.9,.14).addScaledVector(d,length*t).add(new T.Vector3(0,.56*Math.sin(Math.PI*t)-.52*t*t,0));}
    const ps=[];
    for(let k=1;k<=12;k++){
      const t=k/13,base=spine(t),wide=.36*Math.sin(Math.PI*t)**.67*(1-.29*t);
      for(const side of [-1,1]){
        const tip=base.clone().addScaledVector(across,wide*side).addScaledVector(d,.17+.09*t);tip.y-=.19+.06*t;
        const next=spine(Math.min(1,t+.08));const mid=base.clone().lerp(tip,.53);mid.y+=.025;
        const b=base.clone().addScaledVector(d,-.075);for(const v of [b,mid,tip,b,tip,next])ps.push(...v.toArray());
      }
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(ps,3));geo.computeVertexNormals();
    mesh(tree,geo,leafMats[leaf%4]);
    const cr=new T.CatmullRomCurve3(Array.from({length:7},(_,i)=>spine(i/6)));
    mesh(tree,new T.TubeGeometry(cr,8,.018,4,false),mat('#8ca45a'));
  }
  sphere(tree,.15,.37,2.84,.14,mat('#877147'),1,.7,1);
  return tree;
}
export function tree(p,x,z,scale=1,rot=0,y=0){
  const t=new T.Group();p.add(t);t.position.set(x,y,z);t.scale.setScalar(scale);t.rotation.y=rot;
  const colors=['#447d41','#548b42','#679b48','#367540','#7eaa52'];
  line(t,[0,0,0],[.03,1.25,0],.11,M.wood);
  for(let i=0;i<7;i++){
    const a=i*2.4,rad=i===0?0:.50;
    const tx=rad*Math.cos(a),tz=rad*Math.sin(a),ty=1.5+(i%3)*.26;
    line(t,[0,.74,0],[tx,ty,tz],.055,M.wood);
    sphere(t,.68,tx,ty,tz,mat(colors[i%5]),1,.85,1);
  }return t;
}
function landscaping(p,points){for(const [x,z,s=1] of points)palm(p,x,z,s,x+z,.27)}
function pool(p,x,z,w,d){
  box(p,w+.52,.10,d+.52,x,.32,z,M.white);
  box(p,w,.025,d,x,.387,z,M.pool);
  box(p,w*.20,.027,d*.96,x-w*.40,.40,z,mat('#64d5cc'));
  for(let i=0;i<4;i++)box(p,w*.20,.021,.024,x-w*.40,.418,z-d*.38+i*d*.085,mat('#c9f1df'));
}
function cabana(p,x,z,roof=M.roof){
  box(p,1.15,.16,1.15,x,.36,z,M.wood);
  for(const dx of [-.48,.48])for(const dz of [-.48,.48])cylinder(p,.055,.055,1.1,x+dx,.98,z+dz,M.ivory,6);
  hipRoof(p,1.4,1.4,.5,x,1.48,z,roof);
}
function hotel(){
  const p=new T.Group();slab(p,11.9,9.4,M.lawn);
  box(p,10.7,.10,8.2,0,.30,0,M.path);
  // Five-storey central block with twin wings and balconies.
  box(p,6.1,4.65,3.25,0,2.63,-1.9,M.ivory);
  windows(p,6.1,3.25,5,0,.39,-1.9,1.02,true);
  box(p,6.35,.18,3.50,0,5.0,-1.9,M.white);hipRoof(p,6.55,3.7,.85,0,5.12,-1.9,M.roof);
  for(const side of [-1,1]){
    box(p,2.35,3.45,3.7,side*4.0,2.02,-.92,M.white);
    windows(p,2.35,3.7,4,side*4.0,.31,-.92,.84,true);
    hipRoof(p,2.65,4.0,.60,side*4.0,3.80,-.92,M.roof2);
    box(p,1.65,.16,2.7,side*4, .41,1.92,M.stone);
  }
  box(p,2.8,1.22,.58,0,.92,-.12,M.darkglass);box(p,3.45,.16,1.28,0,1.59,.05,M.white);
  for(const x of [-1.5,1.5])cylinder(p,.10,.12,1.3,x,.95,.60,M.ivory);
  sign(p,'GRAND HOTEL',2.5,.40,0,1.85,.625,'#f4dfa4','#214f50');
  pool(p,0,2.75,5.6,2.25);
  for(const x of [-2.9,-1.9,-.9,.9,1.9,2.9])lounger(p,x,4.02,Math.PI/2);
  for(const x of [-4.2,4.2]){umbrella(p,x,2.72,'#e5b65e');cabana(p,x,3.68);}
  landscaping(p,[[-5.3,-3.8,.75],[5.3,-3.8,.75],[-5.2,3.9,.85],[5.2,3.9,.85]]);
  return p;
}
export function yacht(p,x,z,scale=1,rot=0,type=0){
  const g=new T.Group();g.position.set(x,0,z);g.scale.setScalar(scale);g.rotation.y=rot;p.add(g);
  const pts=[[-.47,-1.27],[.47,-1.27],[.51,.56],[.32,1.12],[0,1.65],[-.32,1.12],[-.51,.56]];
  const sh=new T.Shape();pts.forEach(([x,z],i)=>i?sh.lineTo(x,-z):sh.moveTo(x,-z));sh.closePath();
  const geo=new T.ExtrudeGeometry(sh,{depth:.28,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.08,bevelThickness:.07});
  const h=mesh(g,geo,M.white,0,.06,0);h.rotation.x=-Math.PI/2;
  horizontal(g,pts.map(([x,z])=>[x*.86,z*.88]),.37,mat('#d7bb91'));
  box(g,.78,.39,1.40,0,.56,-.14,M.white);
  box(g,.80,.24,.94,0,.68,.19,M.glass);
  box(g,.91,.095,1.35,0,.85,-.13,M.white);
  if(type){box(g,.56,.28,.65,0,1.0,-.37,M.white);box(g,.59,.055,.80,0,1.18,-.34,M.white);}
  cylinder(g,.022,.025,.39,0,1.04,-.48,M.dark);
  box(g,.53,.025,.05,0,1.25,-.48,M.white);
  return g;
}
function marina(){
  const p=new T.Group();
  // Harbor extends toward positive Z: road, waterfront club, docks and yachts.
  slab(p,10.8,3.0,M.stone,0,-2.45,.14);
  box(p,10.8,.22,.35,0,.37,-.86,M.white);
  box(p,4.0,1.9,2.45,-2.5,1.28,-2.5,M.ivory);
  windows(p,4.0,2.45,2,-2.5,.34,-2.5,.92,false);
  hipRoof(p,4.35,2.82,.62,-2.5,2.29,-2.5,M.roof);
  sign(p,'YACHT CLUB',2.6,.40,-2.5,1.87,-1.245);
  for(const x of [-.1,2.0,4.1]){box(p,1.66,.11,2.6,x,.34,-2.6,M.wood);umbrella(p,x,-2.1,'#e6c074');}
  box(p,9.8,.16,.78,0,.23,-.3,M.wood);
  for(const x of [-4.3,0,4.3]){
    box(p,.67,.17,8.45,x,.21,3.65,M.wood);
    for(let i=0;i<7;i++)for(const s of [-1,1])cylinder(p,.065,.07,.50,x+s*.28,.24,.1+i*1.2,M.ivory,6);
    for(let i=0;i<28;i++)box(p,.65,.012,.015,x,.305,.02+i*.28,mat('#795637'));
  }
  for(const [x,z,s,r,t] of [[-2.7,2.15,.87,0,0],[-1.05,5.8,1.1,Math.PI,1],[1.55,2.95,.85,0,0],[3,6.15,.98,Math.PI,1]])yacht(p,x,z,s,r,t);
  landscaping(p,[[-4.9,-3.25,.78],[4.9,-3.1,.74]]);
  return p;
}
function restaurant(){
  const p=new T.Group();slab(p,10.8,8.6,M.lawn);
  box(p,9.6,.10,7.6,0,.31,0,M.wood);
  box(p,6.6,1.65,3.6,0,1.16,-1.55,M.ivory);
  for(const x of [-2.5,-1.3,0,1.3,2.5]){
    box(p,.90,1.04,.065,x,1.16,.29,M.darkglass);
    box(p,.07,1.04,.09,x,1.16,.30,M.white);
  }
  for(const x of [-3.25,3.25])for(const z of [-2.8,-1.3,.18])box(p,.10,1.0,.88,x,1.18,z,M.glass);
  hipRoof(p,7.05,4.1,1.23,0,2.04,-1.55,M.roof);
  box(p,7.4,.17,1.68,0,1.99,.65,M.sand);
  for(const x of [-3.4,-1.10,1.10,3.4])cylinder(p,.085,.10,1.62,x,1.17,1.2,M.wood);
  sign(p,'BEACH GRILL',3.1,.44,0,2.24,1.49);
  for(const x of [-3.4,-1.12,1.12,3.4])for(const z of [2.0,3.23]){
    cylinder(p,.34,.34,.09,x,.73,z,M.ivory,12);cylinder(p,.05,.06,.39,x,.49,z,M.wood);
    for(const d of [-1,1]){box(p,.23,.15,.24,x+d*.54,.53,z,M.white);box(p,.04,.35,.27,x+d*.65,.72,z,M.wood);}
    if(z===2.0)umbrella(p,x,z,x>0?'#42a7a4':'#f0b271',.32);
  }
  landscaping(p,[[-4.9,-3.7,.86],[4.9,-3.7,.82],[-4.9,3.7,.72],[4.9,3.7,.72]]);
  return p;
}
function casino(){
  const p=new T.Group();slab(p,11.5,9.0,M.lawn);
  box(p,10.7,.10,8.22,0,.31,0,M.stone);
  box(p,9.5,2.35,4.6,0,1.5,-.95,M.ivory);
  box(p,6.9,3.3,3.52,0,2.0,-1.38,M.white);
  box(p,4.4,4.12,2.48,0,2.42,-1.55,M.ivory);
  for(const [w,y,d] of [[9.7,2.73,4.8],[7.1,3.72,3.72],[4.6,4.56,2.68]]){box(p,w,.14,d,0,y,-1.25,M.gold);box(p,w,.14,d,0,y+.16,-1.25,M.dark);}
  for(let i=-4;i<=4;i++){
    box(p,.57,1.3,.08,i*1.04,1.63,1.43,M.darkglass);
    box(p,.13,1.84,.17,i*1.04+.36,1.6,1.46,M.gold);
  }
  for(const x of [-2.1,-1.05,0,1.05,2.1])box(p,.16,.77,.10,x,3.16,.44,M.gold);
  box(p,4.92,.73,.28,0,2.24,1.76,M.dark);
  sign(p,'CASINO',4.52,.58,0,2.24,1.915,'#ffe5a1','#244446');
  box(p,4.5,.15,1.95,0,1.95,2.20,M.gold);
  for(const x of [-1.97,1.97])cylinder(p,.115,.14,1.62,x,1.11,3.04,M.ivory);
  for(let i=0;i<6;i++)sphere(p,.07,-2+i*.8,2.06,3.18,mat('#fff6cc'));
  box(p,3.15,1.3,.075,0,1.06,1.57,M.glass);
  cylinder(p,1.38,1.42,.19,0,.42,3.75,M.ivory,36);cylinder(p,1.25,1.25,.06,0,.53,3.75,M.pool,36);
  cylinder(p,.15,.24,.50,0,.78,3.75,M.white,12);cylinder(p,.56,.20,.11,0,1.05,3.75,M.white,20);
  for(let i=0;i<8;i++){let a=i*Math.PI/4;line(p,[Math.cos(a)*.45,1.08,3.75+Math.sin(a)*.45],[Math.cos(a)*.7,.55,3.75+Math.sin(a)*.7],.023,M.pool);}
  landscaping(p,[[-5,-3.75,.8],[5,-3.75,.8],[-4.6,3.2,.9],[4.6,3.2,.9]]);
  return p;
}
function ellipse(p,x,z,rx,rz,y,m,phase=.0){
  const pts=Array.from({length:48},(_,i)=>{const a=i*2*Math.PI/48;const f=1+.08*Math.sin(a*3+phase);return [x+rx*Math.cos(a)*f,z+rz*Math.sin(a)*f]});
  return horizontal(p,pts,y,m);
}
function golf(){
  const p=new T.Group();slab(p,11.5,9.1,mat('#4f9440'));
  const greens=[[-2.9,-2.6,1.42,1.22], [2.45,-2.45,1.62,1.16],[.2,1.35,1.74,1.36]];
  ellipse(p,-.4,-.6,4.8,3.42,.272,mat('#70ae4a'));
  for(const [x,z,rx,rz] of greens){
    ellipse(p,x,z,rx*1.22,rz*1.22,.286,M.lawn2);
    ellipse(p,x,z,rx,rz,.30,mat('#a7ce74'));
    ellipse(p,x+rx*.70,z+rz*.62,.73,.51,.305,M.sand,Math.PI/2);
    ellipse(p,x-.1,z,.075,.075,.317,M.dark);
    cylinder(p,.027,.027,.88,x-.1,.76,z,M.white,6);
    const flagGeo=new T.BufferGeometry();flagGeo.setAttribute('position', new T.Float32BufferAttribute([x-.10,1.2,z,x+.52,1.08,z,x-.10,.9,z],3));flagGeo.computeVertexNormals();
    const flagMat=mat('#ec6644');flagMat.side=T.DoubleSide;mesh(p,flagGeo,flagMat);
  }
  ellipse(p,3.95,1.65,1.17,.93,.31,M.pool);
  box(p,2.45,.93,1.8,-3.6,.78,2.8,M.ivory);hipRoof(p,2.8,2.10,.51,-3.6,1.26,2.8,M.roof);
  sign(p,'GOLF CLUB',1.8,.27,-3.6,1.00,3.72);
  for(const x of [-4,-3.25])box(p,.52,.54,.05,x,.72,3.73,M.glass);
  for(const [x,z] of [[-4.9,-1.4],[-4.8,-3.6],[4.8,-3.9],[4.9,.3],[4.5,3.6],[-.5,4.0]])tree(p,x,z,.52,x*.4,.3);
  return p;
}
function airport(){
  const p=new T.Group();slab(p,25.5,8.6,M.lawn);
  box(p,24.5,.10,3.15,0,.31,-.8,M.black);
  for(let x=-11;x<=11;x+=2.3)box(p,1.0,.012,.085,x,.367,-.8,M.white);
  for(const x of [-10.85,10.85])for(let i=0;i<5;i++)box(p,.9,.014,.15,x,.371,-1.92+i*.52,M.white);
  for(const z of [-2.26,.66])box(p,23.5,.016,.04,0,.373,z,M.white);
  box(p,24.0,.10,1.45,0,.31,2.8,M.stone);
  for(const x of [-8,-3,3,8])box(p,1.6,.10,1.85,x,.31,1.2,M.stone);
  box(p,5.3,1.25,1.65,6.9,1.0,2.94,M.white);
  box(p,5.48,.12,1.90,6.9,1.69,2.94,M.dark);
  box(p,5.05,.55,.055,6.9,1.14,3.79,M.glass);sign(p,'AIR TERMINAL',3.6,.36,6.9,1.81,3.91);
  cylinder(p,.40,.55,2.2,10.9,1.41,2.7,M.ivory,10);cylinder(p,.66,.50,.6,10.9,2.67,2.7,M.glass,10);
  cylinder(p,.71,.71,.12,10.9,3.04,2.7,M.white,10);
  for(const [x,z,rot,s] of [[-6.7,2.65,-Math.PI/2,1.0],[-1.8,2.55,-Math.PI/2,.8],[-4,-.8,Math.PI/2,.83]])jet(p,x,z,s,rot);
  for(const x of [-12.1,12.1])for(const z of [-3.7,3.7])palm(p,x,z,.62,x,.25);
  return p;
}
function jet(p,x,z,s,rotation){
  const g=new T.Group();p.add(g);g.position.set(x,.58,z);g.scale.setScalar(s);g.rotation.y=rotation;
  sphere(g,.28,0,.15,0,M.white,.9,.9,5.6);
  sphere(g,.17,0,.28,1.15,M.glass,1.13,.54,1.35);
  for(const side of [-1,1]){
    const pts=[[side*.1,.27],[side*1.7,-.54],[side*1.62,-.82],[side*.15,-.42]];
    horizontal(g,pts,.11,M.ivory);horizontal(g,pts.map(([a,b])=>[a*.94,b*.98]),.13,M.white);
    sphere(g,.16,side*.42,.32,-.8,M.darkglass,.75,.75,2.1);
    horizontal(g,[[side*.15,-1.0],[side*.73,-1.5],[side*.70,-1.7],[0,-1.39]],.30,M.white);
  }
  const tail=mesh(g,new T.BoxGeometry(.07,.66,.47),M.white,0,.61,-1.3);tail.rotation.x=.30;
  return g;
}
export const BUILDINGS={
  hotel:{name:'Hotel',price:250000,visitors:150,income:6200,zone:'land',make:hotel,color:'#ef9d64'},
  marina:{name:'Marina',price:150000,visitors:60,income:3600,zone:'harbor',make:marina,color:'#72c9c3'},
  restaurant:{name:'Restaurant',price:75000,visitors:50,income:2100,zone:'land',make:restaurant,color:'#f0b16c'},
  casino:{name:'Casino',price:350000,visitors:100,income:8700,zone:'land',make:casino,color:'#e8b65f'},
  golf:{name:'Golf course',price:180000,visitors:55,income:4100,zone:'land',make:golf,color:'#99c879'},
  airport:{name:'Airport',price:400000,visitors:220,income:6800,zone:'airport',make:airport,color:'#96bad4'}
};
export function bake(group){
  group.updateMatrixWorld(true);const buckets=new Map();group.traverse(o=>{
    if(!o.isMesh)return;
    let geo=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
    geo.applyMatrix4(o.matrixWorld);
    const m=o.material;
    if(!buckets.has(m))buckets.set(m,[]);
    buckets.get(m).push(geo);
  });
  const baked=new T.Group();
  for(const [m,list] of buckets){
    const g=mergeGeometries(list,false);
    if(g){const o=new T.Mesh(g,m);o.castShadow=true;o.receiveShadow=true;baked.add(o);}
    list.forEach(a=>a.dispose());
  }
  group.traverse(o=>{if(o.isMesh)o.geometry.dispose()});
  return baked;
}

import * as T from 'three';
import { normalizeNames } from './family.js';
import { BUILDINGS, M, bake, brandModel, pontoon, shepherd, box, cylinder, hipRoof, mat, mesh, palm, sign, sphere, tree, umbrella, yacht, line } from './models.js';
const TAU=Math.PI*2;
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
let seed=21913;
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
function coast(a){return 1+.065*Math.sin(3*a+.5)+.045*Math.cos(5*a-.7)+.027*Math.sin(9*a);}
function radial(x,z){const a=Math.atan2(z/32,x/47);return Math.hypot(x/47,z/32)/coast(a);}
function coastPoint(a,r){const c=coast(a)*r;return [47*c*Math.cos(a),32*c*Math.sin(a)];}
export const SITES=[
  {id:'garden-west',name:'West garden',x:-26,z:-10,zone:'land'},
  {id:'garden-center',name:'Palm garden',x:-10,z:-10,zone:'land'},
  {id:'garden-east',name:'East garden',x:6,z:-10,zone:'land'},
  {id:'sunset-ridge',name:'Sunset ridge',x:22,z:-10,zone:'land'},
  {id:'west-coast',name:'West coast',x:-28,z:5,zone:'land'},
  {id:'central-west',name:'Coconut grove',x:-12,z:5,zone:'land'},
  {id:'central-east',name:'Lagoon view',x:4,z:5,zone:'land'},
  {id:'east-coast',name:'Coral coast',x:20,z:5,zone:'land'},
  {id:'south-west',name:'Sunshine beach',x:-16,z:19,zone:'land'},
  {id:'south-east',name:'Azure beach',x:3,z:19,zone:'land'},
  {id:'airport',name:'North airfield',x:0,z:-22,zone:'airport'},
  ...[[-.13,'east-harbor','East harbor'],[2.61,'west-harbor','West harbor']].map(([a,id,name])=>{
    // Harbor axes point outward across the coastline.
    const [x,z]=coastPoint(a,.957);const rot=Math.atan2(Math.cos(a)/47,Math.sin(a)/32);
    return {id,name,x,z,rot,zone:'harbor'};
  })
];
for (const p of SITES){p.rot=p.rot||0;p.width=p.zone==='airport'?26:12;p.depth=p.zone==='airport'?9:10;p.y=p.zone==='harbor'?.22:.83;}
function isPlot(x,z,margin=0){
  return SITES.some(p=>{
    const dx=x-p.x,dz=z-p.z,c=Math.cos(p.rot),s=Math.sin(p.rot);
    return Math.abs(c*dx-s*dz)<p.width/2+margin && Math.abs(s*dx+c*dz)<p.depth/2+margin;
  });
}
function height(x,z){
  const r=radial(x,z);
  let h=.79 + .17*Math.sin(x*.16+z*.09)*Math.cos(z*.15);
  const hills=[
    [-31,-20,5.6,11,8],[-19,-27,3.3,9,5],[34,-16,4.4,9,10],[-36,0,2.0,6,7]
  ];
  for(const [a,b,amp,sx,sz] of hills)h+=amp*Math.exp(-(((x-a)/sx)**2)-((z-b)/sz)**2);
  let flat=0;
  for(const p of SITES){
    if(p.zone==='harbor')continue;
    const d=Math.max(Math.abs(x-p.x)/(p.width/2),Math.abs(z-p.z)/(p.depth/2));
    flat=Math.max(flat,1-smooth(1.0,1.30,d));
  }
  h=h*(1-flat)+.83*flat;
  h=h*(1-smooth(.79,1.0,r))-.27*smooth(.79,1.0,r);
  h-=(Math.max(0,r-1))*6;
  return h;
}
const palette={
  sand:new T.Color('#f1d79d'),wet:new T.Color('#cbbb88'), grass:new T.Color('#659c48'),
  light:new T.Color('#9eb86a'),dark:new T.Color('#398347'), high:new T.Color('#467b43'), cliff:new T.Color('#ab9871')
};
function terrain(){
  const geo=new T.PlaneGeometry(105,80,210,160);geo.rotateX(-Math.PI/2);
  const pos=geo.attributes.position,colors=[];
  const c=new T.Color();
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i),r=radial(x,z),h=height(x,z);pos.setY(i,h);
    const noise=(Math.sin(x*.43+z*.61)*Math.cos(z*.35-x*.15)+Math.sin(x*1.7+z*.83)*.19)*.5+.5;
    c.copy(palette.grass).lerp(palette.light,noise*.55).lerp(palette.dark,smooth(.55,.82,noise)*.33);
    if(h>1.6)c.lerp(palette.high,smooth(1.6,4,h)*.43);
    if(h>2.8)c.lerp(palette.cliff,Math.max(0,Math.sin(x*.9+z*.1)*Math.sin(z*.7))*.20);
    c.lerp(palette.sand,smooth(.79,.91,r)).lerp(palette.wet,smooth(.975,1.03,r)*.52);
    if(isPlot(x,z,-.2)&&r<.82)c.lerp(palette.light,.32);
    c.multiplyScalar(.96+noise*.09);
    colors.push(c.r,c.g,c.b);
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
  const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.99}));
  mesh.receiveShadow=true;mesh.castShadow=true;return mesh;
}
const waterVertex=`
varying vec3 vWorld;
void main(){vec4 w=modelMatrix*vec4(position,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}
`;
const waterFragment=`
uniform float uTime;
uniform vec3 uDeep;uniform vec3 uMid;uniform vec3 uShallow;uniform vec3 uSand;uniform vec3 uFoam;
varying vec3 vWorld;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p), f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float ridges(vec2 p){
  float n=sin(p.x*1.4+sin(p.y*.86))*sin(p.y*1.6+cos(p.x*.83));
  return pow(1.-abs(n),11.);
}
void main(){
  vec2 p=vWorld.xz,q=p/vec2(47.,32.);float a=atan(q.y,q.x);
  float coast=1.+.065*sin(3.*a+.5)+.045*cos(5.*a-.7)+.027*sin(9.*a);
  float r=length(q)/coast;
  float t=uTime*.65;
  float depth=smoothstep(1.02,1.72,r);
  vec3 color=mix(uSand,uShallow,smoothstep(.95,1.12,r));
  color=mix(color,uMid,smoothstep(1.12,1.45,r));
  color=mix(color,uDeep,smoothstep(1.42,2.26,r));
  float n=noise(p*.16+vec2(t*.025,-t*.018))*noise(p*.41-vec2(t*.03,t*.04));
  float reef=smoothstep(.34,.68,n)*(1.-smoothstep(1.20,1.63,r))*smoothstep(1.02,1.15,r);
  color=mix(color,color*.57,reef*.64);
  float caustic=ridges(p*.86+vec2(sin(t*.23),cos(t*.19)))*.54+ridges(p*.61-vec2(cos(t*.2),sin(t*.29)))*.46;
  color+=vec3(.06,.12,.10)*caustic*(1.-depth)*.56;
  float warp=noise(p*.115+vec2(t*.045,-t*.04))*5.;
  float wave=sin(p.x*.68+p.y*1.65+t*1.3+warp);
  float wav2=sin(p.x*1.74-p.y*.91-t*.75+warp*.76);
  float broad=noise(p*.23+vec2(t*.05,t*.008))-.5;
  float detail=sin(p.x*2.9+p.y*.78+t*.9+warp)*sin(p.x*.44-p.y*2.51-t*.82);
  color+=vec3(.014,.030,.038)*(wave*.40+wav2*.22+broad*.55+detail*.12);
  float spec=pow(max(0.,wave),14.)*pow(max(0.,wav2),5.)*noise(p*.3+warp);
  color=mix(color,vec3(.61,.85,.89),spec*.14);
  float edge=(r-.965)*95.+.66*sin(p.x*.42+p.y*.32)+.45*noise(p*.8);
  float foam=exp(-pow((edge-1.35-sin(t*.5)*.26)*1.8,2.))*.83;
  foam+=exp(-pow((edge-4.65-sin(t*.8)*.47)*1.8,2.))*.19;
  color=mix(color,uFoam,clamp(foam,0.,.85)*(.52+.48*noise(p*1.9+t*.16)));
  gl_FragColor=vec4(max(color,vec3(0.)),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
function water(){
  const geo=new T.PlaneGeometry(1300,1300);geo.rotateX(-Math.PI/2);
  const mat=new T.ShaderMaterial({vertexShader:waterVertex,fragmentShader:waterFragment,uniforms:{
    uTime:{value:0},uDeep:{value:new T.Color('#087e9d')},uMid:{value:new T.Color('#10b8b5')},
    uShallow:{value:new T.Color('#65e4cd')},uSand:{value:new T.Color('#b6dfbc')},uFoam:{value:new T.Color('#f0fff1')}
  }});
  const o=new T.Mesh(geo,mat);o.position.y=0;return o;
}
function roadPath(group,points,width,color,offset=.045){
  const curve=new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,0,z)));
  const path=curve.getPoints(100);const vertices=[],uv=[],idx=[];
  for(let i=0;i<path.length;i++){
    const p=path[i],next=path[Math.min(i+1,path.length-1)],prev=path[Math.max(0,i-1)],dir=next.clone().sub(prev).normalize();
    for(const side of [-1,1]){
      let x=p.x-dir.z*width/2*side,z=p.z+dir.x*width/2*side;
      vertices.push(x,height(x,z)+offset,z);uv.push(side===-1?0:1,i/100);
    }
    if(i<path.length-1){let j=i*2;idx.push(j,j+2,j+1,j+1,j+2,j+3)}
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();
  const m=mat(color);m.side=T.DoubleSide;const road=mesh(group,geo,m);road.castShadow=false;
  return curve;
}
const roads=[
  [[-34,-3],[-22,-3],[-5,-3],[12,-3],[30,-3],[37,1]],
  [[-35,12],[-22,12],[-4,12],[12,12],[25,12]],
  [[-19,-16],[-19,-3],[-20,12],[-21,20]],
  [[-2,-16],[-2,-3],[-4,12],[-5,23]],
  [[14,-16],[14,-3],[12,12],[11,23]],
  [[-18,-16],[-1,-16],[15,-16]],
  [[-22,19],[-14,25],[-5,26],[8,24],[14,19],[23,13]]
];
function nearRoad(x,z,d=1.5){
  for(const arr of roads)for(let j=0;j<arr.length-1;j++){
    const [a,b]=arr[j],[c,e]=arr[j+1];const dx=c-a,dz=e-b;
    const t=clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz),0,1);
    if(Math.hypot(x-a-t*dx,z-b-t*dz)<d)return true;
  }return false;
}
function sites(group) {
  for(const p of SITES){
    if(p.zone==='harbor')continue;
    const g=new T.Group();g.position.set(p.x,.845,p.z);group.add(g);
    // Subtle prepared lawns and survey corner markers, without a board-grid overlay.
    for(const [sx,sz] of [[-1,-1],[-1,1],[1,-1],[1,1]]){
      const x=sx*(p.width/2-.3),z=sz*(p.depth/2-.3);
      box(g,.86,.055,.14,x-sx*.35,.02,z,M.ivory);box(g,.14,.055,.86,x,.02,z-sz*.35,M.ivory);
    }
  }
}
function addVegetation(scene) {
  const palmVariants=[],treeVariants=[];
  for(let i=0;i<4;i++){
    const g=new T.Group();palm(g,0,0,1,TAU*rand());palmVariants.push(bake(g));
    const b=new T.Group();tree(b,0,0,1,rand()*TAU);treeVariants.push(bake(b));
  }
  const palms=Array.from({length:4},()=>[]),trees=Array.from({length:4},()=>[]);
  const positions=[];
  const spaced=(x,z,r)=>!positions.some(([a,b])=>Math.hypot(x-a,z-b)<r);
  for(let i=0;i<1800;i++){
    const x=(rand()*2-1)*46,z=(rand()*2-1)*32,r=radial(x,z),h=height(x,z);
    if(r>.955||r<.12||isPlot(x,z,.60)||nearRoad(x,z,.95)||h<.26||!spaced(x,z,1.55))continue;
    if(Math.hypot(x-11,z-29)<5.5)continue;
    if(h>1.65||r<.67){
      if(rand()<.79)trees[Math.floor(rand()*4)].push({x,z,y:h,s:.63+rand()*.78,rot:rand()*TAU});
      else palms[Math.floor(rand()*4)].push({x,z,y:h,s:.64+rand()*.55,rot:rand()*TAU});
    }else palms[Math.floor(rand()*4)].push({x,z,y:h,s:.76+rand()*.68,rot:rand()*TAU});
    positions.push([x,z]);
    if(positions.length>300)break;
  }
  // Reuse meshes in one instance batch per material for fast rendering.
  const dummy=new T.Object3D();
  for(const [models,batches] of [[palmVariants,palms],[treeVariants,trees]])models.forEach((model,i)=>{
    const list=batches[i];if(!list.length)return;
    for(const o of model.children){
      const inst=new T.InstancedMesh(o.geometry,o.material,list.length);
      list.forEach(({x,y,z,s,rot},j)=>{
        dummy.position.set(x,y,z);dummy.rotation.set(0,rot,0);dummy.scale.setScalar(s);dummy.updateMatrix();
        inst.setMatrixAt(j,dummy.matrix);
      });
      inst.castShadow=true;inst.receiveShadow=true;inst.instanceMatrix.needsUpdate=true;scene.add(inst);
    }
  });
}
function decorateIsland(scene){
  const g=new T.Group();
  // Beachside arrivals bungalow and welcome pier, present before any investment.
  const [wx,wz]=coastPoint(1.23,.93);
  const arrival=new T.Group();arrival.position.set(wx,.48,wz);arrival.rotation.y=.19;g.add(arrival);
  box(arrival,5.6,.22,3.0,0,.13,-1.1,M.wood);
  box(arrival,3.75,1.34,2.20,0,.91,-1.3,M.ivory);
  box(arrival,3.4,.71,.055,0,.98,-.18,M.glass);
  for(const x of [-1.16,0,1.16])box(arrival,.07,.71,.08,x,.98,-.14,M.white);
  hipRoof(arrival,4.4,2.75,.83,0,1.60,-1.3,M.roof);
  sign(arrival,'WELCOME TO MARGUS ISLAND',3.40,.43,0,1.42,-.155);
  box(arrival,1.5,.25,8.2,0,.07,4.10,M.wood);
  for(let i=0;i<8;i++)for(const x of [-.67,.67])cylinder(arrival,.073,.09,.65,x,.06,.4+i*1.02,M.wood);
  for(let i=0;i<28;i++)box(arrival,1.45,.02,.025,0,.21,i*.29,M.stone);
  box(arrival,4.9,.20,1.05,0,.08,8.30,M.wood);
  for(const x of [-2.3,2.3])cylinder(arrival,.075,.09,.65,x,.10,8.3,M.wood);
  const boat=new T.Group();yacht(boat,0,0,.95,Math.PI,1);boat.position.set(2.45,-.48,5.0);arrival.add(boat);
  for(const [x,z,s] of [[-3.0,-1.8,.85],[3.0,-2.0,.85]])palm(arrival,x,z,s,x);
  // Secluded beach spots with umbrellas, striped loungers and rounded granite.
  for(let i=0;i<8;i++){
    const a=.37+i*.25;const [x,z]=coastPoint(a,.922);
    if(isPlot(x,z,1)||Math.hypot(x-wx,z-wz)<5)continue;
    const y=height(x,z),b=new T.Group();g.add(b);b.position.set(x,y,z);b.rotation.y=-a;
    umbrella(b,0,0,i%2?'#ee9368':'#f0cf82',.05);
    for(const o of [-.45,.44]){box(b,.29,.11,.94,o,.10,.35,M.wood);box(b,.25,.075,.80,o,.18,.35,M.white);}
  }
  for(let i=0;i<40;i++){
    const a=rand()*TAU;const [x,z]=coastPoint(a,.91+rand()*.055);
    if(isPlot(x,z,1)||Math.hypot(x-wx,z-wz)<4||rand()<.43)continue;
    const h=height(x,z),s=.44+rand()*.95;const o=sphere(g,s,x,h+.10,z,mat(i%2?'#b8ae8b':'#c5b797'),1.1,.48,.75);o.rotation.y=rand()*TAU;
  }
  scene.add(bake(g));
}
function setupLights(scene,scale=1) {
  scene.add(new T.HemisphereLight('#d0f5ff','#93805d',2.4));
  let sun=new T.DirectionalLight('#fff0ce',3.2);sun.position.set(-42*scale,66*scale,33*scale);
  sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-65*scale;sun.shadow.camera.right=65*scale;
  sun.shadow.camera.top=65*scale;sun.shadow.camera.bottom=-65*scale;sun.shadow.camera.near=.2;sun.shadow.camera.far=180*scale;
  sun.shadow.normalBias=.038*scale;sun.shadow.bias=-.00025;sun.shadow.radius=3;scene.add(sun);scene.add(sun.target);
}
export class IslandView {
  constructor(host,onPick){
    this.host=host;this.scene=new T.Scene();this.scene.background=new T.Color('#57c2d3');
    this.renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));this.renderer.shadowMap.enabled=true;
    this.renderer.shadowMap.type=T.PCFSoftShadowMap;this.renderer.shadowMap.autoUpdate=false;this.renderer.shadowMap.needsUpdate=true;
    this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.0;
    this.canvas=this.renderer.domElement;this.canvas.setAttribute('aria-label','Interactive 3D island');host.prepend(this.canvas);
    this.camera=new T.OrthographicCamera(-60,60,33,-33,.2,450);
    this.azimuth=.60;this.targetAzimuth=.60;this.zoom=1.10;this.targetZoom=1.10;this.target=new T.Vector3(0,0,0);this.camTarget=new T.Vector3(0,0,0);
    this.water=water();this.scene.add(this.water,terrain());setupLights(this.scene);
    const paths=new T.Group();for(const pts of roads){roadPath(paths,pts,2.10,'#ded0ab',.036);roadPath(paths,pts,1.72,'#c8b48c',.063);}
    this.scene.add(bake(paths));
    const sg=new T.Group();sites(sg);this.scene.add(bake(sg));
    decorateIsland(this.scene);addVegetation(this.scene);
    this.models={};this.placed=new Map();this.boats=[];
    this.generatePreviews();
    // A few boats travel around the outer reef.
    for(let i=0;i<3;i++){
      const g=new T.Group();if(i===0)pontoon(g,0,0,1.1);else yacht(g,0,0,.85+i*.13,0,i%2,i===1);
      const wakeMat=new T.MeshBasicMaterial({color:'#d8f7ef',transparent:true,opacity:.42,depthWrite:false,side:T.DoubleSide});
      for(const side of [-1,1]){
        const wg=new T.BufferGeometry();wg.setAttribute('position',new T.Float32BufferAttribute([side*.22,.015,-.85,side*.46,.015,-1.7,side*1.07,.015,-3.55, side*.22,.015,-.85,side*.90,.015,-3.40,side*.46,.015,-1.7],3));wg.computeVertexNormals();
        // Match the UV attributes of all other baked geometry.
        wg.setAttribute('uv',new T.Float32BufferAttribute(Array(12).fill(0),2));mesh(g,wg,wakeMat);
      }
      const o=bake(g);for(const m of o.children)if(m.material.transparent){m.castShadow=false;m.receiveShadow=false;}this.scene.add(o);this.boats.push({o,a:i*TAU/3+.75,r:1.16+i*.13,s:.014+i*.0018,family:i===0||i===1});
    }
    this.pet=shepherd(this.scene,0,0,1.30);
    this.reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.updatePeary(0);
    this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(host);
    this.resize();this.updateCamera(true);
    this.onPick=onPick;this.raycaster=new T.Raycaster();
    const plane=new T.Plane(new T.Vector3(0,1,0),-.83);
    let start=null;
    this.canvas.addEventListener('pointerdown',e=>{start={x:e.clientX,y:e.clientY,a:this.targetAzimuth};this.canvas.setPointerCapture?.(e.pointerId)});
    this.canvas.addEventListener('pointermove',e=>{
      if(start&&Math.abs(e.clientX-start.x)>7){this.targetAzimuth=start.a-(e.clientX-start.x)*.009;this.canvas.classList.add('grabbing')}
    });
    this.canvas.addEventListener('pointerup',e=>{
      if(start&&Math.hypot(e.clientX-start.x,e.clientY-start.y)<9){
        const rect=this.canvas.getBoundingClientRect(),mouse=new T.Vector2((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);
        this.raycaster.setFromCamera(mouse,this.camera);
        const hit=new T.Vector3();
        if(this.raycaster.ray.intersectPlane(plane,hit)){
          const site=SITES.map(s=>({s,d:Math.hypot(hit.x-s.x,hit.z-s.z)})).sort((a,b)=>a.d-b.d)[0];
          if(site?.d<7.2)this.onPick(site.s.id);
        }
      }
      start=null;this.canvas.classList.remove('grabbing');
    });
    this.canvas.addEventListener('pointercancel',()=>{start=null;this.canvas.classList.remove('grabbing')});
    this.clock=new T.Clock();this.callbacks=[];this.running=true;this.lastFrame=0;
    this.animate();
  }
  generatePreviews(){
    this.thumbnails={};
    const previewScene=new T.Scene();previewScene.background=new T.Color('#d5eeeb');setupLights(previewScene,.16);
    const camera=new T.OrthographicCamera(-9,9,6.25,-6.25,.1,100);
    const prevPixel=this.renderer.getPixelRatio();this.renderer.setPixelRatio(1);this.renderer.setSize(420,174,false);
    for(const [id,def] of Object.entries(BUILDINGS)){
      const model=bake(def.make());this.models[id]=model;previewScene.add(model);
      const bb=new T.Box3().setFromObject(model),center=bb.getCenter(new T.Vector3());
      camera.position.copy(center).add(new T.Vector3(13,16,20));camera.lookAt(center);camera.updateMatrixWorld(true);
      const aspect=420/174;let mx=0,my=0;
      for(const x of [bb.min.x,bb.max.x])for(const y of [bb.min.y,bb.max.y])for(const z of [bb.min.z,bb.max.z]){
        const p=new T.Vector3(x,y,z).applyMatrix4(camera.matrixWorldInverse);mx=Math.max(mx,Math.abs(p.x));my=Math.max(my,Math.abs(p.y));
      }
      const half=Math.max(mx/aspect,my)*1.13+.18;
      camera.left=-half*aspect;camera.right=half*aspect;camera.top=half;camera.bottom=-half;camera.updateProjectionMatrix();
      const ground = new T.Mesh(new T.PlaneGeometry(100,100),new T.MeshStandardMaterial({color:id==='marina'?'#91d8d5':'#cee4d4',roughness:.95}));ground.rotation.x=-Math.PI/2;ground.position.y=-.01;ground.receiveShadow=true;previewScene.add(ground);
      this.renderer.shadowMap.needsUpdate=true;this.renderer.render(previewScene,camera);
      this.thumbnails[id]=this.canvas.toDataURL('image/png');
      previewScene.remove(model,ground);ground.geometry.dispose();ground.material.dispose();
    }
    this.renderer.setPixelRatio(prevPixel);this.renderer.shadowMap.needsUpdate=true;
  }
  resize(){
    let w=this.host.clientWidth,h=this.host.clientHeight;if(w===0||h===0)return;
    this.renderer.setSize(w,h);this.width=w;this.height=h;
    const aspect=w/h,half=Math.max(36,60/aspect);
    this.camera.left=-half*aspect;this.camera.right=half*aspect;this.camera.top=half;this.camera.bottom=-half;this.camera.updateProjectionMatrix();
  }
  updateCamera(immediate=false){
    const v=immediate?1:.12;let delta=this.targetAzimuth-this.azimuth;
    this.azimuth+=delta*v;this.zoom+=(this.targetZoom-this.zoom)*v;
    this.target.lerp(this.camTarget,v);
    const radius=110,angle=this.azimuth,y=85;
    this.camera.position.set(Math.sin(angle)*radius+this.target.x,y+this.target.y,Math.cos(angle)*radius+this.target.z);
    this.camera.lookAt(this.target.x,this.target.y,this.target.z);this.camera.zoom=this.zoom;this.camera.updateProjectionMatrix();
  }
  rotate(dir){this.targetAzimuth+=dir*Math.PI/4;}
  zoomBy(dir){this.targetZoom=clamp(this.targetZoom+dir*.24,.80,2.3);if(this.targetZoom<=1)this.camTarget.set(0,0,0)}
  reset(){this.targetAzimuth=.60;this.targetZoom=this.width/this.height>1.5?1.10:1.0;this.camTarget.set(0,0,0)}
  showcase(){this.reset();if(this.width>940){this.camTarget.set(-18,0,12);this.targetZoom=.85;} }
  focus(id){const p=SITES.find(p=>p.id===id);if(p){this.camTarget.set(p.x*.72,0,p.z*.72);this.targetZoom=Math.max(this.targetZoom,1.38);}}
  setBuildings(buildings={},animateId=null,names={}){
    const resolved=normalizeNames(names,buildings);
    for(const boat of this.boats)if(boat.family)boat.o.visible=Object.values(buildings).includes('marina');
    for(const [id,o] of this.placed){if(!buildings[id]||buildings[id]!==o.userData.type){this.scene.remove(o);this.placed.delete(id);}else if(o.userData.brand!==resolved[id]){brandModel(o,resolved[id]);o.userData.brand=resolved[id];}}
    for(const [id,type] of Object.entries(buildings)){
      const p=SITES.find(s=>s.id===id);
      if(!p||!this.models[type]||this.placed.has(id))continue;
      const o=this.models[type].clone();brandModel(o,resolved[id]);o.userData.brand=resolved[id];o.position.set(p.x,p.y,p.z);o.rotation.y=p.rot;o.userData.type=type;if(id===animateId&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){o.scale.y=.07;o.userData.grow=performance.now();}this.scene.add(o);this.placed.set(id,o);
    }
    this.renderer.shadowMap.needsUpdate=true;
  }
  updatePeary(t){
    const phase=this.reducedMotion?0:t*.12;
    const x=-4.5+8*Math.sin(phase),z=25.8-.07*x;
    this.pet.position.set(x,height(x,z)+.05,z);
    this.pet.rotation.y=Math.cos(phase)>=0?Math.PI/2:-Math.PI/2;
    const stride=this.reducedMotion?0:Math.sin(t*8)*.49;
    this.pet.petParts.legs.forEach((leg,i)=>leg.rotation.x=stride*(i===0||i===3?1:-1));
    this.pet.petParts.tail.rotation.y=this.reducedMotion?0:Math.sin(t*5)*.35;
    this.pet.petParts.body.position.y=this.reducedMotion?0:Math.abs(Math.sin(t*8))*.035;
  }
  focusPeary(){
    this.camTarget.copy(this.pet.position);this.camTarget.y=0;this.targetZoom=2.1;
  }
  projectPoint(x,y,z){
    const v=new T.Vector3(x,y,z).project(this.camera);
    return {x:(v.x+1)*.5*this.width,y:(1-v.y)*.5*this.height,visible:v.z>-1&&v.z<1&&Math.abs(v.x)<.95&&Math.abs(v.y)<.95};
  }
  project(p){
    const v=new T.Vector3(p.x,p.y+(this.placed.has(p.id)?3.1:.58),p.z).project(this.camera);
    return {x:(v.x+1)*.5*this.width,y:(1-v.y)*.5*this.height,visible:v.z>-1&&v.z<1&&Math.abs(v.x)<.98&&Math.abs(v.y)<.98};
  }
  animate(){
    if(!this.running)return;
    requestAnimationFrame(()=>this.animate());
    const now=performance.now();if(now-this.lastFrame<25)return;this.lastFrame=now;
    const t=this.clock.getElapsedTime();this.water.material.uniforms.uTime.value=t;
    this.boats.forEach(({o,a,r,s})=>{
      const angle=a+t*s;const x=47*r*Math.cos(angle),z=32*r*Math.sin(angle);
      o.position.set(x,.04+Math.sin(t*1.3+a)*.045,z);o.rotation.y=Math.atan2(-47*Math.sin(angle),32*Math.cos(angle));o.rotation.z=Math.sin(t*1.05+a)*.032;
    });
    this.updatePeary(t);
    this.placed.forEach(o=>{
      if(o.userData.grow===undefined)return;const a=clamp((now-o.userData.grow)/560,0,1);
      o.scale.y=.07+.93*(1-(1-a)**3);if(a>=1){o.scale.y=1;delete o.userData.grow;this.renderer.shadowMap.needsUpdate=true;}
    });
    this.updateCamera();
    this.renderer.render(this.scene,this.camera);
    this.callbacks.forEach(cb=>cb());
  }
}

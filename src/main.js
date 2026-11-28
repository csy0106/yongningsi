import * as T from 'three';
import {OrbitControls} from '../vendor/OrbitControls.js';
import {HDRLoader} from '../vendor/HDRLoader.js';
import {complex} from './architecture.js';
import {distantGeometry} from './build.js';
import {landscape} from './landscape.js';
import {placeFigures} from './figures.js';
import {site,refs,studyPlates} from './spec.js';
import {inspectPagoda,inspectWestGate,inspectRoofEnds,inspectCornerDecks,inspectCloisterPassages,inspectHallAndCourts,inspectSouthBridge,elevation} from './elevation.js';

const $=id=>document.getElementById(id);
const towerView=(x,y,offset)=>[x,y,site.towerZ+offset];
const navigationViews=[
  ['览全寺','西南望永宁','西南望寺，南门三重。越门而北，九级浮图当其轴。',[-157,75,333],[0,63,21],36],
  ['望浮图','九级浮图','循檐而上，平坐逐层收分。至塔顶，十一重承露盘托起金瓶。',towerView(80,77,180),towerView(0,76,0),51],
  ['登塔基','青石台基','由南阶拾级而上，凡十四级。台高 2.20 米，阶前人物高 1.78 米，台上高 1.72 米。',towerView(-20,3.4,40),towerView(-1,4.6,12),53],
  ['入南门','三重南门','南门凡七间，楼起三重。三道并开，由此入寺。',[-29,6.5,200],[0,14,149],55],
  ['谒佛殿','塔北佛殿','过塔而北，乃见佛殿。朱柱环廊，重檐覆其上。檐廊形制依参考图推定。',[-43,22,site.hallZ+62],[0,9.8,site.hallZ],42],
  ['观平面','寺院平面','图上为北。东西二门与塔相对，佛殿在北，僧院列于两厢。',[0,460,.001],[0,0,0],42],
  ['观立面','浮图南立面','正南观塔，可见九檐收分。台基宽据发掘实测，通高依研究推定，图中以米计。',[0,73,250],[0,73,0],42],
  ['观风铎','西南檐铎','首层西南檐角，铜铎以环相系。铎舌之下，垂片承风。',towerView(-19.35,13.15,20.2),towerView(-17.86,13.96,17.87),38],
  ['仰塔刹','承露金盘','承露盘凡十一重，盘缘垂铎。四索自刹而下，宝瓶居其巅。',towerView(-17,145.5,29),towerView(0,141.4,0),49],
  ['望青槐','南门槐荫','隔渠望南门，青槐出墙，荫及门前。',[38,4.5,205],[10,11,153],51],
  ['游塔院','南阶塔院','自东南院角望塔，夯土间铺石路，绕台一周，南接踏道。',towerView(31,3.4,53),towerView(2,5.7,14),64],
  ['观鸱尾','正脊鸱尾','南门脊端，陶尾向内回卷。羽棱自根部舒展，扣瓦逐节接入尾座。',[9.2,32.38,154.85],[11.06,32.37,150.5],33],
  ['察铺作','转角铺作','仰观西南转角，人字栱承平坐，斜栱出挑，托住檐角。',towerView(-22.2,18.7,26.8),towerView(-13.8,18.35,14.15),36],
  ['临角楼','西南角楼','西南角夯土台基残高约 1.8 米。台壁饰面未详，此处台高、浅色抹面与木楼均为推定。',[-118,4.45,164],[-103.8,5.65,149.3],43],
  ['过廊门','塔院西廊门','板门向内启，两旁短墙接廊。槛顶至楣底净高 3.50 米，为复原取值。',towerView(-68,5.9,8),towerView(-51.5,3.65,0),46],
  ['访僧院','东西僧院','东西各列八院。两侧门前让出横道，行人由此趋塔。',[-234,175,-43],[-6,35,-5],57],
  ['循殿廊','佛殿南廊','循南廊东行，左为殿门，右列朱柱，共承下檐。',[-22.8,3.50,site.hallZ+8.94],[7.4,4.45,site.hallZ+9.10],66],
  ['登廊阶','西廊登殿','循西廊至尽头，八级石阶接上殿台，转身便入殿廊。',[-36.6,3.40,site.hallZ+16.5],[-27.95,1.29,site.hallZ+9.2],42],
  ['渡门桥','南门三道桥','三路越渠，正对三门。桥拱与木栏依斜视参考图推拟。',[-25,3.5,182],[-1,3.0,162],49],
  ['览殿栏','殿台朱栏','台南两阶各开一口，朱栏随阶而下。栏样依参考图复原。',[30,8.6,site.hallZ+33],[4.5,3.0,site.hallZ+11.7],43],
  ['察柱栱','南廊柱栱','仰看柱头，栌斗承栱，栱出跳以承枋，檐椽落于檩上。',[-12.9,7.1,site.hallZ+16],[-8.35,9.32,site.hallZ+10.8],40],
  ['观望柱','桥栏望柱','柱首削棱收顶，上下两道木栏交入柱身。',[-6.85,3.24,168.49],[-5.4,2.26,166.5],34],
  ['入僧院','西院板门','石砧承双扇，向院内启。槛上净高 2.56 米，门高与扇样依类比推定。',[-62.4,2.9,.9],[-73.3,1.66,-3.85],39],
];
// Keep existing camera bookmarks working independently of the navigation bar.
const views=[...navigationViews,
  ['北门','北院墙的乌头门式入口','《洛阳伽蓝记》记北门一道，上不施屋。图中双扇上棂下板，门槛到楣底 4.30 米，均为推定。',[7,3.55,-164.2],[0,2.45,-150.5],41],
  ['院树','塔院两侧的松柏','松冠横展，柏冠较窄。两侧分组栽植，东西门道与绕塔石路留空；树高、株数和位置为推定。',[63,85,137],[1,6,25],48],
];
const params=new URLSearchParams(location.search);
if(params.has('clean'))document.body.classList.add('clean');
if(Number(params.get('view')||0)!==0)$('opening')?.remove();
function bindFolio(id,opener,closer){
  const folio=$(id);
  $(opener).onclick=()=>folio.showModal();
  $(closer).onclick=()=>folio.close();
  folio.addEventListener('click',e=>{
    if(e.target!==folio)return;
    const r=folio.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)folio.close();
  });
  return folio;
}
bindFolio('notes','research','close');
const atlas=bindFolio('atlas','open-atlas','close-atlas');
const chapter=$('chapter'),headings=[...document.querySelectorAll('#notes .paper h3')];
headings.forEach((h,i)=>chapter.add(new Option(h.textContent,String(i))));
chapter.onchange=()=>{
  if(chapter.value!=='')headings[Number(chapter.value)].scrollIntoView({block:'start'});
  else document.querySelector('#notes .paper').scrollTop=0;
};
for(const [id,images] of [['references',refs],['supplements',studyPlates]]){
  for(const [label,file] of images){
    const a=document.createElement('a');a.href='./'+file;a.target='_blank';a.rel='noopener';
    const img=document.createElement('img');img.src=a.href;img.alt=label;img.loading='lazy';a.append(img,label);$(id).append(a);
  }
}
$('expand').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{}};
document.addEventListener('fullscreenchange',()=>{
  const label=document.fullscreenElement?'退出全屏':'进入全屏';
  $('expand').title=label;$('expand').setAttribute('aria-label',label);
});
// Unite repeated components across wings and floors into spatial batches.
// The original, named hierarchy remains available as the parametric source model.
function batchArchitecture(root,scene){
  root.updateMatrixWorld(true);
  const buckets=new Map(),local=new T.Matrix4(),world=new T.Matrix4(),bounds=new T.Box3(),detail=[];
  root.traverse(o=>{
    if(!o.isInstancedMesh)return;
    const p=new T.Vector3().setFromMatrixPosition(o.matrixWorld);
    const key=[Math.round(p.x/90),Math.round(p.z/90),o.geometry.uuid,o.material.uuid].join(':');
    if(!buckets.has(key))buckets.set(key,{g:o.geometry,m:o.material,sources:[],count:0});
    const batch=buckets.get(key);batch.sources.push(o);batch.count+=o.count;
    o.visible=false;
  });
  for(const {g,m,sources,count} of buckets.values()){
    const b=new T.InstancedMesh(g,m,count);b.boundingBox=new T.Box3();
    let index=0;
    for(const o of sources){
      if(!o.boundingBox)o.computeBoundingBox();
      b.boundingBox.union(bounds.copy(o.boundingBox).applyMatrix4(o.matrixWorld));
      for(let i=0;i<o.count;i++){
        o.getMatrixAt(i,local);b.setMatrixAt(index++,world.multiplyMatrices(o.matrixWorld,local));
      }
    }
    b.boundingSphere=b.boundingBox.getBoundingSphere(new T.Sphere());
    if(distantGeometry.has(g))detail.push({mesh:b,near:g,far:distantGeometry.get(g)});
    b.castShadow=b.receiveShadow=true;scene.add(b);
  }
  return (camera,height)=>{
    const span=camera.isPerspectiveCamera?2*Math.tan(T.MathUtils.degToRad(camera.fov)/2):camera.top-camera.bottom;
    const scale=span/(camera.zoom*height);
    for(const {mesh,near,far} of detail){
      const metresPerPixel=scale*(camera.isPerspectiveCamera?mesh.boundingBox.distanceToPoint(camera.position):1);
      mesh.geometry=metresPerPixel>.045?far:near;
    }
  };
}
async function start(){
  const mark=label=>{if(params.has('benchmark'))performance.mark(label);};
  mark('modules-ready');
  const skyRequest=Promise.allSettled([
    new T.TextureLoader().loadAsync('./assets/sky-background.webp'),
    new HDRLoader().loadAsync('./assets/sky-light.hdr'),
  ]);
  const scene=new T.Scene();scene.background=new T.Color(0xc7d2d5);scene.fog=new T.FogExp2(0xa2b1bf,.00110);
  const renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));renderer.setSize(innerWidth,innerHeight);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false;
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.98;
  $('viewport').appendChild(renderer.domElement);
  const hemi=new T.HemisphereLight(0xfff2da,0xb79e83,.95);scene.add(hemi);
  const sun=new T.DirectionalLight(0xffe2ba,2.32);sun.position.set(-146,215,118);sun.castShadow=true;scene.add(sun);
  const horizon=new T.Mesh(new T.SphereGeometry(2250,48,24),new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.BackSide,
    vertexShader:'varying vec3 ray; void main(){ray=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec3 ray; void main(){float h=normalize(ray).y;gl_FragColor=vec4(vec3(.635,.694,.749),1.-smoothstep(-.025,.16,h));}',
  }));
  horizon.renderOrder=-1;horizon.frustumCulled=false;scene.add(horizon);
  sun.shadow.mapSize.set(4096,4096);
  Object.assign(sun.shadow.camera,{left:-200,right:200,top:231,bottom:-162,near:.5,far:630});sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias=.10;sun.shadow.bias=-.00011;sun.shadow.radius=2;
  const buildings=new T.Group();scene.add(buildings);const tower=complex(buildings);
  mark('buildings-built');
  const chooseDetail=batchArchitecture(buildings,scene);
  const {faceTrees,gateTrees}=landscape(scene);
  placeFigures(scene);
  mark('scene-built');
  let sheet,towerMetrics,siteMetrics;
  function measureTower(){return towerMetrics??=inspectPagoda(tower);}
  function measureSite(){
    if(siteMetrics)return siteMetrics;
    const wallZ=buildings.getObjectByName('院墙与四角楼').children
      .filter(o=>o.name==='覆瓦夯土墙'&&o.rotation.y===0).map(o=>o.position.z);
    siteMetrics={...measureTower(),gateTrees,westGateRows:inspectWestGate(buildings),
      roofEnds:inspectRoofEnds(buildings),cornerDecks:inspectCornerDecks(buildings),
      cloisterPassages:inspectCloisterPassages(buildings),hallAndCourts:inspectHallAndCourts(buildings),
      towerToWalls:{south:Math.max(...wallZ)-tower.position.z,north:tower.position.z-Math.min(...wallZ)},
      southBridge:inspectSouthBridge(scene)};
    return siteMetrics;
  }
  scene.onBeforeRender=(_renderer,_scene,cam)=>{
    if(!sheet?.visible){faceTrees(cam);chooseDetail(cam,renderer.domElement.height);}
  };
  const siteObjects=scene.children.filter(o=>!o.isLight);
  const [sky,light]=await skyRequest;
  mark('sky-decoded');
  if(sky.status==='fulfilled'){
    sky.value.mapping=T.EquirectangularReflectionMapping;
    sky.value.colorSpace=T.SRGBColorSpace;scene.background=sky.value;
  }
  if(light.status==='fulfilled'){
    light.value.mapping=T.EquirectangularReflectionMapping;
    scene.environment=light.value;scene.environmentIntensity=.42;
  }
  scene.backgroundRotation.y=scene.environmentRotation.y=2.76;
  const backdrop=scene.background,fog=scene.fog;
  const freeCamera=new T.PerspectiveCamera(40,1,.20,2900);
  const planCamera=new T.OrthographicCamera(-200,200,200,-200,.25,2900);
  const elevCamera=new T.OrthographicCamera(-100,100,100,-100,.25,700);
  let camera=freeCamera,controls,view=0,dirty=true,tween=null,ready=false;
  function controlsFor(cam){
    const ctl=new OrbitControls(cam,renderer.domElement);
    ctl.enableDamping=true;ctl.dampingFactor=.17;ctl.maxPolarAngle=Math.PI*.83;ctl.minDistance=2;ctl.maxDistance=630;
    ctl.minZoom=.65;ctl.maxZoom=10;ctl.enableRotate=cam===freeCamera;ctl.screenSpacePanning=true;
    ctl.addEventListener('change',()=>dirty=true);ctl.addEventListener('start',()=>{tween=null;});return ctl;
  }
  function size(){
    freeCamera.aspect=innerWidth/innerHeight;freeCamera.updateProjectionMatrix();
    const half=Math.max(184,126/freeCamera.aspect);
    Object.assign(planCamera,{left:-half*freeCamera.aspect,right:half*freeCamera.aspect,top:half,bottom:-half});
    const elevHalf=Math.max(96,60/freeCamera.aspect);
    Object.assign(elevCamera,{left:-elevHalf*freeCamera.aspect,right:elevHalf*freeCamera.aspect,top:elevHalf,bottom:-elevHalf});elevCamera.updateProjectionMatrix();
    planCamera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);dirty=true;
  }
  function setView(i,animate=true){
    if(!views[i])i=0;
    const old=camera,[,name,caption,pos,at,fov]=views[i];view=i;
    camera=i===5?planCamera:i===6?elevCamera:freeCamera;
    if(i===6&&!sheet){sheet=elevation(tower,measureTower());scene.add(sheet);}
    siteObjects.forEach(o=>o.visible=i!==6);
    if(sheet)sheet.visible=i===6;
    scene.background=i===6?new T.Color(0xe4dfd1):backdrop;scene.fog=i===6?null:fog;
    renderer.shadowMap.needsUpdate=true;
    if(!controls||camera!==old){controls?.dispose();controls=controlsFor(camera);animate=false;}
    const target=new T.Vector3(...at),position=new T.Vector3(...pos);
    if(camera===freeCamera&&innerWidth/innerHeight<.94&&i<=1)position.sub(target).multiplyScalar(1.13).add(target);
    if(animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      tween={p:camera.position.clone(),t:controls.target.clone(),q:position,u:target,f:camera.fov,g:fov,start:performance.now()};
    }else{
      tween=null;camera.position.copy(position);controls.target.copy(target);
      if(camera===freeCamera)camera.fov=fov;else camera.zoom=1;
      camera.updateProjectionMatrix();controls.update();
    }
    $('view-title').textContent=name;$('view-caption').textContent=caption;
    for(const button of viewButtons)button.setAttribute('aria-current',String(Number(button.dataset.view)===i));
    dirty=true;
  }
  const viewButtons=[];
  function viewButton(i,inAtlas){
    const [label,title]=navigationViews[i],button=document.createElement('button'),image=document.createElement('span');
    button.dataset.view=String(i);button.title=title;
    image.className='view-print';image.setAttribute('aria-hidden','true');
    image.style.backgroundPosition=(i%6*20)+'% '+(Math.floor(i/6)*100/3)+'%';
    const text=document.createElement('span');text.textContent=label;
    button.append(image,text);
    button.onclick=()=>{if(inAtlas)atlas.close();setView(i);};
    viewButtons.push(button);return button;
  }
  for(const i of [0,1,2,3,4,5,6])$('views').append(viewButton(i,false));
  for(const [title,ids] of [
    ['寺院形胜',[0,5,6,9,10,15]],['九级浮图',[1,2,7,8,12]],
    ['佛殿廊庑',[4,16,17,19,20,14]],['寺门桥楼',[3,11,13,18,21,22]],
  ]){
    const group=document.createElement('section'),heading=document.createElement('h3'),list=document.createElement('div');
    heading.textContent=title;list.className='atlas-entries';
    for(const i of ids)list.append(viewButton(i,true));
    group.append(heading,list);$('atlas-groups').append(group);
  }
  $('open-atlas').disabled=false;
  size();setView(Number(params.get('view')||0),false);window.addEventListener('resize',size);
  renderer.shadowMap.needsUpdate=true;
  // Redraw when a texture finishes or the observer moves. The monuments are static.
  T.DefaultLoadingManager.onLoad=()=>{dirty=true;renderer.shadowMap.needsUpdate=true;};
  function frame(now){
    if(tween){
      const t=Math.min(1,(now-tween.start)/780),ease=t*t*(3-2*t);
      camera.position.lerpVectors(tween.p,tween.q,ease);controls.target.lerpVectors(tween.t,tween.u,ease);
      camera.fov=T.MathUtils.lerp(tween.f,tween.g,ease);camera.updateProjectionMatrix();
      if(t>=1)tween=null;dirty=true;
    }
    controls.update();
    if(camera===freeCamera&&camera.position.y<.65){camera.position.y=.65;dirty=true;}
    if(dirty){
      horizon.position.copy(camera.position);horizon.visible=camera.isPerspectiveCamera;
      if(!ready)mark('first-render-start');
      renderer.render(scene,camera);dirty=false;
      if(!ready){ready=true;$('opening')?.remove();$('loading').hidden=true;document.body.dataset.ready='true';}
    }
    requestAnimationFrame(frame);
  }
  window.temple={setView,get activeView(){return view;},get metrics(){return {...measureSite(),drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,unit:'m'};}};
  requestAnimationFrame(frame);
}
start().catch(e=>{$('loading').textContent='场景载入失败。请使用启动脚本，并在支持 WebGL 2 的浏览器中打开。';console.error(e);});

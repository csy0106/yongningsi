import * as T from 'three';
import {mat} from './materials.js';
import {hallPlan,site,southGate} from './spec.js';

export function inspectPagoda(tower){
  const bbox=new T.Box3().setFromObject(tower);
  const terrace=new T.Box3().setFromObject(tower.getObjectByName('青石台基主体'));
  const stairRisers=tower.children.filter(o=>o.name.startsWith('塔基踏道')).map(stair=>{
    const risers=[],m=new T.Matrix4(),scale=new T.Vector3();
    stair.traverse(o=>{
      if(!o.isInstancedMesh||o.material!==mat.cap||o.geometry.type!=='BoxGeometry')return;
      for(let i=0;i<o.count;i++){
        o.getMatrixAt(i,m);scale.setFromMatrixScale(m);
        if(scale.x>2&&Math.abs(scale.y-.05)<.001)risers.push(m.elements[13]+scale.y/2);
      }
    });
    return risers.sort((a,b)=>a-b);
  });
  // Each disconnected annular roof contributes one distinct lowest eave
  // elevation. The surface builder samples every face in the same 11 × 6 grid.
  const roof=tower.children.find(o=>o.material===mat.tile);
  const a=roof.geometry.attributes.position,eaves=[];
  for(let start=0;start<a.count;start+=4*11*6){
    let y=Infinity;
    for(let i=start;i<Math.min(start+4*11*6,a.count);i++)y=Math.min(y,a.getY(i));
    eaves.push(y);
  }
  const bells={corners:0,chains:0,disks:0,door:0};
  const leaves=new Map(),matrix=new T.Matrix4(),size=new T.Vector3();
  tower.traverse(o=>{
    if(!o.isInstancedMesh)return;
    if(o.material===mat.lacquer&&o.geometry.type==='BoxGeometry'){
      for(let i=0;i<o.count;i++){
        o.getMatrixAt(i,matrix);size.setFromMatrixScale(matrix);
        if(Math.abs(size.z-.10)>.001)continue;
        const sill=+(matrix.elements[13]-size.y/2).toFixed(3);
        const row=leaves.get(sill)??{sill,height:size.y,openings:0};
        row.openings++;leaves.set(sill,row);
      }
    }
    if(o.geometry.name==='门扉小金铃')bells.door+=o.count;
    if(o.geometry.name!=='风铎铸铜壳')return;
    const m=new T.Matrix4();
    for(let i=0;i<o.count;i++){
      o.getMatrixAt(i,m);const [x,,z]=m.elements.slice(12,15);
      if(Math.hypot(x,z)<2)bells.disks++;
      else if(eaves.some(y=>Math.abs(m.elements[13]-y)<1.6)&&Math.abs(x)>12&&Math.abs(z)>12)bells.corners++;
      else bells.chains++;
    }
  });
  const core=tower.getObjectByName('青石台基主体'),ray=new T.Raycaster(),surfaceHits=[];
  const down=new T.Vector3(0,-1,0);
  for(const [x,z] of [[2.13,17.32],[8.4,17.81],[-16.8,9.34],[17.21,-7.53],[-9.57,-17.35]]){
    ray.set(new T.Vector3(x,5,z+tower.position.z),down);
    surfaceHits.push(ray.intersectObject(core,true).filter(hit=>Math.abs(hit.point.y-terrace.max.y)<.005).length);
  }
  const doorLevels=[...leaves.values()].sort((a,b)=>a.sill-b.sill);
  return {height:bbox.max.y,platformWidth:terrace.max.x-terrace.min.x,platformHeight:terrace.max.y-terrace.min.y,stairRisers,eaves,bells,doorLevels,surfaceHits};
}
function inspectHallSteps(hall,cloister){
  const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0),up=new T.Vector3(0,1,0);
  return hall.children.filter(o=>o.name.startsWith('佛殿南阶')||o.name.startsWith('佛殿侧廊阶')).map(stair=>{
    const side=stair.name.includes('侧廊'),spec=side?hallPlan.sideSteps:hallPlan.frontSteps;
    const entry=side?hallPlan.cloisterFloor:0,landing=spec.landing||0,levels=[];
    const region=new T.Box3().setFromObject(stair).expandByScalar(.36);
    region.max.y=hallPlan.floor+2.02;
    const obstacles=[],bounds=new T.Box3();
    const collect=group=>group.traverse(o=>{
      if(o.isMesh&&bounds.setFromObject(o).intersectsBox(region))obstacles.push(o);
    });
    collect(hall);
    if(side){
      const wing=cloister.children.find(o=>o.name==='回廊'&&Math.sign(o.position.x)===Math.sign(stair.position.x)
        &&Math.abs(o.position.z-(hall.position.z+stair.position.z))<.01);
      if(wing)collect(wing);
    }
    let flat=true,headroom=true;
    const sample=(x,z)=>{
      const p=stair.localToWorld(new T.Vector3(x,hallPlan.floor+.24,z));
      ray.far=3;ray.set(p,down);
      const hit=ray.intersectObjects(obstacles,false)[0];if(!hit)return null;
      p.y=hit.point.y+.01;ray.far=1.99;ray.set(p,up);
      if(ray.intersectObjects(obstacles,false).length)headroom=false;
      return hit.point.y;
    };
    for(let i=0;i<spec.count;i++){
      const heights=[.1,.48,.91].map((t,j)=>sample((j-1)*spec.width*.25+.019,landing+(i+t)*spec.going));
      if(heights.includes(null)||Math.max(...heights)-Math.min(...heights)>.002)flat=false;
      levels.push(heights[1]);
    }
    const level=sample(.031,-.16),top=levels[0];
    const exit=side?sample(.019,landing+spec.count*spec.going+.28):null;
    const joins=level!==null&&Math.abs(level-top)<.002&&(!side||(exit!==null&&Math.abs(exit-entry)<.002));
    return {name:stair.name,levels,flat,headroom,joins};
  });
}
export function inspectHallAndCourts(root){
  root.updateMatrixWorld(true);
  const hall=root.getObjectByName('佛殿'),dims=obj=>{
    const box=new T.Box3().setFromObject(obj),size=box.getSize(new T.Vector3());
    return [size.x,size.z];
  };
  const base=hall.getObjectByName('佛殿台基'),posts=hall.getObjectByName('佛殿外檐柱列');
  const [lower,upper]=['佛殿下檐','佛殿上檐'].map(name=>hall.getObjectByName(name).children.find(o=>o.material===mat.tile));
  const columns=posts.children.find(o=>o.material===mat.timber&&o.geometry.type==='CylinderGeometry');
  const bases=posts.children.find(o=>o.material===mat.cap),m=new T.Matrix4(),xs=[],zs=[];
  const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0);
  let unseated=0,uncovered=0,blocked=0;
  for(let i=0;i<columns.count;i++){
    columns.getMatrixAt(i,m);
    const x=m.elements[12],z=m.elements[14],foot=m.elements[13]-m.elements[5]/2;
    xs.push(x);zs.push(z);
    const p=new T.Vector3(x+.014,foot+.012,z+hall.position.z+.027);
    ray.set(p,down);
    const hit=ray.intersectObject(bases)[0];
    if(!hit||Math.abs(hit.point.y-foot)>.002)unseated++;
    p.y=14;ray.set(p,down);
    if(!ray.intersectObject(lower).length)uncovered++;
  }
  // Trace all four connected runs of the gallery at body height.
  const walkX=23.35,walkZ=8.85;
  for(const sign of [-1,1])for(const sideways of [true,false]){
    const p=new T.Vector3(sideways?-walkX:sign*walkX,3.3,hall.position.z+(sideways?sign*walkZ:-walkZ));
    const direction=new T.Vector3(sideways?1:0,0,sideways?0:1);
    ray.far=2*(sideways?walkX:walkZ);ray.set(p,direction);
    if(ray.intersectObject(hall,true).length)blocked++;
  }
  const cloister=root.getObjectByName('廊庑与僧院');
  const courts=cloister.children.filter(o=>/^[东西]僧院 /.test(o.name));
  const wings=courts.reduce((n,c)=>n+c.children.filter(o=>o.name==='僧房').length,0);
  const rail=hall.getObjectByName('佛殿台缘木栏');
  const crossesRail=(x,z,dx,dz)=>{
    ray.far=1.1;
    ray.set(new T.Vector3(x, hallPlan.floor+.94,hall.position.z+z),new T.Vector3(dx,0,dz));
    return ray.intersectObject(rail,true).length>0;
  };
  const ex=hallPlan.baseW/2-.6,ez=hallPlan.baseD/2-.6,stair=hallPlan.frontSteps.offset;
  const rails={sides:[crossesRail(0,ez,0,1),crossesRail(15,-ez,0,-1),crossesRail(-ex,0,-1,0),crossesRail(ex,0,1,0)],
    entrances:[crossesRail(-stair,ez,0,1),crossesRail(stair,ez,0,1),crossesRail(0,-ez,0,-1),
      crossesRail(-ex,hallPlan.sideEntryZ,-1,0),crossesRail(ex,hallPlan.sideEntryZ,1,0)]};
  return {base:dims(base),roof:dims(lower),upperRoof:dims(upper),columns:[Math.max(...xs)-Math.min(...xs),Math.max(...zs)-Math.min(...zs)],
    gallery:{posts:columns.count,unseated,uncovered,blocked},rails,
    stairs:inspectHallSteps(hall,cloister),
    northOfTower:root.getObjectByName('九级浮图').position.z-hall.position.z,
    courts:courts.map(o=>({side:o.position.x>0?'东':'西',z:o.position.z})),wings};
}
export function inspectSouthBridge(scene){
  const bridge=scene.getObjectByName('南门三道拱桥');
  bridge.updateWorldMatrix(true,true);
  const deck=bridge.children.find(o=>o.material===mat.bridgeDeck),ray=new T.Raycaster();
  const z=bridge.position.z,down=new T.Vector3(0,-1,0),across=new T.Vector3(1,0,0);
  const inner=site.length/2+southGate.baseD/2-z;
  const lanes=[-11.2,0,11.2].map(x=>[inner+.01,0,7.99].map(s=>{
    ray.set(new T.Vector3(x,4,z+s),down);
    return ray.intersectObject(deck)[0]?.point.y??null;
  }));
  ray.far=30;ray.set(new T.Vector3(-15,.15,z),across);
  const clearOpening=ray.intersectObject(bridge,true).length===0;
  ray.set(new T.Vector3(-15,.15,z+3.6),across);
  return {lanes,clearOpening,hasAbutment:ray.intersectObject(bridge,true).length>0};
}
export function inspectCloisterPassages(root){
  const cloister=root.getObjectByName('廊庑与僧院'),results=[];
  const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0),east=new T.Vector3(1,0,0);
  root.updateMatrixWorld(true);
  for(const name of ['塔院东廊门','塔院西廊门']){
    const gate=cloister.getObjectByName(name);
    if(!gate)continue;
    const {x,z}=gate.position;
    const adjoining=cloister.children.filter(o=>o===gate||(o.name==='回廊'&&o.position.x===x));
    const roofs=adjoining.flatMap(o=>o.children.filter(m=>m.material===mat.tile));
    let uncovered=0,obstructions=0;
    ray.far=10;
    for(const dx of [-2.1,.07,2.1])for(let j=-32;j<=32;j++){
      ray.set(new T.Vector3(x+dx,9,z+j*.25),down);
      if(!ray.intersectObjects(roofs,false).length)uncovered++;
    }
    ray.far=12;
    // Sample the opened central passage, above the threshold, from foot to head.
    for(const dz of [-1.5,-.75,0,.75,1.5])for(const y of [.22,1.5,3.48]){
      ray.set(new T.Vector3(x-6,y,z+dz),east);
      if(ray.intersectObjects(adjoining,true).length)obstructions++;
    }
    results.push({name,uncovered,obstructions});
  }
  return results;
}
export function inspectCornerDecks(root){
  const results=[],m=new T.Matrix4(),point=new T.Vector3(),scale=new T.Vector3();
  const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0);
  ray.far=.06;
  root.updateMatrixWorld(true);
  for(const corner of root.getObjectByName('院墙与四角楼').children.filter(o=>o.name==='角楼（推定）')){
    const deck=corner.getObjectByName('角楼平坐');
    const result={posts:0,columnBases:0,unsupported:0};
    for(const mesh of corner.children){
      if(!mesh.isInstancedMesh||(mesh.material!==mat.rail&&mesh.material!==mat.cap))continue;
      for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,m);scale.setFromMatrixScale(m);
        const post=mesh.material===mat.rail&&Math.abs(scale.y-1.02)<.001;
        const base=mesh.material===mat.cap&&mesh.geometry.type==='CylinderGeometry'&&Math.abs(scale.y-.22)<.001;
        if(!post&&!base)continue;
        if(post)result.posts++;else result.columnBases++;
        point.setFromMatrixPosition(m).applyMatrix4(mesh.matrixWorld);
        point.y-=scale.y/2;
        for(const s of [-1,1]){
          const origin=point.clone();origin.x+=s*scale.x*.27;origin.z+=s*scale.z*.27;origin.y+=.025;
          ray.set(origin,down);
          const hit=deck&&ray.intersectObject(deck,true)[0];
          if(!hit||Math.abs(hit.point.y-point.y)>.002){result.unsupported++;break;}
        }
      }
    }
    results.push(result);
  }
  return results;
}
export function inspectWestGate(root){
  const rows=new Map(),m=new T.Matrix4();
  root.getObjectByName('西门').traverse(o=>{
    if(!o.isInstancedMesh||o.material!==mat.timber||o.geometry.type!=='CylinderGeometry')return;
    for(let i=0;i<o.count;i++){
      o.getMatrixAt(i,m);
      if(Math.abs(m.elements[5]-5.3)>.001)continue;
      const row=Number(m.elements[14].toFixed(3));
      if(!rows.has(row))rows.set(row,[]);
      rows.get(row).push(Number(m.elements[12].toFixed(3)));
    }
  });
  return [...rows].sort(([a],[b])=>a-b).map(([z,columns])=>({z,columns:columns.sort((a,b)=>a-b)}));
}
export function inspectRoofEnds(root){
  let ornaments=0,bases=0;
  const southGate=root.getObjectByName('南门三重楼'),ends=[];
  root.traverse(o=>{
    if(!o.isInstancedMesh)return;
    if(o.geometry.name==='北魏羽纹鸱尾')ornaments+=o.count;
    if(o.geometry.name==='鸱尾骑脊座')bases+=o.count;
  });
  southGate.traverse(o=>{
    if(o.geometry?.name!=='北魏羽纹鸱尾')return;
    const m=new T.Matrix4(),p=new T.Vector3(),positions=o.geometry.attributes.position;
    for(let n=0;n<o.count;n++){
      o.getMatrixAt(n,m);
      const box=new T.Box3();let tip;
      for(let i=0;i<positions.count;i++){
        p.fromBufferAttribute(positions,i).applyMatrix4(m);box.expandByPoint(p);
        if(!tip||tip.y<p.y)tip=p.clone();
      }
      ends.push({height:box.max.y-box.min.y,depth:box.max.z-box.min.z,
        curlsInward:Math.abs(tip.x)<Math.abs(m.elements[12])});
    }
  });
  return {ornaments,bases,southGate:ends};
}
function label(group,text,x,y,width){
  const c=document.createElement('canvas');c.width=640;c.height=100;
  const ctx=c.getContext('2d');ctx.font='43px "Microsoft YaHei", sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillStyle='#3d443d';ctx.fillText(text,320,53);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  const sprite=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthTest:false,toneMapped:false}));
  sprite.scale.set(width,width*100/640,1);sprite.position.set(x,y,31);group.add(sprite);
}
export function elevation(tower,measures){
  const sheet=new T.Group();sheet.name='浮图南立面与尺寸';
  const copy=tower.clone(true);copy.position.z=0;copy.traverse(o=>o.visible=true);sheet.add(copy);
  const points=[],line=(x,y,x2,y2)=>points.push(x,y,32,x2,y2,32);
  const h=measures.height,w=measures.platformWidth;
  line(-29,0,-29,h);line(-32,0,-21,0);line(-32,h,-4,h);
  for(let i=10;i<h;i+=10)line(-30,i,-29,i);
  line(-w/2,-3,-w/2,-7);line(w/2,-3,w/2,-7);line(-w/2,-5,w/2,-5);
  for(const y of measures.eaves)line(23,y,25,y);
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  sheet.add(new T.LineSegments(g,new T.LineBasicMaterial({color:0x787b6a,toneMapped:false})));
  label(sheet,h.toFixed(2)+' m',-44,h*.52,33);label(sheet,w.toFixed(1)+' m',0,-10,29);
  sheet.visible=false;return sheet;
}

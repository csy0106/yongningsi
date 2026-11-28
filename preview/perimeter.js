import * as T from 'three';
import {mat} from '../src/materials.js';
import {auditRoofs} from './roof-audit.js';
import {auditBrackets} from './bracket-audit.js';
import {auditCourts} from './court-audit.js';
import {inspectDimensions,inspectTextures} from './scene-audit.js';

// Run inside the preview page so the checks use the actual scene and materials.
export async function reviewPerimeter(roofsOnly=false){
  const {scene,renderer}=await new Promise(resolve=>{
    const previous=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(renderer,...args){
      T.Scene.prototype.onAfterRender=previous;
      previous.call(this,renderer,...args);
      resolve({scene:this,renderer});
    };
    window.temple.setView(0,false);
  });
  scene.updateMatrixWorld(true);
  const brackets=auditBrackets(scene);
  const roofAudit=auditRoofs(scene);
  roofAudit.dimensions=inspectDimensions(scene);
  roofAudit.textureReview=inspectTextures(scene);
  roofAudit.courts=auditCourts(scene);
  roofAudit.brackets=brackets;
  if(roofsOnly)return {roofAudit};
  const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0);
  const above=(x,z,objects)=>{
    ray.set(new T.Vector3(x,22,z),down);
    return ray.intersectObjects(objects,false)[0];
  };
  const people=scene.getObjectByName('塔南人物').children;
  const platform=scene.getObjectByName('青石台基主体');
  const courtGround=scene.getObjectByName('寺院夯土、通道与绕塔铺地');
  const supports=[courtGround,...platform.children.filter(o=>o.isMesh)];
  roofAudit.figureHeights=people.map((figure,i)=>{
    const box=new T.Box3().setFromObject(figure,true),centre=box.getCenter(new T.Vector3());
    const height=box.max.y-box.min.y,hit=above(centre.x,centre.z,supports);
    if(!hit||Math.abs(box.min.y-hit.point.y)>.002||Math.abs(height-[1.78,1.72][i])>.002)
      throw new Error('Figure scale or footing failed: '+figure.name);
    return height;
  });
  if(people.length!==2)throw new Error('Expected two figures at the pagoda');
  const channel=scene.getObjectByName('水道与道路');
  const banks=channel.children.filter(o=>o.isMesh);
  banks.push(scene.getObjectByName('洛阳近郊环境示意'),scene.getObjectByName('寺院夯土、通道与绕塔铺地'));
  for(const sx of [-1,1])for(const sz of [-1,1])for(const offset of [.6,3.5,6.4]){
    for(const along of [-2,-.1,0,.1,2,5]){
      for(const [x,z] of [[117+along,163+offset],[117+offset,163+along]]){
        const hit=above(sx*x,sz*z,banks);
        if(hit?.object.material!==mat.water||Math.abs(hit.point.y+.45)>.001)
          throw new Error('Canal corner obstructed at '+[sx*x,sz*z]);
      }
    }
  }
  for(const name of ['东门石板桥','西门石板桥','北门石板桥']){
    const bridge=channel.getObjectByName(name);
    for(const x of [-3,0,3])for(let i=0;i<=24;i++){
      const at=bridge.localToWorld(new T.Vector3(x,0,-5.99+i*11.98/24));
      if(above(at.x,at.z,bridge.children)?.object.material!==mat.bridgeDeck)
        throw new Error(name+' has a gap or an exposed timber deck');
    }
  }
  const perimeter=scene.getObjectByName('院墙与四角楼');
  const walls=perimeter.children.filter(o=>o.name==='覆瓦夯土墙');
  if(walls.length!==8)throw new Error('Missing precinct wall segment');
  for(const wall of walls){
    const sign=Math.sign(wall.rotation.y?wall.position.x:wall.position.z);
    const panels=wall.children.filter(o=>o.material===mat.wall||o.material===mat.precinctRed);
    const target=wall.localToWorld(new T.Vector3(.71,2.16,0));
    for(const side of [-1,1])for(const angle of [-70,-30,0,30,70]){
      const a=T.MathUtils.degToRad(angle);
      const eye=wall.localToWorld(new T.Vector3(240*Math.sin(a),4,240*side*sign*Math.cos(a)));
      ray.set(eye,target.clone().sub(eye).normalize());
      const hits=ray.intersectObjects(panels,false);
      if(hits.length!==1||hits[0].object.material!==(side>0?mat.precinctRed:mat.wall))
        throw new Error('Competing precinct finishes at angle '+angle);
    }
  }
  const corners=perimeter.children.filter(o=>o.name==='角楼（推定）');
  let clearance=Infinity;
  for(const corner of corners){
    const tiles=corner.children.filter(o=>o.material===mat.tile);
    const timbers=corner.children.filter(o=>o.isInstancedMesh&&[mat.end,mat.timber,mat.beam,mat.shade].includes(o.material));
    for(const mesh of timbers){
      const position=mesh.geometry.attributes.position,m=new T.Matrix4(),p=new T.Vector3();
      for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,m);m.premultiply(mesh.matrixWorld);
        for(let j=0;j<position.count;j++){
          p.fromBufferAttribute(position,j).applyMatrix4(m);
          if(p.y<10.1)continue;
          const cover=above(p.x,p.z,tiles);
          if(!cover)throw new Error('Exposed corner pavilion timber outside the eaves');
          clearance=Math.min(clearance,cover.point.y-p.y);
        }
      }
    }
  }
  if(corners.length!==4||!Number.isFinite(clearance)||clearance<.12)
    throw new Error('Corner pavilion timber-to-tile clearance '+clearance);
  // Watch the same unobstructed part of the south wall through a camera orbit.
  const canvas=renderer.domElement,aspect=canvas.width/canvas.height;
  const camera=new T.PerspectiveCamera(18,aspect,.2,2900);
  const sample=document.createElement('canvas');sample.width=sample.height=3;
  const ctx=sample.getContext('2d',{willReadFrequently:true});
  const fix=new T.Vector3(-95,2.38,151.25);
  for(const distance of [140,320])for(const degrees of [-22,-11,0,11,22]){
    const a=T.MathUtils.degToRad(degrees);
    camera.position.set(fix.x+distance*Math.sin(a),distance*.33,fix.z+distance*Math.cos(a));
    camera.lookAt(fix);renderer.render(scene,camera);
    ctx.drawImage(canvas,canvas.width/2-1,canvas.height/2-1,3,3,0,0,3,3);
    const pixels=ctx.getImageData(0,0,3,3).data;
    for(let i=0;i<pixels.length;i+=4)if(pixels[i]<1.24*pixels[i+1])
      throw new Error('Exterior wall changed colour at '+[distance,degrees,...pixels.slice(i,i+3)]);
  }
  const shots={};
  const ridgeSeat=scene.getObjectByName('南门三重楼').children.find(m=>m.geometry?.name==='鸱尾骑脊座');
  const seatMatrix=new T.Matrix4();ridgeSeat.getMatrixAt(0,seatMatrix);seatMatrix.premultiply(ridgeSeat.matrixWorld);
  const seatPoint=(x,y,z)=>new T.Vector3(x,y,z).applyMatrix4(seatMatrix).toArray();
  const hood=scene.getObjectByName('西僧院 5').getObjectByName('僧院门屋屋盖');
  const hoodPoint=(x,y,z)=>hood.localToWorld(new T.Vector3(x,y,z)).toArray();
  for(const [key,eye,target,fov] of [
    ['canal-corner',[-141,17,192],[-117,1,163],44],
    ['west-bridge',[-134,5.9,43],[-120,1,29.8],43],
    ['corner-roof',[-104,16.4,159.9],[-104.6,11.6,151.2],43],
    ['corner-bracket',[-111.6,8.75,155.7],[-109,10.1,152.9],35],
    ['precinct-wall',[-97,67,294],[-65,3,147],21],
    ['hall-roof-junction',[47,41,-55],[21.3,17.5,-62.7],26],
    ['court-gate-roof',[-69.1,5.85,-1.5],[-73.3,3.27,-3.85],40],
    ['court-gate-eave',hoodPoint(2.63,3.28,1.80),hoodPoint(2.03,3.11,1.13),29],
    ['court-gate-hip-junction',hoodPoint(1.96,4.06,.69),hoodPoint(1.04,3.73,0),33],
    ['ridge-seat',seatPoint(-1.8,.91,.19),seatPoint(-.05,.24,0),42],
    ['tree-stem',...roofAudit.courts.stems.closeView,37],
    ['pagoda-scale',[-8.9,4.1,66.5],[0,2.4,50.4],38],
    ['pagoda-doors',[0,7.1,80],[0,8.05,43.8],30],
    ['pagoda-eave-forks',[-6.2,26.8,59],[-3.6,28.2,43.8],29],
  ]){
    const camera=new T.PerspectiveCamera(fov,renderer.domElement.width/renderer.domElement.height,.15,2900);
    camera.position.set(...eye);camera.lookAt(...target);
    renderer.render(scene,camera);
    shots[key]=renderer.domElement.toDataURL('image/jpeg',.90).split(',')[1];
  }
  return {clearance,shots,roofAudit};
}

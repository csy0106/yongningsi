import * as T from 'three';
import {mat} from '../src/materials.js';
import {hallPlan,site,stages} from '../src/spec.js';

// Orbit the actual joint and compare the closest front-facing hits from
// distinct members. Opposite faces meeting inside a joint are valid contacts.
function inspect(group,foot,scale) {
  const sx=Math.sign(foot.x)||1,sz=Math.sign(foot.z)||1;
  const centre=foot.clone().add(new T.Vector3(.30*sx,.90,.30*sz).multiplyScalar(scale));
  const bounds=new T.Box3().setFromCenterAndSize(centre,new T.Vector3(2.9,1.85,2.9).multiplyScalar(scale));
  const parts=[],wood=new Set([mat.timber,mat.beam,mat.rail,mat.fascia,mat.end,mat.shade]);
  const matrix=new T.Matrix4();
  for(const batch of group.children){
    if(!batch.isInstancedMesh||!wood.has(batch.material))continue;
    const geometry=batch.geometry;
    if(!geometry.boundingBox)geometry.computeBoundingBox();
    for(let i=0;i<batch.count;i++){
      batch.getMatrixAt(i,matrix);
      if(!geometry.boundingBox.clone().applyMatrix4(matrix).intersectsBox(bounds))continue;
      const part=new T.Mesh(geometry,batch.material);
      part.matrixWorld.copy(matrix);
      part.userData.normalMatrix=new T.Matrix3().getNormalMatrix(matrix);
      parts.push(part);
    }
  }
  const ray=new T.Raycaster(),up=new T.Vector3(0,1,0);
  let visible=0,conflicts=0;
  const examples=[];
  for(const elevation of [-30,-6,18])for(const azimuth of [-20,10,40,70,100]){
    const a=azimuth*Math.PI/180,e=elevation*Math.PI/180;
    const dir=new T.Vector3(sx*Math.sin(a)*Math.cos(e),Math.sin(e),sz*Math.cos(a)*Math.cos(e));
    const right=up.clone().cross(dir).normalize(),vertical=dir.clone().cross(right);
    const eye=centre.clone().addScaledVector(dir,6*scale);
    for(let i=0;i<32;i++)for(let j=0;j<24;j++){
      const aim=centre.clone().addScaledVector(right,((i+.37)/32-.5)*3*scale)
        .addScaledVector(vertical,((j+.63)/24-.5)*2*scale);
      ray.set(eye,aim.sub(eye).normalize());
      const hits=ray.intersectObjects(parts,false),first=hits[0];
      if(!first||!bounds.containsPoint(first.point))continue;
      visible++;
      const normal=hit=>hit.face.normal.clone().applyNormalMatrix(hit.object.userData.normalMatrix);
      for(const next of hits.slice(1)){
        if(next.distance-first.distance>.000008)break;
        if(next.object===first.object||normal(first).dot(normal(next))<.99999)continue;
        conflicts++;
        if(examples.length<3)examples.push([first,next].map(h=>[h.object.geometry.name||h.object.geometry.type,
          ...new T.Vector3().setFromMatrixPosition(h.object.matrixWorld).sub(foot).toArray().map(x=>+x.toFixed(3))]));
        break;
      }
    }
  }
  return {angles:15,visible,conflicts,examples};
}

export function auditBrackets(scene){
  const v=(x,y,z)=>new T.Vector3(x,y,z),tower=stages[0];
  const topFloor=stages.slice(0,-1).reduce((floor,stage)=>floor+stage.column+stage.assembly,site.terraceHeight);
  const top=stages.at(-1),r=top.span/2,pagoda=scene.getObjectByName('九级浮图');
  return {
    corner:inspect(scene.getObjectByName('角楼（推定）'),v(4.1,9.42,3.4),.84),
    hall:inspect(scene.getObjectByName('佛殿外檐柱列'),v(hallPlan.frameW/2,8.22,hallPlan.frameD/2),1),
    hallUpper:inspect(scene.getObjectByName('佛殿内槽'),v(-hallPlan.innerW/2,13.93,-hallPlan.innerD/2),1),
    hallStraight:inspect(scene.getObjectByName('佛殿外檐柱列'),v(-hallPlan.frameW/6,8.22,hallPlan.frameD/2),1),
    gate:inspect(scene.getObjectByName('南门三重楼'),v(18.95,8.4,6.85),1.01),
    tower:inspect(pagoda,v(tower.span/2,site.terraceHeight+tower.column-.03,tower.span/2),1.06),
    towerTop:inspect(pagoda,v(-r,topFloor+top.column-.03,r),1.16),
    towerGallery:inspect(pagoda,v(-r,topFloor-1.95,-r),.88),
  };
}

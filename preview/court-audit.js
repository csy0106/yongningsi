import * as T from 'three';
import {site} from '../src/spec.js';
import {mat} from '../src/materials.js';

function inspectStems(scene){
  const checked=new Set(),ray=new T.Raycaster();
  let joints=0,rays=0,instances=0,closeView=null;
  scene.traverse(mesh=>{
    const g=mesh.geometry,rings=g?.userData.stemRings;
    if(!mesh.isInstancedMesh||!rings)return;
    instances+=mesh.count;
    const pos=g.attributes.position,point=i=>new T.Vector3().fromBufferAttribute(pos,i);
    const centre=({ring,sides})=>{
      const p=new T.Vector3();for(let i=0;i<sides;i++)p.add(point(ring+i));return p.divideScalar(sides);
    };
    if(!closeView&&mesh.name==='门外青槐枝干'){
      const m=new T.Matrix4(),instance=new T.Vector3();
      for(let i=0;i<mesh.count&&!closeView;i++){
        mesh.getMatrixAt(i,m);m.premultiply(mesh.matrixWorld);instance.setFromMatrixPosition(m);
        if(instance.z<155||instance.x<42)continue;
        const at=centre(rings[2]).applyMatrix4(m),radius=point(rings[2].ring).applyMatrix4(m).distanceTo(at);
        closeView=[at.clone().addScaledVector(new T.Vector3(.8,.25,5.6),radius).toArray(),at.toArray()];
      }
    }
    if(checked.has(g))return;checked.add(g);
    const obj=new T.Mesh(g,mesh.material);
    const usage=new Uint16Array(pos.count);
    for(let i=0;i<g.index.count;i+=3)for(let j=0;j<3;j++){
      const a=g.index.getX(i+j),b=g.index.getX(i+(j+1)%3);
      if(Math.abs(a-b)===1)usage[Math.min(a,b)]++;
    }
    for(let j=1;j<rings.length-1;j++){
      const r=rings[j],c=centre(r),tangent=centre(rings[j+1]).sub(centre(rings[j-1])).normalize();
      for(let k=0;k<r.sides;k++){
        if(usage[r.ring+k]!==2)throw new Error('Unshared stem ring at '+[mesh.name,j,k]);
        const offset=point(r.ring+k).lerp(point(r.ring+k+1),.41).sub(c),radius=offset.length();
        const dir=offset.normalize();
        for(const h of [-.012,.012]){
          ray.set(c.clone().addScaledVector(tangent,radius*h).addScaledVector(dir,radius*1.8),dir.clone().negate());
          ray.far=radius*1.55;
          if(!ray.intersectObject(obj)[0])throw new Error('Daylight through stem bend '+[mesh.name,j,k]);
          rays++;
        }
      }
      joints++;
    }
  });
  if(checked.size!==10||!closeView)throw new Error('Missing locust or evergreen stem');
  return {forms:checked.size,instances,joints,rays,closeView};
}
export function auditCourts(scene){
  const doors=[],ray=new T.Raycaster(),m=new T.Matrix4();
  scene.traverse(frame=>{
    if(frame.name!=='院门门框')return;
    const name=frame.parent.name,north=name.startsWith('北门'),tower=name.includes('廊门');
    const expected=north?[4.66,4.30]:tower?[4,3.50]:[2.50,2.56];
    const cast=(origin,direction,parts=[frame])=>{
      ray.set(frame.localToWorld(new T.Vector3(...origin)),new T.Vector3(...direction).transformDirection(frame.matrixWorld));
      ray.far=8;return ray.intersectObjects(parts,true)[0];
    };
    const right=cast([0,1.5,.09],[1,0,0]),left=cast([0,1.5,.09],[-1,0,0]);
    const head=cast([0,1.5,0],[0,1,0]),sill=cast([0,1.5,0],[0,-1,0]);
    const w=right?.distance+left?.distance,h=head?.distance+sill?.distance;
    if(!Number.isFinite(w+h)||Math.abs(w-expected[0])>.002||Math.abs(h-expected[1])>.002)
      throw new Error(name+' opening width / height '+[w,h]);
    const leaves=frame.children.filter(p=>p.name.endsWith('门扇'));
    if(leaves.length!==2||leaves.some(leaf=>!leaf.children.some(m=>m.geometry?.name==='门扇拼板')))
      throw new Error(name+' door leaves missing');
    let open=0;
    for(const sign of [-1,1]){
      let low=0,high=w/2;
      for(let k=0;k<14;k++){
        const x=(low+high)/2;
        if(cast([sign*x,1.5,3],[0,0,-1],[frame.parent]))high=x;else low=x;
      }
      open+=low;
    }
    if(open<w*.46||cast([0,1.5,3],[0,0,-1],[frame.parent]))throw new Error(name+' centreline blocked');
    if(north&&frame.parent.children.some(p=>p.material===mat.tile))throw new Error('Unexpected north gate roof');
    doors.push({name,width:+w.toFixed(2),height:+h.toFixed(2),openWidth:+open.toFixed(2)});
  });
  if(doors.length!==19)throw new Error('Expected 19 court entrances, got '+doors.length);
  const trees=[];
  scene.traverse(mesh=>{
    if(!/^塔院[松柏]树冠$/.test(mesh.name))return;
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,m);m.premultiply(mesh.matrixWorld);
      const box=mesh.geometry.boundingBox.clone().applyMatrix4(m),p=new T.Vector3().setFromMatrixPosition(m);
      const cross=box.min.z<site.towerZ+3.6&&box.max.z>site.towerZ-3.6;
      const axis=box.min.x<4.4&&box.max.x>-4.4;
      const apron=box.min.x<26&&box.max.x>-26&&box.min.z<site.towerZ+26&&box.max.z>site.towerZ-26;
      if(cross||axis||apron)throw new Error('Court tree over passage: '+[p.x,p.z]);
      trees.push({kind:mesh.name[2],side:p.x>0?'东':'西',height:+(box.max.y-p.y).toFixed(2)});
    }
  });
  if(trees.length!==24||['东','西'].some(side=>trees.filter(t=>t.side===side).length!==12))
    throw new Error('Court planting layout failed');
  return {doors,trees,stems:inspectStems(scene)};
}

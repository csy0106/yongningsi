import * as T from 'three';
import {mat} from '../src/materials.js';
import {stages,site,hallPlan} from '../src/spec.js';

function inspectBearings(scene){
  const hall=scene.getObjectByName('佛殿'),matrix=new T.Matrix4();
  const ray=new T.Raycaster(),up=new T.Vector3(0,1,0),down=new T.Vector3(0,-1,0);
  let seats=0,maxGap=0;
  for(const [group,w,d,y] of [['佛殿外檐柱列',hallPlan.frameW,hallPlan.frameD,8.22],
    ['佛殿内槽',hallPlan.innerW,hallPlan.innerD,13.93]]){
    const parts=hall.getObjectByName(group).children,dou=parts.find(m=>m.geometry.name==='斗身');
    const beams=parts.filter(m=>m.material===mat.timber&&m.geometry.type==='BoxGeometry');
    let columnSeats=0;
    for(let i=0;i<dou.count;i++){
      dou.getMatrixAt(i,matrix);
      if(Math.abs(matrix.elements[0]**2+matrix.elements[2]**2-.91**2)<.0001)columnSeats++;
    }
    if(columnSeats!==26)throw new Error(group+' should have one main dou per column: '+columnSeats);
    for(let f=0;f<4;f++){
      const bays=f%2?4:9,span=f%2?d:w,r=(f%2?w:d)/2+.84;
      for(let i=0;i<=bays;i++){
        const x=(i/bays-.5)*span;
        const point=new T.Vector3(x,y+1.55,r).applyAxisAngle(up,f*Math.PI/2);
        point.z+=hall.position.z;
        ray.far=.12;ray.set(point.clone().addScaledVector(up,.05),down);
        const support=ray.intersectObject(dou)[0];
        ray.set(point.clone().addScaledVector(up,-.05),up);
        const beam=ray.intersectObjects(beams,false)[0];
        if(!beam||!support)throw new Error('Missing hall bearing '+[group,f,i]);
        maxGap=Math.max(maxGap,Math.abs(beam.point.y-support.point.y));seats++;
      }
    }
  }
  if(maxGap>.006)throw new Error('Hall beam misses the dou seat by '+maxGap+' metres');
  const tower=scene.getObjectByName('九级浮图'),body=tower.children.find(m=>m.geometry?.name==='斗身');
  const pockets=[];
  for(let i=0;i<body.count;i++){body.getMatrixAt(i,matrix);pockets.push(new T.Vector3().setFromMatrixPosition(matrix));}
  let floor=site.terraceHeight;
  const jumps=[];
  for(const [level,stage] of stages.entries()){
    const r=stage.span/2,corner=level===0?4.5*site.chi:stage.span*.04,x=-r+corner+4*(stage.span-2*corner)/9;
    const top=floor+stage.column,reach=(level===0?3.15:2.8)-.56;
    const count=(foot,head,depth)=>pockets.filter(p=>Math.abs(p.x-x)<.002&&p.y>foot&&p.y<head&&p.z>r+.1&&p.z<r+depth+.01).length;
    const eave=count(top,top+3,reach),gallery=level?count(floor-1.95,floor,1.30):0;
    if(eave!==3||gallery!==(level?1:0))throw new Error('Pagoda bracket tiers at storey '+(level+1));
    jumps.push([eave,gallery]);floor=top+stage.assembly;
  }
  return {hallSeats:seats,maximumHallSeatGapMetres:maxGap,pagodaEaveAndGalleryJumps:jumps};
}

// Intersect the timber triangles with the built tile mesh. Checking timber
// endpoints alone misses a straight rafter crossing a concave roof mid-span.
const cell=4,eps=.0001;
const key=(x,z)=>x+':'+z;
function visitCells(box,visit){
  for(let x=Math.floor(box.min.x/cell);x<=Math.floor(box.max.x/cell);x++)
    for(let z=Math.floor(box.min.z/cell);z<=Math.floor(box.max.z/cell);z++)visit(key(x,z));
}
function cross(roof,p,q,r){
  const points=[p,q,r],ds=points.map(v=>v.y-(roof.ax*v.x+roof.az*v.z+roof.offset));
  if(Math.min(...ds)>=-eps||Math.max(...ds)<=eps)return null;
  const ends=[];
  for(let i=0;i<3;i++){
    const j=(i+1)%3;
    if(ds[i]===0)ends.push(points[i]);
    else if(ds[i]*ds[j]<0)ends.push(points[i].clone().lerp(points[j],ds[i]/(ds[i]-ds[j])));
  }
  if(ends.length!==2)return null;
  let lo=0,hi=1;
  for(let i=0;i<3;i++){
    const a=roof.v[i],b=roof.v[(i+1)%3];
    // A member ending exactly at the cut edge is a contact, not a penetration.
    const margin=eps*Math.hypot(b.x-a.x,b.z-a.z);
    const signed=v=>(b.z-a.z)*(v.x-a.x)-(b.x-a.x)*(v.z-a.z)-margin;
    const d=signed(ends[0]),e=signed(ends[1]);
    if(d<0&&e<0)return null;
    if(d<0)lo=Math.max(lo,d/(d-e));
    if(e<0)hi=Math.min(hi,d/(d-e));
  }
  return hi-lo>eps?ends[0].clone().lerp(ends[1],(lo+hi)/2):null;
}
function inspectRidgeJoints(root){
  const checked=new Set(),ray=new T.Raycaster();
  let seats=0,smallRoofs=0,joinedRoofs=0;
  root.traverse(mesh=>{
    if(mesh.name==='僧院门屋屋盖')smallRoofs++;
    const g=mesh.geometry;
    if(!g||!['正脊扣瓦','鸱尾骑脊座','僧院门连脊'].includes(g.name))return;
    if(g.name==='僧院门连脊')joinedRoofs+=mesh.count;
    if(g.name==='鸱尾骑脊座')seats+=mesh.count;
    if(checked.has(g))return;checked.add(g);
    const pos=g.attributes.position,ids=[];
    for(let i=0;i<pos.count;i++)ids.push([pos.getX(i),pos.getY(i),pos.getZ(i)].map(v=>Math.round(v*1e5)).join('/'));
    const edges=new Map();
    for(let j=0;j<g.index.count;j+=3){
      for(let k=0;k<3;k++){
        const a=ids[g.index.getX(j+k)],b=ids[g.index.getX(j+(k+1)%3)];
        const key=a<b?a+'|'+b:b+'|'+a;
        const edge=edges.get(key)||[0,0];edge[0]++;edge[1]+=a<b?1:-1;edges.set(key,edge);
      }
    }
    for(const [count,balance] of edges.values())if(count!==2||balance!==0)throw new Error('Unsealed ridge section: '+g.name);
    if(g.name==='僧院门连脊')return;
    const obj=new T.Mesh(g,mat.ridgeClay),at=g.name==='鸱尾骑脊座'?-.54:-.50;
    for(const z of [-.212,.212]){
      ray.set(new T.Vector3(at-.3,-.12,z),new T.Vector3(1,0,0));
      const hit=ray.intersectObject(obj)[0];
      if(!hit||Math.abs(hit.point.x-at)>.0001)throw new Error('Open ridge cheek: '+[g.name,z]);
    }
  });
  if(seats!==22||smallRoofs!==16||joinedRoofs!==16)throw new Error('Ridge joint coverage '+[seats,smallRoofs,joinedRoofs]);
  return {seats,smallRoofs,joinedRoofs,closedGeometries:checked.size};
}
export function auditRoofs(scene){
  const root=scene.getObjectByName('九级浮图').parent,bins=new Map(),issues={},examples={},modules={},kinds={};
  const layers=new T.Matrix4(),matrix=new T.Matrix4(),normal=new T.Vector3(),ab=new T.Vector3(),ac=new T.Vector3();
  const timber=new Set([mat.timber,mat.beam,mat.end,mat.rail,mat.shade,mat.fascia,mat.band]);
  let tested=0,panels=0;
  root.traverse(mesh=>{
    if(mesh.material!==mat.tile||!mesh.geometry)return;
    const g=mesh.geometry,pos=g.attributes.position,index=g.index,owner=mesh.parent.name;
    modules[owner]=(modules[owner]||0)+1;
    for(let k=0;k<index.count;k+=3){
      const v=[0,1,2].map(n=>new T.Vector3().fromBufferAttribute(pos,index.getX(k+n)).applyMatrix4(mesh.matrixWorld));
      normal.crossVectors(ab.subVectors(v[1],v[0]),ac.subVectors(v[2],v[0]));
      if(normal.y<1e-9)continue;
      const ax=-normal.x/normal.y,az=-normal.z/normal.y,box=new T.Box3().setFromPoints(v);
      const roof={owner,v,box,ax,az,offset:v[0].y-ax*v[0].x-az*v[0].z};
      panels++;
      visitCells(box,id=>{if(!bins.has(id))bins.set(id,[]);bins.get(id).push(roof);});
    }
  });
  root.traverse(mesh=>{
    if(!mesh.isInstancedMesh||!timber.has(mesh.material))return;
    const g=mesh.geometry,pos=g.attributes.position,index=g.index;
    g.computeBoundingBox();
    const verts=Array.from({length:pos.count},()=>new T.Vector3());
    for(let n=0;n<mesh.count;n++){
      mesh.getMatrixAt(n,layers);matrix.multiplyMatrices(mesh.matrixWorld,layers);
      const box=g.boundingBox.clone().applyMatrix4(matrix),candidates=new Set();
      visitCells(box,id=>{for(const t of bins.get(id)||[])if(t.box.intersectsBox(box))candidates.add(t);});
      if(!candidates.size)continue;
      tested++;
      for(let j=0;j<pos.count;j++)verts[j].fromBufferAttribute(pos,j).applyMatrix4(matrix);
      const named=new Set();
      for(let k=0;k<(index?index.count:pos.count);k+=3){
        const p=verts[index?index.getX(k):k],q=verts[index?index.getX(k+1):k+1],r=verts[index?index.getX(k+2):k+2];
        const faceBox=new T.Box3().setFromPoints([p,q,r]);
        for(const t of candidates){
          if(named.has(t.owner)||!faceBox.intersectsBox(t.box))continue;
          const point=cross(t,p,q,r);if(!point)continue;
          const label=t.owner+' / '+mesh.parent.name;
          issues[label]=(issues[label]||0)+1;named.add(t.owner);
          const material=Object.keys(mat).find(k=>mat[k]===mesh.material);
          const kind=[label,material,g.name||g.type].join(' / ');
          const row=kinds[kind]??={count:0,point:point.toArray(),size:box.getSize(new T.Vector3()).toArray()};
          row.count++;
          const log=examples[label]??=[];
          if(log.length<5)log.push({material:Object.keys(mat).find(k=>mat[k]===mesh.material),geometry:g.type,
            point:point.toArray().map(x=>+x.toFixed(2)),centre:box.getCenter(new T.Vector3()).toArray().map(x=>+x.toFixed(2))});
        }
      }
    }
  });
  return {modules,panels,tested,issues,examples,kinds,bearings:inspectBearings(scene),ridgeJoints:inspectRidgeJoints(root)};
}

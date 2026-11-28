import * as T from 'three';
import {mat} from './materials.js';
import {windBell,bellDetails} from './bells.js';
import {gateRidge,pitchedRidge,tiledHip,ridgeDetail} from './ridge.js';

const cube=new T.BoxGeometry(1,1,1);
const cylinder=new T.CylinderGeometry(.475,.5,1,24);
const round=new T.SphereGeometry(.5,12,8);
const disc=new T.CircleGeometry(.5,12);
export const distantGeometry=new Map([ridgeDetail,...bellDetails,
  [cylinder,new T.CylinderGeometry(.475,.5,1,10)],[round,new T.SphereGeometry(.5,8,5)]]);
const masonry=new Map();
const temp=new T.Object3D(), up=new T.Vector3(0,1,0);
function profile(points,depth) {
  const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
  const g=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false});g.translate(0,0,-depth/2);return g;
}
const soffit=[[-.5,.15],[-.4,.13],[-.37,-.08],[-.27,-.12],[-.19,-.36],[-.1,-.48],
  [.1,-.48],[.19,-.36],[.27,-.12],[.37,-.08],[.4,.13],[.5,.15]];
const arm=profile([[-.5,.48],[.5,.48],...soffit.slice().reverse()],1);
const jointArms=new Map();
// Cut the three radial timbers to their bisectors in plan. At the outer
// return the two upper cross-arms meet on a single 45-degree mitre.
function fittedArm(length,depth,side,pivot=0,returnMitre=false,backReach=Infinity){
  const ratio=length/depth,offset=pivot/depth;
  const end=Math.min(.5,(pivot+backReach)/length);
  if(side===null&&end===.5)return arm;
  const key=[ratio.toFixed(7),offset.toFixed(7),side,returnMitre,end.toFixed(7)].join('/');
  if(jointArms.has(key))return jointArms.get(key);
  const acute=Math.tan(Math.PI/8);
  const left=side===-1||side===0?acute:1,right=side===1||side===0?acute:1;
  const breaks=returnMitre?[(offset-.5)/(side*ratio),(offset+.5)/(side*ratio)]:
    [0,.5/left,-.5/left,.5/right,-.5/right].map(t=>(offset-t)/ratio);
  const xs=[...new Set([end,...soffit.map(([x])=>x),...breaks].filter(x=>x>=-.5&&x<=end))].sort((a,b)=>a-b);
  const positions=[],uv=[];
  function section(x){
    const t=offset-x*ratio;
    const lo=side===null?-.5:returnMitre?Math.min(.5,Math.max(-.5,side*x*ratio-offset)):
      Math.max(-.5,Math.min(-left*t,right*t));
    const hi=returnMitre||side===null?.5:Math.min(.5,Math.max(-left*t,right*t));
    const j=Math.max(1,soffit.findIndex(p=>p[0]>=x));
    const [ax,ay]=soffit[j-1],[bx,by]=soffit[j],bottom=ay+(x-ax)*(by-ay)/(bx-ax);
    return [[x,bottom,lo],[x,bottom,hi],[x,.48,hi],[x,.48,lo]];
  }
  function quad(a,b,c,d){
    for(const tri of [[a,b,c],[a,c,d]]){
      const [p,q,r]=tri.map(v=>new T.Vector3(...v));
      const n=q.sub(p).cross(r.sub(p));
      if(n.lengthSq()<1e-18)continue;
      for(const v of tri){
        positions.push(...v);
        if(Math.abs(n.y)>Math.abs(n.x)&&Math.abs(n.y)>Math.abs(n.z))uv.push(v[0],v[2]);
        else uv.push(Math.abs(n.z)>=Math.abs(n.x)?v[0]:v[2],v[1]);
      }
    }
  }
  const rows=xs.map(section);
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1],b=rows[i];
    if((a[1][2]-a[0][2])+(b[1][2]-b[0][2])<1e-9)continue;
    for(let k=0;k<4;k++)quad(a[k],b[k],b[(k+1)%4],a[(k+1)%4]);
  }
  quad(...rows[0]);quad(...rows.at(-1).slice().reverse());
  const g=new T.BufferGeometry();g.name='转角交接栱';
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
  jointArms.set(key,g);return g;
}
// Square section with clipped arrises. Each ring gives height, width and
// the fraction cut from each corner. Independent faces retain the tool planes.
export function squareProfile(name,rings){
  const v=[],uv=[],indices=[];
  const outline=([y,w,c])=>{
    const r=w/2,k=r-w*c;
    return [[-k,y,r],[k,y,r],[r,y,k],[r,y,-k],[k,y,-r],[-k,y,-r],[-r,y,-k],[-r,y,k]];
  };
  const rows=rings.map(outline);
  for(let i=1;i<rows.length;i++)for(let j=0;j<8;j++){
    const n=(j+1)%8,start=v.length/3,a=rows[i-1],b=rows[i];
    v.push(...a[j],...a[n],...b[n],...b[j]);uv.push(0,a[j][1],1,a[j][1],1,b[j][1],0,b[j][1]);
    indices.push(start,start+1,start+2,start,start+2,start+3);
  }
  for(const [row,upper] of [[rows[0],false],[rows.at(-1),true]]){
    const start=v.length/3;
    for(const p of row){v.push(...p);uv.push(p[0]+.5,p[2]+.5);}
    for(let i=1;i<7;i++)indices.push(start,start+(upper?i:i+1),start+(upper?i+1:i));
  }
  const g=new T.BufferGeometry();g.name=name;g.setAttribute('position',new T.Float32BufferAttribute(v,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();return g;
}
const railPost=squareProfile('削棱望柱',[[0,1,.045],[.88,1,.045],[.93,1,.12],[.985,.69,.16],[1,.45,.16]]);
const douBody=squareProfile('斗身',[[0,.66,.055],[.18,.68,.055],[.50,.96,.045],[.66,1,.045]]);
const forkArm=(()=>{
  const s=new T.Shape();
  s.moveTo(-.54,0);s.lineTo(-.11,.72);s.lineTo(.11,.72);s.lineTo(.54,0);
  s.lineTo(.32,0);s.lineTo(0,.46);s.lineTo(-.32,0);s.closePath();
  const g=new T.ExtrudeGeometry(s,{depth:.26,bevelEnabled:true,bevelSegments:2,bevelSize:.012,bevelThickness:.012,curveSegments:12});
  g.translate(0,0,-.13);g.name='人字栱';return g;
})();
const identity=new T.Matrix4();
export function roofSurfaceY(eave,rise,lift,u,t){
  return eave+rise*(.64*t+.36*t*t)+lift*Math.abs(u)**5*(1-t)**2;
}
export class Builder {
  constructor(parent,name,x=0,z=0,yaw=0) {
    this.root=new T.Group();this.root.name=name;parent.add(this.root);
    this.root.position.set(x,0,z);this.root.rotation.y=yaw;
    this.batches=new Map();this.frame=identity;this.surfaces=new Map();
  }
  face(face,r,fn) {
    const previous=this.frame, angle=face*Math.PI/2;
    this.frame=new T.Matrix4().makeRotationY(angle).multiply(new T.Matrix4().makeTranslation(0,0,r));
    fn();this.frame=previous;
  }
  piece(g,m,x,y,z,w,h,d,yaw=0,rx=0) {
    temp.position.set(x,y,z);temp.rotation.set(rx,yaw,0,'YXZ');temp.scale.set(w,h,d);temp.updateMatrix();
    this.add(g,m,temp.matrix);
  }
  add(g,m,matrix) {
    const key=g.uuid+m.uuid;
    if(!this.batches.has(key))this.batches.set(key,{g,m,items:[]});
    this.batches.get(key).items.push(new T.Matrix4().multiplyMatrices(this.frame,matrix));
  }
  box(m,x,y,z,w,h,d,yaw=0){
    let g=cube;
    const wallFinish=m===mat.wall||m===mat.precinctRed||m===mat.plaster||m===mat.redPlaster;
    if(m===mat.terrace||m===mat.path||wallFinish||m===mat.facing||(m===mat.stone&&Math.max(w,d)>5&&h>.33)){
      const key=[m.uuid,w,h,d].join('/');
      if(!masonry.has(key)){
        const stone=cube.clone(),uv=stone.attributes.uv;
        for(let j=0;j<24;j++){
          const face=Math.floor(j/4),a=face<2?d:w,c=face===2||face===3?d:h;
          const paving=m===mat.terrace||m===mat.path;
          const pitchX=paving?4:wallFinish?2.5:m===mat.facing?2.4:4.9;
          const pitchY=paving?4:wallFinish?(m===mat.wall?1.85:2.5):m===mat.facing?1.2:1.85;
          uv.setXY(j,uv.getX(j)*a/pitchX,uv.getY(j)*c/pitchY);
        }
        masonry.set(key,stone);
      }
      g=masonry.get(key);
    }
    this.piece(g,m,x,y,z,w,h,d,yaw);
  }
  col(m,x,y,z,d,h){this.piece(cylinder,m,x,y+h/2,z,d,h,d);}
  ball(m,x,y,z,w,h=w,d=w){this.piece(round,m,x,y,z,w,h,d);}
  stick(m,a,b,d,flat=false){
    const v=new T.Vector3(...b).sub(new T.Vector3(...a));temp.position.set(...a).addScaledVector(v,.5);
    temp.scale.set(d,v.length(),d);temp.quaternion.setFromUnitVectors(up,v.normalize());temp.updateMatrix();this.add(flat?cube:cylinder,m,temp.matrix);
  }
  railPost(m,x,y,z,w,h){this.piece(railPost,m,x,y,z,w,h,w);}
  dou(x,y,z,w,h,slot=.47,d=w){
    this.piece(douBody,mat.timber,x,y,z,w,h,d);
    const ear=(1-slot)*w/2,earDepth=(1-slot)*d/2;
    for(const a of [-1,1])for(const b of [-1,1])
      this.box(mat.timber,x+a*(w-ear)/2,y+.83*h,z+b*(d-earDepth)/2,ear,.34*h,earDepth);
  }
  columnDou(x,y,z,s,width=.91*s,depth=width){
    this.box(mat.beam,x,y+.031*s,z,width*.73/.91,.062*s,depth*.73/.91);
    this.dou(x,y+.062*s,z,width,.39*s,.47,depth);
  }
  bracket(x,y,z,s=1,base=true,corner=0){
    if(base)this.columnDou(x,y,z,s);
    if(!corner)this.piece(arm,mat.beam,x,y+.54*s,z,1.80*s,.46*s,.36*s);
    const radial=corner?fittedArm(2.25,.36,corner):arm;
    this.piece(radial,mat.timber,x,y+.64*s,z,2.25*s,.46*s,.36*s,Math.PI/2);
    for(const a of [-1,0,1])if(a||base)this.dou(x+a*.68*s,y+.76*s,z,.44*s,.29*s,.62);
    this.dou(x,y+.86*s,z+.84*s,.51*s,.29*s);
    const upper=corner?fittedArm(1.94,.23,corner,.84,true):arm;
    this.piece(upper,mat.beam,x,y+1.25*s,z+.84*s,1.94*s,.42*s,.23*s);
    // The diagonal carries the outside corner. Keep the axial beam seats.
    for(const a of [-1,0,1])if(!corner||a!==corner)this.dou(x+a*.72*s,y+1.45*s,z+.84*s,.50*s,.15*s,.66);
  }
  forkBracket(x,y,z,w,h){
    this.piece(forkArm,mat.timber,x,y,z,w,h/.72,1);
    this.box(mat.beam,x,y+h+.083,z,.36*w,.166,.34);
    this.box(mat.rail,x,y+h+.203,z,.39*w,.085,.365);
  }
  projectingArms(x,y,z,reach,seat,jumps,s,base=true,corner=null,endBay=Infinity){
    const depth=.34*s,clear=endBay-depth/2;
    const backReach=corner===0?clear*Math.SQRT2-depth/2:clear;
    if(base){
      // The narrow end bay limits the width available for each column block.
      const width=Math.min(.91*s,endBay-.035*s);
      this.columnDou(x,y,z,s,width,corner===null?.91*s:width);
    }
    const start=y+.46*s,step=reach/jumps,h=(seat-start)/jumps;
    for(let j=0;j<jumps;j++){
      const foot=start+j*h,pivot=z+j*step;
      const length=2*step+.40*s;
      const member=fittedArm(length,depth,corner,j*step,false,backReach);
      this.piece(member,mat.beam,x,foot+.34*h,pivot,length,.68*h/.96,depth,Math.PI/2);
      this.dou(x,foot+.68*h,pivot+step,.50*s,.32*h/.66);
    }
  }
  diagonalBracket(x,y,z,yaw,reach,seat,jumps,s,endBay=Infinity){
    const saved=this.frame;
    this.frame=new T.Matrix4().makeTranslation(x,y,z).multiply(new T.Matrix4().makeRotationY(yaw));
    this.projectingArms(0,0,0,reach*Math.SQRT2,seat-y,jumps,s,false,0,endBay);
    this.frame=saved;
  }
  // Combine custom roof surfaces into material groups, while preserving per-face normals.
  surface(m,verts,uv,indices){
    if(!this.surfaces.has(m))this.surfaces.set(m,{v:[],u:[],i:[]});
    const acc=this.surfaces.get(m), shift=acc.v.length/3;
    acc.v.push(...verts);acc.u.push(...uv);for(const i of indices)acc.i.push(i+shift);
  }
  roof(x,z,y,w,d,topW,topD,rise,{lift=.24,ridge=true,ends=false,bells=false,tileFaces=false,gable=false,abutEnd=0,ridgeScale=1,edgeDepth=.24}={}){
    const hw=w/2,hd=d/2,tw=topW/2,td=topD/2;
    const base=[[-hw,hd],[hw,hd],[hw,-hd],[-hw,-hd]];
    const left=abutEnd===-1?-hw:-tw,right=abutEnd===1?hw:tw;
    const top=[[left,td],[right,td],[right,-td],[left,-td]];
    for(let f=0;f<4;f++){
      const n=(f+1)%4, side=f%2, size=side?d:w;
      if((gable&&side)||(abutEnd===1&&f===1)||(abutEnd===-1&&f===3))continue;
      const pos=(u,t)=>{
        const a=base[f],b=base[n],c=top[f],e=top[n];
        return [x+(a[0]*(1-u)+b[0]*u)*(1-t)+(c[0]*(1-u)+e[0]*u)*t,
          roofSurfaceY(y,rise,lift,2*u-1,t),
          z+(a[1]*(1-u)+b[1]*u)*(1-t)+(c[1]*(1-u)+e[1]*u)*t];
      };
      const v=[],uv=[],idx=[],cols=10,rows=5;
      for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
        const u=i/cols,t=j/rows,p=pos(u,t);v.push(...p);
        uv.push((side?p[2]:p[0])/2.12,t*Math.hypot(rise,side?hw-tw:hd-td)/2.8);
        if(i<cols&&j<rows){const k=j*(cols+1)+i;idx.push(k,k+1,k+cols+1,k+1,k+cols+2,k+cols+1);}
      }
      this.surface(mat.tile,v,uv,idx);
      if(tileFaces||bells){
        const tiles=Math.max(1,Math.round(size/.265));
        for(let i=0;i<tiles;i++){
          if(ridgeScale<1&&(i===0||i===tiles-1))continue;
          const p=pos((i+.5)/tiles,0),angle=f*Math.PI/2;
          if(i>0&&i<tiles-1){
            const nose=[p[0]+.066*Math.sin(angle),p[1]-.015,p[2]+.066*Math.cos(angle)];
            this.stick(mat.cover,[p[0]-.08*Math.sin(angle),p[1]-.012,p[2]-.08*Math.cos(angle)],nose,.193);
            this.piece(disc,mat.tileEnd,nose[0]+.003*Math.sin(angle),nose[1],nose[2]+.003*Math.cos(angle),.193,.19,1,angle);
          }
          // Parallel cover-tile courses stop at the descending hip. A course
          // keeps its width instead of converging towards the ridge apex.
          const half=size/2, crownHalf=(side?topD:topW)/2;
          const run=side?hw-tw:hd-td, offset=((i+.5)/tiles-.5)*size, radius=.092;
          const joined=ridge==='joined',hipRun=Math.max(.001,half-crownHalf);
          const stop=Math.min(1,(half-Math.abs(offset)-(joined?0:radius))/hipRun);
          if(stop<=0||run<.1)continue;
          const cv=[],cu=[],ci=[],segments=ends?10:6;
          const slopeLength=Math.hypot(run,rise);
          const samples=[0];
          if(ends){
            for(let joint=(.42+.16*(i%2))/slopeLength;joint<stop;joint+=.42/slopeLength){
              for(const advance of [-.018,0,.014]){
                const t=joint+advance/slopeLength;
                if(t>samples.at(-1)&&t<stop)samples.push(t);
              }
            }
          }else{
            const intervals=Math.max(2,Math.ceil(stop*run/1.15));
            for(let j=1;j<intervals;j++)samples.push(stop*j/intervals);
          }
          samples.push(stop);
          for(let j=0;j<samples.length;j++){
            const t=samples[j],width=half*(1-t)+crownHalf*t;
            const phase=(t*slopeLength-.16*(i%2)+.42)%.42;
            const lap=ends?.012*Math.max(0,1-Math.min(phase,.42-phase)/.018):0;
            for(let k=0;k<=segments;k++){
              const phi=Math.PI*k/segments, lateral=offset-(radius+lap*.50)*Math.cos(phi);
              // Trim each part of the round tile against the diagonal ridge.
              const at=joined?t/stop*Math.min(1,(half-Math.abs(lateral))/hipRun):t;
              const span=joined?half*(1-at)+crownHalf*at:width;
              const q=pos(.5+lateral/(2*Math.max(.001,span)),at);
              q[1]+=.006+(.078+lap)*Math.sin(phi);
              if(j===0){q[0]+=.063*Math.sin(angle);q[2]+=.063*Math.cos(angle);}
              cv.push(...q);cu.push(k/segments,Math.hypot(run,rise)*t/.42+.37*(i%2));
              if(k<segments&&j<samples.length-1){const n=j*(segments+1)+k;ci.push(n,n+1,n+segments+1,n+1,n+segments+2,n+segments+1);}
            }
          }
          this.surface(mat.cover,cv,cu,ci);
        }
      }
      for(let i=0;i<cols;i++){
        const a=pos(i/cols,0),b=pos((i+1)/cols,0);
        const h=edgeDepth;
        this.surface(mat.fascia,[...a,a[0],a[1]-h,a[2],b[0],b[1]-h,b[2],...b],
          [i*size/cols*.27,.18,i*size/cols*.27,0,(i+1)*size/cols*.27,0,(i+1)*size/cols*.27,.18],[0,1,2,0,2,3]);
      }
      if(ridge===true&&!(abutEnd===-1&&f===0)&&!(abutEnd===1&&f===2))tiledHip(this,t=>pos(0,t),ridgeScale);
      if(gable){
        if(ridge)tiledHip(this,t=>pos(1,t),ridgeScale);
        const hEdge=edgeDepth*(.19/.24);
        for(const u of [0,1])for(let j=0;j<rows;j++){
          const a=pos(u,j/rows),b=pos(u,(j+1)/rows);
          this.surface(mat.fascia,[...a,a[0],a[1]-hEdge,a[2],b[0],b[1]-hEdge,b[2],...b],
            [0,1,0,0,1,0,1,1],u===0?[0,2,1,0,3,2]:[0,1,2,0,2,3]);
        }
      }
      if(bells){const a=pos(0,0);windBell(this,a[0],a[1]-.25,a[2],.58,f*Math.PI/2+.25);}
      // Follow the curved eave and hip precisely on the soffit as well.
      const under=v.slice(), reverse=idx.slice();
      for(let j=1;j<under.length;j+=3)under[j]-=edgeDepth*(.19/.24);
      for(let j=0;j<reverse.length;j+=3)[reverse[j+1],reverse[j+2]]=[reverse[j+2],reverse[j+1]];
      this.surface(mat.shade,under,uv,reverse);
    }
    if(topD<.1&&topW>.1){
      const roofAt=(px,pz)=>{
        const depthT=1-Math.abs(pz-z)/hd;
        const hipT=hw>tw?(hw-Math.abs(px-x))/(hw-tw):1;
        const t=T.MathUtils.clamp(Math.min(depthT,hipT),0,1);
        const endFace=hipT<depthT&&hw>tw;
        const u=endFace?Math.min(1,Math.abs(pz-z)/Math.max(.001,hd*(1-t))):
          Math.min(1,Math.abs(px-x)/(hw+(tw-hw)*t));
        return roofSurfaceY(y,rise,lift,u,t);
      };
      if(ridge==='joined')gateRidge(this,x,z,y,hw,hd,tw,rise,lift,roofAt);
      else pitchedRidge(this,x+(left+right)/2,z,y+rise,right-left,d,ends,ridgeScale,roofAt);
    }
  }
  finish(){
    for(const {g,m,items} of this.batches.values()){
      const mesh=new T.InstancedMesh(g,m,items.length);
      items.forEach((a,i)=>mesh.setMatrixAt(i,a));mesh.castShadow=mesh.receiveShadow=true;
      mesh.computeBoundingBox();mesh.computeBoundingSphere();this.root.add(mesh);
    }
    for(const [m,{v,u,i}] of this.surfaces){
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.setIndex(i);g.computeVertexNormals();
      const mesh=new T.Mesh(g,m);mesh.castShadow=mesh.receiveShadow=true;this.root.add(mesh);
    }
    this.batches.clear();this.surfaces.clear();return this.root;
  }
}

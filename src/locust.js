import * as T from 'three';
import {treeWood} from './tree-wood.js';
import {canvasTexture,random} from './materials.js';
import {site} from './spec.js';

// Small elliptical leaflets in opposite pairs along fine compound leaves.
function sprayTexture() {
  const rng=random(1628);
  return canvasTexture(256,256,(c)=>{
    function shoot(x,y,angle,length,depth) {
      const bend=(rng()-.5)*.5, dx=Math.cos(angle)*length,dy=Math.sin(angle)*length;
      c.strokeStyle=depth?'#6a663f':'#797c43';c.lineWidth=depth?1.9:1.1;
      c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+dx*.55-dy*bend*.35,y+dy*.55+dx*bend*.35,x+dx,y+dy);c.stroke();
      for(let j=1;j<=6;j++){
        const t=j/7,px=x+dx*t-dy*bend*t*(1-t),py=y+dy*t+dx*bend*t*(1-t);
        for(const s of [-1,1]){
          const a=angle+s*(.66+.27*rng());
          if(depth){shoot(px,py,a,length*(.27+.22*Math.sin(Math.PI*t)),0);continue;}
          const r=3.5+3.0*Math.sin(Math.PI*t),g=43+Math.floor(rng()*48);
          c.fillStyle='rgb('+Math.round(g*.96)+','+(g+12)+','+Math.round(g*.72)+')';
          c.beginPath();c.ellipse(px+Math.cos(a)*r,py+Math.sin(a)*r,r,r*(.37+.09*rng()),a,0,2*Math.PI);c.fill();
        }
      }
    }
    for(let j=0;j<9;j++)shoot(126+(rng()-.5)*23,216+(rng()-.5)*15,-Math.PI*.5+(j-4)*.225,119+rng()*55,1);
  });
}

const barkTexture=canvasTexture(512,1024,(c,w,h)=>{
  const rng=random(5162),pixels=c.createImageData(w,h);
  function noise(cols,rows){
    const values=Float32Array.from({length:cols*rows},()=>rng());
    const at=(x,y)=>values[((y%rows+rows)%rows)*cols+(x%cols+cols)%cols];
    return (u,v)=>{
      const x=u*cols,y=v*rows,i=Math.floor(x),j=Math.floor(y);
      let a=x-i,b=y-j;a*=a*(3-2*a);b*=b*(3-2*b);
      const upper=at(i,j)*(1-a)+at(i+1,j)*a,lower=at(i,j+1)*(1-a)+at(i+1,j+1)*a;
      return upper*(1-b)+lower*b;
    };
  }
  const bend=noise(7,5),plates=noise(19,10),chips=noise(83,32),fibres=noise(107,13);
  const tau=2*Math.PI;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const u=x/w,v=y/h,plate=plates(u,v),chip=chips(u,v);
    const grain=u+.055*bend(u,v)+.016*plate+.0028*chip;
    const wave=tau*20*grain,furrow=((1+Math.cos(wave))/2)**9;
    const fine=((1+Math.cos(tau*(grain*51+.59*plate)))/2)**13;
    const value=123+23*plate+14*chip+11*fibres(u,v)+5*rng()
      -(31+15*chip)*furrow-16*fine+7*Math.sin(wave);
    const i=4*(y*w+x);pixels.data.set([value+9,value,value-13,255],i);
  }
  c.putImageData(pixels,0,0);
});
export const bark=new T.MeshStandardMaterial({map:barkTexture,color:0xada08c,bumpMap:barkTexture,bumpScale:.024,roughness:.96});
const foliage=new T.MeshLambertMaterial({map:sprayTexture(),alphaTest:.25,side:T.DoubleSide,vertexColors:true});
foliage.alphaToCoverage=true;foliage.shadowSide=T.DoubleSide;
foliage.onBeforeCompile=shader=>{
  // Each spray represents a twig cluster with leaves pointing both ways.
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
    '#include <normal_fragment_begin>\n normal*=faceDirection;');
};

export function treeForm(seed,grow) {
  const rng=random(seed),wood=[],leaf={p:[],uv:[],i:[],colors:[],normals:[]};
  function branch(a,b,r0,r1,trunk=false){wood.push({a,b,r0,r1,trunk});}
  function spray(p,yaw,span,tilt) {
    const a=new T.Vector3(Math.cos(yaw),0,Math.sin(yaw)),b=new T.Vector3(-Math.sin(yaw)*Math.cos(tilt),Math.sin(tilt),Math.cos(yaw)*Math.cos(tilt));
    const n=new T.Vector3(p.x+1.5*a.x,p.y-6.4+rng()*2.7,p.z+1.5*a.z).normalize(),base=leaf.p.length/3;
    const v=.31+.026*p.y+.028*Math.hypot(p.x,p.z)+rng()*.32;
    for(const [u,t] of [[0,0],[1,0],[1,1],[0,1]]){
      const q=p.clone().addScaledVector(a,(u-.5)*span).addScaledVector(b,(t-.2)*span);
      const normal=n.clone().addScaledVector(a,(u-.5)*.63).addScaledVector(b,(t-.45)*.45).normalize();
      leaf.p.push(q.x,q.y,q.z);leaf.uv.push(u,t);leaf.colors.push(v*.94,v,v*.91);leaf.normals.push(normal.x,normal.y,normal.z);
    }
    leaf.i.push(base,base+1,base+2,base,base+2,base+3);
  }
  function tip(p,yaw,horizontal,rise){return p.clone().add(new T.Vector3(Math.cos(yaw)*horizontal,rise,Math.sin(yaw)*horizontal));}
  grow({rng,branch,spray,tip});
  const limbs=treeWood(wood),crown=new T.BufferGeometry();
  crown.setAttribute('position',new T.Float32BufferAttribute(leaf.p,3));crown.setIndex(leaf.i);
  crown.setAttribute('uv',new T.Float32BufferAttribute(leaf.uv,2));
  crown.setAttribute('color',new T.Float32BufferAttribute(leaf.colors,3));
  crown.setAttribute('normal',new T.Float32BufferAttribute(leaf.normals,3));crown.computeBoundingBox();
  const height=Math.max(limbs.boundingBox.max.y,crown.boundingBox.max.y);
  for(const g of [limbs,crown]){g.scale(1/height,1/height,1/height);g.computeBoundingBox();}
  return [limbs,crown];
}

function growLocust({rng,branch,spray,tip}){
  let trunk=new T.Vector3();
  for(let i=0;i<11;i++){
    const a=i*2.4+rng()*.65,base=trunk;
    trunk=tip(base,a,.07+rng()*.17,i===0?2.9:.66+rng()*.30);
    branch(base,trunk,.34*(1-i/11)+.045,.34*(1-(i+1)/11)+.046,true);
    if(i===0)continue;
    const spread=1.2+2.2*Math.sin((i+.65)*Math.PI/12);
    const elbow=tip(base,a,spread*.59,1.1+rng()*1.4),end=tip(elbow,a+.38*(rng()-.5),spread*.62,1.0+rng()*1.6);
    branch(base,elbow,.22*(1-i/15),.125);branch(elbow,end,.125,.063);
    for(let j=0;j<6;j++){
      const base2=j<3?base.clone().lerp(elbow,.45+j*.19):elbow.clone().lerp(end,(j-2)/3);
      const heading=a+(j%2?1:-1)*(.46+rng()*.70);
      const fork=tip(base2,heading,1.0+rng()*1.65,.7+rng()*1.5);
      branch(base2,fork,.080,.032);
      for(let k=0;k<5;k++){
        const at=base2.clone().lerp(fork,.36+.64*(k/4));
        const bearing=heading+(k%2?1:-1)*(.32+rng()*1.18);
        const end3=tip(at,bearing,.50+rng()*1.12,.20+rng()*1.10);
        branch(at,end3,.034,.009);
        for(let t=0;t<4;t++){
          const point=at.clone().lerp(end3,.35+.65*rng());
          spray(point,bearing+t*1.58+rng()*.62,1.12+rng()*.96,-.56+rng()*1.87);
        }
      }
    }
  }
}

export function gateLocusts(scene) {
  const rng=random(531),groups=[[],[],[],[]],pose=new T.Object3D(), byGate={北:[],南:[],东:[],西:[]};
  function plant(x,z,gate){
    const h=15+rng()*5.5,spread=.90+rng()*.24;
    pose.position.set(x,-.026,z);pose.rotation.y=rng()*2*Math.PI;pose.scale.set(h*spread,h,h*spread);pose.updateMatrix();
    groups[Math.floor(rng()*groups.length)].push({matrix:pose.matrix.clone(),gate});
  }
  for(const s of [-1,1]){
    for(let z=-131;z<=137;z+=14.5)if(Math.abs(z-site.towerZ)>20)plant(s*(112+rng()*.6),z+rng()*1.6,s>0?'东':'西');
    for(let x=28;x<99;x+=14.3)plant(s*(x+rng()),157+rng()*.8,'南');
    for(let x=14;x<98;x+=14.7)plant(s*(x+rng()),-157-rng()*.8,'北');
  }
  groups.forEach((items,j)=>{
    const parts=treeForm(526+117*j,growLocust);
    parts.forEach((geometry,k)=>{
      const obj=new T.InstancedMesh(geometry,k?foliage:bark,items.length);
      obj.name=k?'门外青槐树冠':'门外青槐枝干';obj.castShadow=true;obj.receiveShadow=true;
      items.forEach(({matrix,gate},i)=>{
        obj.setMatrixAt(i,matrix);
        if(k)byGate[gate].push(geometry.boundingBox.max.y*matrix.elements[5]);
      });
      obj.computeBoundingSphere();scene.add(obj);
    });
  });
  return Object.fromEntries(Object.entries(byGate).map(([gate,h])=>[gate,{count:h.length,min:Math.min(...h),max:Math.max(...h)}]));
}

import * as T from 'three';
import {canvasTexture,random} from './materials.js';
import {bark,treeForm} from './locust.js';

function evergreenFoliage(pine){
  const rng=random(pine?631:743);
  const map=canvasTexture(256,256,c=>{
    c.lineCap='round';
    function twig(x,y,angle,length,depth){
      const dx=Math.cos(angle),dy=Math.sin(angle);
      c.strokeStyle=depth?'#60553b':'#536142';c.lineWidth=depth?2.5:1.5;
      c.beginPath();c.moveTo(x,y);c.lineTo(x+dx*length,y+dy*length);c.stroke();
      for(let i=1;i<=9;i++)for(const sign of [-1,1]){
        const t=(i+rng()*.3)/10,px=x+dx*length*t,py=y+dy*length*t;
        const a=angle+sign*(.48+rng()*.43),reach=length*(.12+.25*Math.sin(t*Math.PI));
        if(depth){twig(px,py,a,reach,depth-1);continue;}
        const g=75+Math.round(rng()*56);
        c.strokeStyle='rgb('+Math.round(g*(pine?.91:.85))+','+g+','+Math.round(g*(pine?.67:.69))+')';
        c.lineWidth=pine?1.8:3.2;
        for(let k=0;k<3;k++){
          const h=a+sign*k*.24,l=(pine?6.6:3.8)+rng()*3;
          c.beginPath();c.moveTo(px,py);c.lineTo(px+Math.cos(h)*l,py+Math.sin(h)*l);c.stroke();
        }
      }
    }
    for(let k=-3;k<=3;k++)twig(128+k,218,-Math.PI/2+k*.22,118+rng()*44,2);
  });
  const m=new T.MeshStandardMaterial({map,alphaTest:.26,side:T.DoubleSide,vertexColors:true,roughness:1,envMapIntensity:.35});
  // Both faces of a twig spray use its outward crown normal. Looking down
  // through the crown should not turn half of the sunlit needles black.
  m.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
    '#include <normal_fragment_begin>\n normal *= faceDirection;');};
  m.shadowSide=T.DoubleSide;m.alphaToCoverage=true;
  return m;
}

function evergreen(pine,{rng,branch,spray,tip}){
  let trunk=new T.Vector3();
  const tiers=pine?11:16,phase=rng()*6.28;
  for(let i=0;i<tiers;i++){
    const f=i/tiers,base=trunk,heading=phase+i*2.397;
    trunk=tip(base,heading,(pine?.32:.11)*rng(),i===0?(pine?2.9:1.25):10/tiers);
    branch(base,trunk,.033+.29*(1-f),.033+.29*(1-(i+1)/tiers),true);
    if(!i)continue;
    const count=pine?3:6;
    for(let j=0;j<count;j++){
      const a=heading+(j+rng()*.36)*2*Math.PI/count;
      const spread=pine?3.75*Math.min(1,(1-f)*1.65):2.9*(1-f*.91);
      const span=spread*(.74+.46*rng());
      const origin=base.clone().lerp(trunk,rng()*.7);
      const elbow=tip(origin,a,span*.60,pine?-.27:.28),end=tip(elbow,a+.32*(rng()-.5),span*.40,pine?.48:1.05);
      branch(origin,elbow,.035+.095*(1-f),.04);branch(elbow,end,.041,.017);
      for(let k=0;k<6;k++){
        const stem=k<2?origin.clone().lerp(elbow,.45+k*.35):elbow.clone().lerp(end,(k-2)/3);
        const angle=a+(k%2?1:-1)*(.53+rng()*.68);
        const fork=tip(stem,angle,span*(.17+.17*rng()),pine?.28+rng()*.47:.66+rng()*.55);
        branch(stem,fork,.030,.009);
        for(let t=0;t<5;t++){
          const p=tip(stem.clone().lerp(fork,.20+t*.19),angle+t*1.7,.36*rng(),rng()*.25);
          spray(p,angle+t*1.46+rng()*.7,(pine?1.12:1.18)*(.50+.9*rng())*(1-.30*f),pine?-.16+rng()*1.41:.43+rng()*1.15);
        }
      }
    }
  }
}

export function towerCourtTrees(scene,anchors){
  const rng=random(711),items=anchors.map(p=>({x:p.x,z:p.z,height:p.h+4,pine:false}));
  // Outer clusters frame the paved cross-axis. Shorter trees stand beside
  // tall specimens, with gaps left between groups and around the tower apron.
  const infill=[[34,-39,19.2],[39,-28,12.8],[32,-14,16.1],[40,6,14.1],
    [37,48,16.8],[38,62,12.3],[30,73,18.3],[37,81,14.6]];
  for(const side of [-1,1])for(const [i,[x,z,h]] of infill.entries()){
    items.push({x:side*(x+rng()*3-1.5),z:z+rng()*5-2.5,height:h+rng()*.9,pine:i%3!==1});
  }
  const pose=new T.Object3D();
  for(const pine of [false,true]){
    const group=items.filter(p=>p.pine===pine),material=evergreenFoliage(pine);
    for(let seed=0;seed<3;seed++){
      const instances=group.filter((_,i)=>i%3===seed).map(p=>{
        const w=p.height*(.89+rng()*.15);
        pose.position.set(p.x,-.025,p.z);pose.rotation.y=rng()*2*Math.PI;pose.scale.set(w,p.height,w);pose.updateMatrix();
        return pose.matrix.clone();
      });
      const form=treeForm(348+seed*79+(pine?291:0),frame=>evergreen(pine,frame));
      form.forEach((g,i)=>{
        const mesh=new T.InstancedMesh(g,i?material:bark,instances.length);
        mesh.name='塔院'+(pine?'松':'柏')+(i?'树冠':'枝干');mesh.castShadow=mesh.receiveShadow=true;
        instances.forEach((m,j)=>mesh.setMatrixAt(j,m));mesh.computeBoundingSphere();scene.add(mesh);
      });
    }
  }
}

import * as T from 'three';
import {site} from './spec.js';

const linen=new T.MeshStandardMaterial({vertexColors:true,roughness:.94});
const circle=2*Math.PI;

// All profiles are in metres. Build the pose, then measure from sole to crown.
function robedFigure(height,older){
  const positions=[],colours=[],indices=[];
  const robe=older?0x766652:0x8a694c, mantle=older?0x715348:0x866149;
  const trim=older?0x645047:0x77523e,skin=older?0xb58769:0xc69b79;
  function vertex(x,y,z,colour,tone=1){
    const c=new T.Color(colour).multiplyScalar(tone);
    positions.push(x,y,z);colours.push(c.r,c.g,c.b);
    return positions.length/3-1;
  }
  function rings(count,segments,point){
    let last;
    for(let row=0;row<count;row++){
      const ring=Array.from({length:segments},(_,i)=>point(row,i*circle/segments));
      if(last)for(let i=0;i<segments;i++){
        const j=(i+1)%segments;indices.push(last[i],ring[i],last[j],last[j],ring[i],ring[j]);
      }
      if(row===0||row===count-1){
        for(let i=1;i<segments-1;i++){
          if(row===0)indices.push(ring[0],ring[i],ring[i+1]);
          else indices.push(ring[0],ring[i+1],ring[i]);
        }
      }
      last=ring;
    }
  }
  function oval(cx,cy,cz,rx,ry,rz,colour){
    // Small polar rings avoid coincident triangles at the poles.
    rings(13,20,(j,a)=>{
      const b=-Math.PI/2+.012+j*(Math.PI-.024)/12;
      return vertex(cx+rx*Math.cos(b)*Math.cos(a),cy+ry*Math.sin(b),cz+rz*Math.cos(b)*Math.sin(a),colour);
    });
  }
  for(const s of [-1,1]){
    const z=s*(older?.035:.076);
    oval(s*.091,.049,z+.027,.059,.049,.134,0x4c4239);
    oval(s*.091,.178,z-.018,.048,.133,.052,0x655b4e);
  }
  const body=[[.145,.235,.151],[.18,.233,.153],[.37,.212,.150],[.60,.192,.145],
    [.82,.161,.128],[.996,.147,.115],[1.12,.170,.129],[1.29,.193,.133],
    [1.39,.200,.114],[1.423,.148,.089],[1.442,.077,.067]];
  function garment(y,w,d,a){
    const stride=(1-Math.min(1,y/.95))*(older?.041:.068);
    const fold=(.007+.009*Math.max(0,1-y))*(
      Math.cos(9*a+.8*y)+.48*Math.sin(14*a-2*y)+.34*Math.sin(5*a+3*y));
    return [(w+fold)*Math.cos(a),y,(d+fold)*Math.sin(a)+stride*Math.cos(a-.2)];
  }
  rings(body.length,64,(j,a)=>vertex(...garment(...body[j],a),robe,.97+.035*Math.sin(9*a+body[j][0])));
  // A second length of cloth crosses the chest and hangs from the left shoulder.
  const wrap=[[.31,.228,.160,.042],[.34,.229,.162,.055],[.66,.195,.154,.075],
    [1.0,.164,.133,.093],[1.18,.194,.15,.130],[1.26,.201,.146,.146]];
  rings(wrap.length,64,(j,a)=>{
    const [y,w,d,slope]=wrap[j],p=garment(y,w,d,a);
    p[1]+=slope*Math.cos(a)+.016*Math.sin(2*a);
    return vertex(...p,j===0||j===wrap.length-1?trim:mantle,.98+.04*Math.cos(9*a+.8*y));
  });
  for(const s of [-1,1]){
    const tucked=older||s===1;
    const shoulder=new T.Vector3(s*.155,1.358,-.004);
    const elbow=new T.Vector3(s*.249,tucked?1.083:1.05,.012);
    const wrist=new T.Vector3(s*(tucked?.077:.244),tucked?1.035:.806,tucked?.158:.09);
    oval(wrist.x-s*.018,wrist.y-.04,wrist.z+.012,.043,.068,.036,skin);
    const centres=[wrist,wrist.clone().lerp(elbow,.13),wrist.clone().lerp(elbow,.77),
      elbow,elbow.clone().lerp(shoulder,.37),elbow.clone().lerp(shoulder,.84),shoulder];
    const widths=[.071,.079,.085,.096,.104,.096,.071];
    rings(centres.length,28,(j,a)=>{
      const axis=centres[Math.min(j+1,centres.length-1)].clone().sub(centres[Math.max(0,j-1)]).normalize();
      const lateral=axis.clone().cross(new T.Vector3(0,0,1)).normalize(),front=lateral.clone().cross(axis);
      const r=widths[j]*(1+.045*Math.cos(7*a+j*.2));
      const p=centres[j].clone().addScaledVector(lateral,r*Math.cos(a)).addScaledVector(front,r*Math.sin(a));
      return vertex(p.x,p.y,p.z,j===0?trim:robe);
    });
  }
  oval(0,1.452,.002,.055,.085,.061,skin);
  const head=[[1.473,.034,.043,.032],[1.492,.054,.067,.021],[1.525,.071,.084,.011],
    [1.563,.080,.092,.005],[1.603,.082,.094,.001],[1.637,.080,.093,-.004],
    [1.672,.067,.082,-.008],[1.694,.041,.056,-.009],[1.702,.008,.012,-.010]];
  rings(head.length,32,(j,a)=>{
    const [y,w,d,z]=head[j],scalp=j>5||(j===5&&Math.sin(a)<.55);
    return vertex(w*Math.cos(a),y,z+d*Math.sin(a),scalp?(older?0xb08e76:0xaf8e76):skin);
  });
  oval(0,1.557,.096,.016,.025,.018,skin);
  for(const s of [-1,1]){
    oval(s*.079,1.554,.001,.014,.023,.014,skin);
    oval(s*.034,1.581,.087,.014,.0027,.0035,0x59453b);
    oval(s*.034,1.591,.085,.016,.0035,.004,0x735847);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colours,3));
  g.setIndex(indices);g.computeVertexNormals();g.computeBoundingBox();
  const {min,max}=g.boundingBox;g.translate(0,-min.y,0);
  const mesh=new T.Mesh(g,linen);mesh.scale.setScalar(height/(max.y-min.y));
  mesh.castShadow=mesh.receiveShadow=true;
  return mesh;
}

export function placeFigures(scene){
  const group=new T.Group();group.name='塔南人物';scene.add(group);
  const edge=site.terrace/2,foot=edge+site.stairRun;
  for(const [name,height,x,y,z,yaw,older] of [
    ['南阶前僧人',1.78,-2.25,-.025,foot+1.4,2.40,false],
    ['台上僧人',1.72,2.2,site.terraceHeight,edge-1.20,-.63,true],
  ]){
    const figure=robedFigure(height,older);figure.name=name;
    figure.position.set(x,y,site.towerZ+z);figure.rotation.y=yaw;group.add(figure);
  }
}

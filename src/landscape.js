import * as T from 'three';
import {site,southGate} from './spec.js';
import {Builder} from './build.js';
import {mat,random} from './materials.js';
import {trees} from './trees.js';

const rng=random(147);
function ground(scene,name,x,z,w,d,y,material,repeat){
  const g=new T.PlaneGeometry(w,d);g.rotateX(-Math.PI/2);
  const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/repeat[0],uv.getY(i)*d/repeat[1]);
  const o=new T.Mesh(g,material);o.name=name;o.position.set(x,y,z);o.receiveShadow=true;scene.add(o);
}
const canal={innerX:117,innerZ:163,width:7,bankWidth:.54};
const outerX=canal.innerX+canal.width,outerZ=canal.innerZ+canal.width;
function buildCanal(b){
  const positions=[],uv=[],indices=[],thick=canal.bankWidth;
  for(const [x,z] of [[canal.innerX,canal.innerZ],[outerX,outerZ]]){
    for(const [vx,vz] of [[-x,-z],[-x,z],[x,z],[x,-z]]){
      positions.push(vx,-.45,vz);uv.push(vx,vz);
    }
    // Each bank turns at its own corners. Its end faces meet on land.
    for(const sign of [-1,1]){
      b.box(mat.stone,sign*x,-.77,0,thick,1.39,2*z-thick);
      b.box(mat.stone,0,-.77,sign*z,2*x+thick,1.39,thick);
    }
  }
  for(let i=0;i<4;i++){
    const j=(i+1)%4;indices.push(4+i,4+j,j,4+i,j,i);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(indices);g.computeVertexNormals();
  // One continuous, metre-scaled ripple field turns the corners with the water.
  // Filter subpixel crests before perturbing the reflected sky in the distance.
  mat.water.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 waterXZ;\n'+shader.vertexShader.replace('#include <worldpos_vertex>',
      '#include <worldpos_vertex>\nwaterXZ=(modelMatrix*vec4(transformed,1.)).xz;');
    shader.fragmentShader='varying vec2 waterXZ;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec2 p=waterXZ;
      float drift=sin(dot(p,vec2(.38,.19)))+.6*sin(dot(p,vec2(-.14,.54)));
      float a=dot(p,vec2(6.4,10.2))+1.8*drift,b=dot(p,vec2(-13.1,9.3))-drift;
      float rippleA=.045*cos(a)*(1.-smoothstep(.5,3.,fwidth(a)));
      float rippleB=.027*cos(b)*(1.-smoothstep(.5,3.,fwidth(b)));
      vec2 slope=rippleA*normalize(vec2(6.4,10.2))+rippleB*normalize(vec2(-13.1,9.3));
      normal=normalize(mat3(viewMatrix)*vec3(-slope.x,1.,-slope.y));
    `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 banks=abs(waterXZ)-vec2(${canal.innerX.toFixed(1)},${canal.innerZ.toFixed(1)});
      float channel=max(banks.x,banks.y);
      float shallows=1.-smoothstep(.15,1.8,min(channel,${canal.width.toFixed(1)}-channel));
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.16,1.06,.90),shallows);
    `);
  };
  const water=new T.Mesh(g,mat.water);water.name='沟渠';water.receiveShadow=true;b.root.add(water);
}
function pavedDeckStrip(b,halfWidth,z0,y0,z1,y1){
  const points=[[-halfWidth,y0,z0],[-halfWidth,y1,z1],[halfWidth,y1,z1],[halfWidth,y0,z0]];
  b.surface(mat.bridgeDeck,points.flat(),points.flatMap(([x,,z])=>[x/4,z/4]),[0,1,2,0,2,3]);
}
function sideBridge(parent,name,x,z,yaw,terrainHeight){
  const b=new Builder(parent,name,x,z,yaw),halfWidth=3.75,halfRun=6,bearing=3.85,slab=.16;
  const outerGrade=terrainHeight(x+halfRun*Math.sin(yaw),z+halfRun*Math.cos(yaw));
  const ends=[[-halfRun,-.025],[-bearing,.42],[0,.52],[bearing,.42],[halfRun,outerGrade]];
  for(let i=1;i<ends.length;i++){
    const [a,ya]=ends[i-1],[c,yc]=ends[i],approach=i===1||i===4;
    const lowA=approach?-.34:ya-slab,lowC=approach?-.34:yc-slab;
    pavedDeckStrip(b,halfWidth,a,ya,c,yc);
    for(const sign of [-1,1]){
      const x=sign*halfWidth,p=[[x,lowA,a],[x,lowC,c],[x,yc,c],[x,ya,a]];
      if(sign>0)p.reverse();
      b.surface(mat.dressed,p.flat(),p.flatMap(([,y,z])=>[z,y]),[0,1,2,0,2,3]);
    }
    if(!approach)b.surface(mat.dressed,[-halfWidth,lowA,a,halfWidth,lowA,a,halfWidth,lowC,c,-halfWidth,lowC,c],
      [0,0,halfWidth,0,halfWidth,c-a,0,c-a],[0,1,2,0,2,3]);
    const spans=Math.ceil((c-a)/1.95);
    for(const side of [-1,1]){
      const railX=side*(halfWidth-.16);
      for(const h of [.40,.87])b.stick(mat.rail,[railX,ya+h,a],[railX,yc+h,c],h>.5?.14:.09,true);
      for(let j=i===1?0:1;j<=spans;j++){
        const t=j/spans,y=ya+(yc-ya)*t,s=a+(c-a)*t;
        b.box(mat.dressed,railX,y+.045,s,.23,.11,.23);
        b.railPost(mat.timber,railX,y+.035,s,.16,1.04);
      }
    }
  }
  for(const sign of [-1,1])b.box(mat.stone,0,-.49,sign*bearing,2*halfWidth,1.50,.65);
  for(const x of [-3.30,-1.65,0,1.65,3.30])b.box(mat.beam,x,.01,0,.30,.30,2*bearing+.44);
  for(let i=-5;i<=5;i++){
    const at=bearing*i/5,underside=.52-.10*Math.abs(i/5)-slab;
    b.box(mat.beam,0,(underside+.16)/2,at,2*halfWidth-.16,underside-.16,.18);
  }
  b.finish();
}
// South gate crossing interpreted from the supplied oblique reconstruction.
// The three doorways, at x = 0 and ±10.8 m, share one vaulted waterway.
function southBridge(parent,z,farBank){
  const b=new Builder(parent,'南门三道拱桥',0,z);
  const halfWidth=13.75,halfRun=8,span=3.12,rise=1.53,spring=-.57;
  const inner=site.length/2+southGate.baseD/2-z;
  const deck=s=>{
    const end=s<0?southGate.floor:farBank,t=s/(s<0?inner:halfRun);
    return T.MathUtils.lerp(1.64,end,t*t*(3-2*t));
  };
  const segments=23,angles=Array.from({length:segments+1},(_,i)=>Math.PI*i/segments);
  const vault=angles.map(a=>[-span*Math.cos(a),spring+rise*Math.sin(a)]);
  const profile=[[inner,-.85],[-5.6,-.85],[-4.5,-.85],...vault,[4.5,-.85],[6,-.85],[halfRun,-.85]];
  const quad=(material,points,uv)=>b.surface(material,points.flat(),uv.flat(),[0,1,2,0,2,3]);
  for(let i=1;i<profile.length;i++){
    const [a,baseA]=profile[i-1],[c,baseC]=profile[i],ya=deck(a),yc=deck(c);
    pavedDeckStrip(b,halfWidth,a,ya,c,yc);
    const underside=[[-halfWidth,baseA,a],[halfWidth,baseA,a],[halfWidth,baseC,c],[-halfWidth,baseC,c]];
    quad(mat.stone,underside,underside.map(([x,,s])=>[x/4,s/2]));
    for(const side of [-1,1]){
      const x=side*halfWidth,wall=[[x,baseA,a],[x,baseC,c],[x,yc,c],[x,ya,a]];
      if(side>0)wall.reverse();
      quad(mat.stone,wall,wall.map(([,y,s])=>[s/4.9,y/1.85]));
    }
  }
  // Individual dressed arch stones project slightly from the two spandrel faces.
  for(const side of [-1,1])for(let i=0;i<segments;i++){
    const wedge=(a,outer)=>[spring+(rise+outer)*Math.sin(a),-(span+outer)*Math.cos(a)];
    const a=angles[i]+.002,c=angles[i+1]-.002,x=side*(halfWidth+.045);
    const outline=[wedge(a,0),wedge(c,0),wedge(c,.30),wedge(a,.30)];
    if(side>0)outline.reverse();
    const face=outline.map(([y,s])=>[x,y,s]);
    quad(mat.dressed,face,face.map(([,y,s])=>[s+.21*i,y]));
    for(let j=0;j<4;j++){
      const p=face[j],q=face[(j+1)%4];
      quad(mat.dressed,[q,p,[side*halfWidth,p[1],p[2]],[side*halfWidth,q[1],q[2]]],[[0,0],[1,0],[1,.1],[0,.1]]);
    }
  }
  const spacing=(halfRun-inner-.40)/10;
  for(const x of [-halfWidth+.16,-5.6,5.6,halfWidth-.16]){
    for(let i=0;i<=10;i++){
      const s=inner+.20+i*spacing,y=deck(s);
      b.box(mat.dressed,x,y+.09,s,.36,.20,.36);
      b.railPost(mat.rail,x,y+.09,s,.20,.87);
      if(i===10)continue;
      const next=s+spacing;
      for(const [height,material,size] of [[.12,mat.dressed,.22],[.36,mat.timber,.11],[.75,mat.rail,.14]]){
        b.stick(material,[x,y+height,s],[x,deck(next)+height,next],size,true);
      }
    }
  }
  b.finish();
}
export function landscape(scene){
  const field=mat.field;field.vertexColors=true;
  const geo=new T.PlaneGeometry(4000,4000,235,235);geo.rotateX(-Math.PI/2);
  const positions=geo.attributes.position,uv=geo.attributes.uv,col=[];
  function terrainHeight(x,z){
    const hill=Math.min(1,Math.max(0,(Math.hypot(x,z)-780)/600));
    const roll=Math.sin(x*.025+z*.013)*.5+Math.cos(z*.023)*.38+Math.sin(x*.011-z*.014)*.5;
    const outside=Math.max(0,Math.abs(x)-outerX,Math.abs(z)-outerZ);
    return -.09-1.36*Math.min(1,outside/87)+hill*(47+roll*30+23*Math.sin(x*.012-z*.004)+10*Math.cos(x*.032+z*.017));
  }
  const snap=(v,edge)=>Math.abs(Math.abs(v)-edge)<4000/235*.5?Math.sign(v)*edge:v;
  for(let i=0;i<positions.count;i++){
    const x=snap(positions.getX(i),outerX),z=snap(positions.getZ(i),outerZ);
    positions.setX(i,x);positions.setZ(i,z);
    const roll=Math.sin(x*.025+z*.013)*.5+Math.cos(z*.023)*.38+Math.sin(x*.011-z*.014)*.5;
    positions.setY(i,terrainHeight(x,z));
    const f=.74+.16*roll+.10*rng();col.push(f*1.15,f*1.09,f*.88);
    uv.setXY(i,x/14,z/14);
  }
  const triangles=[],idx=geo.index;
  for(let i=0;i<idx.count;i+=3){
    const a=idx.getX(i),b=idx.getX(i+1),c=idx.getX(i+2);
    const x=(positions.getX(a)+positions.getX(b)+positions.getX(c))/3;
    const z=(positions.getZ(a)+positions.getZ(b)+positions.getZ(c))/3;
    if(Math.abs(x)>=outerX||Math.abs(z)>=outerZ)triangles.push(a,b,c);
  }
  geo.setIndex(triangles);
  geo.setAttribute('color',new T.Float32BufferAttribute(col,3));geo.computeVertexNormals();
  const outer=new T.Mesh(geo,field);outer.name='洛阳近郊环境示意';outer.receiveShadow=true;scene.add(outer);
  // Terrace bounded by shallow border channels, as pictured in the supplied plan.
  ground(scene,'寺院夯土、通道与绕塔铺地',0,0,canal.innerX*2,canal.innerZ*2,-.025,mat.courtyard,[4,4]);
  const b=new Builder(scene,'水道与道路');
  buildCanal(b);
  const centreX=outerX-canal.width/2,centreZ=outerZ-canal.width/2;
  for(const side of [-1,1]){
    sideBridge(b.root,side<0?'西门石板桥':'东门石板桥',side*centreX,site.towerZ,side*Math.PI/2,terrainHeight);
  }
  sideBridge(b.root,'北门石板桥',0,-centreZ,Math.PI,terrainHeight);
  southBridge(b.root,centreZ,terrainHeight(0,centreZ+8));
  b.finish();
  return trees(scene,terrainHeight);
}

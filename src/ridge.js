import * as T from 'three';
import {mat} from './materials.js';

// Right-hand end of a ridge. X increases towards the gable end.
// Side relief follows the ribs of the Yongning fragment. The curled outline
// uses Longmen carvings and the more complete Northern Dynasties comparisons.
function chiweiShell(){
  const positions=[],uv=[],index=[],colours=[];
  const crest=[[-.38,1.006],[-.265,1.014],[-.119,1.002],[.032,.974],
    [.171,.929],[.296,.851],[.391,.741],[.452,.611],[.475,.468]];
  const ribs=crest.length-1,across=ribs*12,up=36;
  function point(u,t,side){
    const s=u*ribs,k=Math.min(ribs-1,Math.floor(s)),v=s-k;
    const [xA,yA]=crest[k],[xB,yB]=crest[k+1];
    const cut=Math.pow(Math.sin(Math.PI*v),2);
    const endX=xA+(xB-xA)*v-.008*cut,endY=yA+(yB-yA)*v-.018*cut;
    const x0=-.36+.60*u,x1=.139+.37*u,x2=-.012+.57*u;
    const b=1-t;
    const x=b**3*x0+3*b*b*t*x1+3*b*t*t*x2+t**3*endX;
    const y=b**3*(-.057)+3*b*b*t*(.16+.055*u)
      +3*b*t*t*(endY*(1.06-.18*u))+t**3*endY;
    const rounded=Math.pow(Math.max(0,Math.sin(Math.PI*u)),.48);
    const flank=rounded*(.165*b**.86+.036)*(1-.42*t*t);
    // Raised lips blend into long, shallow hollows, as on a moulded tile.
    const ribPhase=(s+3.1*b**2.7)%1;
    const lip=Math.exp(-Math.pow((ribPhase-.18)/.17,2))-.44*Math.exp(-Math.pow((ribPhase-.42)/.12,2));
    const rootFade=T.MathUtils.smoothstep(t,.04,.28);
    const relief=lip*.025*rounded*rootFade*(.74+.26*Math.sin(Math.PI*t));
    const z=(.019+.053*b*b+flank+relief)*side;
    return [x,y,z];
  }
  function vertex(p,u,t){
    const shade=.94+.035*Math.sin(u*8*Math.PI*2-.62)+.021*t;
    positions.push(...p);uv.push(p[0]*1.48+p[2]*.41,p[1]*1.48);
    colours.push(shade,shade*.995,shade*.982);
  }
  const row=across+1,stride=row*(up+1);
  for(const side of [1,-1])for(let j=0;j<=up;j++)for(let i=0;i<=across;i++){
    const u=i/across,t=j/up,a=positions.length/3;
    vertex(point(u,t,side),u,t);
    if(i<across&&j<up){
      if(side>0)index.push(a,a+1,a+row,a+1,a+row+1,a+row);
      else index.push(a,a+row,a+1,a+1,a+row,a+row+1);
    }
  }
  function rim(a,b){index.push(a,b,a+stride,b,b+stride,a+stride);}
  for(let i=0;i<across;i++){rim(i+1,i);rim(up*row+i,up*row+i+1);}
  for(let j=0;j<up;j++){rim(j*row,(j+1)*row);rim((j+1)*row+across,j*row+across);}
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('color',new T.Float32BufferAttribute(colours,3));
  g.setIndex(index);g.computeVertexNormals();g.computeBoundingBox();g.name='北魏羽纹鸱尾';return g;
}

// A single overlapping ridge cover. The small lip sheds water over the next
// unit. Its bedding runs down to both sloping roof surfaces.
const ridgeSection=[[-.31,-.18],[-.294,-.10],[-.243,-.05],[-.206,.052],[-.199,.118],
    [-.176,.180],[-.137,.228],[-.078,.261],[0,.275],[.078,.261],[.137,.228],
    [.176,.180],[.199,.118],[.206,.052],[.243,-.05],[.294,-.10],[.31,-.18]];
function ridgeCover(distant=false) {
  const cross=distant?[0,3,6,8,10,13,16].map(i=>ridgeSection[i]):ridgeSection;
  const sections=distant?[[-.50,.975],[.42,1.047],[.50,.981]]:
    [[-.50,.975],[-.43,.992],[.33,1],[.378,1.041],[.45,1.047],[.485,1.025],[.50,.981]];
  const p=[],uv=[],idx=[];
  sections.forEach(([x,scale],i)=>cross.forEach(([z,y],j)=>{
    p.push(x,y*scale,z*scale);uv.push(x+.5,j/(cross.length-1));
    if(i<sections.length-1&&j<cross.length-1){
      const a=i*cross.length+j;idx.push(a,a+1,a+cross.length,a+1,a+cross.length+1,a+cross.length);
    }
  }));
  // Terminals are seen from below as well as from the end of an eave.
  // Give the bedding, end faces and outer shell their own shading normals.
  const polygon=cross.map(([z,y])=>new T.Vector2(z,y));
  const ends=T.ShapeUtils.triangulateShape(polygon,[]);
  for(const [column,direction] of [[0,-1],[sections.length-1,1]]){
    const [x,s]=sections[column],base=p.length/3;
    for(const [z,y] of cross){p.push(x,y*s,z*s);uv.push(z+.5,y+.25);}
    for(const [a,b,c] of ends){
      const winding=(cross[b][1]-cross[a][1])*(cross[c][0]-cross[a][0])-
        (cross[b][0]-cross[a][0])*(cross[c][1]-cross[a][1]);
      if(direction*winding>0)idx.push(base+a,base+b,base+c);
      else idx.push(base+a,base+c,base+b);
    }
  }
  const sole=p.length/3;
  for(const [i,[x,s]] of sections.entries()){
    for(const [z,y] of [cross[0],cross.at(-1)]){p.push(x,y*s,z*s);uv.push(x+.5,z+.5);}
    if(i){const k=sole+2*i;idx.push(k-2,k,k+1,k-2,k+1,k-1);}
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();g.name='正脊扣瓦';return g;
}
const shell=chiweiShell(),cap=ridgeCover();
export const ridgeDetail=[cap,ridgeCover(true)];

// On a small hipped gate roof the two hip rolls and the ridge share one
// clay junction. Cut each strip on the plan bisector of its neighbour.
const gateRidges=new Map();
export function gateRidge(builder,x,z,eave,hw,hd,tw,rise,lift,roofAt){
  const key=[hw,hd,tw,rise,lift].join('/');
  let geometry=gateRidges.get(key);
  if(!geometry){
    const nodes=[[-tw,0],[tw,0],[-hw,-hd],[-hw,hd],[hw,-hd],[hw,hd]].map(p=>new T.Vector2(...p));
    const links=[[0,1],[0,2],[0,3],[1,4],[1,5]];
    const neighbours=nodes.map(()=>[]);
    for(const [a,b] of links){neighbours[a].push(b);neighbours[b].push(a);}
    const direction=(a,b)=>nodes[b].clone().sub(nodes[a]).normalize();
    const radius=.116,crown=.125;
    function cut(a,b,offset){
      if(neighbours[a].length===1)return -.035;
      const axis=direction(a,b);
      let angle=2*Math.PI;
      for(const c of neighbours[a])if(c!==b){
        const next=direction(a,c);
        const turn=Math.atan2(axis.cross(next)*Math.sign(offset),axis.dot(next));
        angle=Math.min(angle,turn<0?turn+2*Math.PI:turn);
      }
      return offset===0?0:Math.abs(offset)/Math.tan(angle/2);
    }
    const p=[],uv=[],idx=[];
    function vertex(X,Y,Z){const i=p.length/3;p.push(X,Y,Z);uv.push(X*2.6,Z*2.6+Y);return i;}
    const quad=(a,b,c,d)=>idx.push(a,b,c,a,c,d);
    function side(a,b,c,d){
      const face=[a,b,c,d].map(i=>vertex(p[3*i],p[3*i+1],p[3*i+2]));
      quad(...face);
    }
    for(const [a,b] of links){
      const axis=direction(a,b),normal=new T.Vector2(-axis.y,axis.x);
      const length=nodes[a].distanceTo(nodes[b]),tiles=Math.max(2,Math.round(length/.32));
      const stations=[[0,0]];
      for(let i=1;i<tiles;i++)for(const [shift,lip] of [[-.020,0],[-.009,.003],[0,.006],[.009,0]])
        stations.push([i/tiles+shift/length,lip]);
      if(neighbours[b].length===1)stations.push([1-.016/length,.004]);
      stations.push([1,0]);
      let lastTop,lastBed;
      for(const [row,[t,lip]] of stations.entries()){
        const top=[],bed=[];
        for(let j=0;j<=16;j++){
          const angle=(j-8)*Math.PI/16,d=radius*Math.sin(angle);
          const from=cut(a,b,d),to=length-cut(b,a,-d);
          const at=nodes[a].clone().addScaledVector(axis,from+(to-from)*t).addScaledVector(normal,d);
          const base=roofAt(at.x+x,at.y+z)-eave;
          const arc=Math.cos(angle);
          top.push(vertex(at.x,base+.012+(crown+lip)*arc,at.y));
          bed.push(vertex(at.x,base-.022,at.y));
          if(row&&j){
            quad(lastTop[j-1],lastTop[j],top[j],top[j-1]);
            quad(lastBed[j-1],bed[j-1],bed[j],lastBed[j]);
          }
        }
        if(row){
          side(lastTop[0],top[0],bed[0],lastBed[0]);
          side(top[16],lastTop[16],lastBed[16],bed[16]);
        }
        if(row===stations.length-1&&neighbours[b].length===1){
          for(let j=0;j<16;j++)side(top[j],top[j+1],bed[j+1],bed[j]);
        }
        lastTop=top;lastBed=bed;
      }
    }
    geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(p,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geometry.setIndex(idx);geometry.computeVertexNormals();geometry.name='僧院门连脊';
    gateRidges.set(key,geometry);
  }
  builder.piece(geometry,mat.ridgeClay,x,eave,z,1,1,1);
}
// The boot straddles the ridge junction and receives the wider root of the tail.
function saddle(bedHeight,entryScale,entryY){
  const stations=[[-.54,1.0,.28],[-.42,1.07,.28],[-.36,1.03,.265],
    [.13,1.04,.223],[.28,.97,.174],[.37,.74,.084],[.435,.43,-.012],[.46,.04,-.105]];
  const p=[],uv=[],idx=[],widthSteps=ridgeSection.length-1;
  stations.forEach(([x,w,h],i)=>{
    for(let j=0;j<=widthSteps;j++){
      const a=Math.PI*j/widthSteps,blend=Math.min(1,i*.5);
      const z=T.MathUtils.lerp(ridgeSection[j][0]*entryScale,-.30*w*Math.cos(a),blend);
      const crown=T.MathUtils.lerp(entryY+ridgeSection[j][1]*entryScale,-.15+(h+.15)*Math.sin(a)**.72,blend);
      p.push(x,crown,z);uv.push(x+.54,j/widthSteps);
      if(j<widthSteps&&i<stations.length-1){const v=i*(widthSteps+1)+j;idx.push(v,v+1,v+widthSteps+1,v+1,v+widthSteps+2,v+widthSteps+1);}
    }
  });
  // Return the clay to the actual two roof pitches. A collar seen along the
  // ridge exposes its end cheeks as well as its skirts beside the last tile.
  const stride=widthSteps+1,n=p.length/3;
  const point=i=>p.slice(i*3,i*3+3);
  for(let i=0;i<n;i++){
    const [x,y,z]=point(i);
    p.push(x,Math.min(y-.014,-.16,bedHeight(x,z)),z);uv.push(x+.54,z+.5);
  }
  function cheek(a,b,c,d){
    const start=p.length/3;
    for(const i of [a,b,c,d]){const v=point(i);p.push(...v);uv.push(v[0]+v[2],v[1]);}
    idx.push(start,start+1,start+2,start,start+2,start+3);
  }
  for(let i=0;i<stations.length;i++)for(let j=0;j<=widthSteps;j++){
    const k=i*stride+j;
    if(i<stations.length-1){
      if(j<widthSteps)idx.push(n+k,n+k+stride,n+k+stride+1,n+k,n+k+stride+1,n+k+1);
      if(j===0)cheek(k,k+stride,n+k+stride,n+k);
      if(j===widthSteps)cheek(n+k,n+k+stride,k+stride,k);
    }
    if(j<widthSteps&&i===0)cheek(n+k,n+k+1,k+1,k);
    if(j<widthSteps&&i===stations.length-1)cheek(k,k+1,n+k+1,n+k);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();g.name='鸱尾骑脊座';return g;
}
const upAxis=new T.Vector3(0,1,0);
export function tiledHip(builder,curve,scale=1) {
  const first=new T.Vector3(...curve(0)),last=new T.Vector3(...curve(1));
  const count=Math.max(2,Math.ceil(first.distanceTo(last)/(.44*Math.sqrt(scale))));
  for(let i=0;i<count;i++){
    const a=new T.Vector3(...curve(i/count)),b=new T.Vector3(...curve((i+1)/count));
    const length=a.distanceTo(b),along=a.clone().sub(b).normalize();
    const across=along.clone().cross(upAxis).normalize(),normal=across.clone().cross(along);
    const matrix=new T.Matrix4().makeBasis(along,normal,across);
    const p=a.lerp(b,.5);p.y+=.021*scale;
    matrix.scale(new T.Vector3(length,.73*scale,.74*scale)).setPosition(p);
    builder.add(cap,mat.ridgeClay,matrix);
  }
}
export function pitchedRidge(builder,x,z,y,length,roofDepth,ends,ridgeScale,roofAt) {
  const size=T.MathUtils.clamp(roofDepth*.079,.63,1.53);
  const breadth=(ends?T.MathUtils.clamp(size,.76,1.24):.72)*ridgeScale;
  const run=ends?length-1.08*size:length;
  const count=Math.max(2,Math.ceil(run/(.48*breadth))),pitch=run/count;
  for(let i=0;i<count;i++){
    const center=x-run*.5+(i+.5)*pitch;
    builder.piece(cap,mat.ridgeClay,center,y+.027*ridgeScale,z,pitch,breadth,breadth,i<count/2?0:Math.PI);
  }
  if(!ends)return;
  const boot=saddle((u,v)=>(roofAt(x+length/2+u*size,z+v*size)-y-.035)/size,
    .975*breadth/size,.027*ridgeScale/size);
  for(const s of [-1,1]){
    builder.piece(boot,mat.ridgeClay,x+s*length/2,y,z,size,size,size,s>0?0:Math.PI);
    builder.piece(shell,mat.chiwei,x+s*length/2,y,z,size,size,size,s>0?0:Math.PI);
  }
}

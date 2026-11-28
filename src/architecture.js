import * as T from 'three';
import {Builder,roofSurfaceY,squareProfile} from './build.js';
import {mat} from './materials.js';
import {site,stages,westGate,southGate,hallPlan,monasticCourts} from './spec.js';
import {windBell,doorBell} from './bells.js';

function rail(b,x,y,z,w,pattern=false,withEndPosts=true) {
  b.box(mat.beam,x,y+.36,z,w,.15,.17);
  b.box(mat.rail,x,y+1.01,z,w+.12,.19,.22);
  const bays=Math.ceil(w/1.2);
  for(let i=0;i<=bays;i++){
    const p=x-w/2+i*w/bays;
    if(withEndPosts||(i>0&&i<bays))b.box(mat.rail,p,y+.51,z,.135,1.02,.135);
    if(pattern&&i<bays){
      const dx=w/bays;
      b.box(mat.rail,p+dx*.5,y+.68,z,dx,.075,.11);
      for(const s of [-1,1]){
        b.box(mat.rail,p+dx*(.5+s*.21),y+.51,z,.065,.28,.09);
        b.box(mat.rail,p+dx*(.5+s*.29),y+.51,z,dx*.16,.059,.092);
      }
    }
  }
}
function pane(b,x,y,z,w,h,door,doorFittings=false){
  b.box(mat.beam,x,y+h/2,z,w+.14,h+.17,.23);
  b.box(door?mat.lacquer:mat.dark,x,y+h/2,z+.14,w,h,.10);
  if(door){
    b.box(mat.beam,x,y+h/2,z+.211,.055,h,.07);
    for(const sign of [-1,1]){
      for(const frac of [.15,.62,.89])b.box(mat.timber,x+sign*w*.25,y+h*frac,z+.21,w*.44,.14,.10);
      if(doorFittings)for(let row=0;row<5;row++)for(let col=0;col<5;col++){
        const px=x+sign*w*(.052+col*.097),py=y+h*(.19+.15*row);
        b.piece(doorBell,mat.bellEdge,px,py,z+.20,1,1,1);
      }
      if(doorFittings){
        b.ball(mat.bronze,x+sign*.17,y+h*.42,z+.26,.16,.21,.06);
        b.piece(handle,mat.bronze,x+sign*.17,y+h*.42-.075,z+.31,1,1,1);
      }
    }
  }else{
    for(let k=1;k<9;k++)b.box(mat.timber,x+w*(k/9-.5),y+h/2,z+.22,.065,h,.07);
    for(const frac of [.22,.78])b.box(mat.timber,x,y+h*frac,z+.23,w,.081,.065);
  }
}
const handle=new T.TorusGeometry(.065,.014,6,12);
function towerDoor(b,x,floor,width,leafHeight,head){
  const sill=floor+.08,lintel=sill+leafHeight;
  pane(b,x,sill,-.59,width,leafHeight,true,true);
  const panelBottom=lintel+.20,panelHeight=head-panelBottom;
  b.box(mat.timber,x,lintel+.14,-.38,width+.20,.12,.30);
  b.box(mat.beam,x,panelBottom+panelHeight/2,-.56,width+.14,panelHeight,.18);
  b.box(mat.timber,x,panelBottom+panelHeight/2,-.455,width-.17,panelHeight-.14,.06);
}
function slab(b,x,z,w,d,h){
  b.box(mat.stone,x,(h-.20)/2,z,w,h-.20,d);
  b.box(mat.terrace,x,h-.10,z,w,.20,d);
}
// The existing north approach to the rear of the hall.
function ramp(b,face,r,w,h,len){
  b.face(face,r,()=>{
    b.piece(rampGeometry,mat.path,0,0,0,w,h,len);
    for(const s of [-1,1]){
      b.piece(rampGeometry,mat.stone,s*(w/2+.19),0,0,.38,h,len);
      b.stick(mat.cap,[s*(w/2+.19),h+.12,0],[s*(w/2+.19),.12,len],.29,true);
    }
  });
}
const rampGeometry=(()=>{
  const p=[[-.5,0,0],[.5,0,0],[-.5,1,0],[.5,1,0],[-.5,0,1],[.5,0,1]],v=[],uv=[];
  for(const [idx,plane] of [[[2,4,3,3,4,5],'top'],[[0,4,2,1,3,5],'side'],[[0,2,1,1,2,3],'back']]){
    for(const n of idx){const [x,y,z]=p[n];v.push(x,y,z);
      if(plane==='top')uv.push((x+.5)*1.5,z*3.6);
      else if(plane==='side')uv.push(z*2.4,y*1.1);
      else uv.push(x,y);
    }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();g.name='踏道侧石';return g;
})();
// Local +Z points downhill. The upper tread meets the platform edge.
function hallSteps(parent,name,x,z,yaw,bottom,top,{width,count,going,landing=0},curbs=false){
  const b=new Builder(parent,name,x,z,yaw),rise=(top-bottom)/count;
  const cap=.075,lip=.018;
  if(landing)b.box(mat.terrace,0,top-cap/2,landing/2,width,cap,landing);
  for(let i=0;i<count;i++){
    const level=top-i*rise,depth=landing+(i+.5)*going;
    // Lay the stair on receding masonry courses, visible at the open sides.
    const bed=landing+i*going;
    if(bed>0){
      const bedTop=level-(i===0?cap:0),bedBottom=level-rise;
      b.box(mat.facing,0,(bedTop+bedBottom)/2,bed/2,width-.012,bedTop-bedBottom,bed);
    }
    b.box(mat.dressed,0,level-(rise+cap)/2,depth,width,rise-cap,going);
    // Stagger the joints from one course to the next. The stone nose casts a
    // narrow shadow on the riser, including in a front-on view.
    const blocks=Math.ceil(width/1.25),pitch=width/blocks;
    let left=-width/2;
    for(let j=0;left<width/2-.001;j++){
      const right=Math.min(width/2,-width/2+(j+1-(i%2)*.5)*pitch);
      b.box(mat.cap,(left+right)/2,level-cap/2,depth+lip/2,right-left-.006,cap,going+lip);
      left=right;
    }
  }
  if(curbs)for(const side of [-1,1]){
    const edge=side*(width/2+.135),run=count*going;
    b.piece(rampGeometry,mat.dressed,edge,bottom,0,.27,top-bottom,run);
    b.stick(mat.cap,[edge,top+.085,0],[edge,bottom+.085,run],.19,true);
  }
  b.finish();
}
// Both sloping and horizontal rail sections use the same post height and
// piercing pattern. Endpoints coincide at the returns on the landing.
function stoneRail(b,a,end,n,{first=true,last=true}={}){
  const from=new T.Vector3(...a),to=new T.Vector3(...end);
  const p=(t,h)=>from.clone().lerp(to,t).add(new T.Vector3(0,h,0)).toArray();
  const bar=(t,u,lo,hi,diameter)=>b.stick(mat.dressed,p(t,lo),p(u,hi),diameter,true);
  for(const [y,size] of [[.14,.14],[.54,.11],[1.03,.135]])bar(0,1,y,y,size);
  for(let j=0;j<=n;j++){
    const t=j/n,[x,y,z]=p(t,0);
    if((j!==0||first)&&(j!==n||last)){
      b.box(mat.dressed,x,y+.55,z,.20,1.16,.20);
      b.box(mat.cap,x,y+.12,z,.29,.24,.29);
      b.box(mat.dressed,x,y+1.13,z,.24,.10,.24);
      b.ball(mat.dressed,x,y+1.255,z,.205,.235,.205);
    }
    if(j===n)continue;
    for(const [s,e,lo,hi] of [[.16,.16,.17,.40],[.16,.39,.40,.40],[.39,.39,.40,.53],
      [.61,.61,.53,.30],[.61,.84,.30,.30],[.84,.84,.30,.15],[.5,.5,.55,1.02]]){
      bar((j+s)/n,(j+e)/n,lo,hi,.073);
    }
  }
}
function pagodaBase(b){
  const w=site.terrace,h=site.terraceHeight,r=w/2,railR=r-.26;
  const core=new Builder(b.root,'青石台基主体');
  const bedTop=h-.23;
  core.box(mat.stone,0,bedTop/2,0,w-.58,bedTop,w-.58);
  for(const [width,y,thick] of [[w,.08,.16],[w-.14,.225,.13],[w-.38,.35,.12],
    [w-.33,h-.28,.18],[w-.13,h-.15,.12],[w,h-.055,.11]]){
    core.box(width===w&&y>h/2?mat.terrace:mat.cap,0,y,0,width,thick,width);
  }
  const curbWidth=.38,opening=(site.stairWidth-curbWidth)/2,treadWidth=site.stairWidth-2*curbWidth;
  for(let f=0;f<4;f++)core.face(f,r-.29,()=>{
    core.box(mat.facing,0,h-.405,.036,w-.58,.19,.15);
    core.box(mat.facing,0,.435,.036,w-.58,.18,.15);
    for(const s of [-1,1]){
      const bays=6,spacing=(railR-opening)/bays;
      for(let i=0;i<bays;i++){
        const x=s*(opening+(i+.5)*spacing);
        core.box(mat.inset,x,h*.514,.024,spacing-.26,h-.79,.048);
        core.box(mat.facing,s*(opening+i*spacing),h*.515,.061,.29,h-.72,.14);
      }
      core.box(mat.facing,s*(railR-.13),h*.515,.061,.30,h-.72,.14);
    }
  });
  core.finish();
  const count=site.stairCount,run=site.stairRun,depth=run/count;
  for(let f=0;f<4;f++){
    const stair=new Builder(b.root,'塔基踏道 '+['南','东','北','西'][f],0,0,f*Math.PI/2);
    for(let step=0;step<count;step++){
      const rise=h*(count-step)/count,z=r+(step+.5)*depth;
      stair.box(mat.dressed,0,(rise-.05)/2,z,treadWidth,rise-.05,depth);
      // Small projecting nosing separates the tread from the upright riser.
      stair.box(mat.cap,0,rise-.025,z+.014,treadWidth+.015,.05,depth+.028);
    }
    for(const s of [-1,1]){
      const x=s*opening;
      stair.piece(rampGeometry,mat.dressed,x,0,r,curbWidth,h,run);
      stair.stick(mat.cap,[x,h+.044,r-.02],[x,.044,r+run+.02],.21,true);
      stoneRail(stair,[x,h,railR],[x,h,r],1,{first:false,last:false});
      stoneRail(stair,[x,h,r],[x,0,r+run],3,{first:false});
      stoneRail(stair,[x,h,railR],[s*railR,h,railR],7,{last:s>0});
    }
    stair.finish();
  }
}
function lathe(profile){
  return new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),40);
}
export function pagoda(scene) {
  const b=new Builder(scene,'九级浮图',0,site.towerZ);
  pagodaBase(b);
  let floor=site.terraceHeight;
  for(let level=0;level<9;level++) {
    const {span,column,assembly}=stages[level],r=span/2,top=floor+column;
    const next=top+assembly, eave=top+(level===8?2.95:2.22), over=level===0?3.15:2.8;
    const reach=over-.56,seat=eave-.58,scale=level===8?1.16:1.06;
    // On the ninth roof the four pitches terminate at the square foot shown
    // in the finial reconstruction plate. Take its level on the original pitch.
    const upperR=level<8?stages[level+1].span/2-.36:(r+over)*.275;
    const roofRise=level<8?1.90:roofSurfaceY(eave,site.finialBase-eave,0,0,1-upperR/(r+over))-eave;
    const wallR=r-.64, panelH=column*.94;
    b.box(level===0?mat.redPlaster:mat.plaster,0,floor+panelH/2,0,wallR*2,panelH,wallR*2);
    b.box(mat.beam,0,top-.30,0,span+.55,.64,span+.55);
    const roofDepth=Math.min(1,(over+.95)/(r+over-upperR));
    const shadeTop=roofSurfaceY(eave,roofRise,0,0,roofDepth)-.25;
    b.box(mat.shade,0,(top-.55+shadeTop)/2,0,span-1.9,shadeTop-top+.55,span-1.9);
    const corner=level===0?4.5*site.chi:span*.04, pitch=(span-2*corner)/9;
    const axes=[-r,...Array.from({length:10},(_,i)=>-r+corner+i*pitch),r];
    for(let f=0;f<4;f++)b.face(f,r,()=>{
      for(let i=0;i<axes.length-1;i++){
        const x=axes[i], dia=(level===0?.73:.59)*(1-.018*level);
        b.col(mat.timber,x,floor,0,dia,column);
        b.col(mat.cap,x,floor,0,dia*1.30,.18);
        const nearCorner=i<=1||i===axes.length-2;
        b.projectingArms(x,top-.03,0,reach,seat,3,scale,true,i===0?-1:null,nearCorner?corner:Infinity);
      }
      b.projectingArms(r,top-.03,0,reach,seat,3,scale,false,1,corner);
      b.box(mat.beam,0,top+.36*scale,0,span+.38,.23*scale,.35*scale);
      b.box(mat.rail,0,top-.98,0,span,.28,.29);
      b.box(mat.end,0,top-.78,0,span,.095,.34);
      const head=floor+column*.76,leafHeight=span*.14;
      const forkFoot=top+.475*scale,forkHeight=.70*scale;
      const through=f%2===0;
      b.box(mat.wall,0,forkFoot+forkHeight/2,-.51,span-1.02+(through?.075:-.075),forkHeight,.075);
      b.box(mat.beam,0,forkFoot+forkHeight+.2455+.09,-.04,span-.08+(through?.42:-.42),.18,.42);
      for(let i=0;i<9;i++){
        const x=-r+corner+(i+.5)*pitch, door=i===1||i===4||i===7;
        if(door)towerDoor(b,x,floor,pitch*.86,leafHeight,head);
        else{
          const sill=level===0?floor+.08+leafHeight+.20:floor+column*.34;
          pane(b,x,sill,-.59,pitch*.82,head-sill,false);
        }
        b.forkBracket(x,forkFoot,-.04,pitch*.75,forkHeight);
        b.box(mat.band,x,top-.37,.32,pitch,.20,.045);
      }
      if(level>0){
        rail(b,0,floor,1.55,span+3.1,true);
        for(const [i,x] of axes.entries()){
          const nearCorner=i<=1||i>=axes.length-2;
          b.projectingArms(x,floor-1.95,0,1.30,floor-.79,1,.88,x!==r,Math.abs(x)===r?Math.sign(x):null,nearCorner?corner:Infinity);
        }
        b.box(mat.beam,0,floor-.64,1.30,span+2.6,.30,.33);
      }
      // Eave purlin and exposed rafter tails.
      b.box(mat.beam,0,eave-.38,reach,span+2*reach,.40,.35);
      const count=Math.floor((span+2*over)/.38);
      for(let i=0;i<count;i++){
        const x=(i+.5-count/2)*(span+2*over)/count;
        const radius=r+over,upturn=.25*Math.pow(Math.abs(x/radius),5);
        const reach=Math.min(over-.2,radius-Math.abs(x)),slope=.23;
        // The diagonal hip cuts the outer rafters progressively shorter.
        b.stick(mat.timber,[x,eave-.24+upturn+.07*slope,over-.07],[x,eave-.24+upturn+reach*slope,over-reach],.18);
      }
      b.stick(mat.beam,[-r,top+.60,0],[-r-over+.14,eave+.02,over-.14],.41,true);
    });
    for(const sx of [-1,1])for(const sz of [-1,1]){
      b.diagonalBracket(sx*r,top-.03,sz*r,Math.atan2(sx,sz),reach,seat,3,scale,corner);
      if(level>0)b.diagonalBracket(sx*r,floor-1.95,sz*r,Math.atan2(sx,sz),1.30,floor-.79,1,.88,corner);
    }
    if(level>0){b.box(mat.beam,0,floor-.24,0,span+3.46,.50,span+3.46);}
    if(level<8){
      b.roof(0,0,eave,span+2*over,span+2*over,upperR*2,upperR*2,roofRise,{lift:.29,bells:true});
      const crest=eave+roofRise,sill=crest+.13;
      b.box(mat.beam,0,(crest+next)/2,0,upperR*2,next-crest,upperR*2);
      b.box(mat.beam,0,(sill+crest)/2,0,upperR*2+.48,sill-crest,upperR*2+.48);
      for(let f=0;f<4;f++)b.face(f,upperR,()=>{
        const spacing=2*upperR/9, foot=eave+roofRise+.23;
        b.box(mat.wall,0,foot+.46,.025,upperR*2,.92,.055);
        for(let i=0;i<=9;i++){
          const x=(i/9-.5)*upperR*2;
          b.box(mat.timber,x,(next+sill)/2,.09,.29,next-sill,.29);
          if(i<9)b.forkBracket(x+spacing*.5,foot,.13,spacing*.74,.83);
        }
        b.box(mat.end,0,next-.82,.15,upperR*2,.15,.26);
      });
    }else {
      b.roof(0,0,eave,span+2*over,span+2*over,upperR*2,upperR*2,roofRise,{lift:.42,bells:true});
      finial(b,eave,r+over,upperR,eave+roofRise);
    }
    floor=next;
  }
  return b.finish();
}
// A cupped, rolled edge gives each upturned lotus petal a solid lip when
// viewed from the roof or against the sky. The diagrams supply the silhouette.
function lotusPetal(){
  const p=[],uv=[],idx=[],nu=16,nv=22,stride=(nu+1)*(nv+1);
  for(const side of [1,-1])for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
    const t=j/nv,u=i/nu*2-1;
    const half=.45*(1-t)+.54*Math.sin(t*Math.PI)**.84+.016;
    const y=1.86*t+.13*(1-u*u)*Math.sin(Math.PI*t);
    const z=.98+.39*t+1.20*t*t+.16*(1-u*u)*Math.sin(Math.PI*t)+side*(.018+.038*(1-t));
    const a=p.length/3;p.push(u*half,y,z);uv.push(i/nu,t);
    if(i<nu&&j<nv){
      if(side>0)idx.push(a,a+1,a+nu+1,a+1,a+nu+2,a+nu+1);
      else idx.push(a,a+nu+1,a+1,a+1,a+nu+1,a+nu+2);
    }
  }
  const rim=(a,b)=>idx.push(a,b,a+stride,b,b+stride,a+stride);
  for(let i=0;i<nu;i++){rim(i+1,i);rim(nv*(nu+1)+i,nv*(nu+1)+i+1);}
  for(let j=0;j<nv;j++){rim(j*(nu+1),(j+1)*(nu+1));rim((j+1)*(nu+1)+nu,j*(nu+1)+nu);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();g.name='刹座仰莲瓣';return g;
}
const petal=lotusPetal();
function finial(b,eave,r,crownRadius,crownY){
  const base=site.finialBase,h=site.summit-base;
  // The apron laps over both the last tile courses and the four hip caps.
  // Width and moulding proportions are estimated from the front-view plate.
  const footWidth=2*(crownRadius+.19),bed=crownY-base;
  const courses=[
    [bed-.31,.99],[bed+.12,1],[bed+.29,1],[bed+.33,.985],
    [bed+.36,.87],[bed+.42,.86],[bed+1.19,.86],[bed+1.26,.84],
    [bed+1.29,.68],[bed+1.44,.68],[bed+1.50,.64],
    [bed+1.69,.58],[0,.50],[.98,.47],[1.08,.48],
    [1.16,.54],[1.33,.54],[1.40,.52],
  ];
  const foot=squareProfile('塔刹方座',courses.map(([y,w])=>[y,w*footWidth,.009]));
  b.piece(foot,mat.finialFoot,0,base,0,1,1,1);
  b.piece(lathe([[1.70,1.37],[1.68,1.48],[1.46,1.56],[1.32,1.68],[1.27,1.83],
    [1.36,1.95],[1.57,2.06],[1.62,2.18],[1.59,2.25],[1.39,2.35],[.86,2.67],[.56,2.90],[0,2.90]]),mat.gilt,0,base,0,1,1,1);
  for(let j=0;j<8;j++){
    b.piece(petal,mat.gilt,0,base+2.13,0,1.30,1.15,1.30,j*Math.PI/4);
    b.piece(petal,mat.gilt,0,base+2.22,0,1.04,.83,1.04,(j+.5)*Math.PI/4);
  }
  b.ball(mat.gilt,0,base+3.79,0,2.16,2.26,2.16);
  b.piece(lathe([[.74,4.34],[.68,4.70],[.45,4.84],[.44,5.01],[.69,5.09],[.62,5.28],
    [.28,5.46],[.21,13.95],[.18,14.37],[.095,h-2.22]]),mat.gilt,0,base,0,1,1,1);
  const dish=lathe([[.17,0],[.57,.03],[.92,.19],[1,.29],[.98,.34],[.72,.24],[.17,.18]]);
  const counts=[10,10,8,8,8,6,6,6,4,4,4];
  for(let i=0;i<11;i++){
    const rad=1.66-i*.081,py=base+5.66+i*.80;
    b.piece(dish,mat.gilt,0,py,0,rad,.91,rad);
    for(let j=0;j<counts[i];j++){
      const a=(j+.25+(i%2)*.5)*Math.PI*2/counts[i];
      windBell(b,.98*rad*Math.cos(a),py+.27,.98*rad*Math.sin(a),.52-.014*i,a);
    }
  }
  // The supplied finial plate shows a collared foot and one tapering bud.
  b.piece(lathe([[.18,0],[.49,.12],[.53,.22],[.50,.30],[.29,.38],[.31,.48],
    [.55,.60],[.66,.83],[.68,1.11],[.63,1.43],[.54,1.75],[.40,2.06],
    [.26,2.34],[.14,2.59],[.07,2.85],[0,3.13]]),mat.gilt,0,site.summit-3.13,0,1,1,1);
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const curve=t=>[sx*r*t,(site.summit-2.18)*(1-t)+(eave+.44)*t-2.1*Math.sin(Math.PI*t),sz*r*t];
    for(let j=0;j<12;j++)b.stick(mat.iron,curve(j/12),curve((j+1)/12),.095);
    for(const t of [.21,.375,.54,.705,.87]){const [x,y,z]=curve(t);windBell(b,x,y,z,.82,Math.atan2(sx,sz));}
  }
}

const upperRailOffset=1.12;
function storey(b,w,d,y,h,bays,kind,{centralRow=0,outerFace=null,bracketScale=1.01,bayWidths,access}={}){
  const widths=bayWidths??Array(bays).fill(w/bays),axes=[-w/2];
  for(const width of widths)axes.push(axes.at(-1)+width);
  const gate=kind==='gate', upper=kind==='upper';
  b.box(mat.beam,0,y+h+.16,0,w+.16,.36,d+.15);
  b.box(mat.shade,0,y+h+.92,0,w-1.0,1.7,d-1.0);
  if(access){
    cornerRoom(b,w,d,y,h,access.doorFace);
  }else if(!gate){
    b.box(mat.wall,0,y+h*.47,0,w-1.35,h*.94,d-1.5);
  }
  for(const f of [0,2])b.face(f,d/2,()=>{
    for(let i=0;i<=bays;i++){
      const x=axes[i];b.col(mat.timber,x,y,0,.65,h);b.col(mat.cap,x,y,0,.91,.22);
      b.bracket(x,y+h,0,bracketScale,true,i===0||i===bays?Math.sign(x):0);
      if(i===bays)continue;
      const pitch=widths[i],cell=x+pitch/2;
      if(gate){
        if(![1,3,5].includes(i)){
          b.box(f===outerFace?mat.precinctRed:mat.wall,cell,y+h*.47,-.42,pitch-.44,h*.94,.64);
          b.box(mat.timber,cell,y+.55,-.03,pitch-.4,.24,.22);
        }
      }else if(f!==access?.doorFace||i!==1)pane(b,cell,y+.12,-.69,pitch*.68,h*.82,i%2===1,false);
    }
    b.box(mat.beam,0,y+h-.13,0,w+.67,.58,.56);
    for(let i=0;i<bays;i++)b.box(mat.band,axes[i]+widths[i]/2,y+h-.12,.30,widths[i]-.18,.33,.065);
    b.box(mat.end,0,y+h-.52,0,w+.54,.11,.48);
    if(upper)rail(b,0,y,upperRailOffset,w+2*upperRailOffset);
  });
  for(const f of [1,3])b.face(f,w/2,()=>{
    const sideAxis=f===1?-centralRow:centralRow;
    b.col(mat.timber,sideAxis,y,0,.68,h);b.bracket(sideAxis,y+h,0,bracketScale);
    for(const end of [-1,1])b.bracket(end*d/2,y+h,0,bracketScale,false,end);
    if(gate)b.box(mat.wall,0,y+h*.48,-.4,d-.59,h*.96,.68);
    b.box(mat.beam,0,y+h-.13,0,d+.54,.58,.56);
    if(upper){
      const end=d/2+upperRailOffset;
      if(f===access?.stairFace){
        for(const [lo,hi] of [[-end,access.offset-access.half],[access.offset+access.half,end]])
          rail(b,(lo+hi)/2,y,upperRailOffset,hi-lo,false,false);
      }else rail(b,0,y,upperRailOffset,2*end,false,false);
    }
  });
  const reach=.84*bracketScale,seat=y+h+1.55*bracketScale;
  for(let f=0;f<4;f++){
    const side=f%2,axis=(side?w:d)/2,span=side?d:w;
    b.face(f,axis,()=>{
      b.box(mat.beam,0,y+h+1.026*bracketScale,0,span+.25,.15*bracketScale,.22*bracketScale);
      b.box(mat.beam,0,seat+.065,reach,span+2*reach+(side?-.18:.18),.13,.18);
    });
  }
  for(const sx of [-1,1])for(const sz of [-1,1]){
    b.diagonalBracket(sx*w/2,y+h,sz*d/2,Math.atan2(sx,sz),reach,seat,1,bracketScale);
  }
  if(gate){
    for(let i=1;i<bays;i++)b.col(mat.timber,axes[i],y,centralRow,.65,h);
    b.box(mat.beam,0,y+h-.10,centralRow,w+.45,.48,.58);
    for(const i of [0,2,4,6])b.box(mat.wall,axes[i]+widths[i]/2,y+h*.47,0,widths[i]-.6,h*.94,d-.8);
    for(const i of [1,3,5])for(const side of [-1,1]){
      const pitch=widths[i],x=axes[i]+pitch/2+side*(pitch/2-.17);
      b.box(mat.lacquer,x,y+h*.43,-d*.14,.22,h*.86,pitch*.46);
      for(const f of [.24,.74])b.box(mat.bronze,x-side*.13,y+h*f,-d*.14,.07,.11,pitch*.41);
    }
  }
}
function gate(scene,name,x,z,yaw,levels){
  const b=new Builder(scene,name,x,z,yaw);
  const south=levels===3;
  let w=south?southGate.bays.reduce((a,b)=>a+b,0):westGate.bays*westGate.bay;
  let d=south?2*southGate.depthBay:westGate.innerDepth+westGate.outerDepth,y=south?southGate.floor:.18;
  if(south){
    const base=new Builder(b.root,'南门台基'),cap=.12;
    base.box(mat.stone,0,(y-cap)/2,0,southGate.baseW,y-cap,southGate.baseD);
    base.box(mat.terrace,0,y-cap/2,0,southGate.baseW,cap,southGate.baseD);base.finish();
    for(const lane of [-1,0,1])hallSteps(b.root,'南门内侧踏步',lane*2*southGate.bays[1],-southGate.baseD/2,Math.PI,
      -.025,y,{width:5.6,count:8,going:.36});
  }else b.box(mat.path,0,.08,0,w+2,.20,d+2);
  for(let l=0;l<levels;l++){
    const h=l===0?(levels===3?7.2:5.3):4.8;
    if(l)b.box(mat.beam,0,y-.24,0,w+2.65,.48,d+2.65);
    const middle=l===0&&levels===2?(westGate.outerDepth-westGate.innerDepth)/2:0;
    // The two side gates have local +Z facing into the precinct.
    storey(b,w,d,y,h,7,l===0?'gate':'upper',{centralRow:middle,outerFace:south?0:2,bayWidths:l===0&&south?southGate.bays:undefined});
    const edge=y+h+1.42, last=l===levels-1;
    b.roof(0,0,edge,w+5.6,d+5.6,last?w-d:w-3.1,last?0:d-2.2,last?d*.43:2.0,{lift:.38,ends:last,tileFaces:true});
    if(!last)b.box(mat.beam,0,edge+2.40,0,w-3.1,.80,d-2.2);
    y=edge+2.8; w-=3.2;d-=2.25;
  }
  return b.finish();
}
function hallRoof(parent,name,w,d,topW,topD,eave,rise,colW,colD,postTop){
  const b=new Builder(parent,name),lift=.34;
  for(let f=0;f<4;f++){
    const side=f%2,half=(side?d:w)/2,r=(side?w:d)/2;
    const run=r-(side?topW:topD)/2,taper=half-(side?topD:topW)/2;
    const over=r-(side?colW:colD)/2,bearing=over-.84;
    b.face(f,r,()=>{
      const yAt=(x,inset)=>{
        const t=inset/run;
        return roofSurfaceY(eave,rise,lift,Math.min(1,Math.abs(x)/Math.max(.001,half-taper*t)),t);
      };
      const rows=[.90,bearing],last=run-.10;
      const innerSpans=Math.ceil((last-bearing)/2.0);
      for(let j=1;j<=innerSpans;j++)rows.push(bearing+(last-bearing)*j/innerSpans);
      // Each straight rafter spans adjacent purlins. Hip jack rafters end at
      // the diagonal hip timber, including those cut short before the first row.
      const frameRun=(x,start,stop,drop,diameter,square)=>{
        const knots=[start,...rows.filter(s=>s>start+.01&&s<stop-.01),stop];
        for(let k=1;k<knots.length;k++){
          const a=knots[k-1],c=knots[k];
          b.stick(square?mat.beam:mat.timber,[x,yAt(x,a)-drop,-a],[x,yAt(x,c)-drop,-c],diameter,square);
        }
      };
      const count=Math.ceil(2*half/.38);
      for(let j=0;j<count;j++){
        const x=((j+.5)/count-.5)*2*half,inner=Math.min(last,(half-Math.abs(x)-.08)*run/taper);
        if(inner<=.12)continue;
        frameRun(x,.10,inner,.275,.17,false);
      }
      for(const inset of rows){
        const width=2*(half-taper*inset/run);
        for(let j=0;j<8;j++){
          const a=(j/8-.5)*width,c=((j+1)/8-.5)*width;
          b.stick(mat.beam,[a,yAt(a,inset)-.515,-inset],[c,yAt(c,inset)-.515,-inset],.32,true);
        }
      }
      const bays=side?4:9,span=side?colD:colW;
      for(let j=0;j<=bays;j++){
        const x=(j/bays-.5)*span,inner=Math.min(last,(half-Math.abs(x)-.12)*run/taper);
        const base=postTop+1.55+.26,seat=yAt(x,bearing)-.95;
        if(seat>base)b.box(mat.beam,x,(base+seat)/2,-bearing,.34,seat-base,.34);
        if(inner>bearing)frameRun(x,bearing,inner,.81,.32,true);
        b.stick(mat.beam,[x,postTop+1.60,-bearing],[x,yAt(x,.90)-.79,-.90],.32,true);
      }
      const hip=[.10,...rows];
      for(let j=1;j<hip.length;j++){
        const point=s=>{const x=-half+taper*s/run;return [x,yAt(x,s)-.57,-s];};
        b.stick(mat.beam,point(hip[j-1]),point(hip[j]),.35,true);
      }
    });
  }
  if(!topD){
    b.box(mat.beam,0,eave+rise-.63,0,topW+.22,.44,.40);
    // Short posts carry the ridge down to tie beams on the inner column lines.
    for(let i=0;i<=9;i++){
      const x=(i/9-.5)*colW;
      b.box(mat.beam,x,postTop+.12,0,.40,.40,colD+.42);
      if(Math.abs(x)>topW/2)continue;
      const bottom=postTop+.32,top=eave+rise-.85;
      b.box(mat.beam,x,(bottom+top)/2,0,.35,top-bottom,.35);
    }
  }
  b.roof(0,0,eave,w,d,topW,topD,rise,{lift,ends:topD===0,tileFaces:true});
  return b.finish();
}
// A low wooden handrail, with post feet seated on the individual stone treads.
function hallRailRun(b,from,to,first,last,footAt){
  const start=new T.Vector3(...from),end=new T.Vector3(...to);
  const at=(t,h)=>{const p=start.clone().lerp(end,t);p.y+=h;return p.toArray();};
  const length=start.distanceTo(end),bays=Math.ceil(length/1.85);
  for(const [height,thick] of [[.94,.112],[.50,.077],[.21,.083]]){
    b.stick(mat.rail,at(0,height),at(1,height),thick,true);
  }
  for(let j=0;j<=bays;j++){
    const t=j/bays,[x,y,z]=at(t,0);
    if((j>0||first)&&(j<bays||last)){
      const foot=footAt?footAt(t):y,top=y+1.03;
      b.railPost(mat.rail,x,foot,z,.15,top-foot+.045);
      b.box(mat.beam,x,foot+.05,z,.19,.10,.19);
    }
    if(j<bays&&length>1){
      for(const offset of [.25,.5,.75]){
        const [px,py,pz]=at((j+offset)/bays,.35);
        b.box(mat.rail,px,py,pz,.058,.30,.058);
      }
    }
  }
}
function hallBalustrade(parent){
  const {baseW,baseD,floor,frontSteps,sideSteps,cloisterFloor,sideEntryZ}=hallPlan;
  const railSet=new Builder(parent,'佛殿台缘木栏'),inset=.18;
  for(let face=0;face<4;face++){
    const side=face%2,reach=(side?baseW:baseD)/2,half=(side?baseD:baseW)/2-inset;
    const openings=side?[face===1?-sideEntryZ:sideEntryZ]:face===0?[-frontSteps.offset,frontSteps.offset]:[0];
    const halfGap=side?sideSteps.width/2-.13:face===0?frontSteps.width/2+.135:6.19;
    railSet.face(face,reach-inset,()=>{
      let left=-half;
      for(const centre of openings){
        hallRailRun(railSet,[left,floor,0],[centre-halfGap,floor,0],left!==-half,true);
        left=centre+halfGap;
      }
      hallRailRun(railSet,[left,floor,0],[half,floor,0],true,true);
      const landing=inset+(side?sideSteps.landing:0),bottom=side?cloisterFloor:0;
      const steps=side?sideSteps:frontSteps,run=face===2?6.7:steps.count*steps.going;
      for(const centre of openings)for(const x of [centre-halfGap,centre+halfGap]){
        hallRailRun(railSet,[x,floor,0],[x,floor,landing],false,false);
        const feet=t=>side?floor-(floor-bottom)*Math.floor(t*steps.count)/steps.count:
          floor+(bottom-floor)*t+.085;
        hallRailRun(railSet,[x,floor,landing],[x,bottom,landing+run],false,true,feet);
      }
    });
  }
  railSet.finish();
}
function hall(scene){
  const {baseW,baseD,frameW,frameD,innerW,innerD,roofW,roofD,upperRoofW,upperRoofD}=hallPlan;
  const b=new Builder(scene,'佛殿',0,site.hallZ),floor=hallPlan.floor,outerTop=8.22,innerTop=13.93;
  const base=new Builder(b.root,'佛殿台基');
  slab(base,0,0,baseW,baseD,floor);base.finish();
  ramp(b,2,baseD/2,12,floor,6.7);
  for(const side of [-1,1]){
    const dir=side<0?'西':'东';
    hallSteps(b.root,'佛殿南阶'+dir,side*hallPlan.frontSteps.offset,baseD/2,0,0,floor,hallPlan.frontSteps,true);
    hallSteps(b.root,'佛殿侧廊阶'+dir,side*baseW/2,hallPlan.sideEntryZ,side*Math.PI/2,
      hallPlan.cloisterFloor,floor,hallPlan.sideSteps);
  }
  hallBalustrade(b.root);
  const posts=new Builder(b.root,'佛殿外檐柱列'),core=new Builder(b.root,'佛殿内槽');
  core.box(mat.wall,0,(floor+innerTop)/2,0,innerW,innerTop-floor,innerD);
  core.box(mat.shade,0,innerTop+1.35,0,innerW-.26,2.70,innerD-.26);
  for(let f=0;f<4;f++){
    const side=f%2,bays=side?4:9,span=side?frameD:frameW,inner=side?innerD:innerW;
    const r=(side?frameW:frameD)/2,wall=(side?innerW:innerD)/2;
    posts.face(f,r,()=>{
      for(let i=0;i<=bays;i++){
        const x=(i/bays-.5)*span;
        if(!side||(i>0&&i<bays)){
          posts.col(mat.cap,x,floor,0,1.00,.23);
          posts.col(mat.timber,x,floor+.23,0,.73,outerTop-floor-.23);
        }
        const corner=i===0||i===bays?Math.sign(x):0;
        posts.bracket(x,outerTop,0,1,!side||!corner,corner);
        const end=corner&&side?-.165:.20,start=wall-r-.20;
        posts.box(mat.beam,x,outerTop+.231,(start+end)/2,.33,.338,end-start);
      }
      posts.box(mat.beam,0,outerTop-.17,0,span+(side?-.48:.58),.40,.48);
      posts.box(mat.beam,0,outerTop+1.046,0,span+(side?-.26:.45),.19,.26);
      posts.box(mat.timber,0,outerTop+1.68,.84,span+1.68+(side?-.32:.32),.26,.32);
    });
    core.face(f,wall,()=>{
      const pitch=inner/bays;
      for(let i=0;i<=bays;i++){
        const x=(i/bays-.5)*inner;
        if(!side||(i>0&&i<bays))core.col(mat.timber,x,floor,0,.64,innerTop-floor);
        const corner=i===0||i===bays?Math.sign(x):0;
        core.bracket(x,innerTop,0,1,!side||!corner,corner);
        if(i===bays)continue;
        const mid=x+pitch/2,door=!side&&[2,4,6].includes(i);
        pane(core,mid,floor+(door?.09:1.15),.025,pitch*.82,door?5.60:4.54,door);
        if(i%2===1||(!side&&i===4))pane(core,mid,12.41,.04,pitch*.57,1.32,false);
      }
      core.box(mat.beam,0,outerTop-.13,.04,inner+(side?-.32:.48),.50,.40);
      core.box(mat.beam,0,innerTop-.06,.05,inner+(side?-.30:.50),.35,.40);
      core.box(mat.beam,0,innerTop+1.046,0,inner+(side?-.26:.45),.19,.26);
      core.box(mat.timber,0,innerTop+1.68,.84,inner+1.68+(side?-.32:.32),.26,.32);
    });
  }
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const yaw=Math.atan2(sx,sz);
    posts.diagonalBracket(sx*frameW/2,outerTop,sz*frameD/2,yaw,.84,outerTop+1.55,1,1);
    core.diagonalBracket(sx*innerW/2,innerTop,sz*innerD/2,yaw,.84,innerTop+1.55,1,1);
  }
  // The skirt roof terminates at a continuous sill outside the upper posts.
  // Its inside edge and the sill share a boundary. Columns stay behind it.
  const sillW=innerW+.80,sillD=innerD+.80;
  core.box(mat.fascia,0,12.30,0,sillW,.22,sillD);
  posts.finish();core.finish();
  hallRoof(b.root,'佛殿下檐',roofW,roofD,sillW,sillD,9.45,2.86,frameW,frameD,outerTop);
  hallRoof(b.root,'佛殿上檐',upperRoofW,upperRoofD,upperRoofW-upperRoofD,0,15.26,6.85,innerW,innerD,innerTop);
  return b.finish();
}
// Local X is the ridge direction. Keep passages in the northern and southern cloister wings.
function wing(b,x,z,length,depth,across,open,hallEnd=0,trimStart=0,trimEnd=0,abutEnd=0){
  // Roof surfaces are stored in builder coordinates. Rotate a separate module at its root.
  const a=new Builder(b.root,open?'回廊':'僧房',x,z,across?Math.PI/2:0);
  const h=open?3.1:3.58, count=Math.max(2,Math.round(length/3.7));
  const floor=hallPlan.cloisterFloor;
  a.box(mat.stone,0,floor/2,0,length+.3,floor,depth+.4);
  if(!open)a.box(mat.wall,0,h*.52+.32,0,length-.2,h,depth-1.15);
  for(const f of [0,2])a.face(f,depth/2-.24,()=>{
    for(let i=0;i<=count;i++){
      const p=(i/count-.5)*length,end=f===0?hallEnd:-hallEnd;
      const onLanding=(end<0&&i===0)||(end>0&&i===count);
      const foot=onLanding?hallPlan.floor:.36;
      a.col(mat.timber,p,foot,0,.30,h+.36-foot);a.box(mat.beam,p,h+.40,0,.78,.32,.69);
      if(!open&&i<count)pane(a,p+length/count/2,.43,-.31,length/count*.53,2.48,i%3===1);
    }
    a.box(mat.beam,0,h+.35,0,length+.5,.39,.32);
  });
  const roofW=length+1.8-trimStart-trimEnd;
  a.roof((trimStart-trimEnd)/2,0,h+.82,roofW,depth+1.8,Math.max(roofW-depth-1.8,.1),0,depth*.34,{lift:.14,abutEnd});
  a.finish();
}
// The slight arris on each board catches light at the seam; the boards meet
// along their full-height edges behind it.
const doorPlank=(()=>{
  const shape=new T.Shape([[-.48,-.5],[.48,-.5],[.5,-.43],[.5,.43],[.48,.5],[-.48,.5],[-.5,.43],[-.5,-.43]]
    .map(([x,y])=>new T.Vector2(x,y)));
  const g=new T.ExtrudeGeometry(shape,{depth:1,bevelEnabled:false});
  g.rotateX(-Math.PI/2);g.name='门扇拼板';return g;
})();
function courtDoor(parent,z,{width,threshold,head,jamb,angle,lattice=false}){
  const b=new Builder(parent,'院门门框',0,z),half=width/2;
  const sillDepth=.31,heel=.065,pivotZ=-.18,leafThickness=width*.027+.005;
  b.box(mat.dressed,0,threshold/2,0,width,threshold,sillDepth);
  b.box(mat.beam,0,head+jamb/2,-.09,lattice?6.24:width+2*jamb,jamb,.52);
  for(const sign of [-1,1]){
    const axis=sign*(half-heel),post=sign*(half+jamb/2);
    b.box(mat.cap,post,.105,pivotZ,jamb+.37,.21,.54);
    b.box(mat.timber,post,(head+.21)/2,0,jamb,head-.21,.30);
    // The pin is carried by the projecting socket stone below and a timber
    // socket under the head. Its axis stays fixed when the panel turns.
    const leaf=new Builder(b.root,sign<0?'左门扇':'右门扇',axis,pivotZ,-sign*angle*Math.PI/180);
    const bottom=.225,top=head-.025,height=top-bottom,length=half-.007;
    const panelTop=lattice?bottom+.46*height:top;
    const boards=Math.ceil(length/.255),pitch=length/boards;
    leaf.col(mat.beam,0,.205,0,.094,head-.205+.035);
    for(let i=0;i<boards;i++)
      leaf.piece(doorPlank,mat.lacquer,-sign*((i+.5)*pitch-heel),bottom,0,pitch,panelTop-bottom,leafThickness);
    if(lattice){
      const rail=.145,stile=.14,clear=top-panelTop-2*rail;
      for(const y of [panelTop+rail/2,top-rail/2])
        leaf.box(mat.timber,-sign*(length/2-heel),y,0,length,rail,leafThickness+.035);
      for(const x of [stile/2,length-stile/2])
        leaf.box(mat.timber,-sign*(x-heel),panelTop+rail+clear/2,0,stile,clear,leafThickness+.027);
      for(let i=1;i<=10;i++)
        leaf.box(mat.timber,-sign*(stile+(length-2*stile)*i/11-heel),panelTop+rail+clear/2,0,.064,clear,.063);
    }
    for(const fraction of [.16,.50,.84]){
      const y=bottom+(panelTop-bottom)*fraction;
      leaf.box(mat.beam,-sign*(length/2-heel),y,-leafThickness/2-.032,length-.035,.105,.064);
      for(const part of [.11,.89])leaf.ball(mat.dark,-sign*(length*part-heel),y,leafThickness/2,.039,.039,.023);
    }
    const latchX=-sign*(length-heel-.17),latchY=bottom+(panelTop-bottom)*.55;
    leaf.ball(mat.bronze,latchX,latchY,leafThickness/2+.012,.086,.11,.035);
    leaf.piece(handle,mat.bronze,latchX,latchY-.048,leafThickness/2+.04,.84,.84,.84);
    leaf.finish();
  }
  return b.finish();
}
function monasticCourt(parent,side,index){
  const [north,south]=monasticCourts[index],length=south-north;
  const breadth=32,northern=index===0;
  const yaw=northern?0:-side*Math.PI/2;
  const b=new Builder(parent,(side>0?'东':'西')+'僧院 '+(index+1),side*88,(north+south)/2,yaw);
  const w=northern?breadth:length,d=northern?length:breadth;
  const rear=-d/2+3.5,front=d/2-1.3;
  wing(b,0,rear,w-2.2,4.8,false,false);
  const from=rear+3.0,to=front-1.25;
  for(const sign of [-1,1]){
    wing(b,sign*(w/2-3.60),(from+to)/2,to-from,4.8,true,false);
    const inside=1.52,edge=w/2-1.15,span=edge-inside,x=sign*(inside+span/2);
    b.box(mat.stone,x,.19,front,span,.38,.78);
    b.box(mat.plaster,x,1.48,front,span,2.22,.56);
    const joint=inside+.18,capEnd=edge+.06,capW=capEnd-joint;
    b.roof(sign*(joint+capEnd)/2,front,2.62,capW,1.03,capW,0,.30,{lift:0,ridge:false,ridgeScale:.43,edgeDepth:.10});
    b.box(mat.plaster,sign*(inside+joint)/2,2.855,front,joint-inside,.53,.55);
    for(const offset of [-.60,.60]){
      b.col(mat.cap,sign*inside,0,front+offset,.42,.17);
      b.col(mat.timber,sign*inside,.17,front+offset,.27,2.55);
      b.dou(sign*inside,2.72,front+offset,.37,.20);
    }
    b.box(mat.beam,sign*inside,2.963,front,.23,.225,1.62);
  }
  courtDoor(b.root,front,{width:2.50,threshold:.13,head:2.69,jamb:.235,angle:76});
  for(const dz of [-.6,.6])b.box(mat.beam,0,2.93,front+dz,2.83,.22,.215);
  b.box(mat.timber,0,3.04,front,3.22,.23,.30);
  const hood=new Builder(b.root,'僧院门屋屋盖',0,front);
  hood.roof(0,0,3.07,4.15,2.35,2.08,0,.64,{lift:.065,ridge:'joined',ridgeScale:.53,edgeDepth:.13,tileFaces:true});
  hood.finish();
  b.finish();
}
function cloisterGate(parent,side,halfOpening){
  const a=new Builder(parent,side>0?'塔院东廊门':'塔院西廊门',side*52,site.towerZ,side*Math.PI/2);
  const row=2.65,width=2*(halfOpening+1.05),depth=2*(row+1.05);
  const eave=5.08,rise=1.65,lift=.12,innerPost=2.38,postTop=4.29;
  const roofHeight=(z,u)=>roofSurfaceY(eave,rise,lift,u,1-Math.abs(z)/(depth/2));
  const purlinDepth=.24,rafterRadius=.083,rafterDrop=.29;
  const bearing=z=>roofHeight(z,0)-rafterDrop-rafterRadius-purlinDepth;
  const tieTop=bearing(row),upperTie=bearing(row/2),tieDepth=.35;
  const clearWidth=4,head=3.66,jamb=.28;
  courtDoor(a.root,0,{width:clearWidth,threshold:.16,head,jamb,angle:81});
  // A partition in the middle of the depth leaves covered circulation on
  // both sides. Each raised cloister walk steps down to the central passage.
  for(const sign of [-1,1]){
    const inside=clearWidth/2+jamb,edge=innerPost-.37,abut=halfOpening-.15;
    const wingEdge=1.8,outer=row+.44;
    a.box(mat.stone,sign*(abut+edge)/2,.19,0,abut-edge,.38,2*wingEdge);
    for(const lane of [-1,1]){
      const end=halfOpening+.38;
      a.box(mat.stone,sign*(end+edge)/2,.19,lane*(wingEdge+outer)/2,end-edge,.38,outer-wingEdge);
      a.box(mat.dressed,sign*(edge-.16),.095,lane*1.35,.32,.19,1.78);
    }
    const wallEnd=halfOpening+.08,wallSpan=wallEnd-inside,mid=sign*(inside+wallEnd)/2;
    a.box(mat.facing,mid,.55,0,wallSpan,.34,.64);
    a.box(mat.wall,mid,(.72+postTop)/2,0,wallSpan,postTop-.72,.47);
    a.box(mat.beam,mid,postTop+.095,0,wallSpan,.19,.50);
    a.col(mat.timber,sign*halfOpening,.38,0,.30,postTop-.38);
  }
  // Open vertical slats between the head and the longitudinal tie.
  const transomTop=postTop+.19,slatBottom=head+jamb;
  a.box(mat.beam,0,transomTop-.08,0,clearWidth+2*jamb,.16,.29);
  for(let i=0;i<=18;i++)a.box(mat.timber,(i/18-.5)*(clearWidth+jamb),
    (slatBottom+transomTop-.16)/2,0,.058,transomTop-.16-slatBottom,.075);
  for(const x of [-halfOpening,-innerPost,innerPost,halfOpening]){
    for(const z of [-row,row]){
      a.col(mat.cap,x,.38,z,.64,.19);
      a.col(mat.timber,x,.57,z,.42,postTop-.57);
      a.dou(x,postTop,z,.58,(tieTop-tieDepth-postTop)/.66);
    }
    a.box(mat.beam,x,tieTop-tieDepth/2,0,.31,tieDepth,2*row+.60);
    for(const z of [-row/2,row/2]){
      const h=upperTie-.27-tieTop;
      a.box(mat.timber,x,tieTop+h/2,z,.23,h,.25);
    }
    a.box(mat.beam,x,upperTie-.135,0,.28,.27,row+.42);
    a.box(mat.timber,x,(upperTie+bearing(0))/2,0,.25,bearing(0)-upperTie,.25);
    if(Math.abs(x)===halfOpening){
      const panels=22,pitch=(2*row+.45)/panels;
      for(let i=0;i<panels;i++){
        const z=(i+.5-panels/2)*pitch;
        const zEdge=Math.abs(z)+pitch/2;
        const bottom=zEdge<2.5?roofSurfaceY(3.92,3.2*.34,.14,1,1-zEdge/2.5)-.11:tieTop-tieDepth;
        const top=roofHeight(Math.abs(z)+pitch/2,0)-.22;
        a.box(i%4===0?mat.beam:mat.fascia,x+Math.sign(x)*.2225,(top+bottom)/2,z,.135,top-bottom,pitch);
      }
    }
  }
  for(const z of [-row,row])a.box(mat.beam,0,postTop-.12,z,2*halfOpening+.40,.24,.26);
  for(const z of [-row,-row/2,0,row/2,row])
    a.box(mat.beam,0,bearing(z)+purlinDepth/2,z,width-.48,purlinDepth,.24);
  const pairs=28;
  for(let j=0;j<=pairs;j++){
    const u=(j/pairs-.5)*1.93,x=u*width/2;
    for(const sideZ of [-1,1]){
      const zs=[depth/2-.09,row,row/2,0];
      for(let k=1;k<zs.length;k++){
        const end=z=>[x,roofHeight(z,0)-rafterDrop,sideZ*z];
        a.stick(mat.timber,end(zs[k-1]),end(zs[k]),rafterRadius*2);
      }
    }
  }
  a.roof(0,0,eave,width,depth,width,0,rise,{lift,gable:true,ends:true,tileFaces:true});
  return a.finish();
}
function cornerRoom(b,w,d,floor,h,doorFace){
  const width=w-1.35,depth=d-1.5,thick=.23,height=h*.94,opening=1.82,head=2.30;
  const side=(width-opening)/2;
  b.face(doorFace,depth/2,()=>{
    for(const s of [-1,1]){
      b.box(mat.wall,s*(width-side)/2,floor+height/2,-thick/2,side,height,thick);
      b.box(mat.wall,s*(width-thick)/2,floor+height/2,-depth/2,thick,height,depth-2*thick);
    }
    b.box(mat.wall,0,floor+(head+height)/2,-thick/2,opening,height-head,thick);
    b.box(mat.wall,0,floor+height/2,-depth+thick/2,width,height,thick);
  });
  const frame=new T.Group();
  frame.position.set(0,floor,Math.cos(doorFace*Math.PI/2)*depth/2);
  frame.rotation.y=doorFace*Math.PI/2;b.root.add(frame);
  courtDoor(frame,0,{width:opening,threshold:.10,head,jamb:.15,angle:76});
}

// A conjectural courtyard stair. Local +Z runs downhill parallel to the enclosure.
function cornerStairs(parent,w,floor,access){
  const yaw=access.stairFace*Math.PI/2,deckEdge=w/2+upperRailOffset+.20;
  const b=new Builder(parent,'角楼登梯',Math.sin(yaw)*deckEdge,-Math.sin(yaw)*access.offset,yaw);
  const half=access.half,landing=1.4,risers=36,rise=floor/risers,going=.28,board=.10;
  const steps=risers-1,end=landing+steps*going,width=2*half+.13;
  for(let i=0;i<5;i++)b.box(mat.fascia,0,floor-board/2,(i+.5)*landing/5,width,board,landing/5);
  // Notch each carriage to the underside of every tread, including the low toe.
  const shape=new T.Shape();shape.moveTo(landing,floor-rise-board);
  for(let n=1;n<=steps;n++){
    const z=landing+n*going,top=floor-n*rise;
    b.box(mat.fascia,0,top-board/2,z-going/2,width,board,going);
    shape.lineTo(z,top-board);
    if(n<steps)shape.lineTo(z,top-rise-board);
  }
  shape.lineTo(end,.01);shape.lineTo(end-going,.01);shape.lineTo(landing,floor-.57);shape.closePath();
  const carriage=new T.ExtrudeGeometry(shape,{depth:.18,bevelEnabled:false});
  carriage.translate(0,0,-.09);carriage.name='登梯锯齿斜梁';
  for(const s of [-1,1]){
    b.piece(carriage,mat.beam,s*(half-.06),0,0,1,1,1,-Math.PI/2);
    b.box(mat.beam,s*(half-.06),floor-board-.13,landing/2,.18,.26,landing);
    for(const [offset,size] of [[.38,.085],[1.01,.13]]){
      b.stick(mat.rail,[s*half,floor+offset,-.20],[s*half,floor+offset,landing],size,true);
      b.stick(mat.rail,[s*half,floor+offset,landing],[s*half,rise+offset,end],size,true);
    }
    for(const z of [-.20,landing-.06])b.box(mat.rail,s*half,floor+.505,z,.135,1.01,.135);
    for(const n of [5,10,15,20,25,30,35]){
      const z=landing+n*going-.07,y=floor-n*rise;
      b.box(mat.rail,s*half,y+.52,z,.135,1.04,.135);
    }
  }
  for(const n of [0,12,24]){
    const z=landing+n*going,underside=floor-n*rise-(n===0?.36:.54);
    b.box(mat.beam,0,underside-.11,z,width+.12,.22,.23);
    for(const s of [-1,1]){
      const x=s*(half-.06);
      b.box(mat.stone,x,.09,z,.47,.18,.47);
      b.col(mat.timber,x,.18,z,.24,underside-.22-.18);
      b.stick(mat.beam,[s*(half-.06),underside-.82,z], [s*.27,underside-.20,z],.13,true);
      const seat=n===0?floor-.30:floor-n*rise+.70*rise/going-.48;
      b.stick(mat.beam,[x,underside-1.05,z],[x,seat,z-.70],.14,true);
    }
  }
  b.finish();
}

// Continuous framed floor from the top of the earthen platform to the rail feet.
function cornerGallery(parent,w,d,floor){
  const deck=new Builder(parent,'角楼平坐'),edge=upperRailOffset+.20;
  const width=w+2*edge,depth=d+2*edge,board=.095,joist=.21,girder=.29;
  const joistTop=floor-board,girderTop=joistTop-joist;
  for(const z of [-d/2,0,d/2])deck.box(mat.beam,0,girderTop-girder/2,z,width-.14,girder,.30);
  const spans=12,pitch=(width-.18)/spans;
  for(let j=0;j<=spans;j++){
    deck.box(mat.beam,(j-spans/2)*pitch,joistTop-joist/2,0,.18,joist,depth-.24);
  }
  for(const side of [-1,1])deck.box(mat.timber,0,joistTop-joist/2,side*(depth/2-.06),width,joist,.12);
  const rows=Math.ceil(depth/.28),step=depth/rows;
  for(let j=0;j<rows;j++){
    const z=(j+.5-rows/2)*step,split=(j%3-1)*pitch;
    const left=split+width/2,right=width/2-split;
    deck.box(j%3===0?mat.beam:mat.fascia,split-left/2,floor-board/2,z,left,board,step);
    deck.box(j%3===1?mat.beam:mat.fascia,split+right/2,floor-board/2,z,right,board,step);
  }
  deck.finish();return girderTop-girder;
}
function cornerPlinth(b,height){
  const foot=5.35,crown=4.2,tileSize=2.5;
  const corners=[[-1,1],[1,1],[1,-1],[-1,-1]];
  const point=([x,z],radius,y)=>[radius*x,y,radius*z];
  const v=Math.hypot(height,foot-crown)/tileSize;
  for(let i=0;i<4;i++){
    const left=corners[i],right=corners[(i+1)%4];
    b.surface(mat.cornerRender,[
      ...point(left,foot,0),...point(right,foot,0),...point(right,crown,height),...point(left,crown,height)
    ],[-foot/tileSize,0,foot/tileSize,0,crown/tileSize,v,-crown/tileSize,v],[0,1,2,0,2,3]);
  }
  b.surface(mat.cornerRender,corners.flatMap(c=>point(c,crown,height)),
    corners.flatMap(([x,z])=>[x*crown/tileSize,z*crown/tileSize]),[0,1,2,0,2,3]);
}
function precinctWallBody(b,length,thickness,outside){
  const x=length/2,z=thickness/2,bottom=.53,top=4.23;
  const ring=[[-x,z],[x,z],[x,-z],[-x,-z]],indices=[0,1,2,0,2,3];
  // Put each finish directly on the boundary. A coat over another closed box
  // competes for depth with the background plaster in distant orbit views.
  for(let i=0;i<4;i++){
    const [ax,az]=ring[i],[bx,bz]=ring[(i+1)%4];
    const finish=i===(outside>0?0:2)?mat.precinctRed:mat.wall;
    const u=Math.hypot(bx-ax,bz-az)/2.5,v=(top-bottom)/(finish===mat.precinctRed?2.5:1.85);
    b.surface(finish,[ax,bottom,az,bx,bottom,bz,bx,top,bz,ax,top,az],[0,0,u,0,u,v,0,v],indices);
  }
  const capUV=ring.flatMap(([x,z])=>[x/2.5,z/2.5]);
  b.surface(mat.wall,ring.flatMap(([x,z])=>[x,top,z]),capUV,indices);
  b.surface(mat.wall,ring.flatMap(([x,z])=>[x,bottom,z]),capUV,[0,2,1,0,3,2]);
}
function perimeter(scene){
  const b=new Builder(scene,'院墙与四角楼'),halfX=site.width/2,halfZ=site.length/2;
  const wall=(x,z,len,side,gateEnd)=>{
    const a=new Builder(b.root,'覆瓦夯土墙',x,z,side?Math.PI/2:0);
    const thickness=side&&x<0?westGate.wallThickness:site.wallThickness;
    a.box(mat.stone,0,.31,0,len,.62,thickness+.28);
    precinctWallBody(a,len,thickness,Math.sign(side?x:z));
    a.box(mat.timber,0,4.24,0,len,.21,thickness+.16);
    const capLength=len+.25-.55;
    a.roof(-gateEnd*.275,0,4.41,capLength,thickness+.66,capLength,0,.56,{lift:0,ridge:false});
    for(let i=.36;i<len;i+=.59)a.box(mat.beam,i-len/2,4.32,0,.12,.13,thickness+.55);
    a.finish();
  };
  for(const [z,hole] of [[halfZ,southGate.bays.reduce((a,b)=>a+b,0)],[-halfZ,5.8]])for(const s of [-1,1]){
    const len=halfX-3.5-hole/2;wall(s*(hole/2+len/2),z,len,false,-s);
  }
  for(const s of [-1,1])for(const [from,to,gateEnd] of [[-halfZ+3.5,site.towerZ-13.65,-1],[site.towerZ+13.65,halfZ-3.5,1]]){
    wall(s*halfX,(from+to)/2,to-from,true,gateEnd);
  }
  const north=new Builder(b.root,'北门（乌头门式）',0,-halfZ,Math.PI);
  const cap=new T.LatheGeometry([[0,0],[.295,0],[.295,.065],[.26,.085],[.25,.25],[.22,.32],[.115,.395],[0,.42]]
    .map(([r,y])=>new T.Vector2(r,y)),24);
  cap.name='乌头柱帽';
  for(const s of [-1,1]){
    north.col(mat.cap,s*2.73,0,0,.72,.22);
    north.col(mat.timber,s*2.73,.22,0,.49,5.13);
    north.piece(cap,mat.dark,s*2.73,5.35,0,1,1,1);
  }
  courtDoor(north.root,0,{width:4.66,threshold:.14,head:4.44,jamb:.34,angle:62,lattice:true});
  north.finish();
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const a=new Builder(b.root,'角楼（推定）',sx*(halfX-1.4),sz*(halfZ-1.4));
    const width=8.2,depth=6.8,floor=6.62;
    const plinthHeight=cornerGallery(a.root,width,depth,floor);
    cornerPlinth(a,plinthHeight);
    const postHeight=2.8,bracketScale=.84;
    const access={stairFace:sx<0?1:3,offset:-sx*sz*2.05,half:.91,doorFace:sz>0?2:0};
    storey(a,width,depth,floor,postHeight,3,'upper',{bracketScale,access});
    cornerStairs(a.root,width,floor,access);
    a.roof(0,0,10.73,11.6,10.2,3,0,2.8,{ends:true});a.finish();
  }
  b.finish();
}
export function complex(scene){
  const tower=pagoda(scene);perimeter(scene);
  gate(scene,'南门三重楼',0,site.length/2,0,3);
  for(const s of [-1,1])gate(scene,s>0?'东门':'西门',s*site.width/2,site.towerZ,-s*Math.PI/2,2);
  hall(scene);
  const b=new Builder(scene,'廊庑与僧院');
  const halfOpening=4.5;
  const rearReturn=site.hallZ+hallPlan.sideEntryZ,returnStart=hallPlan.baseW/2;
  for(const s of [-1,1]){
    for(const [z0,z1,start,end,abut] of [[rearReturn,site.towerZ-halfOpening,1.19,0,-1],[site.towerZ+halfOpening,92,0,1.19,1]])
      wing(b,s*52,(z0+z1)/2,z1-z0,3.2,true,true,0,start,end,abut);
    cloisterGate(b.root,s,halfOpening);
    wing(b,s*29.2,92,45.4,3.2,false,true,0,s>0?.52:0,s<0?.52:0);
    wing(b,s*(52+returnStart)/2,rearReturn,52-returnStart,3.25,false,true,-s);
    monasticCourts.forEach((_,i)=>monasticCourt(b.root,s,i));
  }
  const vestibule=new Builder(b.root,'内院门',0,92);
  for(const x of [-5.7,0,5.7])for(const z of [-2.4,2.4])vestibule.col(mat.timber,x,0,z,.48,4.7);
  vestibule.box(mat.beam,0,4.6,0,12,.5,5.4);
  vestibule.roof(0,0,5.0,15.2,8.9,7.0,0,2.6,{ends:true});vestibule.finish();
  b.finish();return tower;
}

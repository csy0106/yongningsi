import * as T from 'three';
import {groundFinish,terraceFinish} from './ground-materials.js';

export function random(seed) {
  return () => { seed = (Math.imul(1664525,seed)+1013904223)>>>0; return seed/4294967296; };
}
const rng=random(516);
function canvasTexture(w,h,draw,srgb=true) {
  const c=document.createElement('canvas'); c.width=w; c.height=h;
  const ctx=c.getContext('2d'); draw(ctx,w,h);
  const tex=new T.CanvasTexture(c);
  tex.wrapS=tex.wrapT=T.RepeatWrapping; tex.anisotropy=8;
  if(srgb) tex.colorSpace=T.SRGBColorSpace;
  return tex;
}
const standard=(color,rest={})=>new T.MeshStandardMaterial({color,roughness:.83,...rest});
// Tile atlas in metres. Interleaved flat pans, round covers and individual overlaps.
const tile=canvasTexture(512,512,(ctx,w,h)=>{
  ctx.fillStyle='#797b79';ctx.fillRect(0,0,w,h);
  for(let i=0;i<8;i++){
    const x=i*64;
    for(let j=-1;j<9;j++){
      const y=(j+.5*(i%2))*64, g=96+Math.floor(rng()*21);
      const grad=ctx.createLinearGradient(x,0,x+64,0);
      for(const [p,v] of [[0,-24],[.07,17],[.18,25],[.26,0],[.34,-26],[.42,-10],[.82,6],[1,-24]]){
        grad.addColorStop(p,'rgb('+[g+v,g+v+1,g+v+1].join(',')+')');
      }
      ctx.fillStyle=grad;ctx.fillRect(x,y,64,64);
      ctx.fillStyle='rgba(25,27,25,.45)';ctx.fillRect(x,y+61,64,3);
      ctx.fillStyle='rgba(213,207,191,.3)';ctx.fillRect(x,y+60,64,1.1);
    }
  }
  for(let i=0;i<36000;i++){ctx.fillStyle=rng()>.5?'#ffffff0c':'#00000010';ctx.fillRect(rng()*w,rng()*h,1+rng()*2,1);}
});
const grain=canvasTexture(256,512,(ctx,w,h)=>{
  ctx.fillStyle='#e4dacc';ctx.fillRect(0,0,w,h);
  for(let i=0;i<4800;i++){
    const x=rng()*w,y=rng()*h,len=rng()*102+3;
    ctx.strokeStyle=rng()>.5?'#50271212':'#fff8e71f';ctx.lineWidth=.4+rng()*1.6;
    for(const dx of (x<4?[0,w]:x>w-4?[0,-w]:[0]))for(const dy of (y+len>=h?[0,-h]:[0])){
      const a=x+dx,b=y+dy;
      ctx.beginPath();ctx.moveTo(a,b);ctx.bezierCurveTo(a+2,b+len*.3,a-2,b+.7*len,a+1,b+len);ctx.stroke();
    }
  }
});
const plaster=canvasTexture(256,256,(ctx,w,h)=>{
  ctx.fillStyle='#ebe7de';ctx.fillRect(0,0,w,h);
  for(let i=0;i<19000;i++){ctx.fillStyle=rng()>.5?'#6a5d4510':'#fffefa28';ctx.fillRect(w*rng(),h*rng(),1+rng()*3,1+rng()*2);}
});
// Fine mineral grain and broad, faint differences in a hand-applied wall coat.
const mineralWash=canvasTexture(512,512,(ctx,w,h)=>{
  const draw=random(1973),pixels=ctx.createImageData(w,h);
  const fields=[4,11,32].map(n=>({n,values:Array.from({length:n*n},draw)}));
  const sample=({n,values},x,y)=>{
    const sx=x*n/w,sy=y*n/h,ix=Math.floor(sx),iy=Math.floor(sy);
    const fx=sx-ix,fy=sy-iy,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy);
    const at=(dx,dy)=>values[((iy+dy)%n)*n+(ix+dx)%n];
    return ((1-u)*at(0,0)+u*at(1,0))*(1-v)+((1-u)*at(0,1)+u*at(1,1))*v;
  };
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=4*(y*w+x);
    const light=222+11*sample(fields[0],x,y)+7*sample(fields[1],x,y)+5*sample(fields[2],x,y)+12*(draw()-.5);
    pixels.data[i]=light+2;pixels.data[i+1]=light;pixels.data[i+2]=light-3;pixels.data[i+3]=255;
  }
  ctx.putImageData(pixels,0,0);
});
const stoneTex=canvasTexture(512,256,(ctx,w,h)=>{
  ctx.fillStyle='#827f75';ctx.fillRect(0,0,w,h);
  for(let j=0;j<4;j++)for(let i=-1;i<5;i++){
    const x=128*i+64*(j%2), y=j*64, g=159+Math.floor(rng()*19);
    ctx.fillStyle='rgb('+[g+4,g+2,g-3].join(',')+')';ctx.fillRect(x+1,y+1,126,62);
    ctx.fillStyle='#f4ecdc70';ctx.fillRect(x+2,y+2,124,1.5);
  }
  for(let i=0;i<42000;i++){ctx.fillStyle=rng()>.5?'#30302923':'#ffffff25';ctx.fillRect(rng()*w,rng()*h,1+rng()*2,1);}
});
const band=canvasTexture(512,64,(ctx,w,h)=>{
  ctx.fillStyle='#743e2b';ctx.fillRect(0,0,w,h);
  for(const y of [4,58]){ctx.fillStyle='#c29563';ctx.fillRect(0,y,w,2);}
  for(let i=-1;i<9;i++){
    const x=i*64;ctx.strokeStyle='#c89868';ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(x-32,38);ctx.bezierCurveTo(x-14,36,x-20,12,x,15);
    ctx.bezierCurveTo(x+16,13,x+18,40,x+32,38);ctx.stroke();
    for(const s of [-1,1]){
      ctx.beginPath();ctx.moveTo(x,48);ctx.quadraticCurveTo(x+s*19,41,x+s*18,24);
      ctx.quadraticCurveTo(x+s*8,26,x,48);ctx.fillStyle='#b48759';ctx.fill();
    }
    ctx.beginPath();ctx.moveTo(x,44);ctx.quadraticCurveTo(x-9,34,x,21);ctx.quadraticCurveTo(x+9,34,x,44);
    ctx.fillStyle='#d5af7c';ctx.fill();
  }
});
const tileEnd=canvasTexture(96,96,ctx=>{
  ctx.fillStyle='#6e716b';ctx.fillRect(0,0,96,96);
  for(let i=0;i<8;i++){
    ctx.save();ctx.translate(48,48);ctx.rotate(i*Math.PI/4);ctx.beginPath();ctx.moveTo(0,-32);
    ctx.quadraticCurveTo(-14,-24,0,-8);ctx.quadraticCurveTo(14,-24,0,-32);ctx.fillStyle='#8c8d82';ctx.fill();ctx.strokeStyle='#4d514d';ctx.stroke();ctx.restore();
  }
  ctx.beginPath();ctx.arc(48,48,40,0,Math.PI*2);ctx.strokeStyle='#a2a195';ctx.lineWidth=3;ctx.stroke();
  ctx.beginPath();ctx.arc(48,48,7,0,Math.PI*2);ctx.fillStyle='#929488';ctx.fill();
});
const earth=new T.TextureLoader().load('./assets/earth.webp');
earth.colorSpace=T.SRGBColorSpace;earth.wrapS=earth.wrapT=T.RepeatWrapping;earth.anisotropy=8;
function photo(id,kind){
  const format=kind==='diff'?'webp':'jpg';
  const tex=new T.TextureLoader().load('./assets/'+id+'_'+kind+'_1k.'+format);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=8;
  if(kind==='diff')tex.colorSpace=T.SRGBColorSpace;return tex;
}
const paving=photo('stone_tiles_02','diff'),pavingNormal=photo('stone_tiles_02','nor_gl');
const blocks=photo('medieval_blocks_03','diff'),blockNormal=photo('medieval_blocks_03','nor_gl');
const deckColour=new T.TextureLoader().load('./assets/terrace-stone.webp');
const deckHeight=new T.TextureLoader().load('./assets/terrace-height.png');
for(const texture of [deckColour,deckHeight]){
  texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.anisotropy=8;
}
deckColour.colorSpace=T.SRGBColorSpace;
// Uneven cast skin and polished ridges remain visible in grazing light.
const bronzeSkin=canvasTexture(256,256,(ctx,w,h)=>{
  ctx.fillStyle='#e2cfab';ctx.fillRect(0,0,w,h);
  for(let i=0;i<180;i++){
    const x=rng()*w,y=rng()*h,r=4+rng()*17,g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,'rgba(92,89,68,.12)');g.addColorStop(1,'rgba(92,89,68,0)');
    ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);
  }
  for(let i=0;i<18000;i++){
    ctx.fillStyle=rng()>.5?'#4534231c':'#fff1d222';ctx.fillRect(rng()*w,rng()*h,1,1);
  }
});
const firedClay=canvasTexture(128,256,(ctx,w,h)=>{
  ctx.fillStyle='#b1b1ac';ctx.fillRect(0,0,w,h);
  for(let i=0;i<8400;i++){
    ctx.fillStyle=rng()>.5?'#555e5f20':'#eee3d41c';ctx.fillRect(rng()*w,rng()*h,1.4,.6+rng()*3);
  }
  ctx.fillStyle='#424646';ctx.fillRect(0,0,w,5);
  ctx.fillStyle='#c6c2b8';ctx.fillRect(0,6,w,3);
});
const ridgeSkin=canvasTexture(512,512,(ctx,w,h)=>{
  ctx.fillStyle='#b7b4ac';ctx.fillRect(0,0,w,h);
  for(let i=0;i<220;i++){
    const x=rng()*w,y=rng()*h,r=4+rng()*24,spot=ctx.createRadialGradient(x,y,0,x,y,r);
    spot.addColorStop(0,rng()<.5?'#77796d42':'#bda88638');spot.addColorStop(1,'#aaa49a00');
    ctx.fillStyle=spot;ctx.fillRect(x-r,y-r,2*r,2*r);
  }
  for(let i=0;i<46000;i++){
    ctx.fillStyle=rng()<.48?'#5f625c38':'#efe8d92e';
    ctx.fillRect(rng()*w,rng()*h,1+rng()*1.4,1+rng()*.6);
  }
});
export const mat={
  timber:standard(0xa04733,{map:grain,bumpMap:grain,bumpScale:.006,roughness:.66}), beam:standard(0x713b2d,{map:grain,roughness:.74}),
  lacquer:standard(0x9c3828,{map:grain,bumpMap:grain,bumpScale:.003,roughness:.49}), rail:standard(0x99472e,{map:grain,roughness:.61}),
  end:standard(0xc48a5e), dark:standard(0x322a23), bronze:standard(0xb99a51,{metalness:.70,roughness:.39}),
  gilt:standard(0xe6b660,{metalness:.75,roughness:.31}), iron:standard(0x534d40,{metalness:.62}),
  finialFoot:standard(0xd9aa61,{roughnessMap:bronzeSkin,metalness:.72,roughness:.52}),
  bellMetal:standard(0xbe995f,{map:bronzeSkin,metalness:.79,roughness:.41,bumpMap:bronzeSkin,bumpScale:.006}),
  bellEdge:standard(0xdab876,{metalness:.78,roughness:.28}), bellInside:standard(0x685339,{metalness:.70,roughness:.53}),
  cover:standard(0x7e8182,{map:firedClay,bumpMap:firedClay,bumpScale:.014,roughness:.76}),
  ridgeClay:standard(0x717476,{map:ridgeSkin,bumpMap:ridgeSkin,bumpScale:.007,roughness:.85}),
  chiwei:standard(0x787a7a,{map:ridgeSkin,bumpMap:ridgeSkin,bumpScale:.009,roughness:.83,vertexColors:true}),
  plaster:standard(0xe5cdb1,{map:plaster,bumpMap:plaster,bumpScale:.039}),
  precinctRed:standard(0xb86650,{map:mineralWash,bumpMap:mineralWash,bumpScale:.003,roughness:.97}),
  cornerRender:standard(0xd4c6ac,{map:mineralWash,bumpMap:mineralWash,bumpScale:.004,roughness:.98}),
  wall:standard(0xe1d4bd,{map:plaster,bumpMap:plaster,bumpScale:.015}), stone:standard(0xcccbc3,{map:blocks,normalMap:blockNormal,normalScale:new T.Vector2(.48,.48)}),
  cap:standard(0xbeb5a2,{map:plaster}), tile:standard(0x999c9b,{map:tile,bumpMap:tile,bumpScale:.065,side:T.DoubleSide}),
  ridge:standard(0x545653), fascia:standard(0x674737,{map:grain}), shade:standard(0x4c3d30),
  soil:standard(0xe1cfaf,{map:earth,bumpMap:earth,bumpScale:.11}), field:standard(0xcbc4a5,{map:earth,bumpMap:earth,bumpScale:.08}),
  path:standard(0xd9d4c5,{map:paving,normalMap:pavingNormal,normalScale:new T.Vector2(.39,.39)}),
  dressed:standard(0xc4bdab,{map:plaster,bumpMap:plaster,bumpScale:.014}),
  terrace:standard(0xeeeae1,{map:deckColour,bumpMap:deckHeight,bumpScale:.022}),
  inset:standard(0xbeb9aa,{map:plaster}),
  facing:standard(0xcec9bd,{map:stoneTex,bumpMap:stoneTex,bumpScale:.023}),
  water:standard(0x526e63,{roughness:.23}), bark:standard(0x655541,{map:grain}),
  band:standard(0xf1e3c9,{map:band}), tileEnd:standard(0xc2beb3,{map:tileEnd,bumpMap:tileEnd,bumpScale:.013}),
};
export {canvasTexture};
// Instanced beams use the same geometry at very different lengths. Put the
// grain in member-local metres so a horizontal tie and a post both cut along it.
for(const wood of [mat.timber,mat.beam,mat.rail,mat.lacquer,mat.fascia]){
  wood.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      #ifdef USE_INSTANCING
        vec3 extent=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        vec3 p=position*extent;
        vec2 grainUV;
        if(extent.y>=max(extent.x,extent.z)){
          grainUV=abs(normal.y)>.88?p.xz:vec2(uv.x*max(extent.x,extent.z)*3.14,p.y);
        }else if(extent.x>=extent.z){
          grainUV=abs(normal.x)>.88?p.zy:vec2(abs(normal.y)>abs(normal.z)?p.z:p.y,p.x);
        }else{
          grainUV=abs(normal.z)>.88?p.xy:vec2(abs(normal.y)>abs(normal.x)?p.x:p.y,p.z);
        }
        vMapUv=grainUV/vec2(.64,2.4)+fract(instanceMatrix[3].xz*vec2(.37,.17));
      #else
        vMapUv=vMapUv.yx;
      #endif
      #ifdef USE_BUMPMAP
        vBumpMapUv=vMapUv;
      #endif
    `);
  };
}
mat.redPlaster=mat.plaster.clone();
mat.redPlaster.color.setHex(0xb3664d);
mat.bridgeDeck=mat.terrace.clone();
mat.bridgeDeck.color.setHex(0xb8b7af);
terraceFinish(mat.bridgeDeck);
mat.courtyard=groundFinish(mat.soil.clone(),'court',deckColour);
groundFinish(mat.soil,'road');
groundFinish(mat.field,'field');
terraceFinish(mat.terrace);

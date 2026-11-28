import * as T from 'three';
import {mat} from '../src/materials.js';

// Inspect assigned textures and UV channels on the live scene, including the
// elevation sheet and the depth materials used by alpha-cut foliage.
export function inspectTextures(scene){
  const textures=new Set(),materials=new Set(),checkedUV=new Map(),files=new Set();
  function inspectImage(tex){
    if(textures.has(tex))return;
    const image=tex.image;
    if(!image||!(image.width>0&&image.height>0)||image.complete===false)
      throw new Error('Texture image is unavailable: '+(image?.src||tex.name));
    if(image.currentSrc)files.add(new URL(image.currentSrc).pathname);
    textures.add(tex);
  }
  scene.traverse(object=>{
    const geometry=object.geometry;
    if(!geometry)return;
    for(const material of [object.material,object.customDepthMaterial].flat().filter(Boolean)){
      const maps=Object.entries(material).filter(([,v])=>v?.isTexture);
      for(const [slot,tex] of maps){
        inspectImage(tex);
        if(slot==='normalMap'&&tex.colorSpace!==T.NoColorSpace)throw new Error('Colour-encoded normal map');
        if(slot==='map'&&tex.colorSpace!==T.SRGBColorSpace)throw new Error('Missing diffuse colour space on '+object.name);
        if(slot==='envMap')continue;
        const channel=tex.channel?'uv'+tex.channel:'uv';
        const uv=geometry.attributes[channel];
        if(!uv||uv.count!==geometry.attributes.position.count)throw new Error('Incomplete '+channel+' on '+object.name);
        if(checkedUV.has(uv))continue;
        for(const v of uv.array)if(!Number.isFinite(v))throw new Error('Invalid UV on '+object.name);
        checkedUV.set(uv,true);
      }
      materials.add(material);
    }
  });
  if(!scene.environment?.isDataTexture||scene.environment.type!==T.HalfFloatType||scene.environment.image.width!==512)
    throw new Error('HDR lighting probe unavailable');
  if(!scene.background?.isTexture||scene.background.image.width!==2048||scene.background.colorSpace!==T.SRGBColorSpace)
    throw new Error('Full-resolution sky panorama unavailable');
  inspectImage(scene.background);
  inspectImage(scene.environment);
  return {materials:materials.size,textures:textures.size,uvSets:checkedUV.size,files:[...files].sort()};
}

export function inspectDimensions(scene){
  const gate=scene.getObjectByName('南门三重楼'),base=gate.getObjectByName('南门台基');
  const southBase=new T.Box3().setFromObject(base,true).getSize(new T.Vector3());
  const matrix=new T.Matrix4(),rows=new Map();
  for(const o of gate.children){
    if(o.material!==mat.timber||o.geometry?.type!=='CylinderGeometry')continue;
    for(let i=0;i<o.count;i++){
      o.getMatrixAt(i,matrix);
      if(Math.abs(matrix.elements[5]-7.2)>.001)continue;
      const z=+matrix.elements[14].toFixed(2);
      if(!rows.has(z))rows.set(z,[]);
      rows.get(z).push(matrix.elements[12]);
    }
  }
  const grid=[...rows].sort((a,b)=>a[0]-b[0]).map(([z,xs])=>({z,x:xs.sort((a,b)=>a-b)}));
  const close=(a,b)=>Math.abs(a-b)<.002;
  const axes=[-18.95,-14,-8.4,-2.8,2.8,8.4,14,18.95];
  if(![45.5,1.2,19.1].every((v,i)=>close(v,southBase.getComponent(i)))||grid.length!==3||
    grid.some(({z,x},i)=>!close(z,[-6.85,0,6.85][i])||x.length!==8||x.some((v,j)=>!close(v,axes[j]))))
    throw new Error('South gate foundation or column pits: '+JSON.stringify({southBase,grid}));

  const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0);
  const bridge=scene.getObjectByName('南门三道拱桥');
  const ground=scene.getObjectByName('寺院夯土、通道与绕塔铺地');
  const surfaces=[gate,bridge,ground];
  const lanes=[];
  function checkGround(x,z,level){
    ray.set(new T.Vector3(x,level+1.9,z),down);
    const hit=ray.intersectObjects(surfaces,true)[0];
    if(!hit||!close(hit.point.y,level))throw new Error('Gate passage surface at '+[x,z,level,hit?.point.y]);
  }
  for(const axis of [-11.2,0,11.2]){
    const x=axis+.09,centre=gate.position.z;
    for(const z of [-9.54,-6.85,-.3,6.85,9.54,9.56])checkGround(x,centre+z,1.2);
    const levels=[];
    for(let i=0;i<8;i++){
      const level=1.2-(1.225/8)*i;
      checkGround(x,centre-9.55-(i+.5)*.36,level);levels.push(level);
    }
    checkGround(x,centre-9.55-8*.36-.1,-.025);
    ray.set(new T.Vector3(x,2.88,centre+9.54),new T.Vector3(0,0,-1));ray.far=19.08;
    if(ray.intersectObject(gate,true).length)throw new Error('South gate passage obstructed: '+axis);
    ray.far=Infinity;lanes.push({axis,steps:levels.length});
  }

  const tower=scene.getObjectByName('九级浮图'),stairs=[];
  for(const flight of tower.children.filter(o=>o.name.startsWith('塔基踏道'))){
    // Two wedge-shaped edge stones enclose the full flight, independent of its rail projection.
    const edges=flight.children.find(m=>m.material===mat.dressed&&m.isInstancedMesh&&m.count===2
      &&m.geometry.name==='踏道侧石');
    if(!edges)throw new Error('Missing flanking stones on '+flight.name);
    edges.computeBoundingBox();
    const range=edges.boundingBox.getSize(new T.Vector3());
    if(!close(range.x,4.5)||!close(range.z,8.3))throw new Error('Pagoda stair outline: '+range.toArray());
    stairs.push({side:flight.name,width:range.x,run:range.z});
  }
  const precinct=scene.getObjectByName('院墙与四角楼'),x=[],z=[];
  for(const wall of precinct.children.filter(o=>o.name==='覆瓦夯土墙')){
    // Midpoint of the plaster surfaces is the centre line of each wall.
    const box=new T.Box3();
    wall.children.filter(o=>o.material===mat.wall||o.material===mat.precinctRed)
      .forEach(o=>box.union(new T.Box3().setFromObject(o,true)));
    const centre=box.getCenter(new T.Vector3());
    if(wall.rotation.y)x.push(centre.x);else z.push(centre.z);
  }
  const enclosure=[Math.max(...x)-Math.min(...x),Math.max(...z)-Math.min(...z)];
  if(stairs.length!==4||!close(enclosure[0],212)||!close(enclosure[1],301))throw new Error('Incomplete precinct or stairs');
  return {enclosure,southGate:{foundation:southBase.toArray(),grid,lanes},stairs};
}

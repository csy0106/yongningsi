import * as T from 'three';
import {random} from './materials.js';
import {gateLocusts} from './locust.js';
import {towerCourtTrees} from './court-trees.js';
import {monasticCourts} from './spec.js';

// Each atlas contains four azimuths and four elevations of the same branching
// tree volume. A top-down observer sees the crown plan instead of crossed cards.
export function trees(scene,terrainHeight){
  const rng=random(141), slots=[[],[],[]];
  const courtAnchors=[];
  function plant(x,z,h,kind,ground=-.026,target=null){
    const k=kind??(rng()<.42?1:0);
    (target??slots[k]).push({x,z,h,ground,rot:Math.floor(rng()*4),tone:.85+rng()*.25});
  }
  const gateTrees=gateLocusts(scene);
  for(const s of [-1,1]){
    for(let j=0;j<27;j++)plant(s*(10+rng()*49),-89-rng()*48,10+rng()*10,j%6===0?2:undefined);
    for(const z of [-42,-12,53,77])plant(s*(43+rng()*2),z,10+rng()*4,2,-.025,courtAnchors);
    for(const [north,south] of monasticCourts)plant(s*(87+rng()*2),(north+south)/2+1.5,7.7+rng()*2.4);
    for(let j=0;j<15;j++)plant(s*(24+rng()*39),111+rng()*24,9+rng()*6);
  }
  for(let j=0;j<135;j++){
    const a=rng()*6.283,r=230+rng()*670,x=Math.sin(a)*r,z=Math.cos(a)*r;
    for(let i=0;i<9;i++){
      const px=x+(rng()-.5)*66,pz=z+(rng()-.5)*58;
      plant(px,pz,10+rng()*12,undefined,terrainHeight(px,pz));
    }
  }
  towerCourtTrees(scene,courtAnchors);
  const layers=slots.map((items,k)=>{
    const tex=new T.TextureLoader().load('./assets/tree-'+k+'.webp');tex.colorSpace=T.SRGBColorSpace;
    tex.anisotropy=4;
    const material=new T.MeshLambertMaterial({map:tex,alphaTest:.36,side:T.DoubleSide});
    const geometry=new T.PlaneGeometry(1,1),cells=new T.InstancedBufferAttribute(new Float32Array(items.length*2),2);
    geometry.setAttribute('atlasCell',cells);
    const patch=shader=>{
      shader.vertexShader='attribute vec2 atlasCell;\n'+shader.vertexShader;
      shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n vMapUv=(vMapUv+atlasCell)*0.25;');
    };
    material.onBeforeCompile=patch;
    const mesh=new T.InstancedMesh(geometry,material,items.length);
    mesh.customDepthMaterial=new T.MeshDepthMaterial({map:tex,depthPacking:T.RGBADepthPacking,alphaTest:.36,side:T.DoubleSide});
    mesh.customDepthMaterial.onBeforeCompile=patch;
    mesh.name='林木';mesh.castShadow=true;mesh.receiveShadow=false;mesh.frustumCulled=false;
    items.forEach((p,i)=>mesh.setColorAt(i,new T.Color().setRGB(p.tone,p.tone,p.tone*.94)));scene.add(mesh);
    return {items,cells,mesh};
  });
  const temp=new T.Object3D(),dir=new T.Vector3(),look=new T.Vector3();
  function faceTrees(camera){
    camera.getWorldDirection(dir).negate();
    for(const {items,cells,mesh} of layers){
      items.forEach(({x,z,h,rot,ground},i)=>{
        temp.position.set(x,h*.5+ground,z);
        const d=camera.isOrthographicCamera?dir:look.copy(camera.position).sub(temp.position).normalize();
        const yaw=Math.atan2(d.x,d.z),el=Math.asin(d.y);
        temp.rotation.set(-el,yaw,0,'YXZ');temp.scale.setScalar(h*1.24);temp.updateMatrix();
        const elev=el*180/Math.PI, row=elev<12.5?0:elev<40?1:elev<72?2:3;
        cells.setXY(i,(Math.round(yaw/(Math.PI/2))+rot+8)%4,3-row);
        mesh.setMatrixAt(i,temp.matrix);
      });
      cells.needsUpdate=mesh.instanceMatrix.needsUpdate=true;
    }
  }
  return {faceTrees,gateTrees};
}

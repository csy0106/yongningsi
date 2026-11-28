import * as T from 'three';

// A continuous stem shares each bend ring. Side branches start inside the
// parent stem and have closed heels of their own.
export function treeWood(segments){
  const starts=new Map(),joined=new Set(),next=new Map();
  const key=p=>[p.x,p.y,p.z].map(n=>Math.round(n*1e7)).join('/');
  for(const s of segments){
    s.axis=s.b.clone().sub(s.a).normalize();
    const k=key(s.a);
    if(!starts.has(k))starts.set(k,[]);
    starts.get(k).push(s);
  }
  for(const s of segments){
    let best=null,score=-Infinity;
    for(const child of starts.get(key(s.b))||[]){
      if(joined.has(child))continue;
      const weight=(s.trunk&&child.trunk?5:0)+s.axis.dot(child.axis)-Math.abs(Math.log(child.r0/s.r1));
      if(weight>score){best=child;score=weight;}
    }
    if(best){next.set(s,best);joined.add(best);}
  }
  const positions=[],normals=[],uv=[],indices=[],stemRings=[];
  function vertex(p,n,u,v){
    positions.push(p.x,p.y,p.z);normals.push(n.x,n.y,n.z);uv.push(u,v);
    return positions.length/3-1;
  }
  for(const start of segments){
    if(joined.has(start))continue;
    const path=[];
    for(let s=start;s;s=next.get(s))path.push(s);
    const sides=start.trunk?16:start.r0>.12?10:6;
    let right=null,previousRing,dist=0;
    for(let j=0;j<=path.length;j++){
      const prev=path[j-1],after=path[j],p=after?after.a:prev.b;
      const tangent=prev&&after?prev.axis.clone().add(after.axis).normalize():(after||prev).axis.clone();
      if(!prev&&start.trunk)tangent.set(0,1,0);
      if(!right)right=new T.Vector3(1,0,0);
      right.addScaledVector(tangent,-right.dot(tangent));
      if(right.lengthSq()<1e-8)right.set(0,0,1).cross(tangent);
      right.normalize();
      const side=tangent.clone().cross(right),radius=prev&&after?(prev.r1+after.r0)/2:after?after.r0:prev.r1;
      const ring=positions.length/3;
      if(prev)dist+=prev.a.distanceTo(prev.b);
      const points=[];
      for(let k=0;k<=sides;k++){
        const theta=2*Math.PI*(k%sides)/sides;
        const radial=right.clone().multiplyScalar(Math.cos(theta)).addScaledVector(side,Math.sin(theta));
        const v=p.clone().addScaledVector(radial,radius);points.push(v);
        vertex(v,radial,k/sides,dist*.55);
      }
      if(start.trunk)stemRings.push({ring,sides});
      if(j){
        for(let k=0;k<sides;k++)indices.push(previousRing+k,previousRing+k+1,ring+k,previousRing+k+1,ring+k+1,ring+k);
      }
      if(!prev||!after){
        const n=tangent.clone().multiplyScalar(prev?1:-1),centre=vertex(p,n,.5,.5);
        const cap=points.slice(0,sides).map((v,k)=>vertex(v,n,.5+.5*Math.cos(k*2*Math.PI/sides),.5+.5*Math.sin(k*2*Math.PI/sides)));
        for(let k=0;k<sides;k++){
          const a=cap[k],b=cap[(k+1)%sides];
          if(prev)indices.push(centre,a,b);else indices.push(centre,b,a);
        }
      }
      previousRing=ring;
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);
  g.userData.stemRings=stemRings;g.computeBoundingBox();return g;
}

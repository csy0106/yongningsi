import {site,hallPlan} from './spec.js';
// All texture sampling and joint layout use world metres. Shared positions
// produce the same stone and soil detail where two ground strips meet.
const surfaceFunctions = `
  varying vec3 landPosition;
  float landHash(vec2 p) {
    vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float landNoise(vec2 p) {
    vec2 cell=floor(p), t=fract(p); t=t*t*(3.-2.*t);
    return mix(mix(landHash(cell),landHash(cell+vec2(1,0)),t.x),
               mix(landHash(cell+vec2(0,1)),landHash(cell+vec2(1)),t.x),t.y);
  }
  vec3 soilPatch(vec2 p,vec2 cell,vec2 dx, vec2 dy) {
    float seed=landHash(cell), a=6.28318*seed;
    mat2 rot=mat2(cos(a),sin(a),-sin(a),cos(a))*(.65+.44*landHash(cell+7.91));
    return textureGrad(map,rot*p+vec2(seed,landHash(cell+16.3)),rot*dx,rot*dy).rgb;
  }
  vec3 earthSample(vec2 p,float pitch) {
    vec2 uv=p/pitch, dx=dFdx(uv),dy=dFdy(uv);
    vec2 lattice=mat2(1.,0.,-.57735,1.15470)*p/(pitch*1.6);
    vec2 cell=floor(lattice), f=fract(lattice);
    bool lower=f.x+f.y<1.;
    vec3 w=lower?vec3(1.-f.x-f.y,f.x,f.y):vec3(f.x+f.y-1.,1.-f.y,1.-f.x);
    w=w*w*(3.-2.*w);w/=dot(w,vec3(1));
    return w.x*soilPatch(uv,lower?cell:cell+1.,dx,dy)
          +w.y*soilPatch(uv,cell+vec2(1,0),dx,dy)+w.z*soilPatch(uv,cell+vec2(0,1),dx,dy);
  }
  float jointStart(float column,float row) {
    return column+.27*(landHash(vec2(column,row))-.5);
  }
  vec4 pavingSample(sampler2D slabs,vec2 p,bool terrace) {
    float course=terrace?.50:.43;
    vec2 q=p/vec2(terrace?1.02:.89,course);
    float row=floor(q.y);
    q.x+=mod(row,2.)*.5+.20*landHash(vec2(row,19.));
    float col=floor(q.x);
    if(q.x<jointStart(col,row))col-=1.;
    if(q.x>=jointStart(col+1.,row))col+=1.;
    float left=jointStart(col,row),right=jointStart(col+1.,row);
    vec2 id=vec2(col,row), uv=vec2((q.x-left)/(right-left),fract(q.y));
    // Sample inside one dressed slab, away from the baked atlas joints.
    vec2 size=vec2(.217,.104);
    float iy=floor(8.*landHash(id+2.75)), ix=floor(4.*landHash(id+73.2));
    vec2 origin=vec2((ix+.5*mod(iy,2.))*.25,iy*.125)+vec2(.017,.010);
    vec2 flip=vec2(landHash(id+2.1)>.5?-1.:1.,landHash(id+21.7)>.5?-1.:1.);
    vec2 tileUv=origin+size*(.5+(uv-.5)*flip);
    vec2 dx=dFdx(p)*size*flip/vec2(terrace?1.02:.89,course);
    vec2 dy=dFdy(p)*size*flip/vec2(terrace?1.02:.89,course);
    vec3 grain=textureGrad(slabs,tileUv,dx,dy).rgb;
    float edge=min(min(q.x-left,right-q.x)*(terrace?1.02:.89),min(uv.y,1.-uv.y)*course);
    float pixel=max(.001,length(fwidth(p))),width=.006;
    float joint=(1.-smoothstep(0.,width+.55*pixel,edge))*min(1.,width/(.5*pixel));
    float resolved=1.-smoothstep(.12,.45,pixel);
    float slabTone=.965+(.24*landHash(id+4.2)-.12)*resolved+.08*landNoise(p*.23);
    vec3 c=grain*slabTone*(terrace?vec3(.98,1.,1.015):vec3(.64,.64,.63));
    c=mix(c,c*.49,joint);
    return vec4(c, dot(grain,vec3(.299,.587,.114))*.12-joint*.18);
  }`;

function attach(material,key,fragment,deckMap) {
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 landPosition;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <worldpos_vertex>',`
      #include <worldpos_vertex>
      vec4 localLand=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        localLand=instanceMatrix*localLand;
      #endif
      landPosition=(modelMatrix*localLand).xyz;`);
    if(deckMap)shader.uniforms.deckGrain={value:deckMap};
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_pars_fragment>',
      '#include <map_pars_fragment>\n'+(deckMap?'uniform sampler2D deckGrain;\n':'')+surfaceFunctions);
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',fragment);
    if(material.bumpMap)shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      normal=perturbNormalArb(-vViewPosition,normal,vec2(dFdx(landRelief),dFdy(landRelief))*bumpScale,faceDirection);`);
  };
  material.customProgramCacheKey=()=>key;
  return material;
}

export function terraceFinish(material) {
  return attach(material,'individual-dressed-slabs',`
    vec3 face=abs(cross(dFdx(landPosition),dFdy(landPosition)));
    vec2 plane=face.y>=max(face.x,face.z)?landPosition.xz:(face.x>face.z?landPosition.zy:landPosition.xy);
    vec4 paving=pavingSample(map,plane,true);
    diffuseColor.rgb*=paving.rgb;
    float landRelief=paving.a;`);
}

export function groundFinish(material, use, deckMap) {
  const courtyard=use==='court',field=use==='field';
  return attach(material,'land-'+use,`
    vec2 p=landPosition.xz;
    float broad=landNoise(p*.031)+.52*landNoise(p*.087+23.);
    vec3 soil=earthSample(p,${field?'4.25':'2.95'});
    float grit=dot(soil,vec3(.299,.587,.114));
    float landRelief=grit;
    vec3 packed=mix(vec3(.171,.142,.105),soil,.53)*(.84+.23*broad);
    ${field?`float meadow=smoothstep(.32,1.2,broad+.29*landNoise(p*.32));
      vec3 turf=mix(packed*vec3(1.06,1.,.78),packed*vec3(.60,.83,.48),meadow);
      float margin=(landNoise(p*.60)-.5)*.8, side=abs(p.x);
      float approach=mix(13.75,6.2,smoothstep(174.5,220.,p.y));
      float south=(1.-smoothstep(approach-.8,approach+.8,side+margin))*(1.-smoothstep(460.,490.,p.y))*step(164.,p.y);
      float north=(1.-smoothstep(3.4,5.2,side+margin))*smoothstep(-218.,-192.,p.y)*step(p.y,-164.);
      float lateral=(1.-smoothstep(3.4,5.2,abs(p.y-${site.towerZ.toFixed(2)})+margin))*(1.-smoothstep(145.,171.,side))*step(117.,side);
      packed=mix(turf,packed*vec3(1.34,1.17,.99),max(north,lateral));
      vec3 gravel=mix(vec3(dot(packed,vec3(.30,.59,.11))),packed,.27);
      packed=mix(packed,gravel*vec3(1.38,1.32,1.22),south);`:''}
    ${courtyard?`
      float gardens=max(smoothstep(52.,66.,abs(p.x)),max(smoothstep(96.,118.,p.y),1.-smoothstep(-101.,-84.,p.y)));
      float cleared=max(1.-smoothstep(4.7,8.,abs(p.x)),1.-smoothstep(4.,8.,abs(p.y-${site.towerZ.toFixed(2)})));
      float green=smoothstep(.5,1.20,broad+.18*landNoise(p*.4))*gardens*(1.-cleared);
      packed=mix(packed,packed*vec3(.58,.78,.48),green*.86);
      vec2 ring=abs(p-vec2(0.,${site.towerZ.toFixed(2)}));
      float hallFront=p.y-(${(site.hallZ+hallPlan.baseD/2).toFixed(3)});
      float arm=${hallPlan.frontSteps.offset.toFixed(3)}, halfPath=${(hallPlan.frontSteps.width/2).toFixed(3)};
      bool centrePath=abs(p.x)<4.4 && (hallFront<0. || hallFront>=15.);
      bool forecourt=hallFront>=0. && hallFront<=15.+halfPath && abs(abs(p.x)-arm)<halfPath;
      bool crossPath=abs(hallFront-15.)<=halfPath && abs(p.x)<=arm+halfPath;
      bool paved=centrePath || forecourt || crossPath || ring.y<3.3 || (max(ring.x,ring.y)<26. && max(ring.x,ring.y)>20.);
      if(paved){vec4 s=pavingSample(deckGrain,p,false);packed=s.rgb;landRelief=s.a;}
    `:''}
    diffuseColor.rgb*=packed;`,deckMap);
}

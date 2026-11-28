// Run with the local preview service active. Requires Chrome and Node 22+.
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
const profile=await mkdtemp(join(tmpdir(),'yongning-preview-'));
const chrome=spawn(process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',[
  '--headless=new','--remote-debugging-port=0','--user-data-dir='+profile,'--no-first-run',
  '--no-default-browser-check','--disable-background-networking','--window-size=1440,900','about:blank',
],{windowsHide:true,stdio:'ignore'});
const errors=[],waiting=new Map();let socket,seq=0;
const send=(method,params={})=>new Promise((resolve,reject)=>{
  const id=++seq;waiting.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}));
});
const evaluate=async expression=>{
  const v=await send('Runtime.evaluate',{expression,returnByValue:true});
  if(v.exceptionDetails)throw new Error(v.exceptionDetails.exception?.description||v.exceptionDetails.text);
  return v.result.value;
};
async function captureViewer(name){
  const image=await send('Page.captureScreenshot',{format:'jpeg',quality:91});
  await writeFile(new URL('./'+name+'.jpg',import.meta.url),Buffer.from(image.data,'base64'));
}
async function check(){
try{
  let port;
  for(let j=0;j<70&&!port;j++){
    try{port=(await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0].trim();}catch{await delay(200);}
  }
  if(!port)throw new Error('Chrome DevTools endpoint unavailable');
  const page=(await (await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(t=>t.type==='page');
  socket=new WebSocket(page.webSocketDebuggerUrl);await new Promise(r=>socket.addEventListener('open',r,{once:true}));
  socket.onmessage=e=>{
    const msg=JSON.parse(e.data);
    if(msg.id&&waiting.has(msg.id)){const p=waiting.get(msg.id);waiting.delete(msg.id);msg.error?p.reject(new Error(msg.error.message)):p.resolve(msg.result);}
    if(msg.method==='Runtime.exceptionThrown')errors.push(msg.params.exceptionDetails.exception?.description||msg.params.exceptionDetails.text);
    if(msg.method==='Runtime.consoleAPICalled'&&msg.params.type==='error')errors.push(msg.params.args.map(a=>a.description||a.value).join(' '));
  };
  await send('Page.enable');await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  if(process.argv.includes('--startup')){
    await send('Network.enable');
    await send('Network.setCacheDisabled',{cacheDisabled:true});
    await send('Network.emulateNetworkConditions',{offline:false,latency:40,downloadThroughput:2500000,uploadThroughput:1000000});
    await send('Page.addScriptToEvaluateOnNewDocument',{source:`
      new PerformanceObserver(entries=>{
        for(const entry of entries.getEntries()){
          if(entry.identifier==='temple-preview')window.previewPaint=entry.startTime;
        }
      }).observe({type:'element',buffered:true});
      const observer=new MutationObserver(()=>{
        if(document.body?.dataset.ready==='true'){
          performance.mark('benchmark-first-scene');observer.disconnect();
        }
      });
      observer.observe(document,{attributes:true,attributeFilter:['data-ready'],subtree:true});
    `});
    for(let run=1;run<=3;run++){
      await send('Page.navigate',{url:'http://127.0.0.1:8176/?benchmark='+run});
      let firstFrame;
      for(let n=0;n<150&&!firstFrame;n++){
        await delay(200);
        firstFrame=await evaluate("performance.getEntriesByName('benchmark-first-scene')[0]?.startTime");
        if(errors.length)throw new Error(errors.join('\n'));
      }
      if(!firstFrame)throw new Error('Timed out while waiting for the first scene');
      await delay(2500);
      const assets=await evaluate("performance.getEntriesByType('resource').map(r=>({file:r.name.split('/').pop(),bytes:r.encodedBodySize,end:Math.round(r.responseEnd)}))");
      const previewMs=await evaluate("window.previewPaint?Math.round(window.previewPaint):null");
      console.log(JSON.stringify({run,previewMs,firstFrameMs:Math.round(firstFrame),resourceBytes:assets.reduce((sum,r)=>sum+r.bytes,0),lastResourceMs:Math.max(...assets.map(r=>r.end)),resources:assets.length}));
      if(process.argv.includes('--detail')){
        console.log(assets.sort((a,b)=>a.end-b.end));
        console.log(await evaluate("performance.getEntriesByType('mark').map(m=>[m.name,Math.round(m.startTime)])"));
      }
    }
    return;
  }
  await send('Page.navigate',{url:'http://127.0.0.1:8176/?clean'});
  let ready=false;
  for(let i=0;i<100&&!ready;i++){
    await delay(500);ready=await evaluate("document.body?.dataset.ready==='true'");
    if(errors.length)throw new Error(errors.join('\n'));
  }
  if(!ready)throw new Error('Scene did not render');
  if(process.argv.includes('--geometry')){
    const result=await send('Runtime.evaluate',{awaitPromise:true,returnByValue:true,expression:`
      import('three').then(T=>new Promise(resolve=>{
        const prev=T.Scene.prototype.onAfterRender;
        T.Scene.prototype.onAfterRender=function(...args){
          T.Scene.prototype.onAfterRender=prev;prev.apply(this,args);
          const counts={};
          this.traverseVisible(o=>{
            if(!o.isMesh)return;
            const key=o.geometry.name||o.name||o.geometry.type;
            const triangles=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);
            counts[key]=(counts[key]||0)+triangles;
          });
          resolve(Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,20));
        };
        temple.setView(0,false);
      }))`});
    console.log(result.result.value);return;
  }
  const roofsOnly=process.argv.includes('--roofs');
  const inspection=await send('Runtime.evaluate',{expression:"import('./preview/perimeter.js').then(m=>m.reviewPerimeter("+roofsOnly+"))",
    awaitPromise:true,returnByValue:true});
  if(inspection.exceptionDetails)throw new Error(inspection.exceptionDetails.exception?.description||inspection.exceptionDetails.text);
  const {clearance,shots,roofAudit}=inspection.result.value;
  await writeFile(new URL('./roof-audit.json',import.meta.url),JSON.stringify(roofAudit,null,2));
  console.log('Roof crossings by roof / frame',roofAudit.issues);
  console.log('Bracket orbit checks',JSON.stringify(roofAudit.brackets));
  if(Object.values(roofAudit.brackets).some(joint=>joint.visible<100||joint.conflicts))
    throw new Error('Bracket joint is missing or has competing visible surfaces. See preview/roof-audit.json');
  if(Object.keys(roofAudit.issues).length)throw new Error('Timber crosses the roof surface. See preview/roof-audit.json');
  if(roofsOnly)return;
  console.log('Minimum corner timber clearance below tiles (m):',clearance);
  for(const [name,data] of Object.entries(shots))await writeFile(new URL('./'+name+'.jpg',import.meta.url),Buffer.from(data,'base64'));
  const metrics=await evaluate('temple.metrics');console.log({height:metrics.height,width:metrics.platformWidth,storeys:metrics.eaves.length,steps:metrics.stairRisers.map(r=>r.length)});
  console.log({bells:metrics.bells,landing:metrics.surfaceHits,westGateRows:metrics.westGateRows});
  if(metrics.bells.corners!==36||metrics.bells.chains!==20||metrics.bells.disks!==74||metrics.bells.door!==5400)throw new Error('Bell distribution failed');
  if(metrics.doorLevels.length!==9||metrics.doorLevels.some((s,i)=>s.openings!==12||Math.abs(s.height-(108-4.5*i)*.2728*.14)>.002))
    throw new Error('Pagoda door heights or openings failed: '+JSON.stringify(metrics.doorLevels));
  if(metrics.surfaceHits.some(n=>n!==1))throw new Error('The platform must have one walking surface');
  if(Object.keys(metrics.gateTrees).length!==4||Object.values(metrics.gateTrees).some(g=>g.count<2||g.min<14.99||g.max>20.51))throw new Error('Mature locust crowns at the four gates failed scale check');
  const ends=metrics.roofEnds;
  if(metrics.cornerDecks.length!==4||metrics.cornerDecks.some(c=>c.posts===0||c.columnBases===0||c.unsupported!==0))throw new Error('Corner gallery feet must land on the deck');
  if(metrics.cloisterPassages.length!==2||metrics.cloisterPassages.some(g=>g.uncovered||g.obstructions))throw new Error('Cloister roof coverage or passage clearance failed: '+JSON.stringify(metrics.cloisterPassages));
  const hall=metrics.hallAndCourts;
  const actual=[...hall.base,...hall.columns,...hall.roof,...hall.upperRoof,hall.northOfTower],expected=[54,25,50,21,64,31.5,56,24,94];
  if(actual.some((v,i)=>!Number.isFinite(v)||Math.abs(v-expected[i])>.002))throw new Error('Hall foundation, timber grid, eaves or position failed: '+actual);
  if(hall.gallery.posts!==26||hall.gallery.unseated||hall.gallery.uncovered||hall.gallery.blocked)throw new Error('Hall gallery supports or circulation failed: '+JSON.stringify(hall.gallery));
  if(!hall.rails.sides.every(Boolean)||hall.rails.entrances.some(Boolean))throw new Error('Hall balustrade coverage or access failed');
  const crossing=metrics.southBridge;
  if(!crossing.clearOpening||!crossing.hasAbutment||crossing.lanes.some(([near,crown,far])=>
    ![near,crown,far].every(Number.isFinite)||Math.abs(near-1.20)>.015||crown<1.5||Math.abs(far+.16)>.025))
    throw new Error('South bridge deck or waterway failed: '+JSON.stringify(crossing));
  if(hall.stairs.length!==4)throw new Error('Four flights must reach the hall');
  for(const stair of hall.stairs){
    const side=stair.name.includes('侧廊'),count=side?8:11,rise=(1.65-(side?.38:0))/count;
    if(!stair.joins||!stair.flat||!stair.headroom||stair.levels.length!==count||
      stair.levels.some((y,i)=>y===null||Math.abs(y-(1.65-i*rise))>.002))throw new Error('Hall stair profile failed: '+JSON.stringify(stair));
  }
  for(const side of ['东','西']){
    const row=hall.courts.filter(c=>c.side===side);
    if(row.length!==8||row.filter(c=>c.z<29.8).length!==5||hall.wings!==48)throw new Error('Monastic court layout failed');
  }
  if(Math.abs(metrics.towerToWalls.south-120.7)>.001||Math.abs(metrics.towerToWalls.north-180.3)>.001)throw new Error('Tower to precinct wall dimensions failed');
  console.log(ends);
  // Three roofed perimeter gates, three inner gates, Buddha hall and four corner pavilions.
  if(ends.ornaments!==22||ends.bases!==ends.ornaments||ends.southGate.length!==2||
    ends.southGate.some(e=>!e.curlsInward||e.depth<.35||e.height<1.1||e.height>1.4))throw new Error('Roof ends and bases failed geometry check');
  if(metrics.westGateRows.length!==3||metrics.westGateRows.some(({z,columns},i)=>Math.abs(z-[-6.15,-.65,6.15][i])>.001||columns.length!==8||columns.some((x,j)=>Math.abs(x-(-13.65+j*3.9))>.001)))throw new Error('West gate grid failed');
  if(Math.abs(metrics.platformWidth-38.2)>.001||Math.abs(metrics.platformHeight-2.2)>.001||metrics.eaves.length!==9
    ||Math.abs(metrics.height-153.3136)>.001||metrics.stairRisers.length!==4||metrics.stairRisers.some(a=>a.length!==14||a.some((h,i)=>Math.abs(h-(i+1)*2.2/14)>.0001)))throw new Error('Geometry datum check failed');
  await evaluate("document.getElementById('research').click()");
  if(!await evaluate("document.getElementById('notes').open"))throw new Error('Notes did not open');
  await evaluate("document.querySelector('#notes details').open=true;document.querySelectorAll('.reference-grid img').forEach(img=>img.loading='eager')");
  let referenceImages=0;
  for(let n=0;n<40&&referenceImages<20;n++){
    await delay(100);
    referenceImages=await evaluate("Array.from(document.querySelectorAll('.reference-grid img')).filter(img=>img.complete&&img.naturalWidth>0).length");
  }
  if(referenceImages!==20)throw new Error('Reference image gallery failed');
  await evaluate("document.getElementById('close').click()");
  const views=['overview','pagoda','forecourt','south-gate','hall','plan','elevation','wind-bell','finial','gate-trees','court-ground','chiwei','brackets','corner-gallery','cloister-gate','monastic-courts','hall-gallery','hall-side-stairs','south-bridge','hall-balustrade','hall-column-brackets','bridge-post','monastic-door','north-gate','court-trees'];
  for(const [i,name] of views.entries()){
    await evaluate('temple.setView('+i+',false)');await delay(380);
    if(await evaluate('temple.activeView')!==i)throw new Error('View did not switch');
    const img=await send('Page.captureScreenshot',{format:'jpeg',quality:91});
    await writeFile(new URL('./'+name+'.jpg',import.meta.url),Buffer.from(img.data,'base64'));
    console.log(name);
  }
  // Inspect the deck from above at a grazing angle as in the reported artifact.
  await evaluate('temple.setView(2,false)');
  await send('Input.dispatchMouseEvent',{type:'mousePressed',x:700,y:500,button:'left',buttons:1,clickCount:1});
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:735,y:580,button:'left',buttons:1});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:735,y:580,button:'left',buttons:0});
  await delay(800);
  const deck=await send('Page.captureScreenshot',{format:'jpeg',quality:91});
  await writeFile(new URL('./terrace.jpg',import.meta.url),Buffer.from(deck.data,'base64'));
  await evaluate("document.body.classList.remove('clean');temple.setView(0,false)");
  const buttonViews=selector=>evaluate("Array.from(document.querySelectorAll("+JSON.stringify(selector)+"),b=>Number(b.dataset.view))");
  const shortcuts=await buttonViews('#views button');
  const atlasViews=(await buttonViews('#atlas button[data-view]')).sort((a,b)=>a-b);
  if(shortcuts.length!==7||shortcuts.some((v,i)=>v!==i)||atlasViews.length!==23||atlasViews.some((v,i)=>v!==i))
    throw new Error('Incorrect camera index');
  const introFits=async()=>evaluate(`(()=>{
    const rect=q=>document.querySelector(q).getBoundingClientRect();
    const text=document.querySelector('.site-intro'),style=getComputedStyle(text);
    const intro=text.getBoundingClientRect(),brand=rect('.identity'),actions=rect('.actions');
    const title=rect('.identity h1'),seal=rect('.identity .seal'),era=document.querySelector('.identity small');
    const eraBox=era.getBoundingClientRect();
    return Math.abs(title.top-seal.top)<1&&Math.abs(title.bottom-seal.bottom)<1
      &&era.textContent==='北魏 / 洛阳'&&eraBox.bottom<=title.top
      &&Math.abs((eraBox.left+eraBox.right-title.left-title.right)/2)<1
      &&getComputedStyle(document.querySelector('#view-title'),'::after').content==='none'
      &&title.right<=actions.left&&actions.right<=innerWidth
      &&intro.top>=brand.bottom&&intro.top>=actions.bottom&&intro.left>=0&&intro.right<=innerWidth
      &&intro.bottom<rect('footer').top&&text.childElementCount===0&&style.textDecorationLine==='none'
      &&style.color==='rgb(255, 255, 255)'&&style.textShadow!=='none'&&style.backgroundColor==='rgba(0, 0, 0, 0)'
      &&getComputedStyle(text,'::before').content==='none';
  })()`);
  if(!await introFits())throw new Error('Desktop introduction layout failed');
  if(await evaluate("document.getElementById('views').scrollWidth>document.getElementById('views').clientWidth"))
    throw new Error('Desktop view shortcuts overflow their row');
  await delay(400);
  await captureViewer('viewer');
  const selectionClip=await evaluate(`(()=>{
    const r=document.querySelector('#views [aria-current="true"]').getBoundingClientRect();
    return {x:r.x-6,y:r.y-6,width:r.width+12,height:r.height+12,scale:2};
  })()`);
  const selection=await send('Page.captureScreenshot',{format:'png',clip:selectionClip});
  await writeFile(new URL('./view-selection.png',import.meta.url),Buffer.from(selection.data,'base64'));
  await evaluate("document.getElementById('open-atlas').click()");
  await delay(250);
  if(!await evaluate("document.getElementById('atlas').open"))throw new Error('View index did not open');
  await captureViewer('viewer-atlas');
  await evaluate("document.querySelector('#atlas [data-view=\"7\"]').click()");
  if(!await evaluate("!document.getElementById('atlas').open && temple.activeView===7 && document.querySelector('#atlas [aria-current=true]').dataset.view==='7'"))
    throw new Error('Detail camera selection failed');
  await evaluate("temple.setView(0,false);document.querySelector('#notes details').open=false;document.getElementById('research').click();document.querySelector('#notes .paper').scrollTop=0");
  await delay(250);
  await captureViewer('viewer-notes');
  const jumped=await evaluate(`(()=>{
    const menu=document.getElementById('chapter');
    const section=Array.from(document.querySelectorAll('#notes h3')).findIndex(h=>h.textContent==='资料出处');
    menu.value=String(section);menu.dispatchEvent(new Event('change'));
    const target=document.querySelectorAll('#notes h3')[section].getBoundingClientRect();
    const page=document.querySelector('#notes .paper').getBoundingClientRect();
    return target.top>=page.top-1 && target.bottom<=page.bottom+1;
  })()`);
  if(!jumped)throw new Error('Research chapter jump failed');
  await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  if(await evaluate("document.getElementById('notes').open"))throw new Error('Escape did not close research');
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
  await evaluate("document.getElementById('open-atlas').click();document.querySelector('#atlas [data-view=\"22\"]').scrollIntoView({block:'nearest'})");
  await delay(240);
  if(!await evaluate(`(()=>{
    const button=document.querySelector('#atlas [data-view="22"]');
    const r=button.getBoundingClientRect();
    return r.top>=0 && r.bottom<=innerHeight && r.left>=0 && r.right<=innerWidth && document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')===button;
  })()`))throw new Error('Last view inaccessible in mobile atlas');
  await evaluate("document.querySelector('#atlas [data-view=\"22\"]').click()");
  if(await evaluate('temple.activeView')!==22)throw new Error('Mobile detail selection failed');
  await evaluate("document.querySelectorAll('#views button')[2].click()");
  await delay(1000);
  if(await evaluate('temple.activeView')!==2||await evaluate('document.documentElement.scrollWidth>innerWidth'))throw new Error('Narrow viewport navigation failed');
  if(!await introFits())throw new Error('Mobile introduction layout failed');
  await captureViewer('viewer-mobile');
  for(const [width,height] of [[320,568],[844,390]]){
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true});
    if(!await introFits())throw new Error('Title or introduction overlap at '+width+'×'+height);
  }
  await writeFile(new URL('./measurements.json',import.meta.url),JSON.stringify({metrics,checkedViews:views,referenceImages,smallViewport:[390,844],errors},null,2));
  if(errors.length)throw new Error(errors.join('\n'));
}finally{
  if(socket?.readyState===1){await send('Browser.close').catch(()=>{});socket.close();}
  chrome.kill();
}
}
await check();

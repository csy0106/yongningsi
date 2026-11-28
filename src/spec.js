// Metres, Y up. East is +X and north is -Z. Ground outside the pagoda is Y=0.
export const site = {
  width: 212, length: 301, wallThickness: 1.5,
  towerZ: 29.8, hallZ: -64.2, terrace: 38.2, terraceHeight: 2.2,
  chi: 0.2728, finialBase: 490 * 0.2728, summit: 562 * 0.2728,
  stairWidth: 4.5, stairRun: 8.3, stairCount: 14,
};
// The footing follows Qian Guoxiang. Eaves and relative position are scaled
// from the supplied north-up courtyard plan. The timber frame is conjectural.
export const hallPlan={
  baseW:54,baseD:25,frameW:50,frameD:21,roofW:64,roofD:31.5,
  innerW:43.4,innerD:14.4,upperRoofW:56,upperRoofD:24,
  floor:1.65,sideEntryZ:9.2,cloisterFloor:.38,
  frontSteps:{offset:50*2/9,width:5.1,count:11,going:.38},
  sideSteps:{width:3.64,count:8,going:.355,landing:.52},
};
// North/south limits in metres. The detached northern court opens south.
export const monasticCourts=[
  [-145,-114.5],[-107.5,-77.9],[-77.9,-48.3],[-48.3,-18.7],[-18.7,11],
  [48.8,78.4],[78.4,108],[108,137.6],
];
// Use Wang's proportional series. Distribute the height of the platform over the
// eight intermediate assemblies to anchor the roof apex to the exterior ground datum.
export const stages = Array.from({length:9}, (_,i) => ({
  span: (108-4.5*i)*site.chi,
  column: (36-2.25*i)*site.chi,
  assembly: (26.73*site.chi) - site.terraceHeight/8,
}));
// 1994 west gate investigation, p. 2. Use the west gate as the analogue
// for the more poorly documented east gate and mirror its depth axis.
export const westGate={bay:3.9,bays:7,innerDepth:6.8,outerDepth:5.5,wallThickness:1.25};
// Foundation and column pits recorded at the south gate (Qian Guoxiang, 2017).
export const southGate={baseW:45.5,baseD:19.1,floor:1.2,depthBay:6.85,bays:[4.95,5.6,5.6,5.6,5.6,5.6,4.95]};
export const refs = [
  ['九层门扇与檐下构件 · 正立面复原参考','b7fd5266d0160924ab1869fd135f22fae6cd7a899e86.webp'],
  ['永宁寺在北魏洛阳城中的位置','9922720e0cf3d7ca3840843436e7121b6963a9cd.jpg'],
  ['正面参考','d000baa1cd11728b47105ffb0fa4d4cec3fdfd0386eb.webp'],
  ['斜视参考','c8177f3e6709c93d70cfe52d5865efdcd100bba1feea.webp'],
  ['寺院布局','d788d43f8794a4c27d1e23f2c9ac0cd5ad6edcc493eb.webp'],
  ['遗址院落范围示意 · 无用研究社','assets/precinct-plan.jpg'],
  ['佛殿重檐与外柱廊 · 斜视参考','assets/hall-reference.png'],
  ['塔基近景','assets/base-reference.png'],
  ['展陈模型','4fe15f6034a85edfbd8af8e60c540923df5475c5.jpg'],
  ['展陈模型檐部','3b2cc0cec3fdfc03cd7be57d913f8794a6c226c0.jpg'],
];
export const studyPlates=[
  ['王贵祥讲座海报','676c4e13e69b4fd1b62f78530164bcd1.png'],
  ['塔刹与莲座','c3226885gy1hcur75x40dj20u018zq8x.jpg'],
  ['立面、木构与夯土','c3226885gy1hcur77aw17j20u018z44t.jpg'],
  ['塔心内圈柱网','c3226885gy1hcur787hj9j20u018zgsy.jpg'],
  ['地基、塔基与塔心','v2-709e55522b14e5c45bbaa3f956289f43_r.jpg'],
  ['平坐层与檐层','c3226885gy1hcur7a524bj20u018zq9l.jpg'],
  ['塔内功能推测','c3226885gy1hcur7alwl7j20u018zjya.jpg'],
  ['转角铺作推测','c3226885gy1hcur7b206vj20u018zwly.jpg'],
  ['北魏薛怀吉墓石构件','c3226885gy1hcur7bfhaoj20u018zdku.jpg'],
  ['北齐库狄回洛墓木构件','c3226885gy1hcur7btydvj20u018zn2v.jpg'],
];

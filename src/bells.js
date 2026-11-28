import * as T from 'three';
import {mat} from './materials.js';

const turn=(profile,n)=>new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),n);
// Cross-section begins on the INSIDE of the skirt, turns around the thick lip,
// and ends at the crown. The mouth remains open from below.
const body=turn([[0,.53],[.095,.50],[.16,.43],[.203,.27],[.25,.11],[.296,.018],
  [.312,0],[.333,.014],[.334,.029],[.329,.041],[.302,.069],[.257,.143],
  [.237,.215],[.242,.222],[.239,.234],[.232,.237],[.22,.29],
  [.193,.441],[.198,.447],[.194,.460],[.188,.465],[.171,.513],
  [.119,.561],[.069,.587],[.061,.618],[0,.618]],48);
body.name='风铎铸铜壳';
const link=new T.TorusGeometry(.059,.014,7,16);
const vaneShape=new T.Shape();
vaneShape.moveTo(0,0);vaneShape.quadraticCurveTo(.039,-.071,.115,-.156);
vaneShape.quadraticCurveTo(.084,-.249,0,-.357);
vaneShape.quadraticCurveTo(-.084,-.249,-.115,-.156);
vaneShape.quadraticCurveTo(-.039,-.071,0,0);
const vane=new T.ExtrudeGeometry(vaneShape,{depth:.013,bevelEnabled:true,bevelSize:.006,bevelThickness:.004,bevelSegments:1,curveSegments:5});

export function windBell(b,x,y,z,s,yaw=0){
  // Rolled suspension links in alternating planes meet the cast crown eye.
  for(let i=0;i<3;i++)b.piece(link,mat.iron,x,y-(.033+.106*i)*s,z,s,1.27*s,s,yaw+i*Math.PI/2);
  const foot=y-.927*s;
  b.piece(link,mat.bellMetal,x,foot+.632*s,z,s,s,s,yaw+Math.PI/2);
  b.piece(body,mat.bellMetal,x,foot,z,s,s,s,yaw);
  b.stick(mat.iron,[x,foot+.54*s,z],[x,foot-.11*s,z],.032*s);
  b.ball(mat.bellInside,x,foot+.062*s,z,.119*s,.155*s,.119*s);
  b.piece(vane,mat.bellMetal,x,foot-.102*s,z,s,s,s,yaw+.34);
}

// Separate small fittings for the leaves of the doors. The two opposed slots
// at the open bottom are cut into the geometry, so they read in silhouette.
export const doorBell=turn([[.024,0],[.041,.009],[.044,.035],[.034,.057],[.014,.072],
  [.011,.091],[.014,.10],[0,.103]],10);
doorBell.name='门扉小金铃';
const lip=doorBell.attributes.position;
for(let i=0;i<lip.count;i++){
  const y=lip.getY(i),a=Math.atan2(lip.getX(i),lip.getZ(i));
  if(y<.015)lip.setY(i,y+.023*Math.pow(Math.abs(Math.cos(a)),18));
}
doorBell.computeVertexNormals();
export const bellDetails=[
  [doorBell,turn([[.04,0],[.044,.035],[.034,.057],[0,.103]],6)],
  [body,turn([[0,.53],[.30,.018],[.334,.025],[.24,.22],[.17,.51],[0,.618]],12)],
  [link,new T.TorusGeometry(.059,.014,4,8)],
];

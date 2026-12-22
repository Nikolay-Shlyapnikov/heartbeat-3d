import * as T from 'three';
import {scene,camera,state as s,maps,run} from './space.js';
scene.background=new T.Color(0x171312);
scene.fog=new T.FogExp2(0x211c1a,.027);
const solid=color=>new T.MeshBasicMaterial({color});
const brass=solid(0xf6c48a),black=solid(0x211d1a),ivory=solid(0xffebc6);
function box(parent,x,y,z,w,h,d,mat){
 const b=new T.Mesh(new T.BoxGeometry(w,h,d),mat);
 b.position.set(x,y,z);parent.add(b);return b
}
const deck=new T.Group();scene.add(deck);
for(let j=-4;j<19;j++){
 const z=-2*j;
 for(const sign of [-1,1]){
 box(deck,sign*5.34,0,z,.32,16,.48,black);
 box(deck,sign*5.16,0,z,.035,16,.04,brass);
 box(deck,sign*4.86,0,z,.02,.025,2,ivory);
 box(deck,sign*5.44,0,z-1,.04,16,1.98,solid(j%2?0x39312b:0x493d32));
 }
 for(const v of [-1,1]){
 const arch=new T.Mesh(new T.TorusGeometry(5.17,.034,6,64,Math.PI),brass);
 arch.position.set(0,2.4*v,z);arch.scale.y=v;deck.add(arch);
 box(deck,0,v*7.7,z,11,.16,.3,black);
 }
 box(deck,0,0,z,10.4,.01,.018,solid(0x645342));
}
const floor=new T.Mesh(new T.PlaneGeometry(11,90),new T.MeshBasicMaterial({color:0x100e0c,transparent:true,opacity:.73}));
floor.rotation.x=-Math.PI/2;floor.position.z=-20;scene.add(floor);
function room(map){
 const root=new T.Group();scene.add(root);
 const doors=[];
 for(const sign of [-1,1]){
 const door=new T.Group();root.add(door);doors.push(door);
 for(const v of [-1,1]){
 const geo=new T.PlaneGeometry(4.1,4.61),uv=geo.attributes.uv;
 for(let j=0;j<4;j++)uv.setX(j,uv.getX(j)*.5+(sign>0?.5:0));
 const panel=new T.Mesh(geo,new T.MeshBasicMaterial({map}));
 panel.position.set(sign*2.05,v*2.35,0);panel.scale.y=v;door.add(panel);
 box(door,sign*2.05,v*4.69,0,4.12,.04,.12,ivory);
 for(const x of [0,4.12])box(door,sign*x,v*2.35,0,.033,4.7,.1,brass);
 const mirror=new T.Mesh(new T.PlaneGeometry(8.2,4.61),new T.MeshBasicMaterial({map,color:0x786355}));
 mirror.position.set(sign*5.12,v*2.35,3.8);mirror.rotation.y=-sign*Math.PI/2;mirror.scale.set(-1,v,1);root.add(mirror)
 }
 }
 return {root,doors}
}
const rooms=maps.map(room);
let x=0,y=0,m=0;
run((time,k,n,f)=>{
 x+=(s.x-x)*k;y+=(s.y-y)*k;m+=(Number(s.mode)-m)*k;
 const dist=Math.max(9.8,9.3/camera.aspect);
 const length=dist+3;
 const walk=length*f;
 deck.position.z=walk%2;
 camera.position.set(x*1.35+.32*Math.sin(time*.6),2.28+.47*y+.06*Math.sin(walk*2),0);
 camera.lookAt(x*.42+Math.sin(time*.75)*m*6,1.94+m*2.3,-dist);
 rooms.forEach(({root,doors},i)=>{
 const current=Math.abs(n)%2===i;
 root.position.z=walk-dist-(current?0:length);
 const open=current?T.MathUtils.smoothstep(walk,dist-6,dist-.7):0;
 doors.forEach((door,j)=>door.position.x=(j?1:-1)*open*5.4)
 })
});

import {meadow,plantingShade} from './meadow.js';
import {grove} from './grove.js';
import * as T from 'three';

export const edge=5.95, water=-.48;
export function addQuay(scene,wind,dusk){
 meadow(scene);
 const shade=plantingShade();
 let seed=873;
 const random=()=> (seed=seed*16807%2147483647)/2147483647;
 const stone=[],leaves=[],light=[],temp=new T.Object3D();
 function put(batch,x,y,z,w,h,d,color,rz=0){
  temp.position.set(x,y,z);
  temp.rotation.set(0,batch===leaves?random()*6:0,rz);
  temp.scale.set(w,h,d);temp.updateMatrix();
  batch.push([temp.matrix.clone(),new T.Color(color)]);
 }
 const box=(...args)=>put(stone,...args);
 let hedgeSeed=42;
 const hedgeRand=()=> (hedgeSeed=hedgeSeed*16807%2147483647)/2147483647;
 const {cluster:hedge,finish:finishHedge}=grove(scene,hedgeRand,wind);

 const glow=new T.ShaderMaterial({
  uniforms:{dusk},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:'varying vec2 p;void main(){p=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'uniform float dusk;varying vec2 p;void main(){float r=length(p);gl_FragColor=vec4(1.,.51,.17,exp(-r*12.)*dusk);}'
 });
 const bulb=new T.PlaneGeometry(.92,.92);
 const iron=0x303131;
 for(let j=0;j<90;j++){
  const x=j*.54-24;
  const radius=.56+random()*.45;
  const z=-8+random()*2;
  const green=new T.Color(random()>.5?0x536136:0x455536);
  for(let k=0;k<52;k++){
   const h=hedgeRand();
   hedge(new T.Vector3(x+hedgeRand()-.5,h*radius,z+hedgeRand()),.34+.42*hedgeRand(),green.clone().multiplyScalar(.53+h*.55));
  }
 }
 for(let side of [-1,1]){
  box(side*13.4,.001,-1.6,17,.018,11.55,0x74773d);
  box(side*13.4,.01,4.2,17,.026,.055,0xc0ad92);
  for(let i=0;i<320;i++){
   const x=side*(5+random()*16);
   put(leaves,x,.13,3.83+random()*.25,.24,.14+random()*.16,.23,random()>.5?0x51602d:0x79833c);
  }
 }
 box(0,-.21,-4,52,.411,19.84,0xafa695);
 // Granite courses with staggered joints, a dark tide mark and coping.
 for(let i=-54;i<=54;i++){
  const x=i*.48;
  for(let j=0;j<4;j++){
   const tint=new T.Color(0x958477).multiplyScalar((.76+random()*.32)*(.35+j*.21));
   box(x+j%2*.24,water+.055+.112*j,edge-.051,.476,.109,.102,tint);
  }
  box(x,-.018,edge-.06,.477,.05,.18,0xc0ad92);
  for(let j=0;j<5;j++)box(x+j%2*.24,-.008,edge-.27-.25*j,.478,.018,.248,new T.Color(0xb7aa96).multiplyScalar(.82+.18*random()));
 }
 // Continuous railing with cast posts.
 for(const h of [.052,.104,.153])box(0,h,edge-.13,52,.009,.009,iron);
 for(let i=-65;i<=65;i++){
  box(i*.38,.077,edge-.13,.014,.16,.014,iron);
  box(i*.38,.015,edge-.13,.028,.03,.028,iron);
 }
 for(let i=-8;i<=8;i++){
  const x=i*2.7+.15;
  box(x,.42,5.55,.02,.84,.02,iron);
  box(x,.08,5.55,.046,.16,.046,iron);
  box(x,.865,5.55,.093,.017,.093,iron);
  const halo=new T.Mesh(bulb,glow);
  halo.position.set(x,.808,5.61);scene.add(halo);
  put(light,x,.805,5.55,.065,.093,.065,0xffe6a3);
  for(const s of [-1,1])box(x+.62+s*.115,.036,5.21,.025,.07,.092,iron);
  for(let j=0;j<3;j++)box(x+.62,.078,5.17+.04*j,.35,.017,.035,0x935633);
  box(x+.62,.13,5.146,.35,.079,.016,0x854826);
 }

 const {tree,finish,cluster}=grove(scene,random,wind);
 for(let i=-10;i<=10;i++){
  const x=i*2.35-.55;
  box(x,.032,4.89,1.52,.07,.46,0x786957);
  box(x,.078,4.89,1.48,.065,.42,0x434b27);
  for(let k=0;k<55;k++)put(leaves,x+random()*1.41,.138,4.77+random()*.25,.094,.056+random()*.075,.1,random()>.5?0x677133:0x505825);
  for(let j=0;j<80;j++){
   cluster(new T.Vector3(x+random()*1.42,.19,4.78+random()*.25),.11+random()*.142,new T.Color(j%3?0x667835:0xa2a251));
  }
  const h=1.04+random()*.73;
  shade.plant(x,4.88,h);tree(x,4.88,h);
 }
 for(let i=-17;i<=17;i++){
  const x=i*1.32;
  if(Math.abs(x)>5.2){
   const z=random()*3.5-1,h=1.08+random()*.58;
   shade.plant(x,z,h);tree(x,z,h);
  }
 }
 finish();finishHedge();
 function batch(items,geo,material){
  const mesh=new T.InstancedMesh(geo,material,items.length);
  items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)});
  mesh.castShadow=mesh.receiveShadow=items!==light;
  scene.add(mesh);
 }
 const foliage=new T.MeshLambertMaterial();
 foliage.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 leaf;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nleaf=position;');
  shader.fragmentShader='varying vec3 leaf;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec3 grid=floor(leaf*10.);
   float n=fract(sin(dot(grid,vec3(12.32,54.32,22.17)))*2346.1);
   if(n<.18)discard;
   diffuseColor.rgb*=.55+n*.85;
  `);
 };
 const matte=new T.MeshLambertMaterial();
 matte.onBeforeCompile=shader=>{
  shader.uniforms.contact={value:shade.map};
  shader.uniforms.dusk=dusk;
  shader.vertexShader='varying vec3 street;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nstreet=(instanceMatrix*vec4(position,1.)).xyz;');
  shader.fragmentShader='uniform sampler2D contact;uniform float dusk;varying vec3 street;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 st=street.xz;
   vec2 tile=abs(fract(st*vec2(2.,3.))-.5);
   float grain=fract(sin(dot(floor(st*130.),vec2(11.9,82.7)))*3982.);
   if(street.y<.03&&street.z<5.7){
    float lawn=step(4.96,abs(st.x))*step(st.y,.012)*step(.002,street.y);
    float joint=smoothstep(.456,.5,max(tile.x,tile.y));
    diffuseColor.rgb*=mix(.91+.14*grain-.24*joint,.53+grain*.58,lawn);
    diffuseColor.rgb*=.43+.57*smoothstep(1.5,4.85,length(st));
    float bed=length(vec2(max(0.,abs(mod(st.x+1.725,2.35)-1.175)-.76),max(0.,abs(st.y-4.89)-.23)));
    diffuseColor.rgb*=.45+.55*smoothstep(.0,.28,bed);
    float lamp=length(vec2(mod(st.x+1.20,2.70)-1.35,st.y-5.55));
    diffuseColor.rgb*=.56+.44*smoothstep(.0,.135,lamp);
    diffuseColor.rgb*=texture2D(contact,vec2(.5+st.x/32.,(6.-st.y)/8.)).r;
    diffuseColor.rgb+=dusk*vec3(1.,.51,.18)*exp(-lamp*2.9);
   }
  `);
 };
 
 batch(stone,new T.BoxGeometry(),matte);
 batch(leaves,new T.IcosahedronGeometry(1,0),foliage);
 batch(light,new T.BoxGeometry(),new T.MeshBasicMaterial());
}

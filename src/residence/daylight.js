import * as T from 'three';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';

export function daylight(scene,renderer){
 const fill=new T.HemisphereLight(0xfffaff,0xbfb0a3,.88);
 const sun=new T.DirectionalLight();
 scene.add(fill,sun);
 renderer.shadowMap.enabled=true;
 renderer.shadowMap.type=T.PCFShadowMap;
 sun.castShadow=true;
 sun.shadow.mapSize.set(2048,2048);
 Object.assign(sun.shadow.camera,{left:-14,right:14,top:11,bottom:-11,near:.1,far:52});
 sun.shadow.camera.updateProjectionMatrix();
 sun.shadow.normalBias=.006;
 sun.shadow.bias=-.00009;
 sun.shadow.radius=2.2;
 const loader=new HDRLoader();
 const uniforms={dome:{value:null},yaw:{value:0},exposure:{value:1},loaded:{value:0}};
 const names=['kloofendal_48d_partly_cloudy_puresky','qwantani_dusk_2_puresky'];
 const skies=[];
 let selected=-1;
 function apply(i){
  selected=i;
  const hdr=skies[i],yaw=i?.63:.295;
  const az=(i?.60986:.59473)-yaw;
  const pitch=i?.24:.837;
  sun.position.set(-Math.sin(az*Math.PI*2)*Math.cos(pitch),Math.sin(pitch),-Math.cos(az*Math.PI*2)*Math.cos(pitch)).multiplyScalar(23);
  sun.color.set(i?0xffbc82:0xffe6c6);
  sun.intensity=i?1.64:3.36;
  fill.intensity=i?.68:.79;
  fill.color.set(i?0xffdfd6:0xd9eaff);
  uniforms.dome.value=hdr||null;uniforms.yaw.value=yaw;
  uniforms.exposure.value=i?.30:1.98;
  uniforms.loaded.value=hdr?1:0;
  scene.environment=hdr||null;
  scene.environmentIntensity=i?.13:.16;
  scene.environmentRotation.y=(yaw-.25)*Math.PI*2;
  scene.fog=new T.FogExp2(i?0xd4aca0:0xc2d5dd,.006);
  scene.traverse(obj=>{
   const u=obj.material?.uniforms;
   if(u?.land) Object.assign(u,uniforms);
  });
 }
 function load(i){
  loader.load(window.skies?.[i]||'./media/sky/'+names[i]+'.hdr',tex=>{
   tex.mapping=T.EquirectangularReflectionMapping;
   tex.wrapS=T.RepeatWrapping;
   skies[i]=tex;
   if(selected===i)apply(i);
  });
 }
 apply(0);load(0);load(1);
 return {uniforms,change(i){if(i!==selected)apply(i)}};
}

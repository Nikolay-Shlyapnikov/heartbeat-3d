import * as T from 'three';

// Mortar courses use local facade coordinates so the brick bonds line up across openings.
function masonry(photo){
 const mat=new T.MeshStandardMaterial({roughness:.89});
 mat.onBeforeCompile=shader=>{
  shader.uniforms.source={value:photo};
  shader.vertexShader='varying vec3 brickPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   brickPos=(instanceMatrix*vec4(position,1.)).xyz;
  `);
  shader.fragmentShader='uniform sampler2D source;varying vec3 brickPos;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 st=vec2(brickPos.x+brickPos.z,brickPos.y);
   vec2 course=st*vec2(23.,76.);
   vec2 px=fwidth(course);
   course.x+=mod(floor(course.y),2.)*.5;
   vec2 f=fract(course);
   vec2 dist=min(f,1.-f);
   float vis=1.-smoothstep(.38,1.3,px.y);
   float grout=1.-smoothstep(.0,.11,min(dist.x*3.,dist.y));
   float stain=fract(sin(dot(floor(course),vec2(4.7,12.41)))*2192.54);
   vec2 tile=1.-abs(2.*fract(st*vec2(1.7,.32))-1.);
   vec3 tex=texture2D(source,vec2(.148,.56)+tile*vec2(.036,.4)).rgb;
   diffuseColor.rgb*=clamp(.65+tex.r*.85,.77,1.19)*mix(1.,.79+.31*stain,vis);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.32,.28,.24),grout*vis*.54);
   diffuseColor.rgb*=.72+.28*smoothstep(0.,2.2,brickPos.y);
  `);
 };
 return mat;
}

function glazing(photo,sky,evening){
 return new T.ShaderMaterial({
  uniforms:{photo:{value:photo},land:{value:sky},dusk:{value:evening}},
  vertexShader:`
   varying vec2 coord;
   varying vec3 pos,N;
   varying float id;
   void main(){
    coord=uv;
    vec4 world=modelMatrix*instanceMatrix*vec4(position,1.);
    pos=world.xyz;
    N=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);
    id=float(gl_InstanceID);
    gl_Position=projectionMatrix*viewMatrix*world;
   }`,
  fragmentShader:`
   uniform sampler2D land,photo,dome;uniform float yaw,exposure,loaded;
   uniform float dusk;
   varying vec2 coord;
   varying vec3 pos,N;
   varying float id;
   float random(float x){return fract(sin(x*13.171)*3154.5);}
   void main(){
    vec3 eye=normalize(pos-cameraPosition);
    float seed=random(id+1.),room=random(id+5.);
    vec3 n=normalize(N);
    vec3 ray=reflect(eye,n);
    float incidence=abs(dot(eye,n));
    vec2 p=coord;
    // Sample the photographed glazing and a moving reflection of the opposite skyline.
    vec2 sampleUV=vec2(.202+p.x*.082,.801+p.y*.107-.019*p.x);
    vec3 base=texture2D(photo,sampleUV).rgb;
    float azimuth=atan(ray.x,ray.z)*.15915;
    vec2 envUV=vec2(.5+sin(azimuth*6.28)*.46,clamp(.57+ray.y*1.35+.025*(room-.5),.05,.99));
    vec3 env=texture2D(land,envUV).rgb;
    vec3 sky=mix(vec3(.63,.74,.85),vec3(.82,.5,.32),dusk);
    vec2 skyUV=vec2(yaw-atan(ray.x,-ray.z)*.159155,.5+asin(clamp(ray.y,0.,1.))*.31831);
    vec3 hdr=texture2D(dome,skyUV).rgb*exposure;
    sky=mix(sky,sqrt(hdr/(1.+hdr)),loaded);
    env=mix(env,sky,smoothstep(-.04,.085,ray.y));
    float fr=.16+.49*pow(1.-incidence,2.);
    float lit=step(.967-.105*dusk,room);
    vec2 interior=p+vec2(dot(eye,cross(n,vec3(0,1,0))),eye.y)*.14;
    float curtains=step(interior.x,seed*.39)+step(1.-seed*.21,interior.x);
    float blind=step(1.-random(id+7.)*.53,p.y)*step(.76,seed);
    vec3 inside=base*base*(.16+.31*seed)+vec3(.008,.015,.022);
    inside+=vec3(.07,.063,.056)*(curtains*(.7+.3*sin(interior.x*77.))+blind);
    inside+=lit*mix(vec3(1.,.42,.12),vec3(.98,.77,.53),random(id+3.))*(.32+.7*seed)*(.45+.55*p.y);
    inside*=.77+.23*smoothstep(.04,.31,p.y);
    vec3 col=mix(inside,env*env,fr+.09*seed);
    col*=.55+.45*smoothstep(.0,.09,min(min(p.x,p.y),min(1.-p.x,1.-p.y)));
    gl_FragColor=vec4(col,1.);
   }`
 });
}

export function buildings(){
 const loader=new T.TextureLoader();
 const photos=['house','view'].map(name=>loader.load(window.renders?.[name]||'./media/moscow/'+name+'.jpg'));
 const brick=masonry(photos[0]);
 return [0,1].map(index=>{
  const group=new T.Group(),dummy=new T.Object3D();
  const rows=index?16:22,cols=index?14:20,depth=index?7:5,unit=.43,H=rows*.36,W=cols*unit,D=depth*unit;
  const wall=[],trim=[],glass=[];
  function box(batch,x,y,z,w,h,d,color,angle=0){
   dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.y=angle;dummy.updateMatrix();
   batch.push([dummy.matrix.clone(),new T.Color(color)]);
  }
  const metal=0x323234;
  box(trim,0,H/2,0,W-.12,H,D-.12,0x211f20);
  for(let face=0;face<4;face++){
   const a=face*Math.PI/2,c=Math.cos(a),s=Math.sin(a),count=face%2?depth:cols,L=count*unit,B=(face%2?W:D)/2;
   const panel=(batch,x,y,z,w,h,d,color)=>box(batch,c*x+s*(B+z),y,c*(B+z)-s*x,w,h,d,color,a);
   for(let j=0;j<count;j++){
    const x=(j+.5)*unit-L/2;
    const stone=index?(j%7>=4?0xc6c0b9:0x995d50):((j>=4&&j<count-5)||face%2?0xe9e1d1:0xb37353);
    const loggia=face%2===0&&(index?j%7===3:[3,7,8,12,16].includes(j));
    const narrow=face%2||j%6===0;
    const w=loggia?.395:narrow?.184:.265,h=loggia?.31:.219;
    const offset=loggia?.088:0;
    for(const sign of [-1,1])panel(wall,x+sign*(unit+w)/4,(H+.72)/2,offset,(unit-w)/2,H-.72,.11,stone);
    for(let r=2;r<rows;r++){
     const y=(r+.5)*.36;
     for(const sign of [-1,1])panel(wall,x,y+sign*(.36+h)/4,offset,w,(.36-h)/2,.11,stone);
     panel(trim,x,y,offset+.014,w,h,.025,metal);
     panel(glass,x,y,offset+.028,w-.017,h-.018,.002,0xffffff);
     if(!narrow||loggia)panel(trim,x-w*.12,y,offset+.033,.009,h,.012,metal);
     panel(trim,x,y-h*.21,offset+.033,w,.007,.012,metal);
     panel(trim,x,y-h/2,offset+.04,w+.009,.008,.072,0x655f59);
     if(loggia){
      panel(trim,x,y-.161,.112,unit,.026,.13,0x9f9e98);
      panel(trim,x,y-.105,.158,w,.095,.01,0x536069);
      panel(trim,x,y-.053,.165,w,.008,.018,metal);
      panel(trim,x,y-.108,.17,.009,.112,.009,metal);
     }else if(index&&!narrow){
      panel(trim,x,y-.151,.056,w,.057,.006,0x514944);
     }
    }
    panel(trim,x,.344,0,unit,.688,.075,metal);
    panel(glass,x,.305,.04,.35,.55,.002,0xffffff);
    panel(trim,x,.31,.05,.01,.58,.016,metal);
    panel(trim,x,.51,.05,.356,.011,.016,metal);
    if(j%5===1)panel(trim,x,.555,.108,.42,.023,.24,0x383436);
   }
   panel(trim,0,.7,.066,L+.1,.036,.16,metal);
   panel(wall,0,H+.05,0,L+.11,.11,.11,0xd7cbb7);
   panel(trim,0,H+.111,0,L+.13,.013,.14,0x696668);
  }
  for(let i=-1;i<2;i++)box(trim,i*W*.27,H+.108,0,.8,.216,.65,0x938a7a);
  for(const [items,mat] of [[wall,brick],[trim,new T.MeshStandardMaterial({roughness:.56})],[glass,glazing(...photos,index)]]){
   const mesh=new T.InstancedMesh(items===glass?new T.PlaneGeometry():new T.BoxGeometry(),mat,items.length);
   items.forEach(([m,color],i)=>{mesh.setMatrixAt(i,m);if(items!==glass)mesh.setColorAt(i,color)});
   mesh.castShadow=mesh.receiveShadow=items!==glass;
   group.add(mesh);
  }
  group.scale.setScalar(index?1.18:1);
  return group;
 });
}

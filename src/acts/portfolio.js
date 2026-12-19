import * as T from 'three';
import { Act } from '../core/act.js';

export async function pictures() {
  const files = ['view','park','city','frunze','house','river','setun','port','zaton'];
  const loader = new T.TextureLoader();
  return Promise.all(files.map(async file => {
    const full = await loader.loadAsync(import.meta.env.BASE_URL + 'media/moscow/' + file + '.jpg');
    full.colorSpace = T.SRGBColorSpace;
    full.anisotropy = 4;
    const aspect = full.image.width / full.image.height;
    const texture = full.clone();
    texture.repeat.set(Math.min(1,1.5/aspect), Math.min(1,aspect/1.5));
    texture.offset.set((1-texture.repeat.x)/2,(1-texture.repeat.y)/2);
    return {texture,full,aspect};
  }));
}

const count = 63;
const wrap = (v,n) => T.MathUtils.euclideanModulo(v+n/2,n)-n/2;
const hints = ['Вращайте и выберите кадр','Листайте и выберите кадр','Прокрутите, чтобы собрать кадр','Выберите кадр'];

export class Portfolio extends Act {
  constructor(ctx,images) {
    super(ctx,{label:'Коллекция',beats:Infinity,transition:'fade'});
    this.look = {bloom:.045,threshold:1.4,exposure:1};
    this.images = images;
    this.cam.position.z = 8;
    this.scene.background = new T.Color();
    this.ray = new T.Raycaster();
    this.point = new T.Vector2(9,9);
    this.rotation = new T.Euler();
    this.facing = new T.Euler(0,0,0,'YXZ');
    this.q = new T.Quaternion();
    this.goal = new T.Vector3();
    const plane = new T.PlaneGeometry(1,2/3);
    this.cards = Array.from({length:count},(_,i)=>{
      const card = new T.Mesh(plane,new T.MeshBasicMaterial({
        map:images[i%9].texture, side:T.DoubleSide
      }));
      card.userData.index = i;
      card.userData.base = new T.Vector3();
      this.scene.add(card);
      return card;
    });
    this.nav = document.querySelector('#collection');
    this.buttons = [...this.nav.querySelectorAll('.layouts button')];
    this.buttons.forEach((b,i)=>b.onclick=()=>this.layout(i));
    const [prev,next,close] = this.nav.querySelectorAll('.viewer button');
    prev.onclick = ()=>this.step(-1);
    next.onclick = ()=>this.step(1);
    close.onclick = ()=>this.open(null);
    this.nav.querySelector('.restart').onclick = ()=>this.ctx.director.jump(0);
    const canvas = ctx.canvas;
    canvas.addEventListener('pointerdown',e=>{
      if (!this.active) return;
      this.drag = {x:e.clientX,y:e.clientY,id:e.pointerId};
      this.moved = 0;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove',e=>{
      if (this.drag?.id !== e.pointerId) return;
      const dx = e.clientX-this.drag.x, dy = e.clientY-this.drag.y;
      this.moved += Math.hypot(dx,dy);
      this.drag.x=e.clientX;
      this.drag.y=e.clientY;
      if (this.moved>4 && this.selected===null) this.pan(dx,dy);
    });
    canvas.addEventListener('lostpointercapture',()=>this.drag=null);
    canvas.addEventListener('wheel',e=>{
      if (!this.active || this.selected!==null) return;
      const pixels=(e.deltaY || e.deltaX)*(e.deltaMode===1?16:e.deltaMode===2?innerHeight:1);
      this.pan(-T.MathUtils.clamp(pixels,-120,120),0);
    });
  }

  resize(aspect) {
    this.cam.aspect=aspect;
    this.cam.fov=T.MathUtils.radToDeg(2*Math.atan(.375/Math.min(1,aspect)));
    this.cam.updateProjectionMatrix();
  }

  start() {
    this.cam.position.set(0,0,8);
    this.cam.quaternion.identity();
    this.flight=this.fold=this.foldTarget=0;
    this.destination=null;
    this.mode=0;
    this.selected=null;
    this.manual=false;
    this.angle=this.pitch=this.scroll=this.age=this.moved=0;
    this.tilt=this.offset=0;
    this.drag=null;
    this.hover=null;
    this.active=false;
    this.scene.background.setHex(0x101012);
    for(const card of this.cards) {
      card.position.set(0,0,0);
      card.userData.base.set(0,0,0);
      card.userData.size=.001;
      card.scale.setScalar(.001);
      card.quaternion.identity();
    }
  }

  end() {
    this.active=false;
    this.nav.hidden=true;
    document.body.classList.remove('in-gallery');
    this.ctx.canvas.style.cursor='';
    this.drag=null;
  }

  sync() {
    this.nav.classList.toggle('viewing',this.selected!==null);
    this.buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===this.mode)));
    this.nav.querySelector('.guide').textContent=hints[this.mode];
    this.nav.querySelector('.viewer span').textContent='0'+(this.selected%9+1)+' / 09';
  }

  layout(mode,manual=true) {
    this.foldTarget=this.fold=0;
    this.manual=manual;
    this.mode=mode;
    this.selected=null;
    this.sync();
  }

  open(i) {
    this.manual=true;
    this.selected=i;
    this.sync();
  }

  step(d) {
    this.open(27+T.MathUtils.euclideanModulo(this.selected+d,9));
  }

  key(key) {
    if (!this.active) return false;
    if (key==='Escape' && this.selected!==null) this.open(null);
    else if (key==='ArrowLeft'||key==='ArrowRight') {
      const d=key==='ArrowRight'?1:-1;
      if (this.selected!==null) this.step(d);
      else this.layout((this.mode+d+4)%4);
    } else if (key==='Enter' && document.activeElement.tagName!=='BUTTON') this.open(this.selected===null?27:null);
    else return false;
    return true;
  }

  pan(dx,dy) {
    this.manual=true;
    if(this.mode===2) {
      const travel=Math.abs(dy)>Math.abs(dx)?dy:dx;
      this.foldTarget=T.MathUtils.clamp(this.foldTarget-travel/Math.min(innerHeight*.6,580),0,1);
      return;
    }
    this.angle+=dx*.007;
    this.pitch=T.MathUtils.clamp(this.pitch+dy*.006,-1.3,1.3);
    this.scroll+=dx/Math.min(innerWidth,innerHeight)*4;
  }

  onPointer(type,p) {
    this.point.copy(p);
    if (!this.active || type!=='click' || this.moved>4) return;
    if (this.selected!==null) this.open(null);
    else {
      const hit=this.pick();
      if(hit) this.open(hit.userData.index);
    }
  }

  pick() {
    this.ray.setFromCamera(this.point,this.cam);
    return this.ray.intersectObjects(this.cards,false).find(h=>h.object.scale.x>.06)?.object;
  }

  update(dt,bt) {
    if (!this.active && !this.ctx.thumb && this.ctx.director.cur===this) {
      this.active=true;
      this.nav.hidden=false;
      document.body.classList.add('in-gallery');
      this.sync();
    }
    const mode=Math.floor(Math.max(0,bt-1)/4)%4;
    if (!this.manual && this.mode!==mode) this.layout(mode,false);
    const delta=this.ctx.director.paused ? 1/60 : dt;
    this.age+=dt*(1-this.fold);
    this.fold=T.MathUtils.damp(this.fold,this.foldTarget,9,delta);
    if(Math.abs(this.fold-this.foldTarget)<.001) this.fold=this.foldTarget;
    // Pull back before flying to another tile so the camera stays outside the shell.
    const target=this.mode===0?this.selected:null;
    if(this.flight===0) this.destination=target;
    const approach=target!==null && target===this.destination;
    this.flight=T.MathUtils.clamp(this.flight+delta*(approach ? .81 : -1.35),0,1);
    if(this.flight===0) this.destination=null;
    const progress=T.MathUtils.smootherstep(this.flight,0,1);
    const k=1-Math.exp(-delta*6);
    if (!this.drag && this.selected===null && !this.flight) {
      this.angle+=dt*.21;
      if(this.mode===1) this.scroll-=dt*.43;
    }
    this.tilt+=(this.pitch-this.tilt)*k;
    this.offset+=(this.scroll-this.offset)*k;
    const light=this.mode>=2 && this.selected===null;
    const bg=this.scene.background;
    const grey=T.MathUtils.lerp(bg.r,light?1.55:.005,k);
    bg.setRGB(grey,grey,grey);
    if (this.active) {
      this.hover=this.pick();
      this.ctx.canvas.style.cursor=this.selected!==null?'zoom-out':this.drag?'grabbing':this.hover?'zoom-in':'grab';
    }
    this.rotation.set(.16+this.tilt,this.angle,0);
    const aspect=this.cam.aspect;
    const width=6*Math.max(1,aspect);
    const height=6*Math.max(1,1/aspect);
    for (const card of this.cards) {
      const i=card.userData.index;
      const photo=this.images[i%9];
      const expanded=this.mode===0 ? i===this.destination : i===this.selected;
      card.material.map=expanded?photo.full:photo.texture;
      const j=i-31;
      const p=this.goal;
      const q=this.q.identity();
      let size=0;
      if(this.selected!==null && this.mode!==0) {
        p.set(0,0,i===this.selected?0:-3);
        if(expanded) size=Math.min(width*.88,height*.69*photo.aspect,8.5);
      } else if(this.mode===0) {
        // Equal-area spiral on the shell. Keep every photograph facing outward.
        const y=2*j/count, r=Math.sqrt(1-y*y), a=i*2.399963;
        p.set(r*Math.cos(a),y,r*Math.sin(a)).applyEuler(this.rotation);
        this.facing.set(-Math.asin(T.MathUtils.clamp(p.y,-1,1)),Math.atan2(p.x,p.z),0);
        q.setFromEuler(this.facing);
        size=.56;
        p.multiplyScalar(2.05);
      } else if(this.mode===1) {
        const x=wrap(j+this.offset,count);
        const spacing=Math.min(width*.47,2.52);
        p.set(x*spacing,0,-Math.min(3,x*x*.13));
        q.setFromAxisAngle(Portfolio.up,-.12*T.MathUtils.clamp(x,-2,2));
        size=Math.abs(x)<6?spacing*.91:0;
        p.x=T.MathUtils.clamp(p.x,-width,width);
      } else if(this.mode===2) {
        // Keep the spiral inside the safe area as the camera passes the cards.
        const z=wrap(j*.5+this.age*.84+this.offset,9);
        const a=i*2.4+this.angle*.42+this.tilt*.4;
        const radius=.11+.18*((i*17)%31)/31;
        const depth=z-1;
        const projection=(8-depth)/8;
        p.set(Math.cos(a)*radius*width*projection,
          Math.sin(a)*radius*height*.85*projection,depth);
        size=Math.abs(j)<10?1.08*T.MathUtils.smoothstep(4.5-Math.abs(z),0,1.5):0;
      } else {
        const step=Math.min(width*.298,height*.347);
        p.set((i%3-1)*step,(1-Math.floor(i%9/3))*step*.69,0);
        size=i>=27&&i<36?step*.965:0;
      }
      const hover=card===this.hover && this.selected===null && !this.flight && !this.fold;
      if(hover && this.mode!==3) size*=1.22;
      const rate=1-Math.exp(-delta*(5.2+(i%7)*.53));
      card.position.copy(card.userData.base.lerp(p,rate));
      card.quaternion.slerp(q,rate);
      card.userData.size=T.MathUtils.lerp(card.userData.size,Math.max(.0001,size),rate);
      let scale=card.userData.size;
      if(this.mode===2 && this.selected===null && this.fold>0) {
        // Stagger the layers, keeping a single uncut photograph on top.
        const order=Math.abs(j);
        const mix=T.MathUtils.smootherstep(this.fold,Math.min(order,9)*.026,1);
        const top=this.images[31%9];
        const span=Math.min(width*.88,height*.69*top.aspect,8.5);
        card.position.multiplyScalar(1-mix);
        card.position.z-=order*.015*mix;
        if(order===0) {
          card.material.map=top.full;
          scale=T.MathUtils.lerp(scale,span,mix);
        } else {
          card.position.z=Math.min(card.position.z,this.cards[31].userData.base.z*(1-mix)+8*(1-mix)**3-order*.015);
          scale*=1-T.MathUtils.smoothstep(mix,.65,1);
        }
      }
      if(this.mode===0 && !expanded) scale*=1-T.MathUtils.smoothstep(progress,.62,.94);
      card.scale.set(scale,card.material.map===photo.full?scale*1.5/photo.aspect:scale,scale);
      card.visible=card.scale.x>.008;
      const brightness=this.mode===0 ? T.MathUtils.smoothstep(card.position.z,-2.5,1.4)*.83+.17:1;
      card.material.color.setScalar(hover?1.25:T.MathUtils.lerp(brightness,1,progress));
    }
    this.cam.quaternion.identity();
    let distance=8;
    if(this.destination!==null) {
      const tile=this.cards[this.destination];
      const ratio=this.images[this.destination%9].aspect;
      const span=Math.min(width*.88,height*.69*ratio,8.5);
      // Orbit towards the face normal, then dolly along it with logarithmic depth.
      this.cam.quaternion.slerp(tile.quaternion,T.MathUtils.smootherstep(progress,0,.78));
      const radius=tile.position.length();
      const near=8*tile.scale.x/span;
      distance=radius+(8-radius)*Math.pow(near/(8-radius),progress);
    }
    this.cam.position.set(0,0,distance).applyQuaternion(this.cam.quaternion);
    this.cam.updateMatrixWorld();
  }

  static up = new T.Vector3(0,1,0);
}

import * as T from 'three';
import { Act } from '../core/act.js';

export async function pictures() {
  const moscow = ['view','park','city','frunze','house','river','setun','port','zaton'];
  const spb = ['lakhta','isaac','bridge','winter','savior','peterhof','kazan','fortress','moika'];
  const files = moscow.flatMap((name,i)=>['moscow/'+name,'spb/'+spb[i]]);
  const loader = new T.TextureLoader();
  return Promise.all(files.map(async file => {
    const full = await loader.loadAsync(import.meta.env.BASE_URL + 'media/' + file + '.jpg');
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
const first = 23;
const photoIndex = (i,total) => T.MathUtils.euclideanModulo(i-first,total);
const wrap = (v,n) => T.MathUtils.euclideanModulo(v+n/2,n)-n/2;
const freeAt = 6.8;
const hints = ['Вращайте и выберите кадр','Листайте и выберите кадр','','Выберите кадр'];

export class Portfolio extends Act {
  constructor(ctx,images) {
    super(ctx,{label:'Коллекция',beats:Infinity,transition:'fade'});
    this.look = {bloom:.045,threshold:1.4,exposure:1};
    this.images = images;
    this.minRatio = Math.min(...images.map(image=>image.aspect));
    this.viewAngles = new T.Vector2();
    this.turnStart = new T.Vector2();
    this.viewRotation = new T.Euler(0,0,0,'YXZ');
    this.cam.position.z = 8;
    this.scene.background = new T.Color();
    this.ray = new T.Raycaster();
    this.point = new T.Vector2(9,9);
    this.orbit = new T.Vector3();
    this.aim = new T.Vector3();
    this.rotation = new T.Euler();
    this.facing = new T.Euler(0,0,0,'YXZ');
    this.q = new T.Quaternion();
    this.goal = new T.Vector3();
    const plane = new T.PlaneGeometry(1,2/3);
    this.cards = Array.from({length:count},(_,i)=>{
      const card = new T.Mesh(plane,new T.MeshBasicMaterial({
        map:images[photoIndex(i,images.length)].texture, side:T.DoubleSide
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
    this.flight=0;
    this.resetFlow();
    this.destination=null;
    this.mode=0;
    this.selected=null;
    this.manual=false;
    this.angle=this.pitch=this.scroll=this.moved=0;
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
    this.nav.querySelector('.viewer span').textContent=String(photoIndex(this.selected,this.images.length)+1).padStart(2,'0')+' / '+this.images.length;
  }

  resetFlow() {
    this.flowTime=0;
    this.spin=0;
    this.speed=0;
    this.lift=0;
    this.lean=0;
  }

  layout(mode,manual=true) {
    if(mode===2) this.resetFlow();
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
    this.open(first+photoIndex(this.selected+d,this.images.length));
  }

  key(key) {
    if (!this.active) return false;
    if (key==='Escape' && this.selected!==null) this.open(null);
    else if (key==='ArrowLeft'||key==='ArrowRight') {
      const d=key==='ArrowRight'?1:-1;
      if (this.selected!==null) this.step(d);
      else this.layout((this.mode+d+4)%4);
    } else if (key==='Enter' && document.activeElement.tagName!=='BUTTON') this.open(this.selected===null?first:null);
    else return false;
    return true;
  }

  pan(dx,dy) {
    this.manual=true;
    if(this.mode===2) {
      const travel=Math.abs(dy)>Math.abs(dx)?dy:dx;
      if(this.flowTime>=freeAt) this.speed=T.MathUtils.clamp(this.speed+travel*.026,-5,5);
      return;
    }
    this.angle+=dx*.007;
    this.pitch=T.MathUtils.clamp(this.pitch+dy*.006,-1.3,1.3);
    this.scroll+=dx/Math.min(innerWidth,innerHeight)*4;
  }

  onPointer(type,p) {
    if(type==='move' && this.active && this.mode===2 && this.flowTime>=freeAt &&
       this.selected===null && !this.drag && Math.abs(this.point.x)<=1) {
      this.speed=T.MathUtils.clamp(this.speed+(p.x-this.point.x)*3.6,-5,5);
      this.lift=p.y*.52;
    }
    this.point.copy(p);
    if (!this.active || type!=='click' || this.moved>4) return;
    const hit=this.pick()?.userData.index;
    if (this.selected!==null && (this.mode!==0 || hit===this.selected || hit==null)) this.open(null);
    else if(hit!=null) this.open(hit);
  }

  pick() {
    this.ray.setFromCamera(this.point,this.cam);
    return this.ray.intersectObjects(this.cards,false).find(h=>h.object.visible && h.object.scale.x>.06)?.object;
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
    if(this.mode===2 && this.selected===null) {
      // Stay in free orbit after the one-shot sequence, until another layout is chosen.
      this.manual=true;
      const before=this.flowTime;
      this.flowTime+=dt;
      if(this.flowTime>=freeAt) {
        if(before<freeAt) this.nav.querySelector('.guide').textContent='Двигайте мышью или проведите по экрану';
        this.spin+=(.16+this.speed)*delta;
        this.speed*=Math.exp(-1.85*delta);
        this.lean=T.MathUtils.damp(this.lean,this.lift,5,delta);
      }
    }
    // Radial travel is independent of the orbit between photos.
    const target=this.mode===0?this.selected:null;
    if(target!==null && target!==this.destination) {
      this.turnStart.copy(this.viewAngles);
      this.turn=this.flight>0 ? 0 : 1;
      this.destination=target;
    }
    this.flight=T.MathUtils.clamp(this.flight+delta*(target!==null ? .81 : -1.35),0,1);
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
      const neighbor=this.mode===0 && this.hover && this.hover.userData.index!==this.selected;
      this.ctx.canvas.style.cursor=neighbor?'zoom-in':this.selected!==null?'zoom-out':this.drag?'grabbing':this.hover?'zoom-in':'grab';
    }
    this.rotation.set(.16+this.tilt,this.angle,0);
    const aspect=this.cam.aspect;
    const width=6*Math.max(1,aspect);
    const height=6*Math.max(1,1/aspect);
    for (const card of this.cards) {
      const i=card.userData.index;
      const photo=this.images[photoIndex(i,this.images.length)];
      const expanded=this.mode===0 ? i===this.destination : i===this.selected;
      const fullFrame=this.mode===0 || expanded;
      card.material.map=fullFrame?photo.full:photo.texture;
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
        // Each layer travels along the same spiral, landing from back to front.
        const layer=i-first;
        if(layer>=0 && layer<this.images.length) {
          const last=this.images.length-1;
          const t=layer/last;
          const time=this.flowTime;
          const tau=2*Math.PI;
          const phase=tau*layer/this.images.length;
          // All prints start on one circle. The trailing edge lands last.
          const gather=T.MathUtils.smootherstep(time,2+t*1.35,3.55+t*1.35);
          const angle=phase+Math.min(time,4.9)*.74+gather*4.2;
          const radius=Math.min(width*.37,height*.298)*(1-gather);
          p.set(radius*Math.cos(angle),radius*Math.sin(angle),(layer-last)*.036*gather);
          const small=Math.min(width,height)*.105;
          const stackWidth=Math.min(width*.48,height*.53);
          size=T.MathUtils.lerp(small,stackWidth,gather);
          // Release the top prints first. Each follows a radial arc to its own
          // latitude; only the azimuth and tilt respond to input afterwards.
          const release=T.MathUtils.smootherstep(time,5.55+(1-t)*.35,6.45+(1-t)*.35);
          if(release>0) {
            const y=2*(layer+.5)/this.images.length-1;
            const r=Math.sqrt(1-y*y);
            const a=layer*2.399963+this.spin-(1-release)*.85;
            this.orbit.set(r*Math.cos(a),y,r*Math.sin(a))
              .multiplyScalar(Math.min(width*.35,height*.29))
              .applyAxisAngle(Portfolio.right,this.lean);
            p.lerp(this.orbit,release);
            size=T.MathUtils.lerp(stackWidth,small*1.36,release);
          }
        } else p.set(0,0,-3);
      } else {
        const cols=aspect>=1.15?6:3;
        const rows=Math.ceil(this.images.length/cols);
        const index=i-first;
        const step=Math.min(width*.91/cols,height*.65/(rows*.69));
        p.set((index%cols-(cols-1)/2)*step,
          ((rows-1)/2-Math.floor(index/cols))*step*.69,0);
        size=index>=0 && index<this.images.length?step*.965:0;
      }
      const hover=card===this.hover && !expanded && (this.mode===0 || this.selected===null) && (this.mode!==2 || this.flowTime>=freeAt);
      if(hover && this.mode===1) size*=1.22;
      const rate=1-Math.exp(-delta*(this.mode===2 ? 12 : 5.2+(i%7)*.53));
      card.position.copy(card.userData.base.lerp(p,rate));
      if(this.mode===2) card.quaternion.identity();
      else card.quaternion.slerp(q,rate);
      card.userData.size=T.MathUtils.lerp(card.userData.size,Math.max(.0001,size),rate);
      const scale=card.userData.size;
      card.scale.set(scale,fullFrame?scale*1.5/photo.aspect:scale,scale);
      card.visible=card.scale.x>.008;
      const depth=this.mode===0 ? card.position.dot(this.cam.position)/this.cam.position.length()
        : card.position.z;
      const brightness=this.mode===0 ? .26+.74*T.MathUtils.smoothstep(depth,-2.1,1.65)
        : this.mode===2 ? .52+.48*T.MathUtils.smoothstep(depth,-3,0) : 1;
      card.material.color.setScalar(hover?1.24:brightness);
    }
    this.cam.position.set(0,0,8);
    this.cam.quaternion.identity();
    if(this.destination!==null && this.mode===0) {
      const tile=this.cards[this.destination];
      const span=Math.min(width*.54,height*.44*this.minRatio,5.25);
      const near=8*.56/span;
      // Use the short longitude arc and keep the horizon level near the poles.
      const {x,y,z}=tile.position;
      const yaw=wrap(Math.atan2(x,z)-this.turnStart.x,Math.PI*2);
      const pitch=-Math.atan2(y,Math.hypot(x,z));
      const duration=.46+.42*Math.min(1,Math.hypot(yaw,pitch-this.turnStart.y)/Math.PI);
      this.turn=Math.min(1,this.turn+delta/duration);
      const t=T.MathUtils.smootherstep(this.turn,0,1);
      this.viewAngles.set(this.turnStart.x+yaw*t,T.MathUtils.lerp(this.turnStart.y,pitch,t));
      this.viewRotation.set(this.viewAngles.y,this.viewAngles.x,0);
      this.q.setFromEuler(this.viewRotation);
      // Travel on an arc outside the shell. Aim ahead of the camera so the
      // selected print moves into the centre as the camera passes its neighbours.
      const orbit=T.MathUtils.smoothstep(progress,0,.94);
      this.cam.quaternion.slerp(this.q,orbit);
      const distance=T.MathUtils.lerp(8,2.05+near,1-(1-progress)**1.55);
      this.cam.position.set(0,0,distance).applyQuaternion(this.cam.quaternion);
      this.aim.set(0,0,2.05*T.MathUtils.smoothstep(progress,0,.68)).applyQuaternion(this.q);
      this.cam.lookAt(this.aim);
    }
    this.cam.updateMatrixWorld();
  }

  static right = new T.Vector3(1,0,0);
  static up = new T.Vector3(0,1,0);
}

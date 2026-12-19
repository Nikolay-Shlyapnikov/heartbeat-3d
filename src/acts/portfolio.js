import * as T from 'three';
import { Act } from '../core/act.js';

export async function pictures() {
  const atlas = await new T.TextureLoader().loadAsync(import.meta.env.BASE_URL + 'media/works.png');
  atlas.colorSpace = T.SRGBColorSpace;
  atlas.anisotropy = 4;
  return Array.from({length:9}, (_,i) => {
    const texture = atlas.clone();
    texture.repeat.set(.326,.326);
    texture.offset.set((i%3)/3+.0036,(2-Math.floor(i/3))/3+.0036);
    return {texture,act:1};
  });
}

const count = 63;
const wrap = (v,n) => T.MathUtils.euclideanModulo(v+n/2,n)-n/2;
const hints = ['Вращайте и выберите кадр','Листайте и выберите кадр','Перемещайте и выберите кадр','Выберите кадр'];

export class Portfolio extends Act {
  constructor(ctx,images) {
    super(ctx,{label:'Коллекция',beats:Infinity,transition:'fade'});
    this.look = {bloom:.045,threshold:1.4,exposure:1};
    this.cam.position.z = 8;
    this.scene.background = new T.Color();
    this.ray = new T.Raycaster();
    this.point = new T.Vector2(9,9);
    this.rotation = new T.Euler();
    this.facing = new T.Euler(0,0,0,'YXZ');
    this.q = new T.Quaternion();
    this.goal = new T.Vector3();
    const plane = new T.PlaneGeometry(1,.667);
    this.cards = Array.from({length:count},(_,i)=>{
      const card = new T.Mesh(plane,new T.MeshBasicMaterial({
        map:images[i%9].texture, side:T.DoubleSide
      }));
      card.userData.index = i;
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
      if (this.active && this.selected===null) this.pan(-Math.sign(e.deltaY || e.deltaX)*Math.min(95,Math.abs(e.deltaY || e.deltaX)),0);
    });
  }

  resize(aspect) {
    this.cam.aspect=aspect;
    this.cam.fov=T.MathUtils.radToDeg(2*Math.atan(.375/Math.min(1,aspect)));
    this.cam.updateProjectionMatrix();
  }

  start() {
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
    this.age+=dt;
    const k=1-Math.exp(-delta*6);
    if (!this.drag && this.selected===null) {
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
      const j=i-31;
      const p=this.goal;
      const q=this.q.identity();
      let size=0;
      if(this.selected!==null) {
        p.set(0,0,i===this.selected?0:-3);
        if(i===this.selected) size=Math.min(width*.88,height*1.04,8.5);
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
      const hover=card===this.hover && this.selected===null;
      if(hover && this.mode!==3) size*=1.22;
      const rate=1-Math.exp(-delta*(5.2+(i%7)*.53));
      card.position.lerp(p,rate);
      card.quaternion.slerp(q,rate);
      card.scale.setScalar(T.MathUtils.lerp(card.scale.x,Math.max(.0001,size),rate));
      card.visible=card.scale.x>.008;
      const brightness=this.mode===0 && this.selected===null ? T.MathUtils.smoothstep(p.z,-2.5,1.4)*.83+.17:1;
      card.material.color.setScalar(hover?1.25:brightness);
    }
  }

  static up = new T.Vector3(0,1,0);
}

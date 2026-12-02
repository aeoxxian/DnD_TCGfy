import { useLayoutEffect, type RefObject } from 'react';
import type { ResourceEvent } from '../shared/resources';
import { clamp, gemColors, smoothstep, whiteMix } from './GemColors';

const duration=1300;
type Point=readonly [number,number];
type Colors=ReturnType<typeof gemColors>;
type Particle={birth:number; life:number; origin:Point; index:number; ember:boolean};
type Burn={start:number; phase:number; colors:Colors; outline:string; particles:Particle[]; depleted:boolean};

function front(x:number,t:number,i:number) {
  const progress=smoothstep((t-.10)/.72);
  return 21-27*progress+.32*(x-8)+1.65*(.65*Math.sin(1.05*x+9*t+.8*i)+.35*Math.sin(2.7*x-11*t+i));
}

const inside=(x:number,y:number)=>Math.abs(x-8)+Math.abs(y-8)<=8;

function particles(phase:number): Particle[] {
  const result:Particle[]=[];
  for(let j=0;j<12;j++) {
    const birth=.22+.48*j/12, points:Point[]=[];
    for(let x=1;x<15;x+=.35) {
      const y=front(x,birth,phase);
      if(inside(x,y)) points.push([x,y]);
    }
    if(points.length) result.push({birth,life:.24+.08*((7*j)%3)/2,origin:points[Math.floor(((.618*j+.173*phase)%1)*points.length)],index:j,ember:false});
  }
  for(let j=0;j<14;j++) {
    const x=8+Math.sin(2.399*j+phase)*5.2;
    result.push({birth:.43+.30*j/14,life:.26+.08*((3*j+1)%4)/3,origin:[x,Math.abs(x-8)+1],index:j,ember:true});
  }
  return result;
}

const diamond:Point[]=[[8,0],[16,8],[8,16],[0,8]];
const inset=16*.08838835;
const inner=(points:Point[])=>points.map(([x,y]):Point=>[inset+x*(16-2*inset)/16,inset+y*(16-2*inset)/16]);
const facets: [keyof Pick<Colors,'base'|'upper'|'table'|'lower'>,Point[]][]=[
  ['base',inner(diamond)],['upper',inner([[8,0],[8,4],[4,8],[0,8]])],
  ['table',inner([[8,4],[12,8],[8,12],[4,8]])],['lower',inner([[16,8],[8,16],[8,12],[12,8]])],
];
function path(ctx:CanvasRenderingContext2D,points:Point[],close=false) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for(const point of points.slice(1)) ctx.lineTo(...point);
  if(close) ctx.closePath();
}

const glowStops=[[0,.90,1],[.18,.55,.95],[.42,.25,.72],[.70,0,.30],[1,0,0]];
function glow(ctx:CanvasRenderingContext2D,colors:Colors,temp:number,x:number,y:number,rx:number,ry:number,alpha:number) {
  if(alpha<=0) return;
  ctx.save();
  ctx.translate(x,y); ctx.scale(rx,ry);
  const gradient=ctx.createRadialGradient(0,0,0,0,0,1);
  for(const [offset,mix,opacity] of glowStops) gradient.addColorStop(offset,whiteMix(colors.rgb,mix*temp,opacity));
  ctx.globalAlpha=clamp(alpha);
  ctx.fillStyle=gradient;
  ctx.fillRect(-1,-1,2,2);
  ctx.restore();
}

function line(ctx:CanvasRenderingContext2D,colors:Colors,width:number,blur:number,alpha:number,mix:number,dpr:number) {
  ctx.globalAlpha=clamp(alpha);
  ctx.lineWidth=width;
  ctx.lineJoin='round';
  ctx.strokeStyle=whiteMix(colors.rgb,mix);
  ctx.shadowColor=colors.base;
  ctx.shadowBlur=blur*dpr;
  ctx.stroke();
  ctx.shadowBlur=0;
  ctx.globalAlpha=1;
}

function boundary(ctx:CanvasRenderingContext2D,t:number,phase:number) {
  ctx.beginPath();
  let continuous=false;
  for(let x=0;x<=16;x+=.2) {
    const y=front(x,t,phase);
    if(inside(x,y)) {
      if(continuous) ctx.lineTo(x,y);
      else ctx.moveTo(x,y);
      continuous=true;
    } else continuous=false;
  }
}

function draw(ctx:CanvasRenderingContext2D,burn:Burn,t:number,dpr:number) {
  const {colors,outline,phase}=burn;
  const temp=1-.88*smoothstep((t-.48)/.52);
  const socket=smoothstep((t-.12)/.27)*(1-smoothstep((t-.68)/.32))*1.5*(.86+.14*Math.sin(49*t+1.7*phase));
  glow(ctx,colors,temp,8,6,13,12,socket*.40);
  glow(ctx,colors,temp,8,1,9,13,socket*.48);
  glow(ctx,colors,temp,4,5,6,7,socket*.23);
  glow(ctx,colors,temp,12,5,6,7,socket*.23);
  if(socket>0) {
    path(ctx,[[0,8],[8,0],[16,8]]);
    line(ctx,colors,.9,3.5,socket*.70,.55*temp,dpr);
  }

  ctx.save();
  const material:Point[]=[[0,0],[16,0]];
  for(let x=16;x>=0;x-=.25) material.push([x,Math.max(0,front(x,t,phase))]);
  path(ctx,material,true);
  ctx.clip();
  path(ctx,diamond,true);
  ctx.fillStyle=outline;
  ctx.fill();
  for(const [color,points] of facets) {
    path(ctx,points,true);
    ctx.fillStyle=colors[color];
    ctx.fill();
  }
  ctx.restore();

  glow(ctx,colors,temp,5,11,4,4,Math.max(0,1-Math.abs(t-.08)/.08)*.85);
  const heat=smoothstep(t/.15)*(1-smoothstep((t-.72)/.25));
  boundary(ctx,Math.max(0,t-.075),phase);
  line(ctx,colors,2.2,4,heat*.45,0,dpr);
  boundary(ctx,t,phase);
  line(ctx,colors,2.5,4,heat*1.20,.25*temp,dpr);
  line(ctx,colors,1.15,1.5,heat,.90*temp,dpr);
  for(const particle of burn.particles) {
    const {index:j,origin:[x0,y0],ember}=particle;
    const age=(t-particle.birth)/particle.life;
    if(age<=0||age>=1) continue;
    const x=x0+(ember ? Math.sin(2.399*j+phase+2*age)*2.6*age : (j%3-1)*3.5*age+.6*Math.sin(5*age+j));
    const y=y0-(ember ? 4*age+10*age*age : 2.5*age+7*age*age);
    const radius=ember ? .62*(1-.55*age) : .65*(1-.70*age);
    const alpha=ember ? Math.min(1,age*9)*(1-age)**1.4 : Math.min(1,age*12)*(1-age);
    ctx.beginPath();
    ctx.ellipse(x,y,radius,radius+(ember?.45*(1-age):0),0,0,2*Math.PI);
    ctx.fillStyle=whiteMix(colors.rgb,.90*(1-.90*smoothstep(age))*temp,alpha);
    ctx.shadowColor=colors.base;
    ctx.shadowBlur=2.4*dpr;
    ctx.fill();
    ctx.shadowBlur=0;
  }
}

export function useLedgerCombustion(ledger:RefObject<HTMLDivElement|null>,
  listener:RefObject<((event:ResourceEvent)=>void)|null>|undefined,enabled:boolean,reducedMotion:boolean) {
  useLayoutEffect(()=>{
    const owner=ledger.current;
    const viewport=owner?.querySelector<HTMLElement>('.ledger-list');
    if(!enabled||reducedMotion||!owner||!viewport||!listener||typeof window.matchMedia!=='function') return;
    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    let canvas:HTMLCanvasElement|undefined, frame=0, phase=0;
    const active=new Map<HTMLElement,Burn>();
    const clear=()=>{
      cancelAnimationFrame(frame);
      frame=0; active.clear();
      canvas?.remove(); canvas=undefined;
    };
    function render(now:number) {
      frame=0;
      const surface=canvas;
      if(!surface||document.hidden) {clear();return;}
      const ctx=surface.getContext('2d');
      if(!ctx) {clear();return;}
      const bounds=viewport!.getBoundingClientRect();
      const left=Math.floor(bounds.left-12), top=Math.floor(bounds.top-24);
      const width=Math.ceil(bounds.right+12-left),height=Math.ceil(bounds.bottom+8-top);
      const dpr=window.devicePixelRatio||1;
      Object.assign(surface.style,{left:`${left}px`,top:`${top}px`,width:`${width}px`,height:`${height}px`});
      const px=Math.ceil(width*dpr),py=Math.ceil(height*dpr);
      if(surface.width!==px||surface.height!==py) {surface.width=px;surface.height=py;}
      ctx.setTransform(dpr,0,0,dpr,0,0);
      ctx.clearRect(0,0,width,height);
      for(const [gem,burn] of active) {
        const t=(now-burn.start)/duration;
        const filled=gem.classList.contains('filled');
        if(t>=1||!owner!.contains(gem)||(filled&&(burn.depleted||t>.08))) {active.delete(gem);continue;}
        if(filled) continue;
        burn.depleted=true;
        const rect=gem.getBoundingClientRect();
        if(!rect.width||rect.bottom<=bounds.top||rect.top>=bounds.bottom||rect.right<=bounds.left||rect.left>=bounds.right) continue;
        ctx.save();
        ctx.translate(rect.left-left,rect.top-top);
        draw(ctx,burn,clamp(t),dpr);
        ctx.restore();
      }
      if(active.size) frame=requestAnimationFrame(render);
      else clear();
    }
    listener.current=event=>{
      if(motion.matches||document.hidden) return;
      const now=performance.now();
      for(const change of event.changes) {
        if(change.after>=change.before) continue;
        const key=`${change.resourceInstanceId}:${change.slotLevel??'counter'}`;
        const row=owner.querySelector<HTMLElement>(`[data-gem-track="${CSS.escape(key)}"]`);
        if(!row) continue;
        const gems=row.querySelectorAll<HTMLElement>('.resource-gems .gem');
        for(let index=change.after;index<Math.min(change.before,gems.length);index++) {
          const gem=gems[index], base=gem?.dataset.gemBase;
          if(!base||!gem.getClientRects().length) continue;
          const outline=getComputedStyle(gem,'::before').borderTopColor;
          const pointPhase=phase++%10000;
          active.set(gem,{start:now,phase:pointPhase,colors:gemColors(base),outline,particles:particles(pointPhase),depleted:false});
        }
      }
      if(active.size&&!canvas) {
        canvas=document.createElement('canvas');
        canvas.className='ledger-combustion';
        canvas.setAttribute('aria-hidden','true');
        document.body.append(canvas);
        frame=requestAnimationFrame(render);
      }
    };
    const visibility=()=>{if(document.hidden) clear();};
    motion.addEventListener('change',clear);
    document.addEventListener('visibilitychange',visibility);
    return ()=>{
      listener.current=null;clear();
      motion.removeEventListener('change',clear);
      document.removeEventListener('visibilitychange',visibility);
    };
  },[ledger,listener,enabled,reducedMotion]);
}

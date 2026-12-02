type RGB = readonly [number, number, number];
type HSL = readonly [number, number, number];

export const clamp = (value: number) => Math.min(1, Math.max(0, value));
export const smoothstep = (value: number) => { const t = clamp(value); return t * t * (3 - 2 * t); };
const wrap = (hue: number) => (hue % 360 + 360) % 360;
const fromHex = (hex: string): RGB => {
  const value = parseInt(hex.slice(1),16);
  return [(value>>16)/255,((value>>8)&255)/255,(value&255)/255];
};
const map = (rgb: RGB, channel: (value: number) => number): RGB => [channel(rgb[0]),channel(rgb[1]),channel(rgb[2])];

function toHsl([r,g,b]: RGB): HSL {
  const high = Math.max(r,g,b), low = Math.min(r,g,b), delta = high-low, l = (high+low)/2;
  if (!delta) return [0,0,l];
  const turn = high===r ? (g-b)/delta : high===g ? (b-r)/delta+2 : (r-g)/delta+4;
  return [wrap(turn*60),delta/(1-Math.abs(2*l-1)),l];
}

function toRgb([h,s,l]: HSL): RGB {
  const a = s * Math.min(l,1-l);
  const channel = (n: number) => {
    const k = (n+h/30)%12;
    return l - a*Math.max(-1,Math.min(k-3,9-k,1));
  };
  return [channel(0),channel(8),channel(4)];
}

const anchors = [['#448BD5',16],['#9D63C9',-16],['#CF8D39',-16],['#429D69',16],['#BD4857',-16]]
  .map(([hex,d])=>({h:toHsl(fromHex(String(hex)))[0],d:Number(d)})).sort((a,b)=>a.h-b.h);

function hueShift([h,s]: HSL) {
  if(s<=.10) return 0;
  const next = anchors.findIndex(anchor=>anchor.h>h);
  const right = anchors[next<0?0:next];
  const left = anchors[(next<0?anchors.length:next || anchors.length)-1];
  const d = left.d+(right.d-left.d)*wrap(h-left.h)/wrap(right.h-left.h);
  return d*smoothstep((s-.10)/.20);
}

export function luminance([r,g,b]: RGB) {
  const linear = (c: number) => c<=.04045 ? c/12.92 : ((c+.055)/1.055)**2.4;
  return .2126*linear(r)+.7152*linear(g)+.0722*linear(b);
}

function facet(rgb: RGB, mix: number, saturation: number): HSL {
  const [h,s,l] = toHsl(map(rgb,c=>c*(1-Math.abs(mix))+Math.max(mix,0)));
  return [h,clamp(s*saturation),l];
}

function compensate(h: number,s: number,target: number) {
  let lo=0, hi=1;
  for(let i=0;i<40;i++) {
    const mid=(lo+hi)/2;
    if(luminance(toRgb([h,s,mid]))<target) lo=mid;
    else hi=mid;
  }
  return toRgb([h,s,(lo+hi)/2]);
}

const hex = (rgb: RGB) => '#'+rgb.map(c=>Math.round(clamp(c)*255).toString(16).padStart(2,'0')).join('');
export const whiteMix = (rgb: RGB,mix: number,alpha=1) => `rgb(${rgb.map(c=>Math.round((c*(1-mix)+mix)*255)).join(' ')} / ${clamp(alpha)})`;

const cache = new Map<string, ReturnType<typeof build>>();
function build(base: string) {
  const rgb=fromHex(base), d=hueShift(toHsl(rgb));
  const [upperHue,upperSat]=facet(rgb,.48,1.25);
  const [lowerHue,lowerSat,lowerLight]=facet(rgb,-.42,2);
  const upperTarget=luminance(toRgb(facet(rgb,.48,.05)));
  const lowerTarget=luminance(toRgb([lowerHue,lowerSat,lowerLight]));
  const upper=compensate(wrap(upperHue-d*2.55),upperSat,upperTarget);
  const lower=compensate(wrap(lowerHue+d),lowerSat,lowerTarget);
  return {
    base,rgb,d,upper:hex(upper),table:hex(toRgb(facet(rgb,.58,1.75))),lower:hex(lower),
    upperTarget,lowerTarget,upperY:luminance(upper),lowerY:luminance(lower),
  };
}

export function gemColors(base: string) {
  const key=base.toLowerCase();
  let result=cache.get(key);
  if(!result) {
    result=build(key);
    if(cache.size>=128) cache.delete(cache.keys().next().value!);
    cache.set(key,result);
  }
  return result;
}

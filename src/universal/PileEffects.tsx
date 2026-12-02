import { Fragment, useLayoutEffect, useRef } from 'react';

function adaptivePulse(el: HTMLElement) {
  let last = -Infinity;
  let pulse: Animation | undefined;
  return {
    request(time: number) {
      if (time - last < 80) return;
      last = time;
      pulse?.cancel();
      pulse = el.animate([
        {transform:'scale(1.24)', textShadow:'0 1px 2px #170b04, 0 0 5px #edbd78ef, 0 0 11px #e0bb6ebf, 0 0 16px #db9c466a'},
        {transform:'none', textShadow:getComputedStyle(el).textShadow},
      ], {duration:100, easing:'ease-out'});
    },
    cancel() { pulse?.cancel(); },
  };
}

export function UniversalCount({ value, shuffle = 0, scope, reducedMotion }: {
  value: number; shuffle?: number; scope?: string; reducedMotion?: boolean;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const previous = useRef(value);
  const previousShuffle = useRef(shuffle);
  const pulseForCount = useRef<ReturnType<typeof adaptivePulse> | undefined>(undefined);
  useLayoutEffect(() => {
    const el = ref.current;
    const pile = el?.parentElement;
    const counter = el?.firstChild;
    if (counter instanceof Text) counter.data = String(value);
    if (!el || !pile || typeof ResizeObserver !== 'function' || typeof window.matchMedia !== 'function') return;
    const canvas = document.createElement('canvas').getContext('2d');
    if (!canvas) return;
    const fit = () => {
      const css = getComputedStyle(el);
      const base = parseFloat(css.getPropertyValue('--count-size')) || 46;
      const available = Math.max(1, pile.clientWidth - parseFloat(css.right) - (base === 34 ? 8 : 14));
      canvas.font = `600 ${base}px Georgia, serif`;
      el.style.setProperty('--count-fit', `${Math.min(base, base * available / (canvas.measureText(String(value)).width + 4))}px`);
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(pile);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const forced = matchMedia('(forced-colors: active)');
    const changed = previous.current !== value;
    previous.current = value;
    const shuffled = previousShuffle.current !== shuffle;
    previousShuffle.current = shuffle;
    const motion = !reducedMotion && !reduced.matches && !forced.matches && !el.closest('[data-reduced-motion=true]');
    const animation = changed && !shuffled && motion ? el.animate([
      {transform:'translateY(2px) scale(.94)',opacity:.78},
      {transform:'translateY(-1px) scale(1.05)',opacity:1,offset:.36,
        textShadow:value ? '0 1px 2px #170b04, 0 0 5px #edbd78d9, 0 0 11px #e0bb6eae, 0 0 16px #db9c4660' : getComputedStyle(el).textShadow},
      {transform:'none',opacity:1},
    ], {duration:240,easing:'cubic-bezier(.22,.61,.36,1)'}) : undefined;
    const pulse = pulseForCount.current ??= adaptivePulse(el);
    let frame = 0;
    const stop = () => {
      cancelAnimationFrame(frame);
      animation?.cancel();
      pulse.cancel();
      if (counter instanceof Text) counter.data = String(value);
    };
    if (shuffled && value && motion && counter instanceof Text) {
      const started = performance.now();
      let displayed = 0;
      counter.data = '0';
      pulse.request(started);
      const step = (time: number) => {
        const t = Math.max(0, Math.min(1, (time - started) / 800));
        const progress = t < .5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2;
        const next = Math.floor(value * progress);
        if (displayed !== next) {
          displayed = next;
          counter.data = String(next);
          pulse.request(performance.now());
        }
        if (t < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    }
    reduced.addEventListener('change', stop);
    forced.addEventListener('change', stop);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); animation?.cancel(); pulse.cancel(); reduced.removeEventListener('change', stop); forced.removeEventListener('change', stop); };
  }, [value, shuffle, scope, reducedMotion]);
  return <span ref={ref} className="count" data-zero={value === 0} aria-hidden="true">{value}</span>;
}

export function alignPileHalo(pile: HTMLElement, card: Element, halo: HTMLElement) {
  const p = pile.getBoundingClientRect(), c = card.getBoundingClientRect();
  const gap = p.width < 95 ? 2.5 : 4;
  Object.assign(halo.style, {left: `${c.left-p.left-pile.clientLeft-gap}px`, top: `${c.top-p.top-pile.clientTop-gap}px`,
    width: `${c.width+2*gap}px`, height: `${c.height+2*gap}px`});
}

const glowLayers = [[1,.95],[2.5,.8],[4.5,.5]];
export function UsedPileHalo({ double }: { double: boolean }) {
  return <span className="p54-card-glow" data-double={double} aria-hidden="true">{double && <svg>
    <defs>
      <mask id="p6-used-mask" maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse">
        <rect fill="white"/><rect fill="black" stroke="black"/><rect fill="black" stroke="black"/>
      </mask>
      <filter id="p6-used-glow" x="-40%" y="-40%" width="180%" height="180%" colorInterpolationFilters="sRGB">
        {glowLayers.map(([radius,opacity],i)=><Fragment key={radius}>
          <feGaussianBlur in="SourceAlpha" stdDeviation={radius} result={`blur${i}`}/>
          <feFlood floodColor="#e0bb6e" floodOpacity={opacity} result={`color${i}`}/>
          <feComposite in={`color${i}`} in2={`blur${i}`} operator="in" result={`glow${i}`}/>
        </Fragment>)}
        <feMerge><feMergeNode in="glow2"/><feMergeNode in="glow1"/><feMergeNode in="glow0"/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter>
    </defs>
    <g className="p564-union-paint" filter="url(#p6-used-glow)"><g mask="url(#p6-used-mask)">
      <rect className="p564-union-core"/><rect className="p564-union-core"/>
    </g></g>
  </svg>}</span>;
}

export function alignUsedHalo(pile: HTMLElement, halo: HTMLElement) {
  const svg = halo.querySelector('svg');
  if (!svg) return;
  const p = pile.getBoundingClientRect(), w = pile.clientWidth, h = pile.clientHeight, gap = p.width < 95 ? 2.5 : 4;
  const mask = svg.querySelector('mask')!, [white,...holes] = mask.querySelectorAll('rect');
  const faces = svg.querySelectorAll('.p564-union-core');
  const attrs = (node: Element, values: Record<string,number|string>) => {
    for (const [key,value] of Object.entries(values)) node.setAttribute(key,String(value));
  };
  svg.setAttribute('viewBox',`0 0 ${w} ${h}`);
  for (const node of [mask,white]) attrs(node,{x:-32,y:-32,width:w+64,height:h+64});
  [...pile.querySelectorAll('.used-front, .used-under')].forEach((card,i) => {
    const r = card.getBoundingClientRect(), css = getComputedStyle(card);
    const matrix = new DOMMatrixReadOnly(css.transform === 'none' ? undefined : css.transform);
    const degrees = Math.atan2(matrix.b,matrix.a) * 180 / Math.PI;
    const x = r.left + r.width/2 - p.left - pile.clientLeft, y = r.top + r.height/2 - p.top - pile.clientTop;
    const width = parseFloat(css.width), height = parseFloat(css.height), rx = Math.min(6,parseFloat(css.borderTopLeftRadius)||0);
    for (const rect of [holes[i],faces[i]]) attrs(rect,{x:x-width/2,y:y-height/2,width,height,rx,
      transform:`rotate(${degrees} ${x} ${y})`,'stroke-width':2*(gap+(rect===faces[i]?1.5:0)),'stroke-linejoin':'round'});
  });
}

export function shuffleUniversalPile(pile: HTMLElement, commit: () => void, onStart?: () => void) {
  if (pile.dataset.shuffling === 'true') return;
  onStart?.();
  const cards = [...pile.querySelectorAll<HTMLElement>(':scope > .deck-front, :scope > .deck-layer')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (cards.length < 2 || reduced.matches || pile.closest('[data-reduced-motion=true]')) { commit(); return; }
  const bounds = pile.getBoundingClientRect();
  const labelBottom = pile.querySelector('.label')!.getBoundingClientRect().bottom;
  const halo = pile.querySelector<HTMLElement>(':scope > .p54-card-glow');
  const animations: Animation[] = [];
  pile.dataset.shuffling = 'true';
  pile.setAttribute('aria-busy', 'true');
  for (const card of cards) {
    const r = card.getBoundingClientRect(), layer = Number(card.dataset.layer), direction = layer % 2 === 0 ? 1 : -1;
    const strength = [1, .85, .6, .35][layer] ?? .35;
    const radians = 2 * strength * Math.PI / 180;
    const roomX = Math.max(0, Math.min(r.left - bounds.left - 2, bounds.right - r.right - 2));
    const roomY = Math.max(0, Math.min(r.top - labelBottom - 2, bounds.bottom - r.bottom - 2));
    const scale = Math.min(1, roomX / (r.width * .07 * strength + r.height * Math.sin(radians) / 2),
      roomY / (r.width * .02 * strength + r.width * Math.sin(radians) / 2));
    const x = r.width * .07 * strength * direction * scale, y = r.width * .02 * strength * scale, angle = 2 * strength * direction * scale;
    const pose = (dx: number, dy: number, a: number, offset: number) => ({transform:`translate(${dx}px,${dy}px) rotate(${a}deg)`,offset});
    const frames = [pose(0,0,0,0),pose(x,-y,angle,.27),pose(-x*5/7,y*.5,-angle*.75,.55),pose(x*1.5/7,0,angle*.2,.79),pose(0,0,0,1)];
    const timing = {duration:280,easing:'ease-in-out'};
    animations.push(card.animate(frames, timing));
    if (layer === 0 && halo) animations.push(halo.animate(frames, timing));
  }
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    window.removeEventListener('resize', finish, true);
    window.removeEventListener('blur', finish);
    document.removeEventListener('visibilitychange', hidden);
    reduced.removeEventListener('change', reduce);
    for (const animation of animations) animation.cancel();
    if (halo && cards[0]) alignPileHalo(pile, cards[0], halo);
    pile.dataset.shuffling = 'false';
    pile.setAttribute('aria-busy', 'false');
    if (pile.isConnected) commit();
  };
  const hidden = () => { if (document.hidden) finish(); };
  const reduce = () => { if (reduced.matches) finish(); };
  window.addEventListener('resize', finish, true);
  window.addEventListener('blur', finish);
  document.addEventListener('visibilitychange', hidden);
  reduced.addEventListener('change', reduce);
  void Promise.allSettled(animations.map(animation => animation.finished)).then(finish);
}

import hover from '../assets/universal-board/audio/hover.wav?inline';
import click from '../assets/universal-board/audio/click.wav?inline';
import hand from '../assets/universal-board/audio/hand.wav?inline';
import used from '../assets/universal-board/audio/used.wav?inline';
import deck from '../assets/universal-board/audio/deck.wav?inline';
import book from '../assets/universal-board/audio/book.wav?inline';
import die from '../assets/universal-board/audio/die.wav?inline';
import quill from '../assets/universal-board/audio/quill.wav?inline';
import coins from '../assets/universal-board/audio/coins.wav?inline';
import letter from '../assets/universal-board/audio/letter.wav?inline';
import propMasks from './prop-masks.json';
import { alignPileHalo, alignUsedHalo } from './PileEffects';

const sounds = { hover, click, hand, used, deck, book, die, quill, coins, letter };
const gainBySound = { hover:.039905, click:.28, hand:.1345096990329862, used:.14058533129758727,
  deck:.17666805645445413, book:1, die:1, quill:1, coins:1, letter:1 };
const propNames = ['die', 'letter', 'quill', 'book', 'coins'] as const;
type Sound = keyof typeof sounds;
type Prop = (typeof propNames)[number];
const controls = '.top .bar > .btn, .filter > button, .recovery .rec button, .shared-piles > .pile, .universal-select, .ledger .resource-expanded button, :is(.universal-ui,.theme-menu,.extra-filters-panel,.pile-menu) :is(button,select,input[type=checkbox],input[type=radio])';

function attachAudio() {
  let context: AudioContext | undefined;
  let voice: { kind: Prop; source: AudioBufferSourceNode; gain: GainNode } | undefined;
  const lastProp = new Map<Prop, number>();
  const buffers = new Map<Sound, AudioBuffer>();
  const pending = new Map<Sound, Promise<AudioBuffer | undefined>>();
  let closed = false;
  const load = (kind: Sound, audio: AudioContext) => {
    let existing = pending.get(kind);
    if (!existing) {
      // Packaged WAVs are bundled into renderer code. They need no network request or CSP change.
      const bytes = Uint8Array.from(atob(sounds[kind].split(',')[1]), value => value.charCodeAt(0));
      existing = audio.decodeAudioData(bytes.buffer).then(buffer => { buffers.set(kind, buffer); return buffer; })
        .catch(() => undefined);
      pending.set(kind, existing);
    }
    return existing;
  };
  async function unlock() {
    try {
      if (!context) {
        context = new AudioContext({sampleRate:48000});
        for (const kind of Object.keys(sounds) as Sound[]) void load(kind, context);
      }
      if (context.state === 'suspended') await context.resume();
      return context;
    } catch { return undefined; }
  }
  function stopProp() {
    if (!voice || !context) return false;
    const { source, gain } = voice;
    voice = undefined;
    const now = context.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(1, now);
    gain.gain.linearRampToValueAtTime(0, now + .012);
    source.stop(now + .012);
    return true;
  }
  function play(kind: Sound, audio: AudioContext, buffer: AudioBuffer, prop?: Prop) {
    if (audio.state !== 'running' || closed) return;
    const delay = prop && stopProp() ? .012 : 0;
    const source = audio.createBufferSource(), gain = audio.createGain();
    source.buffer = buffer;
    gain.gain.value = gainBySound[kind];
    source.connect(gain);
    gain.connect(audio.destination);
    if (prop) { voice = {kind:prop,source,gain}; lastProp.set(prop,performance.now()); }
    source.onended = () => { source.disconnect(); gain.disconnect(); if (voice?.source === source) voice = undefined; };
    source.start(audio.currentTime + delay);
  }
  return {
    unlock,
    hover: () => { const buffer = buffers.get('hover'); if (context && buffer) play('hover', context, buffer); },
    click: async (kind: Sound) => { const audio = await unlock(); if (audio) { const buffer = await load(kind, audio); if (buffer) play(kind, audio, buffer); } },
    prop: (kind: Prop) => {
      const buffer = buffers.get(kind);
      if (context?.state === 'running' && buffer && voice?.kind !== kind && performance.now() - (lastProp.get(kind) ?? -Infinity) >= 240) play(kind, context, buffer, kind);
    },
    stopProp,
    close: () => { closed = true; if (context) void context.close().catch(() => undefined); },
  };
}

export function attachUniversalInteractions(app: HTMLElement) {
  const release = new AbortController();
  const signal = release.signal;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const moving = () => !reduced.matches && !app.closest('[data-reduced-motion=true]');
  const audio = attachAudio();
  const overlay = app.querySelector<HTMLElement>('.prop-overlay')!;
  const props = propNames.map(name => ({ name, el:overlay.querySelector<HTMLElement>('.'+name)!, mask:atob(propMasks[name]) }));
  const pulses = new Map<Element, ReturnType<typeof setTimeout>>();
  let activeProp: typeof props[number] | undefined;
  let lastHover = -Infinity;

  function clearProp() { activeProp?.el.removeAttribute('data-hovered'); activeProp = undefined; }
  const propHits = new Map<Element, { inverse: DOMMatrix; width: number; height: number }>();
  function updatePropHits() {
    const bounds = overlay.getBoundingClientRect();
    for (const {el} of props) {
      propHits.delete(el);
      const css = getComputedStyle(el);
      const width = parseFloat(css.width), height = parseFloat(css.height);
      if (!el.offsetWidth || !el.offsetHeight || !width || !height || css.display === 'none') continue;
      const [x,y] = css.transformOrigin.split(' ').map(parseFloat);
      const rest = new DOMMatrix(css.transform === 'none' ? undefined : css.transform);
      const inverse = new DOMMatrix().translate(bounds.left + el.offsetLeft + x,bounds.top + el.offsetTop + y).multiply(rest).translate(-x,-y).inverse();
      propHits.set(el, {inverse,width,height});
    }
  }
  const filters = [...app.parentElement!.querySelectorAll<SVGFilterElement>('filter[data-prop]')].map(filter =>
    ({filter, element:overlay.querySelector<HTMLElement>('.'+filter.dataset.prop)}));
  const angle = (element: HTMLElement) => {
    const css = getComputedStyle(element), matrix = new DOMMatrix(css.transform === 'none' ? undefined : css.transform);
    return Math.atan2(matrix.b, matrix.a) + (parseFloat(css.rotate) || 0) * Math.PI / 180;
  };
  function updateLighting() {
    for (const {filter,element} of filters) {
      if (!element) continue;
      const rotation = angle(element) + (element.classList.contains('coin-piece') ? angle(element.parentElement!) : 0);
      const vector = 33 * Math.PI / 180 - rotation;
      for (const offset of filter.querySelectorAll<SVGElement>('[data-dist]')) {
        const distance = Number(offset.dataset.dist);
        offset.setAttribute('dx',(Math.cos(vector)*distance).toFixed(5));
        offset.setAttribute('dy',(Math.sin(vector)*distance).toFixed(5));
      }
    }
  }
  function placeHalos() {
    for (const pile of app.querySelectorAll<HTMLElement>('.shared-piles > .pile')) {
      const card = pile.querySelector('.deck-front, .used-front'), halo = pile.querySelector<HTMLElement>('.p54-card-glow');
      if (!halo) continue;
      halo.hidden = !card;
      if (halo.dataset.double === 'true') alignUsedHalo(pile,halo);
      else if (card && pile.dataset.shuffling !== 'true') alignPileHalo(pile,card,halo);
    }
  }
  const geometry = () => { updatePropHits(); updateLighting(); placeHalos(); };
  const observer = new ResizeObserver(geometry);
  observer.observe(app);
  window.addEventListener('resize', geometry, {signal});
  for (const el of app.querySelectorAll('.top .bar, .prop-overlay, .prop, .shared-piles')) observer.observe(el);
  const piles = app.querySelector('.shared-piles')!;
  const pileChanges = new MutationObserver(placeHalos);
  pileChanges.observe(piles, {childList:true,subtree:true});
  const positions = new MutationObserver(updatePropHits);
  positions.observe(app, {attributes:true,attributeFilter:['style']});
  geometry();
  let frame = 0, until = 0;
  const animate = () => {
    until = performance.now() + 500;
    if (frame) return;
    const tick = (time: number) => { updateLighting(); frame = time < until ? requestAnimationFrame(tick) : 0; };
    frame = requestAnimationFrame(tick);
  };
  overlay.addEventListener('transitionrun', animate, {signal});
  overlay.addEventListener('transitionend', updateLighting, {signal});
  overlay.addEventListener('transitioncancel', animate, {signal});
  app.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || !moving() || (event.target instanceof Element && event.target.closest('button,input,select,textarea,a,[role=button],.card,.pile,.choice'))) { clearProp(); return; }
    const hit = props.find(({el,mask}) => {
      const region = propHits.get(el);
      if (!region) return false;
      const {x,y} = region.inverse.transformPoint(new DOMPoint(event.clientX,event.clientY));
      return x >= 0 && y >= 0 && x < region.width && y < region.height &&
        mask.charCodeAt(Math.floor(y/region.height*48)*48+Math.floor(x/region.width*48)) === 1;
    });
    if (hit === activeProp) return;
    clearProp();
    if (hit) { activeProp = hit; hit.el.dataset.hovered = 'true'; audio.prop(hit.name); }
  }, {signal,passive:true});
  const universalTarget = (target: EventTarget | null) =>
    target instanceof Element && (app.contains(target) || target.closest('dialog')?.matches('.universal-ui[open]')) ? target : null;
  document.addEventListener('pointerover', event => {
    const target = universalTarget(event.target)?.closest(controls);
    if (!target || (event.relatedTarget instanceof Node && target.contains(event.relatedTarget)) || target.matches(':disabled,[aria-disabled=true]') ||
      event.pointerType !== 'mouse' || performance.now()-lastHover < 90) return;
    lastHover = performance.now();
    audio.hover();
  }, {signal,passive:true});
  const unlock = (event: Event) => { if (universalTarget(event.target)) void audio.unlock(); };
  document.addEventListener('pointerdown', unlock, {signal,capture:true,passive:true});
  document.addEventListener('keydown', unlock, {signal,capture:true});
  document.addEventListener('click', event => {
    const element = universalTarget(event.target);
    const target = element?.closest(controls);
    if (target?.matches(':disabled,[aria-busy=true]') || element?.closest('[aria-disabled=true]')) return;
    if (target?.matches('.pile')) {
      target.classList.add('p54-activated');
      clearTimeout(pulses.get(target));
      pulses.set(target,setTimeout(() => { target.classList.remove('p54-activated'); pulses.delete(target); },230));
      void audio.click(target.matches('.used-pile') ? 'used' : 'deck');
    } else if (target) void audio.click('click');
    else if (element?.closest('.cards .card')) void audio.click('hand');
  }, {signal,capture:true});
  const clear = () => { clearProp(); audio.stopProp(); };
  app.addEventListener('pointerleave',clearProp,{signal});
  window.addEventListener('blur',clear,{signal});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();},{signal});
  reduced.addEventListener('change',clear,{signal});
  return () => {
    release.abort(); observer.disconnect(); pileChanges.disconnect(); positions.disconnect();
    cancelAnimationFrame(frame);
    for (const [target,timer] of pulses) { clearTimeout(timer); target.classList.remove('p54-activated'); }
    clearProp(); audio.close();
  };
}

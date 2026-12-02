import propMasks from './prop-masks.json';
import { alignPileHalo, alignUsedHalo } from './PileEffects';

import { mountUniversalSound } from './Sound';

const propNames = ['die', 'letter', 'quill', 'book', 'coins'] as const;
const topControls = '.top .bar > .btn, .filter > button, .universal-select, .top .choice, .extra-filters-panel button, .view-switch button';
const cardControls = '.cards .card-button, .inplay .preview-button';
const rowControls = '.ledger .resource-status-row, .ledger .resource-expanded button, .detail [data-uss-change]';
const genericControls = ':is(.universal-ui,.theme-menu,.extra-filters-panel,.pile-menu,.universal-bulk) :is(button,select,input[type=checkbox],input[type=radio])';
const restControls = '.recovery .rec button, .ledger .resource-history > summary, .ledger .history-actions button';
const controls = [topControls, cardControls, rowControls, genericControls, restControls, '.pile-button', '.card-batch-check input', '[data-uss-change]'].join(', ');

function hoverSound(target: Element) {
  if (target.matches('[data-uss-hover-silent]')) return;
  if (target.matches(topControls)) return 'UI/r3_toggle_plus6';
  if (target.matches(cardControls)) return 'UI/r3_card_plus12';
  if (target.matches('.used-pile > .pile-button')) return 'UI/r3_used_plus12';
  if (target.matches('.deck-pile > .pile-button')) return 'UI/r3_deck_plus12';
  if (target.matches(rowControls)) return 'UI/ok_hover';
  return 'UI/old_hover';
}

export function attachUniversalInteractions(app: HTMLElement) {
  const release = new AbortController();
  const signal = release.signal;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const moving = () => !reduced.matches && !app.closest('[data-reduced-motion=true]');
  const audio = mountUniversalSound();
  const overlay = app.querySelector<HTMLElement>('.prop-overlay')!;
  const props = propNames.map(name => ({ name, el:overlay.querySelector<HTMLElement>('.'+name)!, mask:atob(propMasks[name]) }));
  const pulses = new Map<Element, ReturnType<typeof setTimeout>>();
  let activeProp: typeof props[number] | undefined;
  let lastHover = -Infinity;
  let pointerPosition: [number, number] | undefined;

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
    target instanceof Element && (app.contains(target) || target.closest('dialog')?.matches(':is(.universal-ui,.universal-lightbox)[open]')) ? target : null;
  const blocked = (target: Element) =>
    target.closest(':disabled,[aria-disabled=true],[aria-busy=true],[hidden]') ||
    !target.getClientRects().length || getComputedStyle(target).visibility !== 'visible';
  document.addEventListener('pointermove', event => {
    if (event.pointerType === 'mouse') pointerPosition = [event.clientX,event.clientY];
  }, {signal,passive:true});
  document.addEventListener('pointerout', event => {
    if (event.pointerType === 'mouse' && !event.relatedTarget) pointerPosition = undefined;
  }, {signal,passive:true});
  document.addEventListener('pointerover', event => {
    if (event.pointerType !== 'mouse' || event.buttons ||
      (pointerPosition?.[0] === event.clientX && pointerPosition[1] === event.clientY)) return;
    pointerPosition = [event.clientX,event.clientY];
    const element = universalTarget(event.target);
    const target = element?.closest(controls);
    if (!target || element?.matches('input:not([type=checkbox],[type=radio]),textarea') || blocked(target) ||
      (event.relatedTarget instanceof Node && target.contains(event.relatedTarget)) ||
      performance.now()-lastHover < 90) return;
    const sound = hoverSound(target);
    if (sound && audio.hover(sound)) lastHover = performance.now();
  }, {signal,passive:true});
  const unlock = (event: Event) => { if (universalTarget(event.target)) void audio.unlock(); };
  document.addEventListener('pointerdown', unlock, {signal,capture:true,passive:true});
  document.addEventListener('keydown', unlock, {signal,capture:true});
  document.addEventListener('click', event => {
    const element = universalTarget(event.target);
    if (!element) return;
    const button = element.closest('.pile-button');
    if (button && !blocked(button)) {
      const target = button.parentElement!;
      target.classList.add('p54-activated');
      clearTimeout(pulses.get(target));
      pulses.set(target,setTimeout(() => { target.classList.remove('p54-activated'); pulses.delete(target); },230));
    }
    const target = element.closest(controls);
    if (!target || blocked(target) || element.closest('[data-uss-owner],select,input,textarea,option')) return;
    if (target.matches('.top .choice')) return;
    if (target.matches('.ledger .resource-history > summary')) {
      if (!target.parentElement?.hasAttribute('open')) audio.click('UI/r4_record_plus12');
      return;
    }
    audio.click(target.matches('.register-card') ? 'UI/ok_select' : 'UI/old_click');
  }, {signal,capture:true});
  document.addEventListener('change', event => {
    const target = universalTarget(event.target);
    if (!target || blocked(target) || !target.matches(controls)) return;
    if (target.matches('select')) audio.click((target as HTMLElement).dataset.ussChange ?? 'UI/old_click');
    else if (target.matches('input[type=checkbox],input[type=radio]')) {
      audio.click(target.closest('.card-batch-check,.universal-bulk td') ? 'UI/ok_toggle' : 'UI/old_click');
    }
  }, {signal});
  const clear = () => { clearProp(); audio.invalidate(); };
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

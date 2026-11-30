import { useLayoutEffect, useRef, type DragEvent, type ReactNode } from 'react';
import book from '../assets/universal-board/prop-book-tight.png';
import die from '../assets/universal-board/prop-d20-tight.png';
import quill from '../assets/universal-board/prop-quill-tight.png';
import letter from '../assets/universal-board/prop-letter-tight.png';
import gold from '../assets/universal-board/prop-coin-gold.png';
import silver from '../assets/universal-board/prop-coin-silver.png';
import compass from '../assets/universal-board/emblem-compass.png';
import trinity from '../assets/universal-board/emblem-trinity.png';
import frame from '../assets/universal-board/n3r/frame-M1-C.png';
import floor from '../assets/universal-board/n3r/floor-M1-C.png';
import approvedLight from './lighting.svg?raw';
import { attachUniversalInteractions } from './Interactions';
import { paintPanelLighting } from './Lighting';
import './approved.css';
import './bulk.css';
import './bridge.css';

const approvedClasses = 'v113-structure v113-materials v113-hardware v113-stacks v113-props v114-rim v114-paper v114-controls v114-props v115-frame v115-controls v116-corner v116-space v116-depth v116-rim v117-restore v117-wall v118-rim v118-join v118-read';
const feet = [
  ['.top .bar:first-child', 'header'], ['.top .bar:last-child', 'header'], ['.filter', 'filter'],
  ['.bulk-demo', 'paper', 'detail', 'detail'], ['.inplay', 'panel', 'inplay'],
  ['.detail', 'paper', 'detail', 'detail'], ['.hand.zone', 'panel', 'hand', 'hand'],
  ['.ledger', 'paper', 'ledger'], ['.recovery', 'panel', 'recovery'], ['.shared-piles', 'panel', 'piles'],
] as const;

function measureNameplates(app: HTMLElement) {
  const root = app.closest<HTMLElement>('.p6-board-root');
  if (!root) return;
  root.dataset.n4 = 'base';
  for (const plate of app.querySelectorAll<HTMLElement>('.label, .ledger h3.ledger-title')) {
    const {width,height} = plate.getBoundingClientRect();
    if (!width) continue;
    const fontSize = parseFloat(getComputedStyle(plate).fontSize);
    plate.style.setProperty('--n4-w', `${width}px`);
    plate.style.setProperty('--n4-h', `${height}px`);
    plate.style.setProperty('--n4-fs', `${Math.min(fontSize + .5, height * .58)}px`);
  }
  root.dataset.n4 = 'B';
}

function placeDepth(app: HTMLElement) {
  measureNameplates(app);
  const bounds = app.getBoundingClientRect();
  const css = getComputedStyle(app);
  const level = (key: string) => Number.parseFloat(css.getPropertyValue(key)) || 0;
  const shift = level('--level-shift');
  const layers: {source: Element; foot: HTMLElement; kind: string}[] = [];
  feet.forEach(([selector, kind], index) => {
    const source = app.querySelector(selector);
    const box = source?.getBoundingClientRect();
    const foot = app.querySelector<HTMLElement>(`[data-n3r-foot="${index}"]`);
    if (!foot) return;
    if (!source || !box?.width || !box.height) { foot.style.display = 'none'; return; }
    const scale = kind === 'filter' ? .55 : selector === '.recovery' ? .8 : 1;
    const rise = level(kind === 'header' ? '--header-side' : kind === 'paper' ? '--paper-side' : '--level-side');
    Object.assign(foot.style, { display: 'block', left: `${box.left - bounds.left + shift * scale}px`,
      top: `${box.top - bounds.top + rise * scale}px`, width: `${box.width}px`, height: `${box.height}px` });
    layers.push({source,foot,kind});
  });
  paintPanelLighting(app,layers);
  const bars = [...app.querySelectorAll('.top .bar')].map(item => item.getBoundingClientRect());
  const [left, right] = bars;
  const coins = app.querySelector<HTMLElement>('.prop.coins');
  if (!left || !right || !coins) return;
  const size = Math.min(96, Math.max(0, (right.left - left.right - 12) / 1.42), Math.min(left.height, right.height) * 1.18);
  app.style.setProperty('--coin-center-x', `${(left.right + right.left) / 2 - bounds.left}px`);
  app.style.setProperty('--coin-center-y', `${(left.top + left.bottom) / 2 - bounds.top}px`);
  app.style.setProperty('--coin-size', `${size}px`);
  coins.dataset.fit = String(size >= 35);
}

export function UniversalZone({ kind, children }: { kind: 'inplay' | 'hand'; children: ReactNode }) {
  return <section className={`zone ${kind} ${kind === 'inplay' ? 'in-play-slot' : 'hand-zone p6-hand'}`} aria-label={kind === 'inplay' ? 'IN PLAY · 선택한 카드' : '손패'}>
    <span className="metal-filigree" aria-hidden="true"/>
    <div className="label" aria-hidden="true">{kind === 'inplay' ? 'IN PLAY' : 'HAND'}</div>
    <img className="emblem" src={kind === 'inplay' ? trinity : compass} alt="" draggable={false}/>
    {children}
  </section>;
}

export function UniversalBoard({ character, deck, actions, filter, bulk, bulkMode, reducedMotion, inPlay, detail, hand,
  resources, piles, status, alerts, onDragOver, onDrop }: {
  character: ReactNode; deck: ReactNode; actions: ReactNode; filter: ReactNode; bulk: ReactNode;
  bulkMode: boolean; reducedMotion: boolean; inPlay: ReactNode; detail: ReactNode; hand: ReactNode;
  resources: ReactNode; piles: ReactNode; status: ReactNode; alerts: ReactNode;
  onDragOver: (event: DragEvent) => void; onDrop: (event: DragEvent) => void;
}) {
  const appRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => appRef.current && typeof window.matchMedia === 'function' && typeof ResizeObserver === 'function'
    ? attachUniversalInteractions(appRef.current) : undefined, []);
  useLayoutEffect(() => {
    const app = appRef.current;
    if (!app || typeof ResizeObserver !== 'function') return;
    const update = () => placeDepth(app);
    const observer = new ResizeObserver(update);
    observer.observe(app);
    for (const [selector] of feet) {
      const node = app.querySelector(selector);
      if (node) observer.observe(node);
    }
    update();
    return () => observer.disconnect();
  }, [bulkMode, resources, detail]);

  return <div className="p6-board-root" data-p35light="L2" data-p36="S2" data-n4="B" data-n5="C7" data-p53="C" data-p54="A"
    data-p54-glow="on" data-board-mode={bulkMode ? 'bulk' : 'normal'} data-reduced-motion={reducedMotion}>
    <div className={`p6-board-body ${approvedClasses}`}>
      <main ref={appRef} className={`p6-app rebase-paper rebase-back rebase-finish${bulkMode ? ' bulk-mode' : ''}`}
        aria-label="카드 보드" onDragOver={onDragOver} onDrop={onDrop}>
        <div className="table-rail" aria-hidden="true" style={{backgroundSize:'100% 100%',backgroundRepeat:'no-repeat',backgroundImage:`url("${frame}"), url("${floor}")`}}>
          <div className="rim rim-left"/><div className="rim rim-right"/><div className="rim rim-top"/><div className="rim rim-bottom"/>
          <div className="rim-bed"/><div className="v118-reveal"><span className="wall-l"/><span className="wall-r"/><span className="wall-b"/><span className="floor-contact"/></div>
          <div className="rim-corner rim-corner-left"/><div className="rim-corner rim-corner-right"/>
        </div>
        <div className="depth-foundations" aria-hidden="true"><svg className="p36-cast" preserveAspectRatio="none"/>
          {feet.map(([selector, kind, light, material], index) =>
          <div className="depth-foot" key={selector} data-kind={kind} data-n3r-foot={index} data-p35={light} data-m2={material}/>)}</div>
        <div className="ambient" aria-hidden="true"/>
        <header className="top">
          <div className="bar"><div className="brand"><svg className="brand-mark" viewBox="0 0 48 48" aria-hidden="true">
            <circle cx="24" cy="24" r="17" fill="none" stroke="currentColor" strokeWidth="1.6"/><circle cx="24" cy="24" r="13" fill="none" stroke="currentColor" strokeOpacity=".45"/>
            <path d="M24 2 28 19 46 24 28 28 24 46 19 28 2 24 19 19Z" fill="currentColor"/><path d="M24 2V24H46M24 46V24H2" fill="none" stroke="#5e3d20" strokeWidth="1.3"/><circle cx="24" cy="24" r="3" fill="#eed3a0"/>
          </svg><span>DnD TCG-fy<small>THE ADVENTURER&apos;S TABLE</small></span></div>{character}{deck}</div>
          <div className="spacer"/><span className="coin-anchor" aria-hidden="true"/><div className="bar">{actions}</div>
        </header>
        {filter}
        {bulk}
        <section className="p6-board">
          <div className="col">{inPlay}</div>
          <div className="col">{detail}{hand}</div>
          <div className="right"><div className="col">{resources}</div>
            <div className="zone piles shared-piles" role="group" aria-label="카드 더미"><span className="metal-filigree" aria-hidden="true"/>{piles}</div>
          </div>
        </section>
        <div className="outer-filigree" aria-hidden="true"/>
        <div className="prop-overlay" aria-hidden="true">
          <div className="prop coins"><img className="coin-piece silver" src={silver} alt=""/><img className="coin-piece gold" src={gold} alt=""/></div>
          <img className="prop book" src={book} alt=""/><img className="prop die" src={die} alt=""/>
          <img className="prop quill" src={quill} alt=""/><img className="prop letter" src={letter} alt=""/>
        </div>
        <div className="footer">{status}</div>{alerts}
      </main>
      <div aria-hidden="true" dangerouslySetInnerHTML={{__html:approvedLight}}/>
    </div>
  </div>;
}

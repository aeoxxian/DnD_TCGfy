// @vitest-environment jsdom
import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UniversalCount } from '../src/universal/PileEffects';

let clock = 0;
let handle = 0;
let frames: Map<number, FrameRequestCallback>;
let animations: {time:number; frames:Keyframe[]; timing:KeyframeAnimationOptions; cancel:ReturnType<typeof vi.fn>}[];
let animate: PropertyDescriptor | undefined;

function tick(time: number) {
  clock = time;
  const scheduled = [...frames.values()];
  frames.clear();
  act(() => scheduled.forEach(callback => callback(time)));
}

beforeEach(() => {
  clock = 0;
  frames = new Map();
  animations = [];
  vi.spyOn(performance,'now').mockImplementation(() => clock);
  vi.stubGlobal('requestAnimationFrame',(callback: FrameRequestCallback) => { frames.set(++handle,callback); return handle; });
  vi.stubGlobal('cancelAnimationFrame',(id: number) => { frames.delete(id); });
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.stubGlobal('matchMedia', Object.assign(vi.fn(() => ({matches:false,addEventListener:vi.fn(),removeEventListener:vi.fn()}))));
  vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue({measureText: () => ({width:30})} as unknown as CanvasRenderingContext2D);
  animate = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'animate');
  Object.defineProperty(HTMLElement.prototype,'animate',{configurable:true,value:(frames:Keyframe[], timing:KeyframeAnimationOptions) => {
    const animation = {time:clock,frames,timing,cancel:vi.fn()};
    animations.push(animation);
    return animation;
  }});
});

afterEach(() => {
  if (animate) Object.defineProperty(HTMLElement.prototype,'animate',animate);
  else Reflect.deleteProperty(HTMLElement.prototype,'animate');
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Universal DECK count-up', () => {
  it('counts from zero on shuffle and drops pulse requests less than 80ms apart', () => {
    const view = render(<UniversalCount value={200}/>);
    view.rerender(<UniversalCount value={200} shuffle={1}/>);
    const count = view.container.querySelector('.count')!;
    expect(count.textContent).toBe('0');
    tick(50); tick(79);
    expect(animations.map(a => a.time)).toEqual([0]);
    tick(80); tick(160); tick(200);
    expect(count.textContent).toBe('25');
    tick(400); expect(count.textContent).toBe('100');
    tick(600); expect(count.textContent).toBe('175');
    tick(790); expect(count.textContent).toBe('199');
    tick(800); expect(count.textContent).toBe('200');
    expect(animations.map(a => a.time)).toEqual([0,80,160,400,600,790]);
    expect(animations.at(-1)?.frames[0].transform).toBe('scale(1.24)');
    expect(animations.at(-1)?.timing).toEqual({duration:100,easing:'ease-out'});
    expect(animations[0].cancel).toHaveBeenCalledOnce();
    expect(frames.size).toBe(0);
  });

  it('restarts without resetting the per-element pulse limit and settles on a scope or motion change', () => {
    const view = render(<UniversalCount value={20} scope="a"/>);
    view.rerender(<UniversalCount value={20} scope="a" shuffle={1}/>);
    tick(210);
    view.rerender(<UniversalCount value={20} scope="a" shuffle={2}/>);
    const count = view.container.querySelector('.count')!;
    expect(count.textContent).toBe('0');
    expect(animations.map(a => a.time)).toEqual([0,210]);
    expect(animations.at(-1)?.cancel).toHaveBeenCalled();
    view.rerender(<UniversalCount value={20} scope="b" shuffle={2}/>);
    expect(count.textContent).toBe('20');
    expect(frames.size).toBe(0);
    view.rerender(<UniversalCount value={20} scope="b" shuffle={3} reducedMotion/>);
    expect(count.textContent).toBe('20');
    expect(frames.size).toBe(0);
    view.unmount();
  });
});

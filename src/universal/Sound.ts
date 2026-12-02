import type { CardDefinition } from '../shared/contracts';
import type { ResourceAction, ResourceResult } from '../shared/resources';
import { chooseDeck, chooseResult, deckSounds, soundGain } from './SoundPolicy';

// Production connect-src is none. Local lazy JS chunks use the existing script-src instead.
const modules = import.meta.glob<string>('../assets/uss-m02/**/*.{wav,flac}', {query:'?inline', import:'default'});
const assets = Object.fromEntries(Object.entries(modules).map(([path, load]) => [path.slice('../assets/uss-m02/'.length, path.lastIndexOf('.')), load]));
const hoverKeys = ['UI/old_hover','UI/ok_hover','UI/r3_toggle_plus6','UI/r3_card_plus12','UI/r3_deck_plus12','UI/r3_used_plus12'];
const props = ['book','die','quill','coins','letter'].map(name => `UI/old_${name}`);
const warm = [...hoverKeys, ...props, ...deckSounds, 'UI/old_click','UI/ok_select','click'];
const cacheLimit = 32;

function createSound() {
  let context: AudioContext | undefined;
  let voice: {key: string; source: AudioBufferSourceNode; gain: GainNode} | undefined;
  let closed = false, epoch = 0;
  let previousDeck: string | undefined;
  let history: string[] = [];
  let queue = Promise.resolve(), deckQueue = Promise.resolve();
  const seen = new Set<string>();
  const buffers = new Map<string, AudioBuffer>();
  const pending = new Map<string, Promise<AudioBuffer | undefined>>();
  const lastProp = new Map<string, number>();
  const load = (key: string, audio: AudioContext) => {
    const cached = buffers.get(key);
    if (cached) {
      buffers.delete(key);
      buffers.set(key, cached);
      return Promise.resolve(cached);
    }
    const existing = pending.get(key);
    if (existing) return existing;
    if (!assets[key]) return Promise.resolve(undefined);
    const task = assets[key]().then(data => {
      if (closed) return;
      const bytes = Uint8Array.from(atob(data.slice(data.indexOf(',') + 1)), character => character.charCodeAt(0));
      return audio.decodeAudioData(bytes.buffer);
    }).then(buffer => {
      if (closed || !buffer) return;
      buffers.set(key, buffer);
      if (buffers.size > cacheLimit) {
        const evict = [...buffers.keys()].find(entry => !warm.includes(entry));
        if (evict) buffers.delete(evict);
      }
      return buffer;
    }).catch(error => {
      if (import.meta.env.DEV) console.warn('USS asset unavailable', key, error);
      return undefined;
    }).finally(() => pending.delete(key));
    pending.set(key, task);
    return task;
  };
  async function unlock() {
    try {
      if (closed) return;
      if (!context) {
        context = new AudioContext({sampleRate:48000});
        for (const key of warm) void load(key, context);
      }
      if (context.state === 'suspended') await context.resume();
      return context;
    } catch { return undefined; }
  }
  function stopProp() {
    if (!voice || !context) return false;
    const {source,gain} = voice;
    voice = undefined;
    const now = context.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(1, now);
    gain.gain.linearRampToValueAtTime(0, now + .012);
    source.stop(now + .012);
    return true;
  }
  function play(key: string, buffer: AudioBuffer, isProp = false) {
    const audio = context;
    if (!audio || audio.state !== 'running' || closed) return false;
    const delay = isProp && stopProp() ? .012 : 0;
    const source = audio.createBufferSource(), gain = audio.createGain();
    source.buffer = buffer;
    source.playbackRate.value = 1;
    gain.gain.value *= soundGain(key);
    source.connect(gain);
    gain.connect(audio.destination);
    source.onended = () => { source.disconnect(); gain.disconnect(); if (voice?.source === source) voice = undefined; };
    try { source.start(audio.currentTime + delay); }
    catch { source.disconnect(); gain.disconnect(); return false; }
    if (isProp) {
      voice = {key,source,gain};
      lastProp.set(key,performance.now());
    }
    return true;
  }
  async function playSoon(key: string, valid: () => boolean) {
    if (!valid() || !context) return false;
    const audio = await unlock();
    const buffer = audio && valid() ? await load(key, audio) : undefined;
    return !!buffer && valid() && play(key, buffer);
  }
  const live = () => {
    const captured = epoch, until = performance.now() + 500;
    return () => !closed && captured === epoch && !document.hidden && performance.now() <= until;
  };
  return {
    unlock,
    hover(key: string) { const buffer = buffers.get(key); return !!buffer && play(key, buffer); },
    click(key: string) { void playSoon(key, live()).catch(() => undefined); },
    deck() {
      const valid = live();
      deckQueue = deckQueue.then(async () => {
        const key = chooseDeck(previousDeck);
        if (await playSoon(key, valid)) previousDeck = key;
      }).catch(() => undefined);
    },
    commit(action: ResourceAction, result: ResourceResult, characterId: string, current: () => boolean, cardKind?: CardDefinition['kind']) {
      const id = result.eventId;
      if (closed || result.replayed || !id || seen.has(id)) return;
      const event = result.snapshot.events.find(item => item.id === id && item.characterId === characterId);
      if (!event) return;
      seen.add(id);
      if (seen.size > 512) seen.delete(seen.values().next().value!);
      const active = live();
      const valid = () => active() && current();
      queue = queue.then(async () => {
        if (!valid()) return;
        const choice = chooseResult(action, event, history, {resources:result.snapshot.resources, cardKind});
        if (choice && await playSoon(choice.key, valid) && choice.sequence) history = [...history,choice.sequence].slice(-3);
      }).catch(() => undefined);
    },
    prop(name: string) {
      const key = `UI/old_${name}`;
      const buffer = buffers.get(key);
      if (buffer && voice?.key !== key && performance.now() - (lastProp.get(key) ?? -Infinity) >= 240) play(key, buffer, true);
    },
    invalidate() { epoch++; stopProp(); },
    close() {
      closed = true;
      buffers.clear();
      pending.clear();
      if (context) void context.close().catch(() => undefined);
    },
  };
}

let mounted: ReturnType<typeof createSound> | undefined;
export function mountUniversalSound() {
  mounted?.close();
  const audio = createSound();
  mounted = audio;
  return { ...audio, close() { if (mounted === audio) mounted = undefined; audio.close(); } };
}
export const universalSound = () => mounted;

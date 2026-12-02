import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import type { ResourceEvent } from '../src/shared/resources';
import { chooseConsume, chooseDeck, chooseResult, deckSounds, soundGain } from '../src/universal/SoundPolicy';

const use = {type:'use',cardId:'card',optionId:'option',quote:''} as const;
const used: ResourceEvent = {id:'event',characterId:'character',type:'card_used',label:'Use',changes:[],timestamp:'',reversible:true,barrier:false};
const spending = (slotLevel?: number, resourceInstanceId = 'resource') => ({resourceInstanceId,before:8,after:2,slotLevel});
const resources = [
  {id:'standard',kind:'slot_track',template:{slotKind:'standard'}},
  {id:'pact',kind:'slot_track',template:{slotKind:'pact'}},
  {id:'custom',kind:'slot_track',template:{slotKind:'generic'}},
  {id:'unspecified',kind:'slot_track',template:{}},
  {id:'resource',kind:'counter',template:{}},
] as const;
const context = {resources};

describe('USS M02 sound selection', () => {
  it('uses the approved length probabilities, tiers, history and asset paths across A/B/C', () => {
    const paths = new Set<string>();
    let seed = 0x71be741e;
    const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
    let recent: string[] = [];
    const lengths = Array.from({length:10}, () => [0,0]);
    for (let i = 0; i < 100000; i++) {
      const series = (['A','B','C'] as const)[i % 3], cost = Math.floor(random() * 10);
      const {key,sequence} = chooseConsume(series, cost, recent, random);
      const tier = cost <= 2 ? 'LOW' : cost <= 5 ? 'MID' : 'HIGH';
      if (!sequence || recent.includes(sequence) || sequence.slice(0,2) === recent.at(-1)?.slice(0,2)
        || key !== `${series}/${tier}/${sequence}` || new Set(sequence).size !== sequence.length
        || (sequence.includes('4') && !sequence.endsWith('4'))) throw new Error(`Unexpected selection ${key}`);
      lengths[cost][sequence.length - 2]++;
      recent = [...recent,sequence].slice(-3);
      paths.add(key);
    }
    expect(paths.size).toBe(126);
    for (const path of paths) expect(existsSync(`src/assets/uss-m02/${path}.wav`)).toBe(true);
    for (const [cost,[two,three]] of lengths.entries()) {
      const probability = cost <= 2 ? 1 : cost >= 6 ? 0 : [0.75,0.5,0.25][cost-3];
      expect(Math.abs(two / (two + three) - probability)).toBeLessThan(.02);
    }
  });

  it('uses all three deck variants without an immediate repeat', () => {
    let previous: string | undefined;
    const seen = new Set<string>();
    for (let i = 0; i < 30; i++) {
      const key = chooseDeck(previous, () => (i % 3) / 3);
      expect(key).not.toBe(previous);
      seen.add(key);
      previous = key;
    }
    expect(seen).toEqual(new Set(deckSounds));
  });

  it('selects Crystal Razor by the highest actual standard or pact slot, ignoring unrelated levels', () => {
    expect(chooseResult(use, {...used,changes:[spending(2,'standard'),spending(4,'pact'),spending(9,'custom'),spending()]},[],context)?.key).toMatch(/^C\/MID\//);
    expect(chooseResult(use, {...used,changes:[spending(6,'standard')]},[],context)?.key).toMatch(/^C\/HIGH\//);
    expect(chooseResult(use, {...used,changes:[spending(2,'pact')]},[],context)?.key).toMatch(/^C\/LOW\//);
  });

  it('keeps zero-cost nonspells and unknown resources silent while preserving spell and override cues', () => {
    for (const changes of [[],[{...spending(),before:2,after:2}],[spending(8,'unknown')]]) {
      expect(chooseResult(use, {...used,changes},[],{...context,cardKind:'feature'})).toBeUndefined();
    }
    expect(chooseResult({...use,ritual:true}, used,[],{...context,cardKind:'spell'})?.key).toMatch(/^A\/LOW\//);
    const cantrip = {...used,costSnapshot:{name:'Cantrip',spellLevel:0,option:{id:'option',label:'Use',costs:[]}}};
    expect(chooseResult(use, cantrip,[],context)?.key).toBe('click');
    expect(chooseResult(use, {...cantrip,changes:[spending()]},[],context)).toEqual({key:'COMMON/overtone_forge'});
    expect(chooseResult({...use,override:true}, cantrip,[],context)?.key).toBe('UI/old_click');
    expect(chooseResult({type:'undo'}, used,[],context)).toBeUndefined();
  });

  it('plays one fixed Forge cue for known nonspell spends without changing the Razor sequence or drawing RNG', () => {
    const nonspell = {...context,cardKind:'feature'} as const;
    const razor = {...used,changes:[spending(4,'pact'),spending()]};
    const recent = ['12','231','24'];
    const rolls = [.5,.5];
    const random = () => { if (!rolls.length) throw Error('Unexpected random draw'); return rolls.shift()!; };
    for (const cardKind of ['feature','spell',undefined] as const)
      for (const changes of [[spending()],[spending(8,'custom')],[spending(8,'unspecified')],[spending(8,'custom'),spending()]])
        expect(chooseResult(use,{...used,changes},recent,{...context,cardKind},random)).toEqual({key:'COMMON/overtone_forge'});
    expect(chooseResult(use,razor,recent,nonspell,random)).toEqual(chooseResult(use,razor,recent,nonspell,()=>.5));
    expect(rolls).toHaveLength(0);
    expect(recent).toEqual(['12','231','24']);
    expect(chooseResult({...use,override:true},{...used,changes:[spending()]},recent,nonspell)).toEqual({key:'UI/old_click'});
  });

  it('multiplies only dedicated UI toggle sound gains by 0.66', () => {
    expect(soundGain('UI/ok_toggle')).toBe(.66);
    expect(soundGain('UI/r3_toggle_plus6')).toBe(.66);
    for (const key of ['UI/old_click','UI/ok_hover','UI/ok_select','UI/old_used','UI/ok_ag8','click','D/steel_bolt','C/LOW/12','REST/long_BBA','COMMON/overtone_forge']) {
      expect(soundGain(key)).toBe(1);
    }
  });

  it('uses the independent Triple Snap stem for custom slots and counters, preserving spell slot adjustment', () => {
    const event = {...used,type:'manual_adjustment'};
    for (const [resourceId,key] of [['standard','click'],['pact','click'],['custom','COMMON/g148_pair'],['resource','COMMON/g148_pair']]) {
      const slotLevel = resourceId === 'resource' ? undefined : 3;
      const adjust = {type:'adjust',resourceId,slotLevel,delta:-6} as const;
      expect(chooseResult(adjust,{...event,changes:[spending(slotLevel,resourceId)]},[],context)).toEqual({key});
      expect(chooseResult(adjust,event,[],context)).toBeUndefined();
    }
  });

  it('uses one recovery sound for actual gains and stays silent at the cap', () => {
    const positive = {...spending(),before:2,after:8};
    const event = {...used,type:'recovery',changes:[positive,positive]};
    for (const [trigger,key] of [['short_rest','short_BA'],['long_rest','long_BBA'],['dawn','short_AB'],['manual','single_B']] as const) {
      expect(chooseResult({type:'recover',trigger},event,[],context,() => .75)?.key).toBe(`REST/${key}`);
      expect(chooseResult({type:'recover',trigger},{...event,changes:[]},[],context)).toBeUndefined();
    }
    const adjust = {type:'adjust',resourceId:'resource',delta:1} as const;
    expect(chooseResult(adjust,{...event,type:'manual_adjustment'},[],context,() => 0)?.key).toBe('REST/single_A');
    expect(chooseResult(adjust,{...event,type:'manual_adjustment',changes:[]},[],context)).toBeUndefined();
  });
});

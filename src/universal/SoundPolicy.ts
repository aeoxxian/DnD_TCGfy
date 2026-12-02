import type { CardDefinition } from '../shared/contracts';
import type { ResourceAction, ResourceChange, ResourceEvent, ResourceTemplate, ResourceView } from '../shared/resources';

const pairs = ['12','13','21','23','31','32','14','24','34'];
const triples = ['123','132','213','231','312','321','124','134','214','234','314','324'];
export const deckSounds = ['UI/ok_ag8','UI/ok_b','UI/ok_b2'];
const singleSounds = ['REST/single_A','REST/single_B'];
const restSounds = {short_rest:'REST/short_BA',long_rest:'REST/long_BBA',dawn:'REST/short_AB'};
export const pick = <T>(choices: T[], random = Math.random) => choices[Math.floor(random() * choices.length)];
export const chooseDeck = (previous?: string, random = Math.random) =>
  pick(deckSounds.filter(key => key !== previous), random);

type Series = 'A' | 'B' | 'C' | 'D';
export interface SoundSelection { key: string; sequence?: string }
const plain = (key: string): SoundSelection => ({key});

export function soundGain(key: string): number {
  return key === 'UI/ok_toggle' || key === 'UI/r3_toggle_plus6' ? 0.66 : 1;
}

export function chooseConsume(series: Series, cost: number, history: string[], random = Math.random): SoundSelection {
  if (series === 'D') return plain('D/steel_bolt');
  const tier = cost <= 2 ? 'LOW' : cost <= 5 ? 'MID' : 'HIGH';
  const probability = Math.min(1, Math.max(0, (6 - cost) / 4));
  const pool = random() < probability ? pairs : triples;
  const recent = history.slice(-3);
  const prefix = recent.at(-1)?.slice(0, 2);
  const sequence = pick(pool.filter(item => !recent.includes(item) && !item.startsWith(prefix ?? ' ')), random);
  return {key:`${series}/${tier}/${sequence}`, sequence};
}

type SoundResource = Pick<ResourceView, 'id' | 'kind'> & {template: Pick<ResourceTemplate, 'slotKind'>};

function isSpellSlotChange(change: ResourceChange, resources: readonly SoundResource[]): change is ResourceChange & {slotLevel: number} {
  if (!change.slotLevel) return false;
  const resource = resources.find(item => item.id === change.resourceInstanceId);
  const family = resource?.template.slotKind;
  return resource?.kind === 'slot_track' && (family === 'standard' || family === 'pact');
}

export function chooseResult(action: ResourceAction, event: ResourceEvent, history: string[], {
  resources, cardKind,
}: {resources: readonly SoundResource[]; cardKind?: CardDefinition['kind']}, random = Math.random) {
  const spent = event.changes.filter(change => change.after < change.before);
  const increased = event.changes.some(change => change.after > change.before);
  if (action.type === 'use' && event.type === 'card_used') {
    if (action.override || event.override) return plain('UI/old_click');
    const spellSlots = spent.filter(change => isSpellSlotChange(change, resources)).map(change => change.slotLevel);
    if (spellSlots.length) return chooseConsume('C', Math.max(...spellSlots), history, random);
    if (spent.some(change => resources.some(resource =>
      resource.id === change.resourceInstanceId && (change.slotLevel === undefined
        ? resource.kind === 'counter'
        : resource.kind === 'slot_track' && (resource.template.slotKind ?? 'generic') === 'generic')
    ))) return plain('COMMON/overtone_forge');
    if (!spent.length) {
      if (event.costSnapshot?.spellLevel === 0) return plain('click');
      if (cardKind === 'spell' || event.costSnapshot?.spellLevel !== undefined) return chooseConsume('A', 0, history, random);
    }
  }
  if (action.type === 'adjust' && event.type === 'manual_adjustment') {
    if (increased && !spent.length) return plain(pick(singleSounds, random));
    if (!increased && spent.length) {
      return plain(spent.some(change => isSpellSlotChange(change, resources)) ? 'click' : 'COMMON/g148_pair');
    }
  }
  if (action.type === 'recover' && event.type === 'recovery' && increased) {
    return plain(action.trigger === 'manual' ? pick(singleSounds, random) : restSounds[action.trigger]);
  }
}

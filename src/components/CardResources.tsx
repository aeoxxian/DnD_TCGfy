import { USABILITY_NOTES, type CardUsability } from '../shared/usability';
import { useEffect, useMemo, useState } from 'react';
import type { CardDefinition, CastOption } from '../shared/contracts';
import type { ResourcePreview, ResourceSnapshot } from '../shared/resources';
import { castingLevels, castingOptions, effectiveCard, slotLevels, resolveCastOption, resolveCostResource, hasConfiguredCost, ResourceRequirementError } from '../shared/casting';
import { planUse, ResourceError } from '../shared/resource-engine';
import { ChangeList, type ResourceController } from './ResourcePanel';
import { Modal } from './Modal';
export { CardCostEditor } from './CardUseRules';

function optionChoices(card:CardDefinition,option:CastOption,snapshot:ResourceSnapshot|undefined,chosen:Record<string,number>):Record<string,number>{
  const result:Record<string,number>={};
  for(const cost of option.costs){
    if(cost.type==='variable')result[cost.costKey]=chosen[cost.costKey]??cost.min;
    else if(cost.type==='slot'&&snapshot){
      try{const levels=slotLevels(card,option,cost.costKey,snapshot.resources,snapshot.bindings);const resource=resolveCostResource(card.id,cost,snapshot.resources,snapshot.bindings);const level=levels.includes(chosen[cost.costKey])&&(resource.remainingByLevel?.[String(chosen[cost.costKey])]??0)>0?chosen[cost.costKey]:levels.find(level=>(resource.remainingByLevel?.[String(level)]??0)>0)??levels[0];if(level!==undefined)result[cost.costKey]=level;}catch{/* Authoritative preview explains an invalid binding. */}
    }
  }
  return result;
}
export function cardUsability(base:CardDefinition,snapshot?:ResourceSnapshot):CardUsability {
  const card=effectiveCard(base,snapshot);if(!hasConfiguredCost(card))return 'unconfigured';if(!snapshot)return 'unknown';let insufficient=false;let missing=false;let level=false;
  for (const ritual of card.ritual ? [false, true] : [false]) {
    for (const source of castingOptions(card, ritual)) {
      try {
        const option = resolveCastOption(card, source.id, ritual, snapshot.resources, snapshot.bindings);
        const plan = planUse(card, source.id, snapshot.resources, snapshot.bindings, optionChoices(card, option, snapshot, {}), undefined, ritual);
        if (plan.canUse) return 'usable';
        insufficient ||= plan.canOverride;
      } catch (error) {
        if (error instanceof ResourceError || error instanceof ResourceRequirementError) { missing ||= error.reason === 'missing'; level ||= error.reason === 'level'; }
      }
    }
  }
  return insufficient?'insufficient':level?'level':missing?'missing':'unbound';
}
export function cardResourceNote(base:CardDefinition,snapshot?:ResourceSnapshot):string { return USABILITY_NOTES[cardUsability(base,snapshot)]; }
export function CardUsage({card:base,controller,universal}:{card:CardDefinition;controller:ResourceController;universal?:boolean}){
  const {snapshot,busy,perform,error}=controller;const card=useMemo(()=>effectiveCard(base,snapshot),[base,snapshot]);
  const [ritualMode, setRitualMode] = useState(false);
  const ritual = !!card.ritual && ritualMode;
  const options = castingOptions(card, ritual);
  const [optionId,setOptionId]=useState(options[0].id);
  const source=options.find(option=>option.id===optionId)??options[0];
  const option = useMemo(() => {
    try { return resolveCastOption(card, source.id, ritual, snapshot?.resources ?? [], snapshot?.bindings ?? []); }
    catch { return {...source, casting: undefined, costs: []}; } // The authoritative preview reports the unresolved cost.
  }, [card, ritual, snapshot, source]);
  const [chosen,setChosen]=useState<Record<string,number>>({});const choices=useMemo(()=>optionChoices(card,option,snapshot,chosen),[card,option,snapshot,chosen]);
  const [chosenLevel,setChosenLevel]=useState<number>();let levels:number[]=[];
  try{if(option.casting&&!option.costs.some(cost=>cost.type==='slot'))levels=castingLevels(card,option);}catch{/* Preview surfaces validation errors. */}
  const castingLevel=option.casting&&!option.costs.some(cost=>cost.type==='slot')?(levels.includes(chosenLevel!)?chosenLevel:levels.includes(card.spellLevel!)?card.spellLevel:levels[0]):undefined;
  const [stored,setStored]=useState<{key:string;value?:ResourcePreview;error?:string}>();const [exception,setException]=useState(false);
  const previewKey=JSON.stringify({character:snapshot?.characterId,revision:snapshot?.revision,card,optionId:option.id,choices,castingLevel,ritual:ritual||undefined});
  useEffect(()=>{let live=true;if(!snapshot)return;void window.desktop.previewResource({characterId:snapshot.characterId,action:{type:'use',cardId:card.id,optionId:option.id,choices,castingLevel,ritual:ritual||undefined}}).then(result=>{if(live)setStored(result.ok?{key:previewKey,value:result.value}:{key:previewKey,error:result.error});}).catch(()=>{if(live)setStored({key:previewKey,error:'비용을 확인하지 못했습니다.'});});return()=>{live=false;};},[snapshot,card.id,option.id,choices,castingLevel,ritual,previewKey]);
  const preview=stored?.key===previewKey?stored.value:undefined;
  async function confirmUse(override=false){if(!preview)return;if(await perform({type:'use',cardId:card.id,optionId:option.id,choices,castingLevel,ritual:ritual||undefined,quote:preview.quote,override},preview.revision,card.kind))setException(false);}
  return <section className={`card-use ${universal ? 'cost' : ''} ${preview?.canOverride?'insufficient':''}`} aria-label="카드 사용 비용">
    <div className="use-options-scroll" tabIndex={universal ? 0 : undefined} aria-label="사용 비용 선택"><div className="cost-preview"><span>예상 비용{snapshot?.costOverrides?.some(value=>value.cardId===card.id)?' · 캐릭터 전용':''}</span></div>
    {card.ritual&&<label className="form-field">시전 방법<select data-uss-change="UI/ok_toggle" aria-label="시전 방법" disabled={busy} value={ritual?'ritual':'normal'} onChange={event=>{setRitualMode(event.target.value==='ritual');setChosen({});setChosenLevel(undefined);setException(false);}}><option value="normal">일반 시전</option><option value="ritual">의식 시전</option></select></label>}
    {ritual&&<p className="selection-hint">시전 시간 +10분 · 주문 슬롯 미소모</p>}
    {options.length>1&&<label className="form-field">사용 방법<select data-uss-change="UI/ok_toggle" aria-label="사용 방법" disabled={busy} value={option.id} onChange={event=>{setOptionId(event.target.value);setChosen({});setChosenLevel(undefined);}}>{options.map(option=><option key={option.id} value={option.id}>{option.label}</option>)}</select></label>}
    {option.costs.map((cost,index)=>{
      if(cost.type==='variable')return <label className="form-field" key={cost.costKey}>사용할 양 {index+1}<input type="number" min={cost.min} max={cost.max} step={cost.step} value={choices[cost.costKey]??cost.min} disabled={busy} onChange={event=>setChosen({...chosen,[cost.costKey]:Number(event.target.value)})}/></label>;
      if(cost.type!=='slot'||!snapshot||card.spellLevel===0)return null;
      let available:number[]=[];try{available=slotLevels(card,option,cost.costKey,snapshot.resources,snapshot.bindings);}catch{return null;}
      const pool=resolveCostResource(card.id,cost,snapshot.resources,snapshot.bindings);const usable=available.filter(level=>(pool.remainingByLevel?.[String(level)]??0)>0);
      return usable.length>1?<label className="form-field" key={cost.costKey}>시전 슬롯<select data-uss-change="UI/old_click" className="slot-level-select" aria-label={`시전 슬롯 ${index+1}`} disabled={busy} value={choices[cost.costKey]??''} onChange={event=>setChosen({...chosen,[cost.costKey]:Number(event.target.value)})}>{available.map(level=><option key={level} value={level} disabled={pool.remainingByLevel![String(level)]===0}>{level}레벨 · {pool.remainingByLevel![String(level)]===0?'소진':`잔여 ${pool.remainingByLevel![String(level)]}`}</option>)}</select></label>:available.length>0?<p className="selection-hint" key={cost.costKey}>{cost.slotSelection==='pact'?'계약 마법':cost.slotSelection==='generic'?'사용자 정의':'주문'} · {usable.length===1?`${usable[0]}레벨 슬롯 1개 사용`:`사용 가능한 슬롯 없음 · ${available.join('·')}레벨 소진`}{usable.length===1&&available.length>1?` · 다른 ${available.length-1}개 단계 소진`:''}</p>:null;
    })}
    {option.casting?.mode==='homebrew'&&!option.costs.some(cost=>cost.type==='slot')&&levels.length>1&&<label className="form-field">홈브루 시전 레벨<select data-uss-change="UI/old_click" aria-label="홈브루 시전 레벨" value={castingLevel} disabled={busy} onChange={event=>setChosenLevel(Number(event.target.value))}>{levels.map(level=><option key={level} value={level}>{level}레벨 · 효과는 수동 판정</option>)}</select></label>}
    {!ritual && card.upcastEffect && <p className="selection-hint">상위 슬롯의 강화 효과는 카드 설명을 확인하세요.</p>}
    {!snapshot?<p className="selection-hint">{!hasConfiguredCost(card)?'비용 미설정 카드입니다. 카드 사용 규칙을 먼저 지정해 주세요.':'캐릭터를 선택하면 비용을 연결하고 사용을 기록할 수 있습니다.'}</p>:preview?<><ChangeList preview={preview} resources={snapshot.resources}/>{preview.reason&&<p className="resource-error">{preview.reason}</p>}{preview.canUse&&preview.changes.length===0&&<p className="selection-hint">무소모 / 무제한 사용 · 기록만 남깁니다.</p>}</>:<p className="selection-hint">{stored?.key===previewKey?stored.error:'비용 확인 중…'}</p>}
    {error&&<p role="alert" className="resource-error">{error}</p>}
    </div><div className="use-confirmation"><button className={universal ? "use-button seal" : "use-button"} data-uss-owner="commit" aria-busy={busy || undefined} disabled={busy||!snapshot||!preview?.canUse} onClick={event=>{if(event.detail<=1)void confirmUse();}}>{universal ? <>사용<br/>확정</> : "사용 확정"}</button>
    {preview?.canOverride&&<button className="exception-button" disabled={busy} onClick={()=>setException(true)}>예외 사용 · 자원 미차감</button>}
    </div>
    {exception&&preview&&snapshot&&<Modal title="예외 사용 확인" onClose={()=>setException(false)}><p>이번 사용은 자원을 전혀 차감하지 않고 예외 기록만 남깁니다.</p><ChangeList preview={preview} resources={snapshot.resources}/><div className="modal-actions"><button onClick={()=>setException(false)}>취소</button><button data-uss-owner="commit" disabled={busy} onClick={event=>{if(event.detail<=1)void confirmUse(true);}}>예외 사용 확정</button></div></Modal>}
  </section>;
}

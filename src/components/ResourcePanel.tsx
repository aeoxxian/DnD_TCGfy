import { UseHistory } from './UseHistory';
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import type { ResourceAction, ResourceEvent, ResourceSnapshot, ResourcePreview, RecoveryTrigger, ResourceView } from '../shared/resources';
import type { CardDefinition, HistoryView, ResourceDisplay, SlotColorSet } from '../shared/contracts';
import { lowContrast, slotColor, type SlotFamily } from '../shared/slot-colors';
import { historyMark, visibleHistory } from '../shared/history-view';
import { CLASS_NAMES } from '../shared/class-contracts';
import { Modal } from './Modal';
import { universalSound } from '../universal/Sound';
import { gemColors } from '../universal/GemColors';
import { useLedgerCombustion } from '../universal/GemCombustion';

function isRedundantSlotTitle(resource: ResourceView, family: string, groupName: string, groupSize: number) {
  return groupSize === 1 && resource.template.source === 'class_2014' && !resource.overrides.nameOverride
    && (resource.name === groupName || (family === 'standard' && resource.name === '주문 슬롯'));
}

const GEM_LIMIT = 12;
const ROMAN = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];
const REST_ICONS: Record<RecoveryTrigger, string> = {
  short_rest: 'M5 3h10M5 17h10M6 3c0 4 8 4 8 7s-8 3-8 7M14 3c0 4-8 4-8 7',
  long_rest: 'M14.5 13.5A6.5 6.5 0 0 1 7 3.2a7 7 0 1 0 7.5 10.3z',
  dawn: 'M2 14h16M5.5 14a4.5 4.5 0 0 1 9 0M10 4.5v2.5M4.2 7.5l1.6 1.4M15.8 7.5l-1.6 1.4',
  manual: 'M10 4v12M4 10h12',
};

const APPROVED_REST_ICONS: Record<RecoveryTrigger, string> = {
  short_rest: "M6 3h12M6 21h12M8 3v4l4 5-4 5v4m8-18v4l-4 5 4 5v4M9 18h6",
  long_rest: "M19 15A9 9 0 0 1 9 4a9 9 0 1 0 10 11Z",
  dawn: "M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2Z",
  manual: "M12 4v16M4 12h16",
};

export function useResources(characterId?: string, universal?: boolean) {
  const [stored, setStored] = useState<ResourceSnapshot>(); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const pending = useRef(false); const live = useRef(characterId); live.current = characterId;
  const visualSpend = useRef<((event:ResourceEvent)=>void)|null>(null);
  const soundScope = useRef<object | undefined>(undefined);
  useLayoutEffect(() => {
    soundScope.current = universal ? {} : undefined;
    return () => { soundScope.current = undefined; };
  }, [characterId, universal]);
  const snapshot = stored?.characterId === characterId ? stored : undefined;
  const latest = useRef(snapshot); latest.current = snapshot;
  const refresh = useCallback(async () => {
    if (!characterId) return;
    try { const result = await window.desktop.getResources(characterId); if (live.current !== characterId) return; if (result.ok) { setStored(result.value); setError(''); } else setError(result.error); }
    catch { if (live.current === characterId) setError('자원 상태를 읽지 못했습니다. 다시 불러와 주세요.'); }
  }, [characterId]);
  useEffect(() => { void refresh(); }, [refresh]);
  const perform = useCallback(async (action: ResourceAction, revision?: number, cardKind?: CardDefinition['kind']): Promise<boolean> => {
    const current = latest.current;
    if (pending.current || !current || !characterId) return false;
    const scope = soundScope.current;
    const sound = scope && universalSound();
    pending.current = true; setBusy(true); setError('');
    try {
      const result = await window.desktop.changeResource({ requestId: crypto.randomUUID(), characterId, expectedRevision: revision ?? current.revision, action });
      if (result.ok && sound && scope === soundScope.current) {
        sound.commit(action, result.value, characterId, () => scope === soundScope.current && live.current === characterId, cardKind);
      }
      if (live.current === characterId) { if (result.ok) setStored(result.value.snapshot); else { setError(result.error); await refresh(); setError(result.error); } }
      if (result.ok && !result.value.replayed && scope && scope === soundScope.current &&
          live.current === characterId && (action.type === 'use' || action.type === 'adjust')) {
        const event = result.value.snapshot.events.find(item => item.id === result.value.eventId && item.characterId === characterId);
        if (event && (event.type === 'card_used' || event.type === 'manual_adjustment')) {
          try { visualSpend.current?.(event); } catch { /* Presentation cannot fail an already committed action. */ }
        }
      }
      return result.ok;
    } catch { if (live.current === characterId) setError('자원 변경 결과를 확인하지 못했습니다. 다시 불러온 상태를 확인해 주세요.'); await refresh(); return false; }
    finally { pending.current = false; setBusy(false); }
  }, [characterId, refresh]);
  return { snapshot, busy, error: characterId ? error : '', perform, refresh, ...(universal ? {visualSpend} : {}) };
}
export type ResourceController = ReturnType<typeof useResources>;
function resourceName(resource?: ResourceView) {
  return resource?.ownerCardName ? `${resource.name} · ${resource.ownerCardName}` : resource?.name;
}
export function ChangeList({ preview, resources }: { preview: { changes: ResourcePreview['changes'] }; resources: ResourceView[] }) {
  return preview.changes.length ? <ul className="change-list">{preview.changes.map(change => <li key={`${change.resourceInstanceId}-${change.slotLevel}`}><span>{resourceName(resources.find(resource => resource.id === change.resourceInstanceId)) ?? '자원'}{change.slotLevel !== undefined ? ` · ${change.slotLevel}레벨` : ''}</span><strong><small>{change.after<change.before?'−':'+'}{Math.abs(change.after-change.before)}</small> {change.before} → {change.after < 0 ? '부족' : change.after}</strong></li>)}</ul> : <p className="muted">현재량 변경이 없습니다.</p>;
}
export function ResourcePanel({ controller, display, displayBusy = false, onDisplayChange, history, onHistoryChange, slotColors, universal, reducedMotion = false }: { controller: ResourceController; display?: ResourceDisplay; displayBusy?: boolean; onDisplayChange?: (display: ResourceDisplay) => void; history?: HistoryView; onHistoryChange?: (view?: HistoryView) => void; slotColors?: SlotColorSet; universal?: boolean; reducedMotion?: boolean }) {
  const [preferences, setPreferences] = useState<ResourceDisplay>(display ?? { collapsedGroups: [], priorityIds: [] });
  function saveDisplay(next: ResourceDisplay) { setPreferences(next); onDisplayChange?.(next); }
  function priority(resourceId: string) { saveDisplay({ ...preferences, priorityIds: preferences.priorityIds.includes(resourceId) ? preferences.priorityIds.filter(id => id !== resourceId) : [...preferences.priorityIds, resourceId] }); }
  const rowPrefix=useId();const [expanded,setExpanded]=useState<Set<string>>(()=>new Set());
  const [historyOpen,setHistoryOpen]=useState(false);const [clearing,setClearing]=useState(false);
  const { snapshot, busy, error, perform } = controller;
  const ledger = useRef<HTMLDivElement>(null);
  useLedgerCombustion(ledger, controller.visualSpend, !!universal && !!snapshot, reducedMotion);
  const [recovery, setRecovery] = useState<{ trigger: RecoveryTrigger; preview: ResourcePreview }>();
  const [manual, setManual] = useState<{ resource: ResourceView; slotLevel?: number; before: number; maximum: number; revision: number }>();
  const [manualValue, setManualValue] = useState(0); const [localError, setLocalError] = useState('');
  async function rest(trigger: RecoveryTrigger) {
    if (!snapshot || busy) return; setLocalError('');
    try { const result = await window.desktop.previewResource({ characterId: snapshot.characterId, action: { type: 'recover', trigger } }); if (result.ok) setRecovery({ trigger, preview: result.value }); else setLocalError(result.error); }
    catch { setLocalError('회복 미리보기를 읽지 못했습니다.'); }
  }
  function track(resource: ResourceView, current: number, maximum: number, slotLevel?: number) {
    const key=`${resource.id}:${slotLevel??'counter'}`;
    // Display only: the character's chosen gem colour for standard/pact slots (falls back to the default sapphire).
    const family=resource.kind==='slot_track'&&(resource.template.slotKind==='standard'||resource.template.slotKind==='pact')?resource.template.slotKind as SlotFamily:undefined;const gemColor=family?slotColor(slotColors,family,slotLevel):undefined;const open=expanded.has(key);const name=`${resourceName(resource)}${slotLevel!==undefined?` ${slotLevel}레벨`:''}`;const controls=`${rowPrefix}-${encodeURIComponent(key)}`;
    const base = gemColor ?? (resource.kind === 'counter' ? '#785121' : '#3b557d');
    const colors = universal && !resource.unlimited && maximum > 0 && maximum <= GEM_LIMIT ? gemColors(base) : undefined;
    const gemStyle = {...(gemColor ? {'--slot-gem':gemColor} : {}), ...(colors ? {
      '--gem-facet-upper':colors.upper, '--gem-facet-table':colors.table, '--gem-facet-lower':colors.lower,
    } : {})} as CSSProperties;
    return <div data-gem-track={colors ? key : undefined} className={`resource-track ${open?'expanded':''}`} key={key}><button className={`resource-status-row ${!resource.unlimited&&maximum>0&&maximum<=GEM_LIMIT?'has-gems':''}`} data-empty={(universal && !resource.unlimited && current===0) || undefined} aria-label={`${name} 상태·수정`} aria-expanded={open} aria-controls={controls} onClick={()=>setExpanded(previous=>{const next=new Set(previous);if(next.has(key))next.delete(key);else next.add(key);return next;})}><span className="resource-name">{preferences.priorityIds.includes(resource.id)&&<span aria-label="우선 표시">★ </span>}{slotLevel!==undefined?<><span className="slot-numeral" aria-hidden="true">{ROMAN[slotLevel]??slotLevel}</span><span className="sr-only">{slotLevel}레벨</span></>:resourceName(resource)}</span>{!resource.unlimited&&maximum>0&&maximum<=GEM_LIMIT&&<span className={`resource-gems ${resource.kind==='counter'?'amber':'sapphire'} ${gemColor&&lowContrast(gemColor)?'low-contrast':''}`} style={gemStyle} data-slot-color={gemColor} aria-hidden="true">{Array.from({length:maximum},(_,index)=><i key={index} data-gem-base={colors?.base} className={index<current?'gem filled':'gem'}>{colors&&index<current&&<span className="gem-facets"><i className="gem-upper"/><i className="gem-table"/><i className="gem-lower"/></span>}</i>)}</span>}<strong aria-label={`${name} 현재량`}>{resource.unlimited?'∞':`${current} / ${maximum}`}</strong>{!resource.unlimited&&<meter min={0} max={Math.max(1,maximum)} value={current} aria-label={`${name} 잔여량`}>{current} / {maximum}</meter>}{!universal&&!resource.unlimited&&current===0&&<small className="exhausted-label">소진</small>}<span aria-hidden="true">{open?'⌃':'⌄'}</span></button>{open&&<div className="resource-expanded" id={controls}><p>{resource.unlimited?'무제한 · 현재량을 차감하지 않습니다.':`${resource.unit} · ${resource.overrides.scope==='character'?'캐릭터 공유':resource.overrides.scope==='card'?'카드 전용':'아이템 소유'}`}</p><button className="resource-priority" aria-pressed={preferences.priorityIds.includes(resource.id)} disabled={displayBusy} data-uss-owner="action" onClick={()=>{if(universal) universalSound()?.click('UI/ok_toggle');priority(resource.id);}}>{preferences.priorityIds.includes(resource.id)?'우선 표시 해제':'우선 표시'}</button><p>회복: {resource.template.recovery.flatMap(rule=>rule.triggers.map(t=>({short_rest:'짧은 휴식',long_rest:'긴 휴식',dawn:'새벽 경과',manual:'수동 회복'})[t])).join(' · ')||'수동 조정만'}</p>{!resource.unlimited&&<div className="resource-adjust"><button disabled={busy||current===0} data-uss-owner="commit" aria-label={`${name} 1 감소`} onClick={()=>void perform({type:'adjust',resourceId:resource.id,slotLevel,delta:-1})}>−</button><button disabled={busy||current>=maximum} data-uss-owner="commit" aria-label={`${name} 1 증가`} onClick={()=>void perform({type:'adjust',resourceId:resource.id,slotLevel,delta:1})}>+</button><button data-uss-owner="action" data-uss-hover-silent disabled={busy} onClick={()=>{setManual({resource,slotLevel,before:current,maximum,revision:snapshot!.revision});setManualValue(current);}}>수동 조정</button></div>}</div>}</div>;
  }
  // Display-only: hiding recent actions never touches play events, resource amounts or Undo.
  const shown=snapshot?visibleHistory(snapshot.events,history):[];
  const visibleResources = snapshot?.resources.filter(resource => !resource.inactive) ?? [];
  const groups=[{key:'standard',name:'일반 주문 슬롯'},{key:'pact',name:'계약 마법 슬롯'},{key:'counter',name:'횟수·포인트'},{key:'generic',name:'기타 자원 트랙'}];
  return <div className="live-resources">
    {!snapshot?<p className="empty-state">캐릭터를 선택하면 자원을 확인할 수 있습니다.</p>:<>
      <div ref={ledger} className={universal ? "ledger-sheet paper ledger" : "ledger-sheet"}>{universal && <h3 className="ledger-title">자원 장부</h3>}<div className={universal ? "ledger-page ledger-list" : "ledger-page"}>
      <div className="resource-scroll" aria-label="자원 목록 스크롤" tabIndex={0}>{snapshot.profile&&<p className="class-summary">{CLASS_NAMES[snapshot.profile.classId as keyof typeof CLASS_NAMES]??'홈브루 / 미지정'} · {snapshot.profile.level}레벨</p>}<div className="resource-list">{visibleResources.length?[...groups].sort((a,b)=>{const has=(key:string)=>visibleResources.some(r=>preferences.priorityIds.includes(r.id)&&(r.kind==='counter'?'counter':r.template.slotKind??'generic')===key);return Number(has(b.key))-Number(has(a.key));}).map(group=>{
        const items=visibleResources.filter(r=>(r.kind==='counter'?'counter':r.template.slotKind??'generic')===group.key).sort((a,b)=>Number(preferences.priorityIds.includes(b.id))-Number(preferences.priorityIds.includes(a.id)));if(!items.length)return null;
        return <details open={!preferences.collapsedGroups.includes(group.key as ResourceDisplay['collapsedGroups'][number])} className="resource-group" data-group={group.key} key={group.key} style={group.key==='standard'||group.key==='pact'?{'--slot-gem':slotColor(slotColors,group.key)} as CSSProperties:undefined} onToggle={event=>{ const key=group.key as ResourceDisplay['collapsedGroups'][number]; const closed=!event.currentTarget.open; if(closed!==preferences.collapsedGroups.includes(key))saveDisplay({...preferences,collapsedGroups:closed?[...preferences.collapsedGroups,key]:preferences.collapsedGroups.filter(value=>value!==key)}); }}><summary onClick={event=>{if(displayBusy)event.preventDefault();}}>{group.name}<small>{items.length}개 자원</small></summary>{items.map(resource=><section className="resource-entry" data-kind={resource.kind} key={resource.id}>{resource.kind==='slot_track'&&(!universal||!isRedundantSlotTitle(resource,group.key,group.name,items.length))&&<h3>{resource.name}</h3>}{resource.kind==='counter'?track(resource,resource.remaining??0,resource.capacity??0):Object.keys(resource.capacityByLevel!).map(level=>track(resource,resource.remainingByLevel![level],resource.capacityByLevel![level],Number(level)))}</section>)}</details>;
      }):<p className="empty-state">상단 관리 메뉴에서 자원을 만들거나 장착하세요.</p>}</div>
      <details className="resource-history"><summary>최근 작업 · {shown.length}</summary>{shown.length?<ol>{shown.slice(0,12).map(event=><li key={event.id}><strong>{event.label}{event.classUndo?' · 클래스 변경':''}{event.override?' · 예외 미차감':''}</strong>{event.selectedSlotLevels&&Object.keys(event.selectedSlotLevels).length>0&&<small>시전 슬롯 {Object.values(event.selectedSlotLevels).join(' / ')}레벨</small>}<span>{new Date(event.timestamp).toLocaleTimeString('ko-KR')}</span>{event.changes.map((change,i)=><small key={i}>{snapshot.resources.find(r=>r.id===change.resourceInstanceId)?.name??'이전 자원'}{change.slotLevel?` ${change.slotLevel}레벨`:''}: {change.before} → {change.after}</small>)}</li>)}</ol>:<p className="history-empty">{history?'기록을 비운 뒤 새 작업이 없습니다.':'최근 작업이 없습니다.'}</p>}<div className="history-actions"><button data-uss-owner="action" onClick={()=>{if(universal) universalSound()?.click('UI/r4_record_plus12');setHistoryOpen(true);}}>전체 카드 사용 기록</button><button disabled={displayBusy||!shown.length} onClick={()=>setClearing(true)}>기록 비우기</button>{history&&<button disabled={displayBusy} onClick={()=>onHistoryChange?.(undefined)}>숨긴 기록 다시 표시</button>}</div></details>
      {snapshot.warnings.map((warning,i)=><p className="resource-error" key={i}>{warning}</p>)}</div></div></div>
      <div className={universal ? "resource-footer recovery" : "resource-footer"}><span className={universal ? "recovery-title" : "rest-heading"} aria-hidden="true">{universal ? "휴식 / 회복" : "휴식 · 회복"}</span><div className="rest-buttons">{(['short_rest','long_rest','dawn','manual']as RecoveryTrigger[]).map(trigger=>{ const text = ({short_rest:'짧은 휴식',long_rest:'긴 휴식',dawn:'새벽 경과',manual:'수동 회복'})[trigger]; return universal ? <div className="rec" key={trigger}><button aria-label={text} disabled={busy} onClick={()=>void rest(trigger)}><svg viewBox="0 0 24 24" fill="none" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={APPROVED_REST_ICONS[trigger]}/></svg></button>{text}</div> : <button key={trigger} disabled={busy} onClick={()=>void rest(trigger)}><span className="coin" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 20 20" focusable="false"><path d={REST_ICONS[trigger]} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg></span>{text}</button>;})}</div><button className="undo-button" disabled={busy||!snapshot.undoTargetId} onClick={()=>void perform({type:'undo'})}>{universal&&<span className="undo-icon" aria-hidden="true">↶</span>}직전 자원 변경 실행 취소</button></div>
    </>}
    {(error || localError) && <p role="alert" className="resource-error">{error || localError}<button onClick={() => void controller.refresh()}>다시 불러오기</button></p>}
    {historyOpen&&snapshot&&<UseHistory characterId={snapshot.characterId} onClose={()=>setHistoryOpen(false)}/>}
    {clearing&&snapshot&&<Modal title="최근 작업 기록 비우기" onClose={()=>setClearing(false)}>
      <p><strong>최근 작업 목록에 보이는 {shown.length}건의 표시만 정리합니다.</strong></p>
      <ul className="history-clear-scope">
        <li>자원 현재량은 바뀌지 않습니다.</li>
        <li>카드 사용 기록은 지우지 않습니다. ‘전체 카드 사용 기록’과 USED 더미에서 계속 볼 수 있습니다.</li>
        <li>‘직전 자원 변경 실행 취소’는 그대로 동작합니다.</li>
        <li>이후의 새 작업은 다시 목록에 쌓입니다. 앱을 다시 시작해도 정리한 상태가 유지되며, ‘숨긴 기록 다시 표시’로 되돌릴 수 있습니다.</li>
      </ul>
      <div className="modal-actions"><button onClick={()=>setClearing(false)}>취소</button><button className="primary" disabled={displayBusy} onClick={()=>{const mark=historyMark(snapshot.events);if(mark)onHistoryChange?.(mark);setClearing(false);}}>표시 기록 비우기</button></div>
    </Modal>}
    {recovery && snapshot && <Modal title={`${recovery.preview.label} 확인`} onClose={() => setRecovery(undefined)}><ChangeList preview={recovery.preview} resources={snapshot.resources} /><p className="muted">게임 내 회복 이벤트를 지금 적용합니다.</p><div className="modal-actions"><button onClick={() => setRecovery(undefined)}>취소</button><button data-uss-owner="commit" disabled={busy} onClick={async () => { if (await perform({ type: 'recover', trigger: recovery.trigger },recovery.preview.revision)) setRecovery(undefined); }}>회복 확정</button></div>{error && <p role="alert" className="error-banner">{error}</p>}</Modal>}
    {manual && <Modal title="자원 수동 조정" onClose={() => setManual(undefined)}><p>{manual.resource.name}{manual.slotLevel ? ` ${manual.slotLevel}레벨` : ''}: {manual.before} / {manual.maximum}</p><label className="form-field">새 현재량<input type="number" min={0} max={manual.maximum} step={1} value={manualValue} onChange={event => setManualValue(Number(event.target.value))} /></label><div className="modal-actions"><button onClick={() => setManual(undefined)}>취소</button><button data-uss-owner="commit" disabled={busy || !Number.isInteger(manualValue) || manualValue < 0 || manualValue > manual.maximum} onClick={async () => { if (await perform({ type: 'adjust', resourceId: manual.resource.id, slotLevel: manual.slotLevel, delta: manualValue - manual.before },manual.revision)) setManual(undefined); }}>현재량 변경 확정</button></div>{error && <p role="alert" className="error-banner">{error}</p>}</Modal>}
  </div>;
}

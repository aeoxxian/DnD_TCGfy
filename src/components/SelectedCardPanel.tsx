import type { RefObject } from 'react';
import type { CardDefinition, Tag } from '../shared/contracts';
import { ACTION_NAMES, KIND_NAMES, RANGE_NAMES, ROLE_NAMES } from '../shared/library';
import type { ResourceController } from './ResourcePanel';
import { CardFace } from './CardFace';
import { CardUsage } from './CardResources';

const ROMAN = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];

/**
 * v1.3 Phase 3: the printed IN PLAY slot in the left column of the mat. It shows the card selected in the hand (the one
 * being read and possibly used); selecting never spends anything. Clicking it opens the enlargement.
 */
export function InPlaySlot({ card, onPreview }: { card?: CardDefinition; onPreview: () => void }) {
  return <section className={`in-play-slot ${card ? '' : 'is-empty'}`} aria-label="IN PLAY · 선택한 카드">
    <span className="zone-label" aria-hidden="true">IN PLAY</span>
    {card
      ? <button key={card.id} type="button" className="detail-card preview-button" aria-label={`${card.name} 미리보기 확대`} onClick={onPreview}><CardFace key={`${card.id}-${card.imageAssetId}`} card={card} original/></button>
      : <span className="empty-slot" aria-hidden="true">◇</span>}
  </section>;
}

/**
 * The card page (centre top of the mat): the selected card's text, costs and the Use seal on a parchment page.
 */
export function SelectedCardPanel({card,tags,controller,onClose,closeRef,universal}:{card?:CardDefinition;tags:Tag[];controller:ResourceController;onClose:()=>void;closeRef:RefObject<HTMLButtonElement|null>;universal?:boolean}) {
  const traits = [card?.concentration && '집중', card?.ritual && '의식', card?.upcastEffect && '상위 슬롯 효과 강화'].filter(Boolean).join(' · ');
  const properties=card?`${KIND_NAMES[card.kind]} · ${card.actions.map(a=>ACTION_NAMES[a]).join(' · ')} · ${RANGE_NAMES[card.range.kind]}${card.range.feet!==undefined?` ${card.range.feet} ft`:''}${card.spellLevel!==undefined?` · 주문 ${card.spellLevel}레벨`:''}${traits ? ' · ' + traits : ''}`:'';
  // v1.3 UI-P2: the header line under the name leaves the kind and level to the kicker above it (no repeat).
  const headline=card?`${card.actions.map(a=>ACTION_NAMES[a]).join(' · ')} · ${RANGE_NAMES[card.range.kind]}${card.range.feet!==undefined?` ${card.range.feet} ft`:''}${traits ? ' · ' + traits : ''}`:'';
  const kicker=card?`${KIND_NAMES[card.kind]}${card.spellLevel!==undefined?` · ${card.spellLevel===0?'소마법':`${ROMAN[card.spellLevel]} 레벨`}`:''}`:'';
  if (universal) return <aside className="paper detail codex-page" aria-label="선택 카드 상세">{card ? <>
    <button ref={closeRef} type="button" className="p6-detail-close" aria-label="카드 선택 닫기" onClick={onClose}>✕</button>
    <div className="p6-detail-reading" tabIndex={0} aria-label="카드 정보 및 설명">
      <div className="mini detail-kicker">{[kicker, ...card.actions.map(action => ACTION_NAMES[action])].join(' · ')}</div>
      <h2 title={card.name}>{card.name}</h2>
      <p>{[RANGE_NAMES[card.range.kind] + (card.range.feet !== undefined ? ` ${card.range.feet} ft` : ''), ...card.roles.map(role => ROLE_NAMES[role]), traits].filter(Boolean).join(' · ')}</p>
      <div className="p6-description" tabIndex={0} aria-label="카드 설명 스크롤">
        <p className="description">{card.description || '보조 설명이 없습니다.'}</p>
        {card.tags.length > 0 && <p>{card.tags.map(id=>tags.find(tag=>tag.id===id)?.name??id).join(' · ')}</p>}
      </div>
    </div>
    <CardUsage key={`${controller.snapshot?.characterId}-${card.id}-${card.updatedAt}`} card={card} controller={controller} universal/>
  </> : <div className="empty-selection"><h3>어떤 카드를 고를까요?</h3><p>손패에서 카드를 선택하면 상세 정보와 사용 비용을 볼 수 있습니다.</p></div>}</aside>;
  return <aside className="detail-panel" aria-label="선택 카드 상세">{card?<div className="selection" key={card.id}>
    <div className="codex"><article className="codex-page">
      <div className="panel-title"><h2 className="sr-only">카드 살펴보기</h2><button ref={closeRef} className="codex-close" aria-label="카드 선택 닫기" onClick={onClose}><span aria-hidden="true">✕</span></button></div>
      <section className="selected-card-summary" aria-label="선택 카드 정보"><div className="selected-card-heading"><span className="codex-kicker">{kicker}</span><h2 title={card.name}>{card.name}</h2><p className="selected-properties" title={properties}>{headline}</p><div className="detail-tags">{card.roles.map(role=><span key={role}>{ROLE_NAMES[role]}</span>)}{card.tags.map(id=><span key={id}>{tags.find(t=>t.id===id)?.name??id}</span>)}</div></div></section>
      <details open className="description-pane"><summary>설명·추가 정보</summary><div className="description-content" aria-label="카드 설명 스크롤" tabIndex={0}><p className="detail-description">{card.description||(card.imageAssetId?'보조 설명이 없습니다. 이미지를 클릭하면 원본을 크게 볼 수 있습니다.':'보조 설명이 없습니다. 카드를 클릭하면 크게 볼 수 있습니다.')}</p><p>{properties}</p><p>{card.tags.map(id=>tags.find(t=>t.id===id)?.name??id).join(' · ')}</p></div></details>
      <CardUsage key={`${controller.snapshot?.characterId}-${card.id}-${card.updatedAt}`} card={card} controller={controller}/>
    </article></div>
  </div>:<div className="selection is-empty">
    <div className="codex"><div className="codex-page empty-selection"><h3>어떤 카드를 고를까요?</h3><p>손패에서 카드를 선택하세요.<br/>왼쪽 IN PLAY에 카드가 놓이고, 이곳에서 내용을 읽고 사용합니다.</p><p className="keyboard-hint">← → 이동 · Enter 선택 · 다시 눌러 확대</p></div></div>
  </div>}</aside>;
}

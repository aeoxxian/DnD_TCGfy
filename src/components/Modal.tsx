import { useContext, useEffect, useId, useRef, type ReactNode, type RefObject } from 'react';
import { UniversalUIContext } from '../universal/Context';
import { universalSound } from '../universal/Sound';
import '../universal/Interface.css';

export function Modal({ title, onClose, children, wide = false, universal, focusFallback }: {
  title: string; onClose: () => void; children: ReactNode; wide?: boolean; universal?: boolean;
  focusFallback?: RefObject<HTMLButtonElement | null>;
}) {
  const ui = useContext(UniversalUIContext);
  const useUniversal = universal ?? ui.enabled;
  const fallbackRef = focusFallback ?? (useUniversal ? ui.focusFallback : undefined);
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const previous = document.activeElement;
    const fallback = fallbackRef?.current;
    const dialog = ref.current!;
    dialog.showModal();
    return () => {
      dialog.close();
      if (previous instanceof HTMLElement && previous !== document.body && previous.isConnected) previous.focus();
      else if (fallback) requestAnimationFrame(() => {
        if (!document.querySelector('dialog[open]') && document.activeElement === document.body && fallback.isConnected) fallback.focus();
      });
    };
  }, [fallbackRef]);
  return <dialog ref={ref} className={`modal ${wide ? 'modal-wide' : ''} ${useUniversal ? 'universal-ui' : ''}`}
    data-universal-reviewed={universal ? '' : undefined} aria-labelledby={titleId} onCancel={event => { event.preventDefault(); event.stopPropagation(); if (useUniversal) universalSound()?.click('UI/old_click'); onClose(); }}>
    <div className="modal-heading"><h2 id={titleId}>{title}</h2><button aria-label={`${title} 닫기`} onClick={onClose}>닫기</button></div>
    {useUniversal ? <div className="universal-dialog-body">{children}</div> : children}
  </dialog>;
}

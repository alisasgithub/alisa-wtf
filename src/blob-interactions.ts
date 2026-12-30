interface Ripple {
  reveal: (event?: PointerEvent) => void;
  pulse: (event?: PointerEvent) => void;
  stop: (immediate?: boolean) => void;
}

/** A scrolling finger must never start the expensive SVG displacement effect. */
export function bindRipplePointers(target: EventTarget, ripple: Ripple, canHover: () => boolean) {
  const hoverPointer = (event: Event) => canHover() && (event as PointerEvent).pointerType !== 'touch';
  target.addEventListener('pointerenter', event => { if (hoverPointer(event)) ripple.reveal(event as PointerEvent); });
  target.addEventListener('pointermove', event => { if (hoverPointer(event)) ripple.pulse(event as PointerEvent); });
  target.addEventListener('pointerleave', event => { if (hoverPointer(event)) ripple.stop(); });
}

/** Pause in place during touch gestures and scrolling; resume only after things are quiet. */
export function bindScrollMotion(target: EventTarget, onChange: (busy: boolean) => void) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let touching = false;
  let busy = false;
  const begin = () => {
    clearTimeout(timer);
    if (!busy) { busy = true; onChange(true); }
  };
  const settle = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (touching) return;
      busy = false;
      onChange(false);
    }, 180);
  };
  target.addEventListener('scroll', () => { begin(); settle(); }, { passive: true });
  target.addEventListener('pointerdown', event => {
    if ((event as PointerEvent).pointerType !== 'touch') return;
    touching = true;
    begin();
  }, { passive: true });
  const release = (event: Event) => {
    if ((event as PointerEvent).pointerType !== 'touch') return;
    touching = false;
    settle();
  };
  target.addEventListener('pointerup', release, { passive: true });
  target.addEventListener('pointercancel', release, { passive: true });
}

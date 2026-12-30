import { gsap } from 'gsap';

/** Recompute from the resting layout each time so closing restores exact positions. */
export function createExpansionLayout(
  field: HTMLElement,
  items: HTMLElement[],
  arrangeBase: () => void,
  onToggle: (link: HTMLAnchorElement, open: boolean) => void,
  beforeToggle: () => void,
) {
  const expanded = new Set<HTMLElement>();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let transition: gsap.core.Timeline | undefined;
  const measureNote = (item: HTMLElement, width: number) => {
    const note = item.querySelector<HTMLElement>('.full-note')!;
    const measure = note.cloneNode(true) as HTMLElement;
    measure.classList.add('note-measure');
    measure.style.width = `${width * .97}px`;
    document.body.append(measure);
    const height = measure.offsetHeight;
    measure.remove();
    return Math.ceil(height / .97) + 12;
  };
  const arrange = () => {
    transition?.progress(1).kill();
    items.forEach(item => { item.style.removeProperty('height'); });
    arrangeBase();
    if (![...expanded].some(item => !item.hidden)) return;
    const visible = items.filter(item => !item.hidden);
    const fieldWidth = field.clientWidth;
    type Box = { item: HTMLElement; left: number; top: number; width: number; height: number; padding: number };
    const boxes: Box[] = visible.map(item => ({
      item, left: item.offsetLeft, top: item.offsetTop,
      width: item.offsetWidth, height: item.offsetHeight, padding: 0,
    }));
    for (const box of boxes.filter(box => expanded.has(box.item))) {
      const link = box.item.querySelector<HTMLAnchorElement>('.island')!;
      const restingWidth = box.width;
      if (link.hasAttribute('data-text')) {
        // Only widen notes that would otherwise become a tall column.
        const narrowHeight = measureNote(box.item, restingWidth);
        box.width = narrowHeight > Math.max(420, restingWidth * 1.4)
          ? Math.min(640, fieldWidth * .9) : Math.min(restingWidth, fieldWidth * .9);
        box.height = Math.max(box.height * 1.04, measureNote(box.item, box.width));
      } else {
        const aspect = Number(link.dataset.fullAspect) || 1;
        box.width = Math.min(980, fieldWidth * .86, Math.max(restingWidth, innerHeight * .82 * aspect));
        box.height = box.width / aspect;
      }
      box.left = Math.max(fieldWidth * .05, Math.min(box.left + (restingWidth - box.width) / 2, fieldWidth * .95 - box.width));
      // Reserve the rotated footprint, including a little room for the idle drift.
      const angle = Math.abs(parseFloat(getComputedStyle(box.item).getPropertyValue('--rotation'))) * Math.PI / 180;
      box.padding = (Math.abs(Math.sin(angle)) * Math.max(box.width, box.height)) / 2 + 18;
    }
    const placed: Box[] = [];
    // Expanded objects get their space first; the remaining islands flow around them.
    const ordered = [...boxes.filter(box => expanded.has(box.item)), ...boxes.filter(box => !expanded.has(box.item))];
    for (const box of ordered) {
      let collisions: Box[];
      do {
        collisions = placed.filter(other =>
          box.left < other.left + other.width + other.padding && box.left + box.width > other.left - other.padding &&
          box.top < other.top + other.height + other.padding && box.top + box.height > other.top - other.padding,
        );
        if (collisions.length) box.top = Math.max(...collisions.map(other => other.top + other.height + other.padding + 12));
      } while (collisions.length);
      placed.push(box);
      Object.assign(box.item.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` });
    }
    field.style.height = `${Math.max(0, ...placed.map(box => box.top + box.height + box.padding)) + 40}px`;
  };
  items.forEach(item => {
    const link = item.querySelector<HTMLAnchorElement>('[data-image], [data-text]');
    if (!link) return;
    const content = link.querySelector<HTMLElement>('.expanded-content')!;
    link.setAttribute('aria-expanded', 'false');
    const toggle = () => {
      beforeToggle();
      transition?.progress(1).kill();
      gsap.killTweensOf([field, ...items]);
      const before = new Map(items.map(item => [item, {
        left: item.offsetLeft, top: item.offsetTop, width: item.offsetWidth, height: item.offsetHeight,
      }]));
      const oldHeight = field.offsetHeight;
      const open = !expanded.has(item);
      if (open) expanded.add(item); else expanded.delete(item);
      link.setAttribute('aria-expanded', String(open));
      onToggle(link, open);
      if (open) {
        item.classList.add('is-expanded');
        content.hidden = false;
        const image = content.querySelector<HTMLImageElement>('img[data-src]');
        if (image) image.src = image.dataset.src!;
      }
      arrange();
      transition = gsap.timeline({ onComplete: () => {
        if (!open) { item.classList.remove('is-expanded'); content.hidden = true; }
      } });
      const duration = reduced.matches ? 0 : .8;
      for (const target of items.filter(item => !item.hidden)) {
        transition.fromTo(target, before.get(target)!, {
          left: target.offsetLeft, top: target.offsetTop, width: target.offsetWidth, height: target.offsetHeight,
          duration, ease: 'power3.inOut',
        }, 0);
      }
      transition.fromTo(field, { height: oldHeight }, { height: field.offsetHeight, duration, ease: 'power3.inOut' }, 0);
      transition.to(content, { opacity: open ? 1 : 0, duration: duration * .5 }, open ? duration * .25 : 0);
      transition.to(link.querySelector('.water-surface'), { opacity: open ? 0 : 1, duration: duration * .5 }, 0);
    };
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      toggle();
    });
    link.addEventListener('keydown', event => {
      if (event.key === ' ' || (event.key === 'Escape' && expanded.has(item))) {
        event.preventDefault();
        toggle();
      }
    });
  });
  return arrange;
}

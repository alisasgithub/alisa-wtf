import { gsap } from 'gsap';
import { separateExpanded, pushSurrounding, type ExpansionBox } from './expansion-layout';

/** Recompute from the resting layout each time so closing restores exact positions. */
export function createExpansionLayout(
  field: HTMLElement,
  items: HTMLElement[],
  arrangeBase: () => void,
  onToggle: (link: HTMLElement, open: boolean) => void,
  beforeToggle: () => void,
) {
  const expanded = new Set<HTMLElement>();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let transition: gsap.core.Timeline | undefined;
  let foreground = 2;
  const measureNote = (item: HTMLElement, width: number) => {
    const note = item.querySelector<HTMLElement>('.full-note, .full-link')!;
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
    const restingHeight = field.offsetHeight;
    const fieldTop = field.getBoundingClientRect().top;
    type Box = ExpansionBox & { item: HTMLElement };
    const boxes: Box[] = visible.map(item => ({
      item, left: item.offsetLeft, top: item.offsetTop,
      width: item.offsetWidth, height: item.offsetHeight, padding: 0, expanded: expanded.has(item),
      priority: Number(item.style.zIndex) || 0,
    }));
    for (const box of boxes.filter(box => expanded.has(box.item))) {
      const link = box.item.querySelector<HTMLElement>('.island')!;
      const restingWidth = box.width;
      const centerY = box.top + box.height / 2;
      const angle = Math.abs(parseFloat(getComputedStyle(box.item).getPropertyValue('--rotation'))) * Math.PI / 180;
      if (link.hasAttribute('data-link')) {
        box.width = Math.min(560, fieldWidth * .86);
        box.height = Math.min(measureNote(box.item, box.width), innerHeight * .72);
      } else if (link.hasAttribute('data-text')) {
        // Only widen notes that would otherwise become a tall column.
        const narrowHeight = measureNote(box.item, restingWidth);
        box.width = narrowHeight > Math.max(420, restingWidth * 1.4)
          ? Math.min(640, fieldWidth * .9) : Math.min(restingWidth, fieldWidth * .9);
        box.height = Math.max(box.height * 1.04, measureNote(box.item, box.width));
      } else {
        const aspect = Number(link.dataset.fullAspect) || 1;
        // Fit the rotated image comfortably in the viewport, centered on its island.
        const sin = Math.abs(Math.sin(angle)), cos = Math.abs(Math.cos(angle));
        const height = Math.min(
          Math.min(820, fieldWidth * .78) / (cos * aspect + sin),
          innerHeight * .66 / (cos + sin * aspect),
        );
        box.width = height * aspect;
        box.height = height;
        box.resizable = true;
        const rotatedHeight = cos * box.height + sin * box.width;
        const overhang = Math.max(0, (rotatedHeight - box.height) / 2) + 12;
        const sideOverhang = Math.max(0, (cos * box.width + sin * box.height - box.width) / 2) + 8;
        box.bounds = {
          left: fieldWidth * .03 + sideOverhang, right: fieldWidth * .97 - sideOverhang,
          top: Math.max(0, 24 - fieldTop) + overhang, bottom: innerHeight - 24 - fieldTop - overhang,
        };
        const visibleTop = Math.max(0, 24 - fieldTop) + overhang;
        const visibleBottom = innerHeight - 24 - fieldTop - overhang;
        box.top = Math.max(visibleTop, Math.min(centerY - box.height / 2, visibleBottom - box.height));
      }
      box.left = Math.max(fieldWidth * .05, Math.min(box.left + (restingWidth - box.width) / 2, fieldWidth * .95 - box.width));
      // Reserve the rotated footprint, including a little room for the idle drift.
      box.padding = (Math.abs(Math.sin(angle)) * Math.max(box.width, box.height)) / 2 + 18;
    }
    if (field.hasAttribute('data-overview')) {
      for (const box of boxes.filter(box => box.expanded && !box.resizable)) {
        box.height = Math.min(box.height, innerHeight * .7);
        box.top = Math.max(12, Math.min(box.top, innerHeight - fieldTop - box.height - 24));
      }
    }
    separateExpanded(boxes, fieldWidth);
    pushSurrounding(boxes, fieldWidth);
    for (const box of boxes) {
      Object.assign(box.item.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` });
    }
    // Keep the document steady; local pressure should not collapse or stretch the page.
    field.style.height = `${Math.max(restingHeight, ...boxes.map(box => box.top + box.height + box.padding + 40))}px`;
  };
  items.forEach(item => {
    const link = item.querySelector<HTMLElement>('[data-image], [data-text], [data-link]');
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
      const closing = open ? [...expanded] : [item];
      for (const previous of closing) {
        expanded.delete(previous);
        const previousLink = previous.querySelector<HTMLElement>('.island')!;
        previousLink.setAttribute('aria-expanded', 'false');
        if (previous !== item) onToggle(previousLink, false);
      }
      if (open) expanded.add(item);
      link.setAttribute('aria-expanded', String(open));
      onToggle(link, open);
      if (open) {
        item.classList.add('is-expanded');
        item.style.zIndex = String(++foreground);
        content.hidden = false;
        const image = content.querySelector<HTMLImageElement>('img[data-src]');
        if (image) image.src = image.dataset.src!;
      }
      arrange();
      transition = gsap.timeline({ onComplete: () => {
        for (const previous of closing) {
          previous.classList.remove('is-expanded');
          previous.style.removeProperty('z-index');
          previous.querySelector<HTMLElement>('.expanded-content')!.hidden = true;
        }
      } });
      const duration = reduced.matches ? 0 : .8;
      const origin = before.get(item)!;
      for (const [index, target] of items.filter(item => !item.hidden).entries()) {
        const previous = before.get(target)!;
        const destination = { left: target.offsetLeft, top: target.offsetTop, width: target.offsetWidth, height: target.offsetHeight };
        const distance = Math.hypot(previous.left - destination.left, previous.top - destination.top);
        const neighbor = target !== item;
        if (neighbor && distance > .5) {
          // A damped spring starts with resistance, yields, then gently settles.
          const damping = open ? 8 : 7;
          const frequency = open ? 10 : 9;
          const spring = (t: number) => {
            const response = (time: number) => 1 - Math.exp(-damping * time) * (Math.cos(frequency * time) + damping / frequency * Math.sin(frequency * time));
            return response(t) / response(1);
          };
          const separation = Math.hypot(previous.left - origin.left, previous.top - origin.top);
          const delay = reduced.matches ? 0 : Math.min(.12, separation * .00013);
          transition.fromTo(target, { left: previous.left, top: previous.top }, {
            left: destination.left, top: destination.top,
            duration: reduced.matches ? 0 : (open ? 1.1 : 1.3) + index % 3 * .035,
            ease: spring,
          }, delay);
          transition.fromTo(target, { width: previous.width, height: previous.height }, {
            width: destination.width, height: destination.height, duration, ease: 'power3.inOut',
          }, 0);
        } else {
          transition.fromTo(target, previous, { ...destination, duration, ease: 'power3.inOut' }, 0);
        }
      }
      transition.fromTo(field, { height: oldHeight }, { height: field.offsetHeight, duration, ease: 'power3.inOut' }, 0);
      for (const previous of closing.filter(previous => previous !== item)) {
        transition.to(previous.querySelector('.expanded-content'), { opacity: 0, duration: duration * .5 }, 0);
        transition.to(previous.querySelector('.water-surface'), { opacity: 1, duration: duration * .5 }, 0);
      }
      transition.to(content, { opacity: open ? 1 : 0, duration: duration * .5 }, open ? duration * .25 : 0);
      transition.to(link.querySelector('.water-surface'), { opacity: open ? 0 : 1, duration: duration * .5 }, 0);
    };
    link.addEventListener('click', event => {
      if ((event.target as Element).closest('[data-preview-source]')) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      toggle();
    });
    link.addEventListener('keydown', event => {
      if ((event.target as Element).closest('[data-preview-source]')) return;
      if ((event.key === 'Enter' && link.hasAttribute('data-link')) || event.key === ' ' || (event.key === 'Escape' && expanded.has(item))) {
        event.preventDefault();
        toggle();
      }
    });
  });
  return arrange;
}

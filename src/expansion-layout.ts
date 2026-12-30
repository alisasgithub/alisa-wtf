export interface ExpansionBox {
  left: number;
  top: number;
  width: number;
  height: number;
  padding: number;
  expanded: boolean;
  priority?: number;
  resizable?: boolean;
  bounds?: { left: number; right: number; top: number; bottom: number };
}

/** Apply local pressure from fixed expanded objects, keeping distant islands at rest. */
export function pushSurrounding(boxes: ExpansionBox[], fieldWidth: number) {
  const fixed = boxes.filter(box => box.expanded);
  const loose = boxes.filter(box => !box.expanded);
  const moved = new Set<ExpansionBox>();
  const constrain = (box: ExpansionBox) => {
    // Let neighbors slip partly beyond the edge instead of funneling pressure down.
    box.left = Math.max(-box.width * .35, Math.min(box.left, fieldWidth - box.width * .65));
    box.top = Math.max(0, box.top);
  };
  const overlaps = (a: ExpansionBox, b: ExpansionBox) => {
    const dx = a.left + a.width / 2 - b.left - b.width / 2;
    const dy = a.top + a.height / 2 - b.top - b.height / 2;
    // Empty canvas edges can nest, as they do in the resting arrangement.
    const inset = a.expanded || b.expanded ? .48 : .44;
    const x = (a.width + b.width) * inset + a.padding + b.padding - Math.abs(dx);
    const y = (a.height + b.height) * inset + a.padding + b.padding - Math.abs(dy);
    return { dx, dy, x, y };
  };
  for (let pass = 0; pass < 64; pass++) {
    let pressure = 0;
    for (const box of loose) {
      for (const obstacle of fixed) {
        const { dx, dy, x, y } = overlaps(box, obstacle);
        if (x <= .5 || y <= .5) continue;
        // Project outward along the line from the opened object to its neighbor.
        if (Math.abs(dx) + Math.abs(dy) < .001) {
          box.left += x;
        } else {
          const factor = Math.min(x / (Math.abs(dx) || .001), y / (Math.abs(dy) || .001));
          box.left += dx * factor;
          box.top += dy * factor;
        }
        moved.add(box);
        constrain(box);
        // At the field boundary, let pressure escape along the other axis.
        const remaining = overlaps(box, obstacle);
        if (remaining.x > .5 && remaining.y > .5) {
          if (remaining.dy < 0 && box.top >= remaining.y) box.top -= remaining.y;
          else box.top += remaining.y;
        }
        pressure++;
      }
    }
    for (let i = 0; i < loose.length; i++) {
      for (let j = i + 1; j < loose.length; j++) {
        const a = loose[i], b = loose[j];
        if (!moved.has(a) && !moved.has(b)) continue;
        const { dx, dy, x, y } = overlaps(a, b);
        if (x <= .5 || y <= .5) continue;
        const horizontal = x < y;
        const amount = (horizontal ? x : y) / 2 + .25;
        const direction = (horizontal ? dx : dy) < 0 ? -1 : 1;
        if (horizontal) { a.left += amount * direction; b.left -= amount * direction; }
        else { a.top += amount * direction; b.top -= amount * direction; }
        moved.add(a); moved.add(b);
        constrain(a); constrain(b);
        pressure++;
      }
    }
    if (!pressure) break;
  }
}

/** Let open objects negotiate space close to their own anchors, with a narrow overlap. */
export function separateExpanded(boxes: ExpansionBox[], fieldWidth: number) {
  const opened = boxes.filter(box => box.expanded);
  const limits = (box: ExpansionBox) => box.bounds ?? { left: 0, right: fieldWidth, top: 0, bottom: Infinity };
  const constrain = (box: ExpansionBox) => {
    const bounds = limits(box);
    box.left = Math.max(bounds.left, Math.min(box.left, bounds.right - box.width));
    box.top = Math.max(bounds.top, Math.min(box.top, bounds.bottom - box.height));
  };
  for (let pass = 0; pass < 64; pass++) {
    let changed = false;
    for (let i = 0; i < opened.length; i++) {
      for (let j = i + 1; j < opened.length; j++) {
        const a = opened[i], b = opened[j];
        const dx = a.left + a.width / 2 - b.left - b.width / 2;
        const dy = a.top + a.height / 2 - b.top - b.height / 2;
        // Rotated corners may overlap a little; keep the central content exposed.
        const x = (a.width + b.width) / 2 - Math.min(a.width, b.width) * .09 - Math.abs(dx);
        const y = (a.height + b.height) / 2 - Math.min(a.height, b.height) * .09 - Math.abs(dy);
        if (x <= .5 || y <= .5) continue;
        const ab = limits(a), bb = limits(b);
        const candidates = [
          { axis: 'left' as const, distance: x, sign: dx < 0 ? -1 : 1,
            negativeA: a.left - ab.left, positiveA: ab.right - a.left - a.width,
            negativeB: b.left - bb.left, positiveB: bb.right - b.left - b.width },
          { axis: 'top' as const, distance: y, sign: dy < 0 ? -1 : 1,
            negativeA: a.top - ab.top, positiveA: ab.bottom - a.top - a.height,
            negativeB: b.top - bb.top, positiveB: bb.bottom - b.top - b.height },
        ].map(option => ({ ...option,
          roomA: Math.max(0, option.sign < 0 ? option.negativeA : option.positiveA),
          roomB: Math.max(0, option.sign < 0 ? option.positiveB : option.negativeB),
        })).filter(option => option.roomA + option.roomB >= option.distance)
          .sort((a, b) => a.distance - b.distance);
        const option = candidates[0];
        if (option) {
          // The newer object has a little more weight; both can still yield.
          const share = (a.priority ?? 0) > (b.priority ?? 0) ? .35 : .65;
          const amountA = Math.max(option.distance - option.roomB, Math.min(option.roomA, option.distance * share));
          a[option.axis] += amountA * option.sign;
          b[option.axis] -= (option.distance - amountA) * option.sign;
        }
        if (!option || pass % 8 === 7) {
          // Crowded groups can trade pressure back and forth; yield a little size
          // if repeated passes cannot settle them, without introducing slots.
          for (const box of [a, b].filter(box => box.resizable)) {
            const width = box.width * .96, height = box.height * .96;
            box.left += (box.width - width) / 2;
            box.top += (box.height - height) / 2;
            box.width = width; box.height = height;
            box.padding *= .96;
          }
        }
        constrain(a); constrain(b);
        changed = true;
      }
    }
    if (!changed) break;
  }
}

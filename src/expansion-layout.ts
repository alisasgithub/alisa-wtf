export interface ExpansionBox {
  left: number;
  top: number;
  width: number;
  height: number;
  padding: number;
  expanded: boolean;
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

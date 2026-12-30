import { gsap } from 'gsap';

interface Options {
  canRun: () => boolean;
  canPreview: () => boolean;
  onStart: (stop: (immediate?: boolean) => void) => void;
  onStop: (stop: (immediate?: boolean) => void) => void;
}

interface Wave {
  x: number;
  y: number;
  born: number;
  radius: number;
  distance: Float32Array;
  dx: Float32Array;
  dy: Float32Array;
}

export function createWaterRipple(svg: SVGSVGElement, morph: gsap.core.Tween, options: Options) {
  const surface = svg.querySelector<SVGGElement>('.water-surface')!;
  const map = svg.querySelector<SVGFEImageElement>('.water-map')!;
  const outline = svg.querySelector<SVGPathElement>('clipPath path')!;
  const displacementFilter = svg.querySelector<SVGFEDisplacementMapElement>('feDisplacementMap')!;
  const displacementScale = displacementFilter.getAttribute('scale')!;
  const box = svg.viewBox.baseVal;
  const previewPath = outline.dataset.preview!;
  const contourDriver = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  const lifetime = 1100;
  const interval = 150;
  let canvas: HTMLCanvasElement;
  let context: CanvasRenderingContext2D;
  let pixels: ImageData;
  let edge: { x: number; y: number }[] = [];
  let waves: Wave[] = [];
  let pending: { x: number; y: number } | undefined;
  let previous: { x: number; y: number } | undefined;
  let restingPath = '';
  let running = false;
  let revealed = false;
  let revealMotion: gsap.core.Tween | undefined;
  let settling: gsap.core.Timeline | undefined;
  let lastEmission = -Infinity;
  let lastFrame = -Infinity;

  const finishSettling = () => {
    settling = undefined;
    surface.removeAttribute('filter');
    displacementFilter.setAttribute('scale', displacementScale);
    outline.setAttribute('d', restingPath);
    morph.resume();
    options.onStop(stop);
  };

  const stop = (immediate = false) => {
    if (!running && !settling) return;
    if (settling && !immediate) return;
    revealed = false;
    revealMotion?.kill();
    running = false;
    gsap.ticker.remove(render);
    waves = [];
    pending = previous = undefined;
    if (immediate || !options.canRun()) {
      settling?.kill();
      finishSettling();
      return;
    }
    // Ease back from the visible contour without an elastic overshoot.
    settling = gsap.timeline({ onComplete: finishSettling })
      .to(outline, {
        morphSVG: { shape: restingPath, shapeIndex: 0 },
        duration: .7,
        ease: 'power2.inOut',
      }, 0)
      .to(displacementFilter, {
        attr: { scale: 0 }, duration: .35, ease: 'sine.out',
      }, 0);
  };

  const emit = (point: { x: number; y: number }, now: number) => {
    const count = canvas.width * canvas.height;
    const wave: Wave = {
      x: point.x,
      y: point.y,
      born: now,
      radius: Math.hypot(Math.max(point.x, box.width - point.x), Math.max(point.y, box.height - point.y)),
      distance: new Float32Array(count + edge.length),
      dx: new Float32Array(count + edge.length),
      dy: new Float32Array(count + edge.length),
    };
    for (let index = 0; index < wave.distance.length; index++) {
      const x = index < count ? (index % canvas.width + .5) / canvas.width * box.width : edge[index - count].x;
      const y = index < count ? (Math.floor(index / canvas.width) + .5) / canvas.height * box.height : edge[index - count].y;
      const dx = x - point.x, dy = y - point.y;
      const distance = Math.hypot(dx, dy);
      wave.distance[index] = distance;
      wave.dx[index] = dx / (distance || 1);
      wave.dy[index] = dy / (distance || 1);
    }
    waves.push(wave);
    // Bound both memory and per-frame work during continuous pointer movement.
    if (waves.length > 8) waves.shift();
    previous = point;
    lastEmission = now;
  };

  function render() {
    if (!options.canRun()) { stop(true); return; }
    const now = performance.now();
    if (now - lastFrame < 32) return;
    lastFrame = now;
    waves = waves.filter(wave => now - wave.born < lifetime);
    if (pending && now - lastEmission >= interval) {
      if (!previous || Math.hypot(pending.x - previous.x, pending.y - previous.y) >= 8) emit(pending, now);
      pending = undefined;
    }
    if (!waves.length) {
      if (!revealed) { stop(); return; }
      outline.setAttribute('d', contourDriver.getAttribute('d')!);
      surface.removeAttribute('filter');
      if (!revealMotion?.isActive()) gsap.ticker.remove(render);
      return;
    }
    const frames = waves.map(wave => {
      const progress = (now - wave.born) / lifetime;
      return { wave, front: progress * (wave.radius + 100), strength: Math.pow(Math.sin(Math.PI * progress), .65) * .65 };
    });
    const displacement = (index: number, point?: { x: number; y: number }) => {
      let x = 0, y = 0;
      for (const { wave, front, strength } of frames) {
        const dx = point ? point.x - wave.x : 0;
        const dy = point ? point.y - wave.y : 0;
        const distance = point ? Math.hypot(dx, dy) : wave.distance[index];
        const offset = distance - front;
        const amount = Math.sin(offset / 11) * Math.exp(-offset * offset / (2 * 42 * 42)) * strength;
        x += (point ? dx / (distance || 1) : wave.dx[index]) * amount;
        y += (point ? dy / (distance || 1) : wave.dy[index]) * amount;
      }
      // Overlapping waves never amplify the outline beyond the softer limit.
      return { x: Math.max(-1, Math.min(1, x)), y: Math.max(-1, Math.min(1, y)) };
    };
    const count = canvas.width * canvas.height;
    if (revealed) {
      const length = contourDriver.getTotalLength();
      edge = Array.from({ length: 64 }, (_, index) => {
        const point = contourDriver.getPointAtLength(index / 64 * length);
        return { x: point.x, y: point.y };
      });
    }
    const contourPoints = edge.map((point, index) => {
      const delta = displacement(count + index, point);
      const amount = revealed ? 3 : 11;
      return {
        x: Math.max(4, Math.min(box.width - 4, point.x + delta.x * amount)),
        y: Math.max(4, Math.min(box.height - 4, point.y + delta.y * amount)),
      };
    });
    const first = contourPoints[0], last = contourPoints[contourPoints.length - 1];
    let contour = `M ${(first.x + last.x) / 2} ${(first.y + last.y) / 2}`;
    contourPoints.forEach((point, index) => {
      const next = contourPoints[(index + 1) % contourPoints.length];
      contour += ` Q ${point.x} ${point.y} ${(point.x + next.x) / 2} ${(point.y + next.y) / 2}`;
    });
    // Keep the hover outline on its matched path; ripple only the contents.
    outline.setAttribute('d', revealed ? contourDriver.getAttribute('d')! : contour + ' Z');
    for (let index = 0; index < count; index++) {
      const delta = displacement(index);
      const pixel = index * 4;
      pixels.data[pixel] = 128 + 127 * delta.x;
      pixels.data[pixel + 1] = 128 + 127 * delta.y;
      pixels.data[pixel + 2] = 128;
      pixels.data[pixel + 3] = 255;
    }
    context.putImageData(pixels, 0, 0);
    map.setAttribute('href', canvas.toDataURL());
    surface.setAttribute('filter', `url(#${surface.dataset.filter})`);
  }

  const pulse = (event?: PointerEvent) => {
    if (!options.canRun()) return;
    let x = box.width / 2, y = box.height / 2;
    const matrix = svg.getScreenCTM();
    if (event && matrix) {
      const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
      x = Math.max(0, Math.min(box.width, point.x));
      y = Math.max(0, Math.min(box.height, point.y));
    }
    if (!running) {
      canvas ??= document.createElement('canvas');
      canvas.width = 96;
      canvas.height = Math.max(32, Math.min(256, Math.round(96 * box.height / box.width)));
      const drawingContext = canvas.getContext('2d');
      if (!drawingContext) return;
      context = drawingContext;
      pixels = context.createImageData(canvas.width, canvas.height);
      const wasSettling = Boolean(settling);
      settling?.kill();
      settling = undefined;
      options.onStart(stop);
      morph.pause();
      // Re-entry starts from the current shape while retaining the original idle target.
      if (!wasSettling) restingPath = outline.getAttribute('d')!;
      contourDriver.setAttribute('d', outline.getAttribute('d')!);
      if (revealed) {
        revealMotion = gsap.to(contourDriver, {
          morphSVG: { shape: previewPath, shapeIndex: 0 },
          // Let the first wave establish itself before the contour opens up.
          // Finish as that wave dies away, so the rectangle is the resting state.
          delay: .18, duration: .92, ease: 'sine.inOut',
        });
      }
      displacementFilter.setAttribute('scale', displacementScale);
      const length = outline.getTotalLength();
      edge = Array.from({ length: 64 }, (_, index) => {
        const point = outline.getPointAtLength(index / 64 * length);
        return { x: point.x, y: point.y };
      });
      lastEmission = lastFrame = -Infinity;
      running = true;
      gsap.ticker.add(render);
    }
    // Coalesce raw pointer events; the renderer emits from the latest position.
    pending = { x, y };
    gsap.ticker.add(render);
    render();
  };
  const reveal = (event?: PointerEvent) => {
    if (!options.canPreview()) return;
    revealed = true;
    if (!options.canRun()) {
      const wasSettling = Boolean(settling);
      settling?.kill();
      settling = undefined;
      options.onStart(stop);
      morph.pause();
      if (!running && !wasSettling) restingPath = outline.getAttribute('d')!;
      running = true;
      outline.setAttribute('d', previewPath);
      return;
    }
    pulse(event);
  };
  return { pulse, reveal, stop };
}

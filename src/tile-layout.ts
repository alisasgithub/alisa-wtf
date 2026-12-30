export function createTileLayout(gallery: HTMLElement) {
  const items = Array.from(gallery.children) as HTMLElement[];
  let frame = 0;
  const layout = () => {
    frame = 0;
    if (gallery.hidden || !gallery.clientWidth) return;
    const styles = getComputedStyle(gallery);
    const columns = Number(styles.getPropertyValue('--columns'));
    const gap = parseFloat(styles.columnGap);
    const width = (gallery.clientWidth - gap * (columns - 1)) / columns;
    gallery.dataset.masonry = '';
    const visible = items.filter(item => !item.hidden);
    visible.forEach(item => { item.style.width = `${width}px`; });
    const heights = visible.map(item => item.offsetHeight);
    const bottoms = Array(columns).fill(0);
    visible.forEach((item, index) => {
      const column = index % columns;
      item.style.left = `${column * (width + gap)}px`;
      item.style.top = `${bottoms[column]}px`;
      bottoms[column] += heights[index] + gap;
    });
    gallery.style.height = `${Math.max(0, ...bottoms) - (visible.length ? gap : 0)}px`;
  };
  const schedule = () => { if (!frame) frame = requestAnimationFrame(layout); };
  const observer = new ResizeObserver(schedule);
  items.forEach(item => observer.observe(item));
  let previousWidth = gallery.clientWidth;
  new ResizeObserver(() => {
    if (previousWidth !== gallery.clientWidth) { previousWidth = gallery.clientWidth; schedule(); }
  }).observe(gallery);
  gallery.addEventListener('load', schedule, true);
  gallery.addEventListener('error', schedule, true);
  gallery.addEventListener('toggle', schedule, true);
  document.fonts.ready.then(schedule);
  layout();
  return layout;
}

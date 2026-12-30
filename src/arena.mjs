export const channelSlug = 'a-portal-to-the-garden';
export const channelTitle = 'A Portal to the Garden';
export const channelUrl = 'https://www.are.na/alisa/' + channelSlug;

function webUrl(value) {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' || url.protocol === 'http:') return url.href;
  } catch {
    return undefined;
  }
}

function validDate(value) {
  return typeof value === 'string' && Number.isFinite(Date.parse(value)) ? value : undefined;
}

export async function getBlocks(slug = channelSlug) {
  const contents = [];
  let page = 1;
  do {
    const response = await fetch(
      'https://api.are.na/v3/channels/' + encodeURIComponent(slug) + '/contents?per=48&sort=position_desc&page=' + page,
      { signal: AbortSignal.timeout(10000) },
    );
    if (!response.ok) throw new Error('Are.na returned HTTP ' + response.status);
    const { data, meta } = await response.json();
    contents.push(...data);
    page = meta?.next_page;
  } while (page);
  return contents.flatMap((block) => {
    if (!['Block', 'Channel'].includes(block.base_type ?? block.type) || ['processing', 'failed'].includes(block.state)) return [];
    const image = block.image;
    const thumbnail = webUrl(image?.medium?.src ?? image?.medium?.url ?? image?.src);
    const fullImage = webUrl(image?.large?.src ?? image?.large?.url ?? image?.src) ?? thumbnail;
    const arenaUrl = block.type === 'Channel'
      ? 'https://www.are.na/' + encodeURIComponent(block.owner?.slug ?? 'channel') + '/' + encodeURIComponent(block.slug)
      : 'https://www.are.na/block/' + block.id;
    const source = webUrl(block.source?.url);
    return [{
      type: block.type,
      addedAt: validDate(block.connection?.metadata?.original_added_at) ?? validDate(block.connection?.connected_at),
      title: block.title || (block.type === 'Image' ? 'Untitled image' : block.type),
      text: block.content?.plain ?? block.description?.plain ?? '',
      alt: image?.alt_text || block.title || 'Untitled image',
      width: image?.width ?? undefined,
      height: image?.height ?? undefined,
      thumbnail,
      fullImage,
      arenaUrl,
      href: source ?? arenaUrl,
      domain: source ? new URL(source).hostname.replace(/^www\./, '') : (block.type === 'Channel' ? 'Are.na channel' : 'are.na'),
    }];
  });
}

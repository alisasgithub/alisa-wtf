export const channelSlug = 'cool-images-fc4nbm6hxz8';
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

export async function getBlocks() {
  const response = await fetch(
    'https://api.are.na/v3/channels/' + channelSlug + '/contents?per=48&sort=position_asc',
    { signal: AbortSignal.timeout(10000) },
  );
  if (!response.ok) throw new Error('Are.na returned HTTP ' + response.status);
  const { data } = await response.json();
  return data.flatMap((block) => {
    if (block.base_type !== 'Block' || ['processing', 'failed'].includes(block.state)) return [];
    const image = block.image;
    const thumbnail = webUrl(image?.medium?.src ?? image?.medium?.url ?? image?.src);
    const fullImage = webUrl(image?.large?.src ?? image?.large?.url ?? image?.src) ?? thumbnail;
    const arenaUrl = 'https://www.are.na/block/' + block.id;
    const source = webUrl(block.source?.url);
    return [{
      type: block.type,
      title: block.title || (block.type === 'Image' ? 'Untitled image' : block.type),
      text: block.content?.plain ?? block.description?.plain ?? '',
      alt: image?.alt_text || block.title || 'Untitled image',
      width: image?.width ?? undefined,
      height: image?.height ?? undefined,
      thumbnail,
      fullImage,
      arenaUrl,
      href: source ?? arenaUrl,
      domain: source ? new URL(source).hostname.replace(/^www\./, '') : 'are.na',
    }];
  });
}

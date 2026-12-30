import { getBlocks } from './arena.mjs';

// Sources provide the same block shape regardless of where the content is stored.
// A future writing source can supply a local loader here without using Are.na.
export const contentSources = [
  { slug: 'a-portal-to-the-garden', title: 'A Portal to the Garden', href: '/a-portal-to-the-garden/', filterLabel: 'online culture', kind: 'scavenged', load: () => getBlocks('a-portal-to-the-garden') },
  { slug: 'metaphors-and-technology', title: 'Metaphors and Technology', href: '/metaphors-and-technology/', filterLabel: 'design metaphors', kind: 'scavenged', load: () => getBlocks('metaphors-and-technology') },
  { slug: 'perspectives-on-design', title: 'Perspectives on Design', href: '/perspectives-on-design/', filterLabel: 'design perspectives', kind: 'scavenged', load: () => getBlocks('perspectives-on-design') },
  { slug: 'i-will-or-have-read-this', title: 'Stuff I’ve Read', href: '/stuff-ive-read/', filterLabel: 'articles', kind: 'articles', load: () => getBlocks('i-will-or-have-read-this') },
];

export function newestBlocks<T extends { arenaUrl: string; addedAt?: string }>(blocks: T[], limit = 6) {
  const seen = new Set<string>();
  return [...blocks].sort((a, b) => (Date.parse(b.addedAt ?? '') || 0) - (Date.parse(a.addedAt ?? '') || 0))
    .filter(block => {
      if (seen.has(block.arenaUrl)) return false;
      seen.add(block.arenaUrl);
      return true;
    }).slice(0, limit);
}

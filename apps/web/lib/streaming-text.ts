const segmenter = new Intl.Segmenter('ko', { granularity: 'grapheme' });

export function revealText(visible: string, target: string, count: number): string {
  const prefix = target.startsWith(visible) ? visible : '';
  if (prefix === target) return target;
  let end = segmenter.segment(target).containing(prefix.length)?.index ?? prefix.length;
  let remaining = Math.max(1, Math.floor(count));
  for (const part of segmenter.segment(target.slice(end))) {
    end += part.segment.length;
    if (--remaining === 0) break;
  }
  return target.slice(0, end);
}

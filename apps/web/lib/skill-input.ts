export interface SkillMention {
  id: string;
  name: string;
  start: number;
  end: number;
}
export interface SkillDraft {
  text: string;
  mentions: SkillMention[];
}

export function updateSkillDraft(
  previous: SkillDraft,
  text: string,
  edit?: { start: number; end: number },
): SkillDraft {
  let start = 0;
  while (
    start < previous.text.length &&
    start < text.length &&
    previous.text[start] === text[start]
  )
    start++;
  let oldEnd = previous.text.length;
  let newEnd = text.length;
  while (oldEnd > start && newEnd > start && previous.text[oldEnd - 1] === text[newEnd - 1]) {
    oldEnd--;
    newEnd--;
  }
  if (edit) {
    const changedEnd = text.length - (previous.text.length - edit.end);
    if (
      edit.start >= 0 &&
      edit.end >= edit.start &&
      changedEnd >= edit.start &&
      previous.text.slice(0, edit.start) === text.slice(0, edit.start) &&
      previous.text.slice(edit.end) === text.slice(changedEnd)
    ) {
      start = edit.start;
      oldEnd = edit.end;
      newEnd = changedEnd;
    }
  }
  const shift = newEnd - oldEnd;
  const mentions = previous.mentions.flatMap((mention) => {
    const next =
      mention.end <= start
        ? mention
        : mention.start >= oldEnd
          ? { ...mention, start: mention.start + shift, end: mention.end + shift }
          : null;
    if (
      !next ||
      text.slice(next.start, next.end) !== `/${next.name}` ||
      (next.start > 0 && !/\s/.test(text[next.start - 1]!)) ||
      (next.end < text.length && !/\s/.test(text[next.end]!))
    )
      return [];
    return [next];
  });
  return { text, mentions };
}

export function insertSkillMention(
  previous: SkillDraft,
  skill: { id: string; name: string },
  start: number,
  end: number,
): SkillDraft {
  if (previous.mentions.length >= 4 || previous.mentions.some((mention) => mention.id === skill.id))
    return previous;
  const token = `/${skill.name}`;
  const text = previous.text.slice(0, start) + token + ' ' + previous.text.slice(end);
  if (text.length > 100000) return previous;
  const updated = updateSkillDraft(previous, text, { start, end });
  return {
    text,
    mentions: [...updated.mentions, { ...skill, start, end: start + token.length }].sort(
      (a, b) => a.start - b.start,
    ),
  };
}

export function skillQuery(text: string, caret: number) {
  const match = /(?:^|\s)\/([^\s/]*)$/.exec(text.slice(0, caret));
  return match
    ? { query: match[1] ?? '', start: caret - (match[1]?.length ?? 0) - 1, end: caret }
    : null;
}

export function encodeSkillText(text: string) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function decodeSkillText(data: string) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(
      Uint8Array.from(atob(data), (character) => character.charCodeAt(0)),
    );
  } catch {
    return null;
  }
}

export async function readSkillFolder(files: File[]) {
  if (
    !files.length ||
    files.length > 64 ||
    files.reduce((sum, file) => sum + file.size, 0) > 512 * 1024
  )
    throw new Error('스킬 폴더는 64개 파일, 합계 512 KiB 이하여야 합니다.');
  return Promise.all(
    files.map(async (file) => {
      const relative = file.webkitRelativePath;
      const path = relative ? relative.slice(relative.indexOf('/') + 1) : file.name;
      const bytes = new Uint8Array(await file.arrayBuffer());
      let binary = '';
      for (const byte of bytes) binary += String.fromCharCode(byte);
      return { path, data: btoa(binary) };
    }),
  );
}

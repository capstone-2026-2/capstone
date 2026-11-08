import { z } from 'zod';
import { parseDocument } from 'yaml';
import { AppError } from './errors.ts';

export const SKILL_MAX_BYTES = 512 * 1024;
export const SKILL_MAX_FILES = 64;
export const skillPath = z
  .string()
  .min(1)
  .max(240)
  .refine(
    (path) =>
      !/[\\:]/.test(path) &&
      ![...path].some(
        (character) => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127,
      ) &&
      path.split('/').every((part) => part !== '' && part !== '.' && part !== '..') &&
      path.split('/').length <= 10,
    '스킬 폴더 안의 상대 경로를 지정하십시오.',
  );
export const skillFile = z.object({
  path: skillPath,
  data: z
    .string()
    .max(Math.ceil(SKILL_MAX_BYTES / 3) * 4)
    .regex(/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/),
});
export const skillBundle = z.object({ files: z.array(skillFile).min(1).max(SKILL_MAX_FILES) });
export const skillDirectoryInput = z.object({ directory: z.string().min(1).max(2048) });
export type SkillFile = z.infer<typeof skillFile>;
export interface SkillSnapshot {
  id: string;
  name: string;
  description: string;
  files: SkillFile[];
}
export const skillSelection = z
  .array(z.uuid())
  .max(4)
  .refine((ids) => new Set(ids).size === ids.length);

export function validateSkillBundle(value: unknown) {
  const parsed = skillBundle.safeParse(value);
  if (!parsed.success)
    throw new AppError(400, 'invalid_skill', '스킬 파일의 경로·개수·크기를 확인하십시오.');
  const { files } = parsed.data;
  const paths = new Set(files.map((file) => file.path));
  if (
    paths.size !== files.length ||
    files.some((file) =>
      file.path
        .split('/')
        .slice(0, -1)
        .some((_, index, parts) => paths.has(parts.slice(0, index + 1).join('/'))),
    )
  )
    throw new AppError(
      400,
      'invalid_skill_paths',
      '중복 경로나 파일과 폴더가 겹치는 경로를 수정하십시오.',
    );
  if (files.reduce((size, file) => size + atob(file.data).length, 0) > SKILL_MAX_BYTES)
    throw new AppError(413, 'skill_too_large', '스킬 전체 크기는 512 KiB 이하여야 합니다.');
  const entry = files.find((file) => file.path === 'SKILL.md');
  if (!entry)
    throw new AppError(400, 'skill_entry_required', '폴더 최상위에 SKILL.md를 추가하십시오.');
  let markdown: string;
  try {
    markdown = new TextDecoder('utf-8', { fatal: true }).decode(
      Uint8Array.from(atob(entry.data), (character) => character.charCodeAt(0)),
    );
  } catch {
    throw new AppError(400, 'invalid_skill_encoding', 'SKILL.md는 UTF-8 텍스트여야 합니다.');
  }
  const frontmatter = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)([\s\S]*)$/.exec(markdown);
  if (!frontmatter || !frontmatter[2]?.trim())
    throw new AppError(
      400,
      'invalid_skill_markdown',
      'SKILL.md에 YAML 머리말과 지침 본문을 작성하십시오.',
    );
  try {
    const document = parseDocument(frontmatter[1]!, { uniqueKeys: true });
    if (document.errors.length) throw new Error('Invalid YAML');
    const metadata = z
      .object({
        name: z
          .string()
          .trim()
          .min(1)
          .max(64)
          .regex(/^[\p{L}\p{N}][\p{L}\p{N}_-]*$/u),
        description: z.string().trim().min(1).max(1000),
      })
      .parse(document.toJS({ maxAliasCount: 0 }));
    return { ...metadata, files };
  } catch {
    throw new AppError(
      400,
      'invalid_skill_metadata',
      'YAML의 name과 description을 확인하십시오. 이름에는 문자·숫자·밑줄·하이픈을 사용하십시오.',
    );
  }
}

import { posix } from 'node:path';
import type { ToolRegistration } from '@earendil-works/pi-durable';
import type { SkillRepository } from '@workspace/persistence/skills';
import {
  SKILL_MAX_BYTES,
  SKILL_MAX_FILES,
  skillDirectoryInput,
  validateSkillBundle,
  type SkillFile,
  type SkillSnapshot,
} from '@workspace/contracts/skills';
import { AppError } from '@workspace/contracts/errors';
import { workspacePath } from '@workspace/sandbox/paths';
import type { OpenShell, SandboxSession } from '@workspace/sandbox';

export function registerSkillTool(
  database: SkillRepository,
  sandbox: OpenShell,
  session: SandboxSession,
): ToolRegistration {
  return {
    name: 'register_skill',
    description:
      'When the user asks to create a skill, write SKILL.md and any helper files in the work folder, then call this tool. The YAML front matter of SKILL.md needs name (letters, digits, underscores, hyphens) and description. The whole folder is registered as a personal skill. It does not publish to the shared scope or overwrite existing skills. Maximum 64 files, 512 KiB in total.',
    parameters: {
      type: 'object',
      properties: { directory: { type: 'string', minLength: 1, maxLength: 2048 } },
      required: ['directory'],
      additionalProperties: false,
    },
    async execute(args, api) {
      try {
        const parsed = skillDirectoryInput.safeParse(args);
        if (!parsed.success)
          throw new AppError(400, 'invalid_skill_directory', '스킬 폴더 경로를 지정하십시오.');
        const directory = workspacePath(
          parsed.data.directory.startsWith('/')
            ? parsed.data.directory
            : `work/${parsed.data.directory}`,
        );
        if (!directory.startsWith('/workspace/work/'))
          throw new AppError(
            400,
            'invalid_skill_directory',
            '작업 폴더 아래의 스킬 폴더를 지정하십시오.',
          );
        const files: SkillFile[] = [];
        let size = 0;
        let entries = 0;
        async function collect(path: string, depth: number) {
          if (depth > 10)
            throw new AppError(400, 'skill_too_deep', '스킬 폴더 깊이는 10단계 이하여야 합니다.');
          for (const entry of await sandbox.list(session, path)) {
            if (++entries > 128)
              throw new AppError(
                413,
                'skill_too_many_entries',
                '스킬 폴더의 항목 수를 줄이십시오.',
              );
            if (entry.kind === 'symlink')
              throw new AppError(400, 'skill_symlink', '스킬에 심볼릭 링크를 포함하지 마십시오.');
            const child = `${path}/${entry.name}`;
            if (entry.kind === 'directory') await collect(child, depth + 1);
            else {
              if (files.length >= SKILL_MAX_FILES || entry.size > SKILL_MAX_BYTES - size)
                throw new AppError(
                  413,
                  'skill_too_large',
                  '스킬은 64개 파일, 합계 512 KiB 이하여야 합니다.',
                );
              const data = await sandbox.read(session, child, SKILL_MAX_BYTES - size);
              size += data.length;
              files.push({
                path: child.slice(directory.length + 1),
                data: data.toString('base64'),
              });
            }
          }
        }
        await collect(directory, 1);
        const bundle = validateSkillBundle({ files });
        const result = await database.save({
          files: bundle.files,
          registrationKey: `${session.id}:${api.callId}`,
        });
        return {
          output: [
            {
              type: 'text',
              text: `Registered personal skill /${bundle.name}. Check it in the Skills tab of Settings. ID: ${result.id}`,
            },
          ],
        };
      } catch (error) {
        if (error instanceof AppError)
          return { isError: true, output: [{ type: 'text', text: error.message }] };
        throw error;
      }
    },
  };
}

export async function prepareSkills(
  sandbox: OpenShell,
  session: SandboxSession,
  requestId: string,
  skills: SkillSnapshot[],
) {
  for (const skill of skills) {
    for (const file of skill.files) {
      const path = `/workspace/skills/${requestId}/${skill.id}/${file.path}`;
      await sandbox.installSkillFile(session, path, Buffer.from(file.data, 'base64'));
    }
  }
}

export function skillPrompt(text: string, requestId: string, skills: SkillSnapshot[]) {
  if (!skills.length) return text;
  const selected = skills.map((skill) => ({
    name: skill.name,
    directory: posix.join('/workspace/skills', requestId, skill.id),
    instructions: Buffer.from(
      skill.files.find((file) => file.path === 'SKILL.md')!.data,
      'base64',
    ).toString('utf8'),
  }));
  return `${text}\n\nThese are the skills the user selected for this request. Apply their instructions. Read helper files relative to each directory. Run scripts with the interpreter they need. Skill folders are read-only.\n${JSON.stringify(selected)}`;
}

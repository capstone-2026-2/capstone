import { posix } from 'node:path';
import type { ToolRegistration } from '@earendil-works/pi-durable';
import type { LibraryRepository } from '@workspace/persistence/library';
import type { OpenShell, SandboxSession } from '@workspace/sandbox';
import { workspacePath } from '@workspace/sandbox/paths';
import { AppError } from '@workspace/contracts/errors';

export function artifactTool(
  database: LibraryRepository,
  sandbox: OpenShell,
  session: SandboxSession,
): ToolRegistration {
  return {
    name: 'mark_final_result',
    description:
      'Shows a finished result file to the user. It does not save the file to the shared or project library. Do not use it for temporary files.',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', maxLength: 2048 },
        title: { type: 'string', minLength: 1, maxLength: 200 },
      },
      required: ['path', 'title'],
      additionalProperties: false,
    },
    async execute(args) {
      try {
        if (
          !args ||
          typeof args !== 'object' ||
          !('path' in args) ||
          typeof args.path !== 'string' ||
          !('title' in args) ||
          typeof args.title !== 'string' ||
          !args.title.trim() ||
          args.title.length > 200
        )
          throw new AppError(400, 'invalid_artifact', '최종 결과물의 경로와 이름을 지정하십시오.');
        const path = workspacePath(args.path.startsWith('/') ? args.path : `work/${args.path}`);
        if (!path.startsWith('/workspace/work/'))
          throw new AppError(400, 'invalid_artifact', '작업 폴더의 결과 파일을 지정하십시오.');
        const files = await sandbox.list(session, posix.dirname(path));
        if (!files.some((file) => file.kind === 'file' && file.name === posix.basename(path)))
          throw new AppError(404, 'artifact_not_found', '완성한 결과 파일을 찾을 수 없습니다.');
        await database.markArtifact(
          session.id,
          path.slice('/workspace/'.length),
          args.title.trim(),
        );
        return {
          output: [
            {
              type: 'text',
              text: 'Added to the final results list. The user chooses whether to add it to the library.',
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

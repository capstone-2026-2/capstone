import { posix } from 'node:path';
import { AppError } from '@workspace/contracts/errors';
export function workspacePath(value: string): string {
  if (value.includes('\0') || value.includes('\\') || value.split('/').includes('..'))
    throw new AppError(400, 'invalid_path', '작업 폴더 안의 경로를 지정하십시오.');
  const path = posix.resolve('/workspace', value);
  if (path !== '/workspace' && !path.startsWith('/workspace/'))
    throw new AppError(403, 'path_outside_workspace', '작업 폴더 밖의 파일에 접근할 수 없습니다.');
  return path;
}

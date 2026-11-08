'use client';

import { useEffect, useState } from 'react';
import { ChevronRight, Download, File, Folder, LoaderCircle, Plus } from 'lucide-react';
import { api, fileUrl, type ApiOutputs } from '@/lib/api';
import { formatFileSize } from '@/lib/file-size';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';

type FileEntry = ApiOutputs['files']['list'][number];
interface TreeProps {
  sessionId: string;
  revision: string;
  selectedDirectory: string;
  canAdd: boolean;
  onDirectoryChange: (path: string) => void;
  onSelectFile: (path: string) => void;
  onAddFile: (path: string) => void;
  onError: (message: string) => void;
}

export function FileTree(props: TreeProps) {
  return (
    <nav className="workspace-file-tree" aria-label="파일 탐색">
      <DirectoryItems {...props} path="." />
    </nav>
  );
}

function DirectoryItems({ path, ...props }: TreeProps & { path: string }) {
  const [entries, setEntries] = useState<FileEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setFailed(false);
    void api.files.list
      .query({ sessionId: props.sessionId, path })
      .then((files) => {
        if (active)
          setEntries(
            files.sort(
              (a, b) =>
                Number(b.kind === 'directory') - Number(a.kind === 'directory') ||
                a.name.localeCompare(b.name, 'ko'),
            ),
          );
      })
      .catch(() => {
        if (active) setFailed(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [props.sessionId, props.revision, path, retry]);
  if (loading && !entries.length)
    return (
      <p role="status" className="tree-notice">
        <LoaderCircle className="spinning" size={14} />
        불러오는 중
      </p>
    );
  if (failed && !entries.length)
    return (
      <div className="tree-notice" role="status">
        폴더를 불러오지 못했습니다.
        <Button variant="ghost" size="sm" onClick={() => setRetry((value) => value + 1)}>
          다시 시도
        </Button>
      </div>
    );
  if (!entries.length) return <p className="tree-notice">비어 있음</p>;
  return (
    <>
      {entries.map((file) => (
        <FileTreeNode key={file.path} file={file} {...props} />
      ))}
      {failed && (
        <div className="tree-notice" role="status">
          폴더를 갱신하지 못했습니다.
          <Button variant="ghost" size="sm" onClick={() => setRetry((value) => value + 1)}>
            다시 시도
          </Button>
        </div>
      )}
    </>
  );
}

function FileTreeNode({ file, ...props }: TreeProps & { file: FileEntry }) {
  const [open, setOpen] = useState(file.path === 'work');
  if (file.kind === 'directory')
    return (
      <Collapsible
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          props.onDirectoryChange(file.path);
        }}
        className="file-tree-folder"
      >
        <CollapsibleTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            className="tree-entry"
            aria-pressed={props.selectedDirectory === file.path}
            title={file.path}
          >
            <ChevronRight className={open ? 'tree-chevron open' : 'tree-chevron'} />
            <Folder />
            <span>{file.name}</span>
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="tree-children">
            <DirectoryItems {...props} path={file.path} />
          </div>
        </CollapsibleContent>
      </Collapsible>
    );
  return (
    <div className="tree-file-row">
      <Button
        variant="ghost"
        size="sm"
        className="tree-entry"
        title={file.path}
        onClick={() =>
          file.kind === 'file'
            ? props.onSelectFile(file.path)
            : props.onError('심볼릭 링크는 미리보기를 지원하지 않습니다.')
        }
      >
        <span className="tree-indent" />
        <File />
        <span>{file.name}</span>
        <small>{formatFileSize(file.size)}</small>
      </Button>
      {file.kind === 'file' && (
        <div className="tree-actions">
          <Button
            variant="ghost"
            size="icon-xs"
            disabled={!props.canAdd}
            aria-label={`${file.name} 자료로 추가`}
            onClick={() => props.onAddFile(file.path)}
          >
            <Plus />
          </Button>
          <Button asChild variant="ghost" size="icon-xs">
            <a
              href={fileUrl(props.sessionId, file.path, true)}
              aria-label={`${file.name} 다운로드`}
            >
              <Download />
            </a>
          </Button>
        </div>
      )}
    </div>
  );
}

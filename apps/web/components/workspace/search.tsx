'use client';

import { useEffect, useState } from 'react';
import { FileText, Folder, MessageSquare } from 'lucide-react';
import { api, type ApiOutputs } from '@/lib/api';
import { isSearchShortcut } from '@/lib/search-shortcut';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Button } from '@/components/ui/button';
import { FilePreview } from '@/components/workspace/file-panel';

type SearchFile = ApiOutputs['library']['list'][number] & { scopeName: string };

export function WorkspaceSearch({
  open,
  onOpenChange,
  projects,
  sessions,
  onProjectSelect,
  onSessionSelect,
  disabled,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projects: ApiOutputs['projects']['list'];
  sessions: ApiOutputs['sessions']['list'];
  onProjectSelect: (scope: string) => void;
  onSessionSelect: (id: string) => void;
  disabled: boolean;
}) {
  const [files, setFiles] = useState<SearchFile[]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const [preview, setPreview] = useState<SearchFile>();
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const element = event.target instanceof Element ? event.target : null;
      const editing = !!element?.closest(
        'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="combobox"], [role="dialog"], [role="alertdialog"]',
      );
      if (!disabled && isSearchShortcut(event, editing)) {
        event.preventDefault();
        onOpenChange(true);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [disabled, onOpenChange]);
  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    setFailed(false);
    setFiles([]);
    const scopes = [
      { id: null, name: '공용' },
      ...projects.filter((project) => project.status === 'active'),
    ];
    void Promise.allSettled(
      scopes.map(async (scope) =>
        (await api.library.list.query({ projectId: scope.id })).map((file) => ({
          ...file,
          scopeName: scope.name,
        })),
      ),
    ).then((results) => {
      if (!active) return;
      setFiles(results.flatMap((result) => (result.status === 'fulfilled' ? result.value : [])));
      setFailed(results.some((result) => result.status === 'rejected'));
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [open, projects, revision]);
  const scopeName = (projectId: string | null | undefined) =>
    projects.find((project) => project.id === projectId)?.name ?? '공용';
  return (
    <>
      <CommandDialog
        open={open}
        onOpenChange={onOpenChange}
        title="검색"
        description="작업, 프로젝트와 자료 검색"
        showCloseButton={false}
        className="workspace-command"
      >
        <CommandInput
          aria-label="작업, 프로젝트, 자료 검색"
          placeholder="작업, 프로젝트, 자료 검색"
        />
        <CommandList>
          <CommandEmpty>{loading ? '자료를 불러오는 중…' : '검색 결과가 없습니다.'}</CommandEmpty>
          <CommandGroup heading="프로젝트">
            <CommandItem
              value="scope:general"
              keywords={['공용', '프로젝트']}
              disabled={disabled}
              onSelect={() => {
                onOpenChange(false);
                onProjectSelect('general');
              }}
            >
              <Folder />
              <span>공용</span>
            </CommandItem>
            {projects.map((project) => (
              <CommandItem
                key={project.id}
                value={`scope:${project.id}`}
                keywords={[project.name, '프로젝트']}
                disabled={disabled || project.status !== 'active'}
                onSelect={() => {
                  onOpenChange(false);
                  onProjectSelect(project.id);
                }}
              >
                <Folder />
                <span className="command-result-name">{project.name}</span>
                {project.status !== 'active' && <small>삭제 중</small>}
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandGroup heading="작업">
            {sessions.map((session) => (
              <CommandItem
                key={session.id}
                value={`session:${session.id}`}
                keywords={[session.title, scopeName(session.projectId), '작업']}
                disabled={disabled}
                onSelect={() => {
                  onOpenChange(false);
                  onSessionSelect(session.id);
                }}
              >
                <MessageSquare />
                <span className="command-result-name">{session.title}</span>
                <small>{scopeName(session.projectId)}</small>
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandGroup heading="자료">
            {files.map((file) => (
              <CommandItem
                key={file.id}
                value={`file:${file.id}`}
                keywords={[file.name, file.scopeName, '자료']}
                onSelect={() => {
                  onOpenChange(false);
                  setPreview(file);
                }}
              >
                <FileText />
                <span className="command-result-name">{file.name}</span>
                <small>{file.scopeName}</small>
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
        {loading && (
          <p className="command-notice" role="status">
            자료를 불러오는 중…
          </p>
        )}
        {failed && (
          <div className="command-notice" role="status">
            일부 자료를 불러오지 못했습니다.
            <Button variant="ghost" size="sm" onClick={() => setRevision((value) => value + 1)}>
              다시 시도
            </Button>
          </div>
        )}
      </CommandDialog>
      {preview && (
        <FilePreview
          path={preview.name}
          url={`/api/library/files/${preview.id}/content`}
          close={() => setPreview(undefined)}
        />
      )}
    </>
  );
}

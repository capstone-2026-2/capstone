'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Download, Folder, Plus, RefreshCw, Trash2, Upload, FileText, X } from 'lucide-react';
import { useConfirmation } from '@/hooks/use-confirmation';
import { api, type ApiOutputs } from '@/lib/api';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { statusLabels } from '@/lib/workspace-status';
import {
  Attachment,
  AttachmentContent,
  AttachmentTitle,
  AttachmentDescription,
  AttachmentActions,
  AttachmentAction,
} from '@/components/ui/attachment';
import { formatFileSize } from '@/lib/file-size';
import { FilePreview } from '@/components/workspace/file-panel';

type Projects = ApiOutputs['projects']['list'];
function message(error: unknown) {
  return error instanceof Error ? error.message : '요청을 처리하지 못했습니다. 다시 시도하십시오.';
}
export function ProjectNavigation({
  projects,
  scope,
  onScope,
  onCreate,
}: {
  projects: Projects;
  scope: string;
  onScope: (scope: string) => void;
  onCreate: () => void;
}) {
  return (
    <section className="project-navigation" aria-label="프로젝트와 자료">
      <div className="project-navigation-heading">
        <span>프로젝트</span>
        <Button variant="ghost" size="icon-sm" aria-label="프로젝트 만들기" onClick={onCreate}>
          <Plus size={15} />
        </Button>
      </div>
      <Button
        variant="ghost"
        className="project-link"
        aria-pressed={scope === 'general' || scope === 'all'}
        onClick={() => onScope('general')}
      >
        <Folder size={14} />
        공용
      </Button>
      <div className="project-list">
        {projects.map((project) => (
          <Button
            key={project.id}
            variant="ghost"
            className="project-link"
            aria-pressed={scope === project.id}
            onClick={() => onScope(project.id)}
          >
            <Folder size={14} />
            <span>
              {project.name}
              {!project.owned && ' · 공유'}
            </span>
            {project.status === 'deleting' && <small>삭제 대기</small>}
          </Button>
        ))}
      </div>
    </section>
  );
}

export function LibraryManager({
  projects,
  initialProjectId,
  composer,
  sessions,
  onSelectSession,
  onChanged,
}: {
  projects: Projects;
  initialProjectId: string | null;
  composer: ReactNode;
  sessions: ApiOutputs['sessions']['list'];
  onSelectSession: (id: string) => void;
  onChanged: () => Promise<void>;
}) {
  const { confirm, confirmation } = useConfirmation();
  const [projectId, setProjectId] = useState(initialProjectId);
  const [files, setFiles] = useState<ApiOutputs['library']['list']>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [upload, setUpload] = useState<globalThis.File>();
  const [name, setName] = useState('');
  const [replace, setReplace] = useState(false);
  const [projectName, setProjectName] = useState('');
  const [preview, setPreview] = useState<{ id: string; name: string }>();
  const fileInput = useRef<HTMLInputElement>(null);
  const ticket = useRef(0);
  const projectSessions = sessions.filter(
    (session) => session.projectId === projectId || (!projectId && !session.projectId),
  );
  const project = projects.find((project) => project.id === projectId);
  const readOnly = project?.owned === false;
  const refresh = useCallback(async () => {
    const current = ++ticket.current;
    setLoading(true);
    setError('');
    try {
      const items = await api.library.list.query({ projectId });
      if (current === ticket.current) setFiles(items);
    } catch (error) {
      if (current === ticket.current) setError(message(error));
    } finally {
      if (current === ticket.current) setLoading(false);
    }
  }, [projectId]);
  useEffect(() => {
    const counter = ticket;
    setFiles([]);
    setUpload(undefined);
    setName('');
    setReplace(false);
    setNotice('');
    void refresh();
    return () => {
      counter.current++;
    };
  }, [refresh]);
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!upload) return;
    if (replace && !(await confirm(`‘${name}’ 파일을 교체합니까? 이전 버전은 보관하지 않습니다.`)))
      return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const data = new FormData();
      data.set('file', upload);
      const query = new URLSearchParams({
        name,
        ...(projectId ? { projectId } : {}),
        ...(replace ? { replace: '1' } : {}),
      });
      const response = await fetch(`/api/library/files/upload?${query}`, {
        method: 'POST',
        body: data,
      });
      if (!response.ok)
        throw new Error((await response.json()).message ?? '파일을 업로드하지 못했습니다.');
      setUpload(undefined);
      if (fileInput.current) fileInput.current.value = '';
      await refresh();
      setNotice('자료를 저장했습니다. 각 작업의 다음 요청 전에 반영합니다.');
    } catch (error) {
      setError(message(error));
    } finally {
      setBusy(false);
    }
  }
  async function deleteFile(file: ApiOutputs['library']['list'][number]) {
    if (
      !(await confirm(
        `‘${file.name}’ 원본 자료를 삭제합니까? 다음 요청 전에 샌드박스에서도 삭제합니다.`,
      ))
    )
      return;
    setBusy(true);
    setError('');
    try {
      await api.library.delete.mutate({ fileId: file.id });
      await refresh();
    } catch (error) {
      setError(message(error));
    } finally {
      setBusy(false);
    }
  }
  async function deleteProject() {
    if (
      !project ||
      !(await confirm(
        `‘${project.name}’ 프로젝트와 소속 작업·샌드박스·프로젝트 파일을 영구 삭제합니까? 공용 자료는 유지합니다.`,
      ))
    )
      return;
    setBusy(true);
    setError('');
    try {
      await api.projects.delete.mutate({ projectId: project.id });
      setProjectId(null);
      await onChanged();
    } catch (error) {
      setError(message(error));
      await onChanged();
    } finally {
      setBusy(false);
    }
  }
  async function renameProject(event: FormEvent) {
    event.preventDefault();
    if (!project) return;
    setBusy(true);
    setError('');
    try {
      await api.projects.rename.mutate({ projectId: project.id, name: projectName });
      await onChanged();
      setProjectName('');
    } catch (error) {
      setError(message(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="management-page project-home-page" aria-labelledby="library-title">
      {confirmation}
      <div className="preview-heading">
        <h1 id="library-title">{project?.name ?? '공용'}</h1>
      </div>
      {composer}
      <Tabs defaultValue="sessions" className="project-hub-tabs">
        <TabsList variant="line" className="project-hub-tablist" aria-label="프로젝트 보기">
          <TabsTrigger value="sessions">
            작업 내역 <span>{projectSessions.length}</span>
          </TabsTrigger>
          <TabsTrigger value="files">자료</TabsTrigger>
        </TabsList>
        <TabsContent value="files" className="library-content">
          {error && (
            <p role="alert" className="form-error">
              {error}
            </p>
          )}
          {notice && <p role="status">{notice}</p>}
          {project?.status === 'deleting' ? (
            <p>
              프로젝트 삭제가 끝나지 않았습니다. 연결을 확인한 뒤 아래에서 삭제를 다시 시도하십시오.
            </p>
          ) : (
            <>
              {readOnly ? (
                <p>공유받은 자료는 읽기 전용입니다. 원본은 프로젝트 소유자만 수정할 수 있습니다.</p>
              ) : (
                <form onSubmit={save} className="library-upload">
                  <div className="upload-picker">
                    <div>
                      <h2>자료 추가</h2>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={busy}
                      onClick={() => fileInput.current?.click()}
                    >
                      <Upload size={16} />
                      파일 선택
                    </Button>
                    <input
                      ref={fileInput}
                      type="file"
                      hidden
                      aria-label="업로드할 파일"
                      disabled={busy}
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        setUpload(file);
                        setName(file?.name ?? '');
                        setReplace(false);
                      }}
                    />
                  </div>
                  {upload && (
                    <>
                      <Attachment size="sm">
                        <FileText size={16} />
                        <AttachmentContent>
                          <AttachmentTitle>{upload.name}</AttachmentTitle>
                          <AttachmentDescription>
                            {formatFileSize(upload.size)}
                          </AttachmentDescription>
                        </AttachmentContent>
                        <AttachmentActions>
                          <AttachmentAction
                            disabled={busy}
                            aria-label="선택한 파일 제거"
                            onClick={() => {
                              setUpload(undefined);
                              setName('');
                              if (fileInput.current) fileInput.current.value = '';
                            }}
                          >
                            <X size={14} />
                          </AttachmentAction>
                        </AttachmentActions>
                      </Attachment>
                      <label className="field-label">
                        저장할 이름
                        <Input
                          value={name}
                          maxLength={255}
                          required
                          disabled={busy}
                          onChange={(event) => setName(event.target.value)}
                        />
                      </label>
                      <label className="checkbox-label">
                        <Checkbox
                          checked={replace}
                          disabled={busy}
                          onCheckedChange={(checked) => setReplace(checked === true)}
                        />
                        같은 이름의 파일 교체 · 이전 버전 삭제
                      </label>
                      <Button disabled={busy || !name.trim()}>
                        <Upload size={14} />
                        {busy ? '저장 중' : '자료에 추가'}
                      </Button>
                    </>
                  )}
                </form>
              )}
              <div className="library-list-heading">
                <h3>
                  저장한 자료 <span>{files.length}</span>
                </h3>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="자료 새로고침"
                  disabled={busy || loading}
                  onClick={() => void refresh()}
                >
                  <RefreshCw size={15} />
                </Button>
              </div>
              {loading ? (
                <p role="status">자료를 불러오고 있습니다.</p>
              ) : !files.length ? (
                <p className="muted">자료가 없습니다.</p>
              ) : (
                <ul className="library-file-list">
                  {files.map((file) => (
                    <li key={file.id}>
                      <button className="library-file-name" onClick={() => setPreview(file)}>
                        {file.name}
                        <small>{(file.size / 1048576).toFixed(2)} MB</small>
                      </button>
                      <Button asChild variant="ghost" size="icon">
                        <a
                          href={`/api/library/files/${file.id}/content?download=1`}
                          aria-label={`${file.name} 다운로드`}
                        >
                          <Download size={14} />
                        </a>
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`${file.name} 삭제`}
                        disabled={busy || readOnly}
                        onClick={() => void deleteFile(file)}
                      >
                        <Trash2 size={14} />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
          {project && !readOnly && (
            <section className="project-settings" aria-label="프로젝트 관리">
              <h3>프로젝트 관리</h3>
              {project.status !== 'deleting' && (
                <form onSubmit={renameProject} className="project-rename">
                  <label className="field-label">
                    새 프로젝트 이름
                    <Input
                      maxLength={100}
                      value={projectName}
                      placeholder={project.name}
                      onChange={(event) => setProjectName(event.target.value)}
                      disabled={busy}
                      required
                    />
                  </label>
                  <Button variant="outline" disabled={busy || !projectName.trim()}>
                    이름 변경
                  </Button>
                </form>
              )}
              <p>프로젝트를 삭제하면 소속 작업·샌드박스·프로젝트 파일을 함께 삭제합니다.</p>
              <Button variant="destructive" disabled={busy} onClick={() => void deleteProject()}>
                {busy
                  ? '처리 중'
                  : project.status === 'deleting'
                    ? '프로젝트 삭제 재시도'
                    : '프로젝트 영구 삭제'}
              </Button>
            </section>
          )}
        </TabsContent>
        <TabsContent value="sessions" className="project-session-content">
          {projectSessions.length ? (
            projectSessions.map((session) => (
              <Button
                key={session.id}
                variant="ghost"
                className="project-session-row"
                onClick={() => onSelectSession(session.id)}
              >
                <span className={`status-dot ${session.status}`} />
                <span className="project-session-title">{session.title}</span>
                <small>{statusLabels[session.status]}</small>
              </Button>
            ))
          ) : (
            <p className="muted">작업 내역이 없습니다.</p>
          )}
        </TabsContent>
      </Tabs>
      {preview && (
        <FilePreview
          path={preview.name}
          url={`/api/library/files/${preview.id}/content`}
          close={() => setPreview(undefined)}
        />
      )}
    </section>
  );
}

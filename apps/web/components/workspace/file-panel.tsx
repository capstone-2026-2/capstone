'use client';
import { useEffect, useRef, useState } from 'react';
import {
  Download,
  FileText,
  FolderOpen,
  LoaderCircle,
  RefreshCw,
  Terminal,
  Upload,
  X,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { api, fileUrl, type ApiOutputs, type SessionSnapshot } from '@/lib/api';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { FileTree } from '@/components/workspace/file-tree';
import { ToolTrace } from '@/components/workspace/tool-trace';
import { formatFileSize } from '@/lib/file-size';
import { Button } from '@/components/ui/button';
import { AddResultDialog } from '@/components/workspace/add-result-dialog';

interface Props {
  sessionId?: string;
  revision: number;
  status?: string;
  tools: SessionSnapshot['tools'];
  uploadMaxBytes: number;
  onError: (message: string) => void;
  projects: ApiOutputs['projects']['list'];
  projectId: string | null;
}
export function FilePanel({
  sessionId,
  revision,
  status,
  tools,
  uploadMaxBytes,
  onError,
  projects,
  projectId,
}: Props) {
  const [directory, setDirectory] = useState('work');
  const [treeRevision, setTreeRevision] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<string>();
  const [tab, setTab] = useState<'files' | 'activity' | 'results'>('files');
  const [artifacts, setArtifacts] = useState<ApiOutputs['files']['artifacts']>([]);
  const [adding, setAdding] = useState<string>();
  const canAdd =
    !!sessionId &&
    !!status &&
    !['running', 'provisioning', 'interrupted', 'deleting'].includes(status);
  const fileInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    setDirectory('work');
    setPreview(undefined);
  }, [sessionId]);
  useEffect(() => {
    let active = true;
    if (!sessionId) {
      setArtifacts([]);
      return;
    }
    void api.files.artifacts
      .query({ sessionId })
      .then((files) => {
        if (active) setArtifacts(files);
      })
      .catch(() => {
        if (active) onError('최종 결과물 목록을 불러오지 못했습니다. 파일 탐색기를 확인하십시오.');
      });
    return () => {
      active = false;
    };
  }, [sessionId, revision, onError]);
  function refresh() {
    setTreeRevision((value) => value + 1);
  }
  async function upload(file: globalThis.File) {
    if (!sessionId) return;
    if (file.size > uploadMaxBytes) {
      onError(`업로드 제한은 ${formatFileSize(uploadMaxBytes)}입니다.`);
      return;
    }
    setUploading(true);
    try {
      const data = new FormData();
      data.set('file', file);
      const response = await fetch(
        `/api/sessions/${sessionId}/files/upload?${new URLSearchParams({ path: directory })}`,
        { method: 'POST', body: data },
      );
      if (!response.ok) throw new Error('Upload failed');
      refresh();
    } catch {
      onError('업로드하지 못했습니다. 같은 이름의 파일, 파일 크기와 샌드박스 상태를 확인하십시오.');
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  }
  return (
    <aside id="workspace-files" className="files-panel" aria-label="워크스페이스 파일과 실행 기록">
      <Tabs
        value={tab}
        onValueChange={(value) => setTab(value as typeof tab)}
        className="file-panel-tabs"
      >
        <TabsList variant="line" className="file-tabs" aria-label="워크스페이스 보기">
          <TabsTrigger value="files">파일</TabsTrigger>
          <TabsTrigger value="activity">
            실행 기록{tools.length > 0 && <span>{tools.length}</span>}
          </TabsTrigger>
          <TabsTrigger value="results">최종 결과물</TabsTrigger>
        </TabsList>
        {tab === 'files' ? (
          <TabsContent value="files" className="file-browser">
            <div className="file-toolbar">
              <span>
                <FolderOpen size={15} />
                <span className="file-path">
                  /workspace{directory !== '.' ? `/${directory}` : ''}
                </span>
              </span>
              <div>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="파일 새로고침"
                  disabled={!sessionId}
                  onClick={refresh}
                >
                  <RefreshCw size={14} />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="파일 업로드"
                  disabled={
                    uploading ||
                    !sessionId ||
                    !status ||
                    status === 'provisioning' ||
                    !(directory === 'work' || directory.startsWith('work/'))
                  }
                  onClick={() => fileInput.current?.click()}
                >
                  {uploading ? (
                    <LoaderCircle size={14} className="spinning" />
                  ) : (
                    <Upload size={14} />
                  )}
                </Button>
              </div>
              <input
                ref={fileInput}
                type="file"
                hidden
                aria-label="업로드할 파일"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void upload(file);
                }}
              />
            </div>
            <div className="file-list">
              {sessionId && (
                <FileTree
                  sessionId={sessionId}
                  revision={`${revision}:${treeRevision}`}
                  selectedDirectory={directory}
                  canAdd={canAdd}
                  onDirectoryChange={setDirectory}
                  onSelectFile={setPreview}
                  onAddFile={setAdding}
                  onError={onError}
                />
              )}
            </div>
          </TabsContent>
        ) : tab === 'results' ? (
          <TabsContent value="results" className="artifact-list">
            <h2>최종 결과물</h2>
            {!artifacts.length && <p>결과물이 없습니다.</p>}
            {artifacts.map((file) => (
              <div className="artifact-row" key={file.path}>
                <button className="artifact-name" onClick={() => setPreview(file.path)}>
                  <strong>{file.title}</strong>
                  <small>{file.path}</small>
                </button>
                <div>
                  <Button asChild variant="ghost" size="sm">
                    <a
                      href={fileUrl(sessionId!, file.path, true)}
                      aria-label={`${file.title} 다운로드`}
                    >
                      <Download size={14} />
                      다운로드
                    </a>
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!canAdd}
                    onClick={() => setAdding(file.path)}
                  >
                    자료로 추가
                  </Button>
                </div>
              </div>
            ))}
            {!canAdd && artifacts.length > 0 && (
              <p className="muted">작업 실행과 복구를 마친 뒤 자료에 추가할 수 있습니다.</p>
            )}
          </TabsContent>
        ) : (
          <TabsContent value="activity" className="activity-list">
            {!tools.length ? (
              <div className="files-empty">
                <Terminal size={28} strokeWidth={1.2} />
                <strong>실행 기록이 없습니다</strong>
              </div>
            ) : (
              tools.map((tool) => (
                <ToolTrace
                  key={tool.callId}
                  name={tool.name}
                  command={
                    typeof tool.arguments.command === 'string' ? tool.arguments.command : undefined
                  }
                  arguments={tool.arguments}
                  output={tool.output}
                  status={tool.status}
                  result={tool.result}
                />
              ))
            )}
          </TabsContent>
        )}
      </Tabs>
      {preview && sessionId && (
        <FilePreview sessionId={sessionId} path={preview} close={() => setPreview(undefined)} />
      )}
      {adding && sessionId && (
        <AddResultDialog
          sessionId={sessionId}
          path={adding}
          projects={projects}
          projectId={projectId}
          close={() => setAdding(undefined)}
        />
      )}
    </aside>
  );
}
export function FilePreview({
  sessionId,
  path,
  url,
  close,
}: {
  sessionId?: string;
  path: string;
  url?: string;
  close: () => void;
}) {
  const [content, setContent] = useState<string>();
  const [error, setError] = useState('');
  const [image, setImage] = useState<string>();
  const extension = path.split('.').at(-1)?.toLowerCase();
  const resourceUrl = url ?? fileUrl(sessionId!, path);
  useEffect(() => {
    const controller = new AbortController();
    let objectUrl: string | undefined;
    void fetch(resourceUrl, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok)
          throw new Error('파일을 미리 볼 수 없습니다. 크기 제한과 파일 경로를 확인하십시오.');
        if (response.headers.get('content-type')?.startsWith('image/')) {
          objectUrl = URL.createObjectURL(await response.blob());
          setImage(objectUrl);
        } else {
          const text = await response.text();
          if (text.includes('\0'))
            throw new Error('바이너리 파일입니다. 다운로드해서 확인하십시오.');
          setContent(text);
        }
      })
      .catch((caught) => {
        if (!controller.signal.aborted)
          setError(caught instanceof Error ? caught.message : '미리보기에 실패했습니다.');
      });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [resourceUrl]);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent
        className="preview-dialog"
        showCloseButton={false}
        aria-describedby={undefined}
      >
        <div className="preview-heading">
          <DialogTitle className="preview-title">
            <FileText size={16} />
            {path}
          </DialogTitle>
          <div>
            <Button asChild variant="outline" size="sm">
              <a href={`${resourceUrl}${resourceUrl.includes('?') ? '&' : '?'}download=1`}>
                <Download size={14} />
                다운로드
              </a>
            </Button>
            <Button variant="ghost" size="icon" aria-label="미리보기 닫기" onClick={close}>
              <X size={18} />
            </Button>
          </div>
        </div>
        <div className="preview-content">
          {error ? (
            <p role="alert">{error}</p>
          ) : image ? (
            <img src={image} alt={path} />
          ) : content !== undefined ? (
            extension === 'md' || extension === 'markdown' ? (
              <div className="markdown">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  skipHtml
                  components={{
                    img: ({ alt }) => <span>{alt}</span>,
                    a: ({ href, children }) => (
                      <a href={href} target="_blank" rel="noopener noreferrer">
                        {children}
                      </a>
                    ),
                  }}
                >
                  {content}
                </ReactMarkdown>
              </div>
            ) : (
              <pre>{content}</pre>
            )
          ) : (
            <p>미리보기를 불러오는 중입니다.</p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

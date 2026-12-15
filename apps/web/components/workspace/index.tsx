'use client';

import { useEffect, useState } from 'react';

import {
  Check,
  Files,
  MessageSquare,
  MessageCircleDashed,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Settings,
  X,
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { WorkspaceSearch } from '@/components/workspace/search';
import { WorkspaceComposer } from '@/components/workspace/composer';
import { Button } from '@/components/ui/button';

import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from '@/components/workspace/conversation';
import { ToolTrace, ToolTraceStep } from '@/components/workspace/tool-trace';
import { Trace, TraceLine, TraceIcon, TraceTitle } from '@/components/ui/trace';
import { groupToolMessages } from '@/lib/group-tool-messages';
import { MessageResponse } from '@/components/workspace/message-response';
import { Message, MessageContent } from '@/components/ui/message';
import { Bubble, BubbleContent } from '@/components/ui/bubble';
import { MessageScrollerItem } from '@/components/ui/message-scroller';
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from '@/components/ui/empty';
import { Spinner } from '@/components/ui/spinner';
import { Alert, AlertTitle, AlertDescription, AlertAction } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { FilePanel } from '@/components/workspace/file-panel';
import { SessionItem } from '@/components/workspace/session-item';
import { useWorkspace } from '@/hooks/use-workspace';
import { statusLabels } from '@/lib/workspace-status';
import { ProjectCreate } from '@/components/workspace/project-create';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { ProjectNavigation, LibraryManager } from '@/components/workspace/library-manager';
import { WorkspaceSettings } from '@/components/workspace/settings';

export function Workspace({
  onProjectChange,
}: { onProjectChange?: (projectId: string | null) => void } = {}) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [filesOpen, setFilesOpen] = useState(true);
  const workspace = useWorkspace();
  const {
    view,
    setView,
    projects,
    sessions,
    projectScope,
    setProjectScope,
    selectedId,
    snapshot,
    loading,
    busy,
    deletingId,
    error,
    setError,
    fileRevision,
    mobilePanel,
    setMobilePanel,
    rename,
    setRename,
    configuration,
    newSessionButton,
    select,
    openHome,
    refreshProjects,
    moveSession,
    deleteSession,
    control,
    renameSession,
    loadHistory,
    current,
    unavailable,
    running,
    interruptedTool,
  } = workspace;

  const activeProject = current
    ? (current.projectId ?? null)
    : ['all', 'general'].includes(projectScope)
      ? null
      : projectScope;
  useEffect(() => onProjectChange?.(activeProject), [activeProject, onProjectChange]);

  function openProject(scope: string) {
    openHome();
    setProjectScope(scope);
    setView('library');
    setMobilePanel('chat');
  }
  return (
    <div
      className="workspace"
      data-ui="workspace"
      data-mobile-panel={mobilePanel}
      data-sidebar-open={sidebarOpen}
    >
      <aside className="sidebar" aria-label="세션 탐색">
        <div className="sidebar-controls">
          <Button
            ref={newSessionButton}
            variant="ghost"
            className="new-session"
            onClick={() => {
              setProjectScope('general');
              openHome();
            }}
            disabled={busy}
          >
            <Plus size={16} />새 작업
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            className="workspace-search-trigger"
            aria-label="검색"
            title="검색 (/)"
            aria-haspopup="dialog"
            disabled={busy || loading}
            onClick={() => setSearchOpen(true)}
          >
            <Search size={17} />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            className="sidebar-toggle"
            aria-label={sidebarOpen ? '사이드바 접기' : '사이드바 펼치기'}
            title={sidebarOpen ? '사이드바 접기' : '사이드바 펼치기'}
            aria-expanded={sidebarOpen}
            aria-controls="workspace-navigation"
            onClick={() => setSidebarOpen((open) => !open)}
          >
            {sidebarOpen ? <PanelLeftClose size={17} /> : <PanelLeftOpen size={17} />}
          </Button>
        </div>
        <div className="sidebar-body" id="workspace-navigation">
          <ProjectNavigation
            projects={projects}
            scope={projectScope}
            onScope={openProject}
            onCreate={() => {
              setView('create-project');
              setMobilePanel('chat');
            }}
          />
          <Separator className="sidebar-separator" />
          <nav className="session-list" aria-label="저장된 작업">
            {loading ? (
              <div className="space-y-3 p-2" role="status" aria-label="작업을 불러오는 중">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : sessions.length ? (
              sessions.map((session) => (
                <SessionItem
                  key={session.id}
                  session={session}
                  selected={session.id === selectedId}
                  label={
                    deletingId === session.id ? '샌드박스 정리 중' : statusLabels[session.status]
                  }
                  disabled={busy || !!deletingId}
                  onSelect={() => select(session.id)}
                  onDelete={() => deleteSession(session.id)}
                />
              ))
            ) : (
              <p className="muted sidebar-note">작업이 없습니다.</p>
            )}
          </nav>
          <Button
            variant="ghost"
            className="settings-navigation"
            aria-current={view === 'settings' ? 'page' : undefined}
            onClick={() => {
              setView('settings');
              setMobilePanel('chat');
            }}
          >
            <Settings size={16} />
            설정
          </Button>
        </div>
      </aside>
      <nav className="mobile-tabs" aria-label="워크스페이스 패널">
        <button
          onClick={() => setMobilePanel(mobilePanel === 'sessions' ? 'chat' : 'sessions')}
          aria-pressed={mobilePanel === 'sessions'}
        >
          <PanelLeftClose size={16} />
          작업
        </button>
        <button onClick={() => setMobilePanel('chat')} aria-pressed={mobilePanel === 'chat'}>
          <MessageSquare size={16} />
          {view === 'library'
            ? '프로젝트'
            : view === 'settings'
              ? '설정'
              : view === 'create-project'
                ? '프로젝트'
                : selectedId
                  ? '대화'
                  : '공용'}
        </button>
        <button
          disabled={!selectedId || view !== 'workspace'}
          onClick={() => setMobilePanel('files')}
          aria-pressed={mobilePanel === 'files'}
        >
          <Files size={16} />
          파일
        </button>
      </nav>
      <main
        className={`sheet ${view !== 'workspace' || !selectedId ? 'home-sheet' : ''}`}
        data-files-open={filesOpen}
      >
        <WorkspaceSettings
          visible={view === 'settings'}
          onClose={() => setView('workspace')}
          onChanged={workspace.refreshSkills}
          onCreate={workspace.startSkillCreation}
        />
        {view === 'settings' ? null : view === 'library' ||
          (view === 'workspace' && !selectedId) ? (
          <LibraryManager
            key={projectScope}
            projects={projects}
            initialProjectId={
              projects.some((project) => project.id === projectScope) ? projectScope : null
            }
            composer={
              <>
                {error && (
                  <p role="alert" className="form-error">
                    {error}
                  </p>
                )}
                <WorkspaceComposer workspace={workspace} />
              </>
            }
            sessions={sessions}
            onSelectSession={select}
            onChanged={refreshProjects}
          />
        ) : view === 'create-project' ? (
          <ProjectCreate
            onCreated={async (id) => {
              await refreshProjects();
              setProjectScope(id);
              openHome();
              setView('library');
            }}
            onCancel={openHome}
          />
        ) : (
          <>
            <section className="chat-panel" aria-label="에이전트 대화">
              {selectedId && (
                <div className="chat-heading">
                  {rename !== undefined ? (
                    <form onSubmit={renameSession} className="rename-form">
                      <Input
                        autoFocus
                        aria-label="작업 이름"
                        maxLength={100}
                        value={rename}
                        onChange={(e) => setRename(e.target.value)}
                      />
                      <Button type="submit" size="icon" variant="ghost" aria-label="이름 저장">
                        <Check size={16} />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="이름 변경 취소"
                        onClick={() => setRename(undefined)}
                      >
                        <X size={16} />
                      </Button>
                    </form>
                  ) : (
                    <div className="heading-title">
                      <h1>{current?.title ?? 'AI Agent Workspace'}</h1>
                      {current && (
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="작업 이름 변경"
                          disabled={unavailable}
                          onClick={() => setRename(current.title)}
                        >
                          <Pencil size={14} />
                        </Button>
                      )}
                    </div>
                  )}
                  {current && (
                    <label className="session-project-label">
                      <span className="sr-only">작업 소속 프로젝트</span>
                      <NativeSelect
                        aria-label="작업 소속 프로젝트"
                        value={current.projectId ?? ''}
                        disabled={busy || unavailable || current.status !== 'idle'}
                        onChange={(event) => void moveSession(event.target.value || null)}
                      >
                        <option value="">일반 작업</option>
                        {projects
                          .filter(
                            (project) =>
                              project.status === 'active' || project.id === current.projectId,
                          )
                          .map((project) => (
                            <option
                              key={project.id}
                              value={project.id}
                              disabled={project.status !== 'active'}
                            >
                              {project.name}
                            </option>
                          ))}
                      </NativeSelect>
                    </label>
                  )}
                  {current && (
                    <span className={`state-label state-${current.status}`}>
                      <span className={`status-dot ${current.status}`} />
                      {statusLabels[current.status]}
                    </span>
                  )}
                  <Button
                    className="files-toggle"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={filesOpen ? '파일 패널 접기' : '파일 패널 펼치기'}
                    title={filesOpen ? '파일 패널 접기' : '파일 패널 펼치기'}
                    aria-expanded={filesOpen}
                    aria-controls="workspace-files"
                    onClick={() => setFilesOpen((open) => !open)}
                  >
                    {filesOpen ? <PanelRightClose size={17} /> : <PanelRightOpen size={17} />}
                  </Button>
                </div>
              )}
              {error && (
                <Alert variant="destructive">
                  <AlertTitle>요청을 처리하지 못했습니다.</AlertTitle>
                  <AlertDescription>{error}</AlertDescription>
                  <AlertAction>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="오류 알림 닫기"
                      onClick={() => setError('')}
                    >
                      <X size={15} />
                    </Button>
                  </AlertAction>
                </Alert>
              )}
              {!snapshot ? (
                <div className="loading-state">
                  <Spinner />
                  <p>대화를 불러오고 있습니다.</p>
                </div>
              ) : !snapshot?.messages.length ? (
                <Empty>
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <MessageCircleDashed />
                    </EmptyMedia>
                    <EmptyTitle>What should we build?</EmptyTitle>
                    <EmptyDescription>
                      The agent can read your code, run commands and make changes. Press send to
                      start.
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <Conversation>
                  <ConversationContent aria-busy={running}>
                    {snapshot.before && (
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={busy}
                        onClick={() => void loadHistory()}
                      >
                        이전 대화 불러오기
                      </Button>
                    )}
                    {groupToolMessages(snapshot.messages).map(([message, ...rest]) => (
                      <MessageScrollerItem
                        key={message.id}
                        messageId={message.id}
                        scrollAnchor={message.role === 'user'}
                      >
                        {message.role === 'tool' ? (
                          <Trace key={message.id}>
                            {[message, ...rest].map((step) => (
                              <ToolTraceStep
                                key={step.id}
                                name={step.toolName ?? '도구 실행'}
                                output={step.text}
                                isError={step.isError}
                              />
                            ))}
                          </Trace>
                        ) : (
                          <Message
                            align={message.role === 'user' ? 'end' : 'start'}
                            key={message.id}
                          >
                            <MessageContent>
                              {message.role === 'assistant' ? (
                                <MessageResponse streaming={message.id === 'streaming'}>
                                  {message.text}
                                </MessageResponse>
                              ) : (
                                <Bubble align="end" variant="muted">
                                  <BubbleContent className="whitespace-pre-wrap">
                                    {message.text}
                                  </BubbleContent>
                                </Bubble>
                              )}
                            </MessageContent>
                          </Message>
                        )}
                      </MessageScrollerItem>
                    ))}
                    {running && !snapshot.messages.some((m) => m.id === 'streaming') && (
                      <Trace>
                        <TraceLine status="running">
                          <TraceIcon>
                            <Spinner />
                          </TraceIcon>
                          <TraceTitle>
                            {snapshot.tools.some((t) => t.status === 'running')
                              ? '도구를 실행하고 있습니다.'
                              : '다음 작업을 준비하고 있습니다.'}
                          </TraceTitle>
                        </TraceLine>
                      </Trace>
                    )}
                  </ConversationContent>
                  <ConversationScrollButton />
                </Conversation>
              )}
              {interruptedTool && !unavailable && (
                <Alert role="status" aria-label="중단한 명령 재실행">
                  <AlertDescription>
                    <ToolTrace
                      name={interruptedTool.name}
                      command={
                        typeof interruptedTool.arguments.command === 'string'
                          ? interruptedTool.arguments.command
                          : undefined
                      }
                      arguments={interruptedTool.arguments}
                      output={interruptedTool.output}
                      status="interrupted"
                    />
                  </AlertDescription>
                  <AlertAction>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      onClick={() => void control('retry', interruptedTool.callId)}
                    >
                      <RefreshCw size={14} />
                      명령 재실행
                    </Button>
                  </AlertAction>
                </Alert>
              )}
              {current &&
                ['paused', 'error', 'interrupted'].includes(current.status) &&
                !interruptedTool && (
                  <Alert role="status">
                    <AlertDescription>
                      {current.status === 'paused'
                        ? '작업을 일시 중지했습니다. 대기 중인 요청은 보관됩니다.'
                        : '작업이 중단되었습니다. 설정과 파일 상태를 확인한 뒤 재개하세요.'}
                    </AlertDescription>
                    <AlertAction>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={busy}
                        onClick={() => void control('continue')}
                      >
                        작업 재개
                      </Button>
                    </AlertAction>
                  </Alert>
                )}
              {!!snapshot?.queue.length && (
                <Alert role="status">
                  <AlertTitle>
                    <Badge variant="secondary">요청 {snapshot.queue.length}개</Badge>
                  </AlertTitle>
                  <AlertDescription>
                    {snapshot.queue.map((q, i) => `${i + 1}. ${q.text}`).join(' · ')}
                  </AlertDescription>
                </Alert>
              )}
              <WorkspaceComposer
                workspace={workspace}
                onOpenFiles={() => {
                  setFilesOpen(true);
                  setMobilePanel('files');
                }}
              />
            </section>
            {selectedId && (
              <FilePanel
                key={selectedId}
                sessionId={unavailable ? undefined : selectedId}
                revision={fileRevision}
                status={current?.status}
                tools={snapshot?.tools ?? []}
                uploadMaxBytes={configuration?.uploadMaxBytes ?? 0}
                onError={setError}
                projects={projects}
                projectId={current?.projectId ?? null}
              />
            )}
          </>
        )}
      </main>
      <WorkspaceSearch
        open={searchOpen}
        onOpenChange={setSearchOpen}
        projects={projects}
        sessions={sessions}
        onProjectSelect={openProject}
        onSessionSelect={select}
        disabled={busy || loading}
      />
    </div>
  );
}

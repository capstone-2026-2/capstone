'use client';

import { useCallback, useEffect, useState } from 'react';
import { Workspace } from '@/components/workspace/index';
import { LoginForm } from '@/components/team/login-form';
import { ProjectSharing } from '@/components/team/project-sharing';
import { AdminPanel } from '@/components/team/admin-panel';
import { previewMode } from '@/lib/api';
import {
  currentActor,
  errorMessage,
  logout,
  previewAccounts,
  switchPreviewAccount,
  type Actor,
} from '@/lib/auth';
import { loadPreview } from '@/lib/preview';
import { Button } from '@/components/ui/button';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';

/** Preview-only control that signs in as another account without a page reload. */
function PreviewSwitch({ actor, onSwitch }: { actor: Actor; onSwitch: () => Promise<void> }) {
  const [accounts, setAccounts] = useState<Actor[]>([]);
  const refresh = () => void previewAccounts().then(setAccounts);
  useEffect(() => void previewAccounts().then(setAccounts), [actor.id]);
  return (
    <NativeSelect
      size="sm"
      aria-label="프리뷰 계정 전환"
      value={actor.id}
      onFocus={refresh}
      onPointerDown={refresh}
      onChange={(event) => void switchPreviewAccount(event.target.value).then(onSwitch)}
    >
      {(accounts.length ? accounts : [actor]).map((row) => (
        <NativeSelectOption key={row.id} value={row.id}>
          {`전환: ${row.name} (${row.email})`}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  );
}
export function TeamWorkspace() {
  const [actor, setActor] = useState<Actor | null>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [panel, setPanel] = useState<'team' | 'admin' | null>(null);
  const [workspaceKey, setWorkspaceKey] = useState(0);
  const [projectId, setProjectId] = useState<string | null>(null);
  const check = useCallback(async () => {
    try {
      const user = await currentActor();
      setActor(user);
      if (!user) setPanel(null);
    } catch (caught) {
      setError(errorMessage(caught));
      setActor((previous) => previous ?? null);
    }
  }, []);
  const [previewHint, setPreviewHint] = useState<string>();
  useEffect(() => {
    if (previewMode)
      void loadPreview().then(({ previewAdmin }) =>
        setPreviewHint(
          `프리뷰 관리자 계정: ${previewAdmin.email} / ${previewAdmin.password} · 데이터는 탭을 새로 고치면 사라집니다.`,
        ),
      );
  }, []);
  useEffect(() => {
    void check();
    const interval = setInterval(() => void check(), 30000);
    return () => clearInterval(interval);
  }, [check]);
  async function signOut() {
    setBusy(true);
    setError('');
    try {
      await logout();
      if (!previewMode) window.location.reload();
      setPanel(null);
      setActor(null);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }
  if (actor === undefined)
    return (
      <main className="account-screen">
        <p role="status">워크스페이스에 연결하고 있습니다.</p>
      </main>
    );
  if (!actor) return <LoginForm onLogin={check} hint={previewMode ? previewHint : undefined} />;
  return (
    <div className="team-workspace">
      <header className="account-bar">
        <span>
          <strong>{actor.name}</strong> · {actor.role === 'admin' ? '관리자' : '멤버'}
        </span>
        <div>
          {previewMode && <PreviewSwitch actor={actor} onSwitch={check} />}
          <Button variant="ghost" size="sm" onClick={() => setPanel('team')}>
            프로젝트 공유
          </Button>
          {actor.role === 'admin' && (
            <Button variant="ghost" size="sm" onClick={() => setPanel('admin')}>
              관리자
            </Button>
          )}
          <Button variant="outline" size="sm" disabled={busy} onClick={() => void signOut()}>
            로그아웃
          </Button>
        </div>
      </header>
      {error && (
        <p role="alert" className="team-error">
          {error}
        </p>
      )}
      <Workspace key={`${actor.id}:${workspaceKey}`} onProjectChange={setProjectId} />
      <Dialog
        open={panel !== null}
        onOpenChange={(open) => {
          if (!open) setPanel(null);
        }}
      >
        <DialogContent className="team-dialog sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{panel === 'admin' ? '워크스페이스 관리' : '프로젝트 공유'}</DialogTitle>
            <DialogDescription>
              {panel === 'admin'
                ? '초대, 계정 상태, 운영 지표 및 감사 기록'
                : '프로젝트 자료를 등록된 팀원과 읽기 전용으로 공유합니다.'}
            </DialogDescription>
          </DialogHeader>
          {panel === 'admin' && <AdminPanel />}
          {panel === 'team' && (
            <ProjectSharing
              initialProject={projectId}
              onRefresh={() => {
                setPanel(null);
                setWorkspaceKey((key) => key + 1);
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

'use client';

import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { useConfirmation } from '@/hooks/use-confirmation';
import { api, type ApiOutputs } from '@/lib/api';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';

export function AddResultDialog({
  sessionId,
  path,
  projects,
  projectId,
  close,
}: {
  sessionId: string;
  path: string;
  projects: ApiOutputs['projects']['list'];
  projectId: string | null;
  close: () => void;
}) {
  const { confirm, confirmation } = useConfirmation();
  const [target, setTarget] = useState(
    projects.some((project) => project.id === projectId && project.owned) ? (projectId ?? '') : '',
  );
  const [name, setName] = useState(path.split('/').at(-1) ?? '');
  const [replace, setReplace] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function save(event: FormEvent) {
    event.preventDefault();
    if (replace && !(await confirm(`‘${name}’ 파일을 교체합니까? 이전 버전은 보관하지 않습니다.`)))
      return;
    setBusy(true);
    setError('');
    try {
      await api.library.addResult.mutate({
        sessionId,
        path,
        projectId: target || null,
        name,
        replace,
      });
      close();
    } catch (error) {
      setError(
        error instanceof Error ? error.message : '자료를 추가하지 못했습니다. 다시 시도하십시오.',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) close();
      }}
    >
      <DialogContent
        className="result-dialog"
        showCloseButton={false}
        aria-describedby={undefined}
        onEscapeKeyDown={(event) => {
          if (busy) event.preventDefault();
        }}
        onInteractOutside={(event) => {
          if (busy) event.preventDefault();
        }}
      >
        <div className="preview-heading">
          <DialogTitle>결과물을 자료에 추가</DialogTitle>
          <Button
            variant="ghost"
            size="icon"
            disabled={busy}
            aria-label="자료 추가 닫기"
            onClick={close}
          >
            <X size={18} />
          </Button>
        </div>
        <form onSubmit={save} className="library-content">
          <p className="result-source">선택한 파일: {path}</p>
          <label className="field-label">
            저장할 범위
            <NativeSelect
              value={target}
              disabled={busy}
              onChange={(event) => setTarget(event.target.value)}
            >
              <option value="">공용 — 내 모든 작업</option>
              {projects
                .filter((project) => project.status === 'active' && project.owned)
                .map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
            </NativeSelect>
          </label>
          <label className="field-label">
            저장할 이름
            <Input
              value={name}
              maxLength={255}
              disabled={busy}
              required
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
          {error && (
            <p role="alert" className="form-error">
              {error}
            </p>
          )}
          <Button disabled={busy || !name.trim()}>{busy ? '저장 중' : '자료에 추가'}</Button>
        </form>
        {confirmation}
      </DialogContent>
    </Dialog>
  );
}

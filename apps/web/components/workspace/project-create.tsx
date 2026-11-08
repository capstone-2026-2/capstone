'use client';

import { useState, type FormEvent } from 'react';
import { ArrowLeft, FolderPlus, LoaderCircle } from 'lucide-react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export function ProjectCreate({
  onCreated,
  onCancel,
}: {
  onCreated: (id: string) => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function create(event: FormEvent) {
    event.preventDefault();
    if (busy || !name.trim()) return;
    setBusy(true);
    setError('');
    try {
      const project = await api.projects.create.mutate({ name: name.trim() });
      await onCreated(project.id);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '프로젝트를 만들지 못했습니다.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="management-page" aria-labelledby="create-project-title">
      <header className="management-heading">
        <Button variant="ghost" size="sm" onClick={onCancel} disabled={busy}>
          <ArrowLeft />
          작업 공간
        </Button>
        <h1 id="create-project-title">새 프로젝트</h1>
      </header>
      <form className="project-create-page" onSubmit={create}>
        <FolderPlus size={28} strokeWidth={1.5} className="text-muted-foreground" />
        <label className="field-label" htmlFor="project-name">
          프로젝트 이름
        </label>
        <Input
          id="project-name"
          autoFocus
          maxLength={100}
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="예: 졸업 프로젝트"
          disabled={busy}
          required
        />
        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}
        <div className="flex gap-2">
          <Button type="submit" disabled={busy || !name.trim()}>
            {busy && <LoaderCircle className="spinning" />}프로젝트 만들기
          </Button>
          <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>
            취소
          </Button>
        </div>
      </form>
    </section>
  );
}

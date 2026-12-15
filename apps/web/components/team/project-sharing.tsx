'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { api, type ApiOutputs } from '@/lib/api';
import { errorMessage } from '@/lib/auth';
import { useConfirmation } from '@/hooks/use-confirmation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

type Project = ApiOutputs['projects']['list'][number];
type Member = ApiOutputs['projects']['members'][number];

export function ProjectSharing({
  initialProject,
  onRefresh,
}: {
  initialProject: string | null;
  onRefresh: () => void;
}) {
  const { confirm, confirmation } = useConfirmation();
  const [projects, setProjects] = useState<Project[]>([]);
  const [selected, setSelected] = useState(initialProject ?? '');
  const [members, setMembers] = useState<Member[]>([]);
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const current = projects.find((project) => project.id === selected);
  useEffect(() => {
    void api.projects.list
      .query()
      .then(setProjects)
      .catch((caught) => setError(errorMessage(caught)));
  }, []);
  useEffect(() => {
    let active = true;
    if (selected && current?.owned)
      void api.projects.members
        .query({ projectId: selected })
        .then((rows) => {
          if (active) setMembers(rows);
        })
        .catch((caught) => {
          if (active) setError(errorMessage(caught));
        });
    return () => {
      active = false;
    };
  }, [selected, current?.owned]);
  async function change(work: () => Promise<unknown>) {
    setBusy(true);
    setError('');
    try {
      await work();
      setMembers(await api.projects.members.query({ projectId: selected }));
      setEmail('');
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }
  function add(event: FormEvent) {
    event.preventDefault();
    void change(() => api.projects.addMember.mutate({ projectId: selected, email }));
  }
  async function remove(member: Member) {
    if (!(await confirm(`${member.name} 님의 공유 권한을 해제합니까?`))) return;
    await change(() =>
      api.projects.removeMember.mutate({ projectId: selected, userId: member.id }),
    );
  }
  return (
    <section className="team-panel">
      <label>
        프로젝트
        <select
          value={selected}
          disabled={busy}
          onChange={(event) => {
            setSelected(event.target.value);
            setMembers([]);
            setError('');
          }}
        >
          <option value="">선택하십시오</option>
          {projects
            .filter((project) => project.status === 'active')
            .map((project) => (
              <option key={project.id} value={project.id}>
                {project.name} · {project.owned ? '소유' : '공유받음'}
              </option>
            ))}
        </select>
      </label>
      {current?.owned && (
        <>
          <form className="team-inline" onSubmit={add}>
            <Input
              type="email"
              aria-label="팀원 이메일"
              placeholder="팀원 이메일"
              value={email}
              required
              onChange={(event) => setEmail(event.target.value)}
            />
            <Button disabled={busy}>공유 추가</Button>
          </form>
          <ul className="team-list">
            {members.map((member) => (
              <li key={member.id}>
                <span>
                  {member.name} · {member.email}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  onClick={() => void remove(member)}
                >
                  공유 해제
                </Button>
              </li>
            ))}
          </ul>
          {!members.length && <p>공유된 팀원이 없습니다.</p>}
        </>
      )}
      {current && !current.owned && (
        <p>
          읽기 전용 자료를 자신의 작업에서 사용할 수 있습니다. 원본 수정과 멤버 관리는 소유자만
          가능합니다.
        </p>
      )}
      <p className="text-muted-foreground">
        작업 내역은 사용자별로 분리됩니다. 공유 해제 전 해당 멤버의 작업을 삭제하거나 이동해야 하며,
        이미 복사한 자료는 회수되지 않습니다.
      </p>
      {error && (
        <p role="alert" className="team-error">
          {error}
        </p>
      )}
      <Button variant="outline" onClick={onRefresh}>
        작업 화면 새로고침
      </Button>
      {confirmation}
    </section>
  );
}

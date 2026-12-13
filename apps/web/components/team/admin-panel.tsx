'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, type ApiOutputs } from '@/lib/api';
import { errorMessage } from '@/lib/auth';
import { useConfirmation } from '@/hooks/use-confirmation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

type User = ApiOutputs['admin']['users'][number];
type AuditEntry = ApiOutputs['admin']['audit'][number];
type Metrics = ApiOutputs['admin']['metrics'];
const metricLabels: Record<keyof Metrics, string> = {
  users: '활성 사용자',
  projects: '프로젝트',
  running: '실행 중',
  completed: '완료 요청',
  failed: '실패 요청',
  interrupted: '복구 대기 도구',
};

export function AdminPanel() {
  const { confirm, confirmation } = useConfirmation();
  const [users, setUsers] = useState<User[]>([]);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [metrics, setMetrics] = useState<Metrics>();
  const [email, setEmail] = useState('');
  const [invite, setInvite] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const refresh = useCallback(async () => {
    const [nextUsers, nextAudit, nextMetrics] = await Promise.all([
      api.admin.users.query(),
      api.admin.audit.query({}),
      api.admin.metrics.query(),
    ]);
    setUsers(nextUsers);
    setAudit(nextAudit);
    setMetrics(nextMetrics);
  }, []);
  useEffect(() => {
    void refresh().catch((caught) => setError(errorMessage(caught)));
  }, [refresh]);
  async function perform(work: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await work();
      await refresh();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }
  function sendInvite(event: FormEvent) {
    event.preventDefault();
    void perform(async () => {
      setInvite((await api.admin.invite.mutate({ email })).token);
      setEmail('');
    });
  }
  async function toggle(user: User) {
    if (!(await confirm(`${user.name} 님의 계정 상태를 변경합니까?`))) return;
    await perform(async () => {
      await api.admin.setDisabled.mutate({ userId: user.id, disabled: !user.disabled });
    });
  }
  async function loadOlder() {
    setBusy(true);
    try {
      const rows = await api.admin.audit.query({ before: audit.at(-1)?.id });
      setAudit((old) => [...old, ...rows]);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="team-panel">
      {metrics && (
        <div className="team-metrics">
          {(Object.keys(metricLabels) as (keyof Metrics)[]).map((key) => (
            <div key={key}>
              <small>{metricLabels[key]}</small>
              <strong>{metrics[key]}</strong>
            </div>
          ))}
        </div>
      )}
      <h3>멤버 초대 (24시간 · 1회용)</h3>
      <form className="team-inline" onSubmit={sendInvite}>
        <Input
          type="email"
          aria-label="초대할 이메일"
          required
          placeholder="member@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <Button disabled={busy}>초대 발급</Button>
      </form>
      {invite && (
        <div className="team-invite">
          <label>
            초대 코드 (팀원에게 안전하게 전달)
            <Input readOnly value={invite} onFocus={(event) => event.target.select()} />
          </label>
          <Button
            variant="outline"
            onClick={() =>
              void navigator.clipboard
                .writeText(invite)
                .catch((caught) => setError(errorMessage(caught)))
            }
          >
            복사
          </Button>
        </div>
      )}
      <h3>사용자</h3>
      <ul className="team-list">
        {users.map((user) => (
          <li key={user.id}>
            <span>
              {user.name} · {user.email} · {user.role} · {user.disabled ? '비활성' : '활성'}
            </span>
            {user.role !== 'admin' && (
              <Button size="sm" variant="outline" disabled={busy} onClick={() => void toggle(user)}>
                {user.disabled ? '활성화' : '비활성화'}
              </Button>
            )}
          </li>
        ))}
      </ul>
      <div className="team-inline">
        <h3>감사 기록</h3>
        <Button
          variant="outline"
          size="sm"
          disabled={busy}
          onClick={() => void perform(async () => undefined)}
        >
          새로고침
        </Button>
      </div>
      <div className="team-audit">
        <table>
          <thead>
            <tr>
              <th>시간</th>
              <th>사용자</th>
              <th>작업</th>
              <th>결과</th>
            </tr>
          </thead>
          <tbody>
            {audit.map((entry) => (
              <tr key={entry.id}>
                <td>{new Date(entry.createdAt).toLocaleString('ko-KR')}</td>
                <td>{entry.name ?? '미인증'}</td>
                <td title={entry.resource ?? undefined}>{entry.action}</td>
                <td>{entry.outcome}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {audit.length >= 100 && (
        <Button variant="outline" disabled={busy} onClick={() => void loadOlder()}>
          이전 기록 더 보기
        </Button>
      )}
      {error && (
        <p role="alert" className="team-error">
          {error}
        </p>
      )}
      {confirmation}
    </section>
  );
}

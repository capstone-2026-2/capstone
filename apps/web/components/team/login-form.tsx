'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { acceptInvite, errorMessage, login } from '@/lib/auth';

export function LoginForm({ onLogin, hint }: { onLogin: () => Promise<void>; hint?: string }) {
  const [mode, setMode] = useState<'login' | 'invite'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [token, setToken] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (mode === 'invite') {
        await acceptInvite(token.trim(), name, password);
        setMode('login');
        setToken('');
        setName('');
        setNotice('가입을 완료했습니다. 초대받은 이메일로 로그인하십시오.');
      } else {
        await login(email, password);
        await onLogin();
      }
      setPassword('');
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }
  function switchMode() {
    setMode(mode === 'login' ? 'invite' : 'login');
    setError('');
    setNotice('');
    setPassword('');
  }
  return (
    <main className="account-screen">
      <section className="account-card">
        <small>AI AGENT WORKSPACE</small>
        <h1>{mode === 'login' ? '워크스페이스 로그인' : '초대받은 계정 만들기'}</h1>
        <p>조직의 자체 배포 AI를 안전하게 사용하는 작업 공간입니다.</p>
        {hint && <p role="note">{hint}</p>}
        <form onSubmit={submit} className="team-form">
          {mode === 'login' ? (
            <label>
              이메일
              <Input
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </label>
          ) : (
            <>
              <label>
                관리자가 발급한 초대 코드
                <Input
                  autoComplete="off"
                  required
                  value={token}
                  onChange={(event) => setToken(event.target.value)}
                />
              </label>
              <label>
                이름
                <Input
                  autoComplete="name"
                  required
                  maxLength={100}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              </label>
            </>
          )}
          <label>
            비밀번호
            <Input
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              required
              minLength={mode === 'invite' ? 12 : 1}
              maxLength={128}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
          {error && (
            <p className="team-error" role="alert">
              {error}
            </p>
          )}
          {notice && <p role="status">{notice}</p>}
          <Button disabled={busy}>
            {busy ? '처리 중…' : mode === 'login' ? '로그인' : '가입 완료'}
          </Button>
          <Button type="button" variant="ghost" disabled={busy} onClick={switchMode}>
            {mode === 'login' ? '초대 코드로 가입' : '로그인으로 돌아가기'}
          </Button>
        </form>
      </section>
    </main>
  );
}

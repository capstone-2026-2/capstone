'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Workspace } from '@/components/workspace/index';
import { previewMode } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';

type Actor = { id: string; name: string; email: string; role: 'admin' | 'member' };
type Project = { id: string; name: string; owned: boolean; status: string };
type Member = { id: string; name: string; email: string };
type User = Member & { role: string; disabled: boolean };
type Audit = { id: string; name: string|null; action: string; outcome: string; resource: string|null; created_at: string };
async function request<T>(path: string, method = 'GET', data?: object): Promise<T> {
  const result = await fetch(path, { method, cache: 'no-store', credentials: 'same-origin', ...(data ? {headers:{'Content-Type':'application/json'}, body:JSON.stringify(data)} : {}) });
  if(!result.ok) {
    const error = await result.json().catch(() => ({}));
    throw new Error(error.message ?? `요청에 실패했습니다 (${result.status}).`);
  }
  return result.json() as Promise<T>;
}
const message = (error: unknown) => error instanceof Error ? error.message : '요청에 실패했습니다.';
export function TeamWorkspace() {
  if(previewMode) return <Workspace />;
  return <AuthenticatedWorkspace />;
}
function AuthenticatedWorkspace() {
  const [actor,setActor] = useState<Actor|null>();
  const [mode,setMode] = useState<'login'|'invite'>('login');
  const [email,setEmail] = useState('');
  const [password,setPassword] = useState('');
  const [name,setName] = useState('');
  const [token,setToken] = useState('');
  const [error,setError] = useState('');
  const [notice,setNotice] = useState('');
  const [busy,setBusy] = useState(false);
  const [panel,setPanel] = useState<'team'|'admin'|null>(null);
  const [workspaceKey,setWorkspaceKey] = useState(0);
  useEffect(() => {
    let active = true;
    async function check() {
      try {
        const response = await fetch('/api/auth/me',{cache:'no-store',credentials:'same-origin'});
        if(!active) return;
        if(response.status === 401) { setActor(null); setPanel(null); return; }
        if(!response.ok) throw new Error('서버에 연결하지 못했습니다.');
        const user = await response.json() as Actor;
        if(active) setActor(user);
      } catch(error) { if(active) {setError(message(error));setActor(previous => previous ?? null);} }
    }
    void check();
    const interval = setInterval(() => void check(), 30000);
    return () => {active=false;clearInterval(interval);};
  },[]);
  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true);setError('');setNotice('');
    try {
      if(mode==='invite') {
        await request('/api/auth/accept','POST',{token:token.trim(),name,password});
        setMode('login');setToken('');setName('');setNotice('가입을 완료했습니다. 초대받은 이메일로 로그인하십시오.');
      } else {
        await request('/api/auth/login','POST',{email,password});
        setActor(await request<Actor>('/api/auth/me'));
      }
      setPassword('');
    } catch(error) {setError(message(error));} finally {setBusy(false);}
  }
  async function logout() {
    setBusy(true);setError('');
    try {await request('/api/auth/logout','POST');setActor(null);setPanel(null);setPassword('');window.location.reload();}
    catch(error){setError(message(error));} finally{setBusy(false);}
  }
  if(actor===undefined) return <main className="account-screen"><p role="status">워크스페이스에 연결하고 있습니다.</p></main>;
  if(!actor) return <main className="account-screen"><section className="account-card">
    <small>AI AGENT WORKSPACE</small><h1>{mode==='login'?'워크스페이스 로그인':'초대받은 계정 만들기'}</h1>
    <p>조직의 자체 배포 AI를 안전하게 사용하는 작업 공간입니다.</p>
    <form onSubmit={submit} className="team-form">
      {mode==='login'? <label>이메일<Input type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)}/></label> : <>
        <label>관리자가 발급한 초대 코드<Input autoComplete="off" required value={token} onChange={e=>setToken(e.target.value)}/></label>
        <label>이름<Input autoComplete="name" required maxLength={100} value={name} onChange={e=>setName(e.target.value)}/></label>
      </>}
      <label>비밀번호<Input type="password" autoComplete={mode==='login'?'current-password':'new-password'} required minLength={mode==='invite'?12:1} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)}/></label>
      {error && <p className="team-error" role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
      <Button disabled={busy}>{busy?'처리 중…':mode==='login'?'로그인':'가입 완료'}</Button>
      <Button type="button" variant="ghost" disabled={busy} onClick={()=>{setMode(mode==='login'?'invite':'login');setError('');setNotice('');setPassword('');}}>{mode==='login'?'초대 코드로 가입':'로그인으로 돌아가기'}</Button>
    </form>
  </section></main>;
  return <div className="team-workspace">
    <header className="account-bar"><span><strong>{actor.name}</strong> · {actor.role==='admin'?'관리자':'멤버'}</span><div>
      <Button variant="ghost" size="sm" onClick={()=>setPanel('team')}>프로젝트 공유</Button>
      {actor.role==='admin' && <Button variant="ghost" size="sm" onClick={()=>setPanel('admin')}>관리자</Button>}
      <Button variant="outline" size="sm" disabled={busy} onClick={()=>void logout()}>로그아웃</Button>
    </div></header>
    {error && <p role="alert" className="team-error">{error}</p>}
    <Workspace key={`${actor.id}:${workspaceKey}`}/>
    <Dialog open={panel!==null} onOpenChange={open=>{if(!open)setPanel(null);}}>
      <DialogContent className="team-dialog sm:max-w-3xl">
        <DialogHeader><DialogTitle>{panel==='admin'?'워크스페이스 관리':'프로젝트 공유'}</DialogTitle><DialogDescription>{panel==='admin'?'초대, 계정 상태, 운영 지표 및 감사 기록':'프로젝트 자료를 등록된 팀원과 읽기 전용으로 공유합니다.'}</DialogDescription></DialogHeader>
        {panel==='admin' ? <AdminPanel/> : panel==='team' ? <ProjectPanel onRefresh={()=>{setPanel(null);setWorkspaceKey(key=>key+1);}}/> : null}
      </DialogContent>
    </Dialog>
  </div>;
}
function ProjectPanel({onRefresh}:{onRefresh:()=>void}) {
  const [projects,setProjects] = useState<Project[]>([]);
  const [selected,setSelected] = useState('');
  const [members,setMembers] = useState<Member[]>([]);
  const [email,setEmail] = useState('');
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const current=projects.find(p=>p.id===selected);
  useEffect(()=>{void request<Project[]>('/api/team/projects').then(setProjects).catch(e=>setError(message(e)));},[]);
  useEffect(()=>{
    let active=true;
    if(selected && current?.owned) void request<Member[]>(`/api/team/projects/${selected}/members`).then(rows=>{if(active)setMembers(rows);}).catch(e=>{if(active)setError(message(e));});
    return ()=>{active=false;};
  },[selected,current?.owned]);
  async function change(method: 'POST'|'DELETE', member?: Member) {
    setBusy(true);setError('');
    try {
      if(method==='DELETE' && !window.confirm(`${member?.name} 님의 공유 권한을 해제합니까?`)) return;
      await request(`/api/team/projects/${selected}/members${member?`/${member.id}`:''}`,method,method==='POST'?{email}:undefined);
      setMembers(await request<Member[]>(`/api/team/projects/${selected}/members`));setEmail('');
    }catch(e){setError(message(e));}finally{setBusy(false);}
  }
  return <section className="team-panel">
    <label>프로젝트<select value={selected} disabled={busy} onChange={e=>{setSelected(e.target.value);setMembers([]);setError('');}}><option value="">선택하십시오</option>{projects.filter(p=>p.status==='active').map(p=><option key={p.id} value={p.id}>{p.name} · {p.owned?'소유':'공유받음'}</option>)}</select></label>
    {current?.owned && <><form className="team-inline" onSubmit={e=>{e.preventDefault();void change('POST');}}><Input type="email" aria-label="팀원 이메일" placeholder="팀원 이메일" value={email} required onChange={e=>setEmail(e.target.value)}/><Button disabled={busy}>공유 추가</Button></form>
      <ul className="team-list">{members.map(m=><li key={m.id}><span>{m.name} · {m.email}</span><Button variant="outline" size="sm" disabled={busy} onClick={()=>void change('DELETE',m)}>공유 해제</Button></li>)}</ul>
      {!members.length && <p>공유된 팀원이 없습니다.</p>}
    </>}
    {current && !current.owned && <p>읽기 전용 자료를 자신의 작업에서 사용할 수 있습니다. 원본 수정과 멤버 관리는 소유자만 가능합니다.</p>}
    <p className="text-muted-foreground">작업 내역은 사용자별로 분리됩니다. 공유 해제 전 해당 멤버의 작업을 삭제하거나 이동해야 하며, 이미 복사한 자료는 회수되지 않습니다.</p>
    {error && <p role="alert" className="team-error">{error}</p>}
    <Button variant="outline" onClick={onRefresh}>작업 화면 새로고침</Button>
  </section>;
}
function AdminPanel() {
  const [users,setUsers] = useState<User[]>([]);
  const [audit,setAudit] = useState<Audit[]>([]);
  const [metrics,setMetrics] = useState<Record<string,number>>({});
  const [email,setEmail] = useState('');
  const [invite,setInvite] = useState('');
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  async function refresh() {
    const [u,a,m]=await Promise.all([request<User[]>('/api/admin/users'),request<Audit[]>('/api/admin/audit'),request<Record<string,number>>('/api/admin/metrics')]);
    setUsers(u);setAudit(a);setMetrics(m);
  }
  useEffect(()=>{void refresh().catch(e=>setError(message(e)));},[]);
  async function perform(work:()=>Promise<void>){setBusy(true);setError('');try{await work();await refresh();}catch(e){setError(message(e));}finally{setBusy(false);}}
  const labels:Record<string,string>={users:'활성 사용자',projects:'프로젝트',running:'실행 중',completed:'완료 요청',failed:'실패 요청',interrupted:'복구 대기 도구'};
  return <section className="team-panel">
    <div className="team-metrics">{Object.entries(metrics).map(([k,v])=><div key={k}><small>{labels[k]??k}</small><strong>{v}</strong></div>)}</div>
    <h3>멤버 초대 (24시간 · 1회용)</h3>
    <form className="team-inline" onSubmit={e=>{e.preventDefault();void perform(async()=>{const result=await request<{token:string}>('/api/admin/invitations','POST',{email});setInvite(result.token);setEmail('');});}}><Input type="email" aria-label="초대할 이메일" required placeholder="member@example.com" value={email} onChange={e=>setEmail(e.target.value)}/><Button disabled={busy}>초대 발급</Button></form>
    {invite && <div className="team-invite"><label>초대 코드 (팀원에게 안전하게 전달)<Input readOnly value={invite} onFocus={e=>e.target.select()}/></label><Button variant="outline" onClick={()=>{void navigator.clipboard.writeText(invite).catch(e=>setError(message(e)));}}>복사</Button></div>}
    <h3>사용자</h3><ul className="team-list">{users.map(u=><li key={u.id}><span>{u.name} · {u.email} · {u.role} · {u.disabled?'비활성':'활성'}</span>{u.role!=='admin' && <Button size="sm" variant="outline" disabled={busy} onClick={()=>{if(window.confirm('계정 상태를 변경합니까?'))void perform(async()=>{await request(`/api/admin/users/${u.id}/status`,'POST',{disabled:!u.disabled});});}}>{u.disabled?'활성화':'비활성화'}</Button>}</li>)}</ul>
    <div className="team-inline"><h3>감사 기록</h3><Button variant="outline" size="sm" disabled={busy} onClick={()=>void perform(async()=>{})}>새로고침</Button></div>
    <div className="team-audit"><table><thead><tr><th>시간</th><th>사용자</th><th>작업</th><th>결과</th></tr></thead><tbody>{audit.map(a=><tr key={a.id}><td>{new Date(a.created_at).toLocaleString('ko-KR')}</td><td>{a.name??'미인증'}</td><td title={a.resource??undefined}>{a.action}</td><td>{a.outcome}</td></tr>)}</tbody></table></div>
    {audit.length>=100 && <Button variant="outline" disabled={busy} onClick={()=>{setBusy(true);void request<Audit[]>(`/api/admin/audit?before=${audit.at(-1)?.id}`).then(rows=>setAudit(old=>[...old,...rows])).catch(e=>setError(message(e))).finally(()=>setBusy(false));}}>이전 기록 더 보기</Button>}
    {error && <p role="alert" className="team-error">{error}</p>}
  </section>;
}

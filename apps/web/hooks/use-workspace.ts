'use client';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { api, type ApiOutputs, type SessionSnapshot } from '@/lib/api';
import { requestedSessionId } from '@/lib/session-selection';
import { SKILL_CREATOR_ID, skillCreatorPrompt } from '@workspace/contracts/builtin-skills';
import { insertSkillMention, updateSkillDraft, type SkillDraft } from '@/lib/skill-input';

function mergeMessages(older: SessionSnapshot['messages'], newer: SessionSnapshot['messages']) {
  const messages = new Map(
    older.filter((message) => message.id !== 'streaming').map((message) => [message.id, message]),
  );
  for (const message of newer) messages.set(message.id, message);
  return [...messages.values()].sort((a, b) =>
    a.id === 'streaming'
      ? 1
      : b.id === 'streaming'
        ? -1
        : Number(a.id.split(':')[0]) - Number(b.id.split(':')[0]),
  );
}
type MobilePanel = 'sessions' | 'chat' | 'files';
export function useWorkspace() {
  const [view, setView] = useState<'workspace' | 'library' | 'create-project' | 'settings'>(
    'workspace',
  );
  const [skills, setSkills] = useState<ApiOutputs['skills']['list']>([]);
  const [skillsError, setSkillsError] = useState('');
  const [skillsLoading, setSkillsLoading] = useState(false);
  const refreshSkills = useCallback(async () => {
    setSkillsLoading(true);
    try {
      setSkills(await api.skills.list.query());
      setSkillsError('');
    } catch {
      setSkillsError('스킬 목록을 불러오지 못했습니다. 다시 불러오십시오.');
    } finally {
      setSkillsLoading(false);
    }
  }, []);
  useEffect(() => {
    void refreshSkills();
  }, [refreshSkills]);
  const [sessions, setSessions] = useState<ApiOutputs['sessions']['list']>([]);
  const [projects, setProjects] = useState<ApiOutputs['projects']['list']>([]);
  const [projectScope, setProjectScope] = useState('general');
  const [selectedId, setSelectedId] = useState<string>();
  const selectedIdRef = useRef<string | undefined>(undefined);
  const [snapshot, setSnapshot] = useState<SessionSnapshot>();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [deletingId, setDeletingId] = useState<string>();
  const [error, setError] = useState('');
  const [skillDraft, setSkillDraft] = useState<SkillDraft>({ text: '', mentions: [] });
  const draft = skillDraft.text;
  const skillIds = skillDraft.mentions.map((mention) => mention.id);
  function setDraft(text: string, edit?: { start: number; end: number }) {
    setSkillDraft((previous) => updateSkillDraft(previous, text, edit));
  }
  function applySkill(id: string, start: number, end: number) {
    const skill = skills.find((skill) => skill.id === id);
    if (skill) setSkillDraft((previous) => insertSkillMention(previous, skill, start, end));
  }
  const [connected, setConnected] = useState(false);
  const [fileRevision, setFileRevision] = useState(0);
  const [mobilePanel, setMobilePanel] = useState<MobilePanel>('chat');
  const [rename, setRename] = useState<string>();
  const [configuration, setConfiguration] = useState<ApiOutputs['configuration']>();
  useEffect(() => {
    const refresh = () => {
      void api.configuration
        .query()
        .then(setConfiguration)
        .catch(() => setError('모델 설정을 불러오지 못했습니다.'));
    };
    window.addEventListener('workspace-preview-settings-changed', refresh);
    return () => window.removeEventListener('workspace-preview-settings-changed', refresh);
  }, []);
  const refreshRef = useRef<() => void>(() => undefined);
  const retryRequest = useRef<{
    id: string;
    text: string;
    sessionId: string;
    skillIds: string[];
  } | null>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const newSessionButton = useRef<HTMLButtonElement>(null);

  const select = useCallback((id: string) => {
    if (selectedIdRef.current === id) return;
    selectedIdRef.current = id;
    setView('workspace');
    setSelectedId(id);
    setMobilePanel('chat');
    setSnapshot(undefined);
    setRename(undefined);
    setError('');
    window.history.replaceState(null, '', `/?session=${encodeURIComponent(id)}`);
  }, []);
  useEffect(() => {
    let active = true;
    Promise.all([api.sessions.list.query(), api.configuration.query(), api.projects.list.query()])
      .then(([items, config, projects]) => {
        if (!active) return;
        setSessions(items);
        setConfiguration(config);
        setProjects(projects);
        const initial = requestedSessionId(items, window.location.search);
        if (initial) select(initial);
        else window.history.replaceState(null, '', '/');
      })
      .catch(() => {
        if (active) setError('서버에 연결하지 못했습니다. 잠시 후 다시 불러오십시오.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [select]);

  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    let unsubscribe: (() => void) | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let refreshing = false;
    let requested = false;
    const refresh = async () => {
      if (!active) return;
      if (refreshing) {
        requested = true;
        return;
      }
      refreshing = true;
      try {
        const next = await api.sessions.snapshot.query({ sessionId: selectedId });
        if (!active) return;
        setSnapshot((previous) =>
          previous?.session.id === next.session.id
            ? {
                ...next,
                before: previous.before,
                messages: mergeMessages(previous.messages, next.messages),
              }
            : next,
        );
        setSessions((previous) =>
          previous.map((s) => (s.id === next.session.id ? next.session : s)),
        );
      } catch {
        if (active) setError('작업 상태를 불러오지 못했습니다. 연결을 확인하십시오.');
      } finally {
        refreshing = false;
        if (active && requested) {
          requested = false;
          void refresh();
        }
      }
    };
    const schedule = () => {
      if (!timer)
        timer = setTimeout(() => {
          timer = undefined;
          void refresh();
        }, 100);
    };
    refreshRef.current = schedule;
    void api.sessions.snapshot
      .query({ sessionId: selectedId })
      .then((initial) => {
        if (!active) return;
        setSnapshot(initial);
        const subscription = api.sessions.events.subscribe(
          { sessionId: selectedId, after: initial.cursor },
          {
            onStarted: () => {
              if (active) setConnected(true);
            },
            onData: (event) => {
              if (!active) return;
              setConnected(true);
              if (event.data.type === 'files.changed') setFileRevision((v) => v + 1);
              if (event.data.type === 'skills.changed') void refreshSkills();
              if (event.data.type === 'error') setError(event.data.data.message);
              schedule();
            },
            onError: () => {
              if (active) setConnected(false);
            },
            onConnectionStateChange: (state) => {
              if (active) setConnected(state.state === 'pending');
            },
          },
        );
        unsubscribe = () => subscription.unsubscribe();
      })
      .catch(() => {
        if (active) setError('대화를 불러오지 못했습니다. 세션을 다시 선택하십시오.');
      });
    return () => {
      active = false;
      unsubscribe?.();
      clearTimeout(timer);
      setConnected(false);
      refreshRef.current = () => undefined;
    };
  }, [selectedId, refreshSkills]);

  function openHome() {
    selectedIdRef.current = undefined;
    setView('workspace');
    setSelectedId(undefined);
    setSnapshot(undefined);
    setRename(undefined);
    setDraft('');
    setMobilePanel('chat');
    setError('');
    window.history.replaceState(null, '', '/');
    window.requestAnimationFrame(() => textarea.current?.focus());
  }
  async function startSkillCreation() {
    if (busy || loading) throw new Error('현재 작업을 마친 뒤 새 스킬을 만드십시오.');
    setBusy(true);
    try {
      const created = await api.sessions.create.mutate({
        title: '새 스킬 만들기',
        projectId: null,
      });
      setSessions((previous) => [created, ...previous]);
      setProjectScope('general');
      select(created.id);
      setSkillDraft(
        insertSkillMention(
          { text: skillCreatorPrompt, mentions: [] },
          { id: SKILL_CREATOR_ID, name: 'skill-creator' },
          0,
          0,
        ),
      );
      retryRequest.current = null;
      window.requestAnimationFrame(() => textarea.current?.focus());
    } finally {
      setBusy(false);
    }
  }
  async function refreshProjects() {
    const [nextProjects, nextSessions] = await Promise.all([
      api.projects.list.query(),
      api.sessions.list.query(),
    ]);
    setProjects(nextProjects);
    setSessions(nextSessions);
    if (selectedId && !nextSessions.some((session) => session.id === selectedId)) openHome();
    if (
      !['all', 'general'].includes(projectScope) &&
      !nextProjects.some((project) => project.id === projectScope)
    )
      setProjectScope('all');
  }
  async function moveSession(projectId: string | null) {
    if (!selectedId) return;
    setBusy(true);
    setError('');
    try {
      const moved = await api.sessions.move.mutate({ sessionId: selectedId, projectId });
      setSessions((previous) =>
        previous.map((session) => (session.id === moved.id ? moved : session)),
      );
      setSnapshot((previous) => (previous ? { ...previous, session: moved } : previous));
      setProjectScope(projectId ?? 'general');
      refreshRef.current();
    } catch (error) {
      setError(error instanceof Error ? error.message : '작업을 이동하지 못했습니다.');
    } finally {
      setBusy(false);
    }
  }
  async function deleteSession(id: string) {
    setBusy(true);
    setDeletingId(id);
    try {
      await api.sessions.delete.mutate({ sessionId: id });
      setSessions((previous) => previous.filter((session) => session.id !== id));
      if (retryRequest.current?.sessionId === id) retryRequest.current = null;
      if (selectedId === id) {
        openHome();
      }
      setError('');
      window.requestAnimationFrame(() => newSessionButton.current?.focus());
    } catch (caught) {
      await api.sessions.list
        .query()
        .then((items) => {
          setSessions(items);
          setSnapshot((previous) => {
            const session = items.find((item) => item.id === previous?.session.id);
            return previous && session ? { ...previous, session } : previous;
          });
        })
        .catch(() => undefined);
      throw caught;
    } finally {
      setBusy(false);
      setDeletingId(undefined);
    }
  }
  async function send(event?: FormEvent) {
    event?.preventDefault();
    const text = draft.trim() || (skillIds.length ? '선택한 스킬을 실행하십시오.' : '');
    if (!text || busy || loading || unavailable) return;
    setBusy(true);
    setError('');
    let sessionId = selectedId;
    if (!sessionId) {
      try {
        const created = await api.sessions.create.mutate({
          title: '새 작업',
          projectId: ['all', 'general'].includes(projectScope) ? null : projectScope,
        });
        setSessions((previous) => [created, ...previous]);
        sessionId = created.id;
        select(sessionId);
      } catch {
        setError('새 작업을 만들지 못했습니다. 입력한 내용은 유지됩니다. 다시 시도하세요.');
        setBusy(false);
        return;
      }
    }
    if (
      !retryRequest.current ||
      retryRequest.current.text !== text ||
      JSON.stringify(retryRequest.current.skillIds) !== JSON.stringify(skillIds) ||
      retryRequest.current.sessionId !== sessionId
    )
      retryRequest.current = { id: crypto.randomUUID(), text, sessionId, skillIds: [...skillIds] };
    try {
      await api.sessions.submit.mutate({
        sessionId,
        requestId: retryRequest.current.id,
        text,
        skillIds: retryRequest.current.skillIds,
      });
      retryRequest.current = null;
      setDraft('');
      refreshRef.current();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : '요청을 저장하지 못했습니다. 다시 전송하면 같은 요청 ID로 재시도합니다.',
      );
    } finally {
      setBusy(false);
    }
  }
  async function control(action: 'stop' | 'continue' | 'retry', callId?: string) {
    if (!selectedId || unavailable) return;
    setBusy(true);
    setError('');
    try {
      if (action === 'stop') await api.sessions.stop.mutate({ sessionId: selectedId });
      else
        await api.sessions.resume.mutate({
          sessionId: selectedId,
          decision: action,
          callId,
        });
      refreshRef.current();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '요청을 처리하지 못했습니다.');
    } finally {
      setBusy(false);
    }
  }
  async function renameSession(event: FormEvent) {
    event.preventDefault();
    if (!selectedId || !rename?.trim() || unavailable) return;
    try {
      await api.sessions.rename.mutate({ sessionId: selectedId, title: rename.trim() });
      setRename(undefined);
      refreshRef.current();
    } catch {
      setError('작업 이름을 변경하지 못했습니다.');
    }
  }
  async function loadHistory() {
    if (!selectedId || !snapshot?.before || busy) return;
    setBusy(true);
    try {
      const page = await api.sessions.history.query({
        sessionId: selectedId,
        before: snapshot.before,
      });
      setSnapshot((previous) =>
        previous?.session.id === selectedId
          ? {
              ...previous,
              before: page.before,
              messages: mergeMessages(page.messages, previous.messages),
            }
          : previous,
      );
    } catch {
      setError('이전 대화를 불러오지 못했습니다. 다시 시도하십시오.');
    } finally {
      setBusy(false);
    }
  }
  const current = snapshot?.session ?? sessions.find((session) => session.id === selectedId);
  const unavailable =
    current?.status === 'deleting' ||
    (!!selectedId && selectedId === deletingId) ||
    projects.some(
      (project) =>
        project.id === (current?.projectId ?? projectScope) && project.status === 'deleting',
    );
  const running = current?.status === 'running' || current?.status === 'provisioning';
  const interruptedTool = snapshot?.tools.find((tool) => tool.status === 'interrupted');

  return {
    view,
    skills,
    skillIds,
    skillMentions: skillDraft.mentions,
    applySkill,
    skillsError,
    skillsLoading,
    refreshSkills,
    startSkillCreation,
    setView,
    sessions,
    projects,
    projectScope,
    setProjectScope,
    selectedId,
    snapshot,
    loading,
    busy,
    deletingId,
    error,
    setError,
    draft,
    setDraft,
    connected,
    fileRevision,
    mobilePanel,
    setMobilePanel,
    rename,
    setRename,
    configuration,
    textarea,
    newSessionButton,
    select,
    openHome,
    refreshProjects,
    moveSession,
    deleteSession,
    send,
    control,
    renameSession,
    loadHistory,
    current,
    unavailable,
    running,
    interruptedTool,
  };
}

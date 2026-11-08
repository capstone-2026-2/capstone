'use client';

import { useEffect, useState } from 'react';
import { ArrowLeft, FolderUp, Plus, RefreshCw, Search, MoreHorizontal } from 'lucide-react';
import { api, previewMode, type ApiOutputs } from '@/lib/api';
import { PreviewSettings } from './preview-settings';
import { decodeSkillText, encodeSkillText, readSkillFolder } from '@/lib/skill-input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Empty, EmptyHeader, EmptyTitle, EmptyDescription } from '@/components/ui/empty';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/components/ui/dropdown-menu';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useConfirmation } from '@/hooks/use-confirmation';

type Skill = ApiOutputs['skills']['get'];
type Bundle = Pick<Skill, 'files'> & { id?: string; revision?: number; editable: boolean };

export function WorkspaceSettings({
  visible,
  onClose,
  onChanged,
  onCreate,
}: {
  visible: boolean;
  onClose: () => void;
  onChanged: () => Promise<void>;
  onCreate: () => Promise<void>;
}) {
  const [skills, setSkills] = useState<ApiOutputs['skills']['list']>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [scope, setScope] = useState('personal');
  const [search, setSearch] = useState('');
  const [bundle, setBundle] = useState<Bundle>();
  const [path, setPath] = useState('SKILL.md');
  const [dirty, setDirty] = useState(false);
  const { confirm, confirmation } = useConfirmation();
  useEffect(() => {
    if (!visible) return;
    let active = true;
    setLoading(true);
    api.skills.list
      .query()
      .then((rows) => {
        if (active) setSkills(rows);
      })
      .catch(() => {
        if (active) setError('스킬 목록을 불러오지 못했습니다. 다시 불러오십시오.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [visible]);
  useEffect(() => {
    if (!dirty) return;
    const prevent = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', prevent);
    return () => window.removeEventListener('beforeunload', prevent);
  }, [dirty]);
  async function refresh() {
    setSkills(await api.skills.list.query());
    await onChanged();
  }
  async function perform(work: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await work();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '스킬 작업에 실패했습니다.');
    } finally {
      setBusy(false);
    }
  }
  async function discard() {
    return !dirty || (await confirm('저장하지 않은 스킬 변경 내용을 버리겠습니까?'));
  }
  async function open(id: string) {
    if (!(await discard())) return;
    await perform(async () => {
      const skill = await api.skills.get.query({ id });
      setBundle({ ...skill, editable: skills.find((item) => item.id === id)?.editable ?? false });
      setPath('SKILL.md');
      setDirty(false);
    });
  }
  const file = bundle?.files.find((file) => file.path === path);
  const text = file ? decodeSkillText(file.data) : null;
  const visibleSkills = skills.filter(
    (skill) =>
      (skill.visibility === scope || (scope === 'personal' && skill.visibility === 'builtin')) &&
      `${skill.name} ${skill.description}`.toLocaleLowerCase().includes(search.toLocaleLowerCase()),
  );
  return (
    <section
      className="management-page settings-page"
      aria-labelledby="settings-title"
      hidden={!visible}
      style={visible ? undefined : { display: 'none' }}
    >
      <header className="settings-heading">
        <h1 id="settings-title">설정</h1>
        <Button
          variant="ghost"
          size="sm"
          disabled={busy}
          onClick={() =>
            void discard().then((accepted) => {
              if (accepted) onClose();
            })
          }
        >
          <ArrowLeft />
          작업 공간
        </Button>
      </header>
      <Tabs defaultValue="skills" className="settings-content">
        <div className="settings-tab-bar">
          <TabsList variant="line" aria-label="설정 탭">
            <TabsTrigger value="skills">스킬</TabsTrigger>
            {previewMode && <TabsTrigger value="preview">프리뷰</TabsTrigger>}
          </TabsList>
        </div>
        <TabsContent value="skills" className="settings-skills">
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          {notice && (
            <Alert role="status">
              <AlertDescription>{notice}</AlertDescription>
            </Alert>
          )}
          <div className="skill-workbench" data-editing={!!bundle}>
            <Tabs value={scope} onValueChange={setScope} className="skill-library">
              <div className="skill-library-toolbar">
                <TabsList aria-label="스킬 공개 범위">
                  <TabsTrigger value="personal">개인</TabsTrigger>
                  <TabsTrigger value="workspace">공용</TabsTrigger>
                </TabsList>
                <InputGroup className="skill-search">
                  <InputGroupAddon>
                    <Search />
                  </InputGroupAddon>
                  <InputGroupInput
                    aria-label="스킬 검색"
                    placeholder="스킬 검색"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                  />
                </InputGroup>
                <div className="settings-actions">
                  <Button
                    variant="default"
                    disabled={busy}
                    onClick={() =>
                      void discard().then((accepted) => {
                        if (accepted) {
                          void perform(async () => {
                            await onCreate();
                            setBundle(undefined);
                            setDirty(false);
                          });
                        }
                      })
                    }
                  >
                    <Plus data-icon="inline-start" />새 스킬
                  </Button>
                  <Button asChild variant="outline" disabled={busy}>
                    <label className="skill-folder-picker">
                      <FolderUp size={16} />
                      폴더 가져오기
                      <input
                        aria-label="스킬 폴더 가져오기"
                        type="file"
                        multiple
                        {...{ webkitdirectory: '' }}
                        disabled={busy}
                        onChange={(event) => {
                          const files = Array.from(event.target.files ?? []);
                          event.target.value = '';
                          void discard().then((accepted) => {
                            if (accepted)
                              void perform(async () => {
                                const imported = await readSkillFolder(files);
                                setBundle({ files: imported, editable: true });
                                setPath('SKILL.md');
                                setDirty(true);
                              });
                          });
                        }}
                      />
                    </label>
                  </Button>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="스킬 다시 불러오기"
                  title="다시 불러오기"
                  disabled={busy}
                  onClick={() => void perform(refresh)}
                >
                  <RefreshCw />
                </Button>
              </div>
              {['personal', 'workspace'].map((value) => (
                <TabsContent key={value} value={value} className="mt-0">
                  <div className="skill-list" aria-busy={loading || busy}>
                    {loading ? (
                      <p role="status">스킬을 불러오고 있습니다.</p>
                    ) : !visibleSkills.length ? (
                      <Empty>
                        <EmptyHeader>
                          <EmptyTitle>
                            {search ? '검색 결과가 없습니다' : '등록한 스킬이 없습니다'}
                          </EmptyTitle>
                          <EmptyDescription>
                            {search
                              ? '다른 이름이나 설명으로 검색하십시오.'
                              : '새 스킬을 만들거나 폴더를 가져와 시작하십시오.'}
                          </EmptyDescription>
                        </EmptyHeader>
                      </Empty>
                    ) : (
                      visibleSkills.map((skill) => (
                        <div
                          className="skill-row"
                          data-selected={bundle?.id === skill.id}
                          key={skill.id}
                        >
                          <button
                            className="skill-row-title"
                            disabled={busy}
                            aria-pressed={bundle?.id === skill.id}
                            onClick={() => void open(skill.id)}
                          >
                            <strong className="skill-name">/{skill.name}</strong>
                            <span className="muted">{skill.description}</span>
                          </button>
                          <Badge variant="secondary">
                            {skill.visibility === 'builtin'
                              ? '내장 · 읽기 전용'
                              : skill.editable
                                ? '내가 작성'
                                : '읽기 전용'}
                          </Badge>
                          {skill.editable && (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  disabled={busy}
                                  aria-label={`/${skill.name} 관리`}
                                >
                                  <MoreHorizontal />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                {skill.visibility === 'personal' && (
                                  <DropdownMenuItem
                                    disabled={busy}
                                    onSelect={() =>
                                      void perform(async () => {
                                        if (
                                          !(await confirm(
                                            `/${skill.name}의 모든 파일을 공용으로 복사하겠습니까? 개인 원본은 유지합니다.`,
                                          ))
                                        )
                                          return;
                                        await api.skills.publish.mutate({
                                          id: skill.id,
                                          revision: skill.revision,
                                        });
                                        await refresh();
                                        setNotice('공용 목록에 복사했습니다.');
                                      })
                                    }
                                  >
                                    공용으로 게시
                                  </DropdownMenuItem>
                                )}
                                <DropdownMenuItem
                                  disabled={busy}
                                  onSelect={() =>
                                    void perform(async () => {
                                      if (
                                        !(await confirm(
                                          `/${skill.name}을 목록에서 삭제하겠습니까? 기존 요청의 스킬 사본은 유지합니다.`,
                                        ))
                                      )
                                        return;
                                      await api.skills.delete.mutate({
                                        id: skill.id,
                                        revision: skill.revision,
                                      });
                                      if (bundle?.id === skill.id) {
                                        setBundle(undefined);
                                        setDirty(false);
                                      }
                                      await refresh();
                                      setNotice('스킬을 삭제했습니다.');
                                    })
                                  }
                                >
                                  삭제
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </TabsContent>
              ))}
            </Tabs>
            {bundle && (
              <form
                className="skill-editor"
                aria-labelledby="skill-editor-title"
                onSubmit={(event) => {
                  event.preventDefault();
                  void perform(async () => {
                    const saved = bundle.id
                      ? await api.skills.update.mutate({
                          id: bundle.id,
                          revision: bundle.revision!,
                          files: bundle.files,
                        })
                      : await api.skills.create.mutate({ files: bundle.files });
                    const skill = await api.skills.get.query(saved);
                    setBundle({ ...skill, editable: true });
                    setDirty(false);
                    await refresh();
                    setNotice('스킬을 저장했습니다.');
                  });
                }}
              >
                <div className="skill-editor-heading">
                  <h3 id="skill-editor-title">
                    {bundle.id
                      ? `/${skills.find((skill) => skill.id === bundle.id)?.name ?? '스킬'}`
                      : '개인 스킬 만들기'}
                  </h3>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={busy}
                    onClick={() =>
                      void discard().then((accepted) => {
                        if (accepted) {
                          setBundle(undefined);
                          setDirty(false);
                        }
                      })
                    }
                  >
                    <ArrowLeft />
                    목록으로
                  </Button>
                </div>
                <div className="skill-editor-filebar">
                  <label htmlFor="skill-file">파일 {bundle.files.length}개</label>
                  <Badge variant="secondary">
                    {bundle.editable ? (dirty ? '저장하지 않음' : '저장됨') : '읽기 전용'}
                  </Badge>
                </div>
                <NativeSelect
                  id="skill-file"
                  value={path}
                  onChange={(event) => setPath(event.target.value)}
                >
                  {bundle.files.map((file) => (
                    <NativeSelectOption key={file.path} value={file.path}>
                      {file.path}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
                {text !== null ? (
                  <Textarea
                    aria-label={`${path} 내용`}
                    className="skill-source"
                    value={text}
                    readOnly={!bundle.editable}
                    disabled={busy}
                    onChange={(event) => {
                      const data = encodeSkillText(event.target.value);
                      setBundle({
                        ...bundle,
                        files: bundle.files.map((file) =>
                          file.path === path ? { ...file, data } : file,
                        ),
                      });
                      setDirty(true);
                    }}
                  />
                ) : (
                  <p className="muted">
                    바이너리 파일은 원본 그대로 보관합니다. 폴더 가져오기로 파일을 추가하거나
                    교체하십시오.
                  </p>
                )}

                {bundle.editable && (
                  <div className="skill-editor-actions">
                    <Button asChild variant="outline" disabled={busy}>
                      <label className="skill-folder-picker">
                        보조 파일 추가·교체
                        <input
                          type="file"
                          multiple
                          {...{ webkitdirectory: '' }}
                          aria-label="보조 파일 폴더 추가 또는 교체"
                          disabled={busy}
                          onChange={(event) => {
                            const files = Array.from(event.target.files ?? []);
                            event.target.value = '';
                            void perform(async () => {
                              const imported = await readSkillFolder(files);
                              const merged = new Map(bundle.files.map((file) => [file.path, file]));
                              for (const file of imported) merged.set(file.path, file);
                              setBundle({ ...bundle, files: [...merged.values()] });
                              setDirty(true);
                            });
                          }}
                        />
                      </label>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={busy || path === 'SKILL.md'}
                      onClick={() => {
                        setBundle({
                          ...bundle,
                          files: bundle.files.filter((file) => file.path !== path),
                        });
                        setPath('SKILL.md');
                        setDirty(true);
                      }}
                    >
                      파일 삭제
                    </Button>
                    <Button type="submit" disabled={busy || !dirty}>
                      저장
                    </Button>
                  </div>
                )}
              </form>
            )}
          </div>
        </TabsContent>
        {previewMode && (
          <TabsContent value="preview">
            <PreviewSettings />
          </TabsContent>
        )}
      </Tabs>
      {confirmation}
    </section>
  );
}

'use client';
import { ArrowUp, Globe, LoaderCircle, Paperclip, Plus, Square, Telescope } from 'lucide-react';
import { Fragment, useEffect, useRef, useState } from 'react';
import { skillQuery } from '@/lib/skill-input';
import { Button } from '@/components/ui/button';
import type { useWorkspace } from '@/hooks/use-workspace';
import { isPromptSubmit } from '@/lib/prompt-shortcut';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from '@/components/ui/input-group';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

type ComposerState = Pick<
  ReturnType<typeof useWorkspace>,
  | 'draft'
  | 'setDraft'
  | 'loading'
  | 'busy'
  | 'unavailable'
  | 'running'
  | 'configuration'
  | 'textarea'
  | 'send'
  | 'control'
  | 'skills'
  | 'skillIds'
  | 'skillMentions'
  | 'applySkill'
  | 'skillsError'
  | 'skillsLoading'
  | 'refreshSkills'
>;
export function WorkspaceComposer({
  workspace,
  onOpenFiles,
}: {
  workspace: ComposerState;
  onOpenFiles?: () => void;
}) {
  const { draft, setDraft, loading, busy, unavailable, running, textarea, send, control } =
    workspace;
  const [caret, setCaret] = useState(0);
  const [focused, setFocused] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [active, setActive] = useState(0);
  const highlights = useRef<HTMLDivElement>(null);
  const pendingEdit = useRef<{ text: string; start: number; end: number; type: string } | null>(
    null,
  );
  useEffect(() => {
    const control = textarea.current;
    if (!control) return;
    const beforeInput = (event: InputEvent) => {
      pendingEdit.current = {
        text: control.value,
        start: control.selectionStart,
        end: control.selectionEnd,
        type: event.inputType,
      };
    };
    control.addEventListener('beforeinput', beforeInput);
    return () => control.removeEventListener('beforeinput', beforeInput);
  }, [textarea]);
  useEffect(() => {
    const control = textarea.current;
    const mirror = highlights.current;
    if (!control || !mirror) return;
    const sync = () => {
      mirror.style.width = `${control.clientWidth}px`;
      mirror.scrollTop = control.scrollTop;
      mirror.scrollLeft = control.scrollLeft;
    };
    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(control);
    return () => observer.disconnect();
  }, [textarea, draft]);
  const candidateQuery = skillQuery(draft, caret);
  const query =
    candidateQuery &&
    !workspace.skillMentions.some(
      (mention) => mention.start === candidateQuery.start && caret <= mention.end,
    )
      ? candidateQuery
      : null;
  const matches = workspace.skills.filter(
    (skill) =>
      !workspace.skillIds.includes(skill.id) &&
      `${skill.name} ${skill.description}`
        .toLocaleLowerCase()
        .includes(query?.query.toLocaleLowerCase() ?? ''),
  );
  const expanded = focused && !!query && !dismissed && !busy && !unavailable;
  const activeIndex = Math.min(active, Math.max(0, matches.length - 1));
  function choose(id: string) {
    if (!query || workspace.skillIds.length >= 4) return;
    const skill = workspace.skills.find((skill) => skill.id === id);
    if (!skill || draft.length - (query.end - query.start) + skill.name.length + 2 > 100000) return;
    workspace.applySkill(id, query.start, query.end);
    const position = query.start + skill.name.length + 2;
    setCaret(position);
    setDismissed(true);
    requestAnimationFrame(() => {
      textarea.current?.focus();
      textarea.current?.setSelectionRange(position, position);
    });
  }
  return (
    <div className="composer-area">
      <form className="prompt-form" onSubmit={(e) => void send(e)}>
        <InputGroup>
          <label htmlFor="prompt" className="sr-only">
            에이전트에게 요청
          </label>
          <div className="skill-prompt-editor">
            <div className="skill-prompt-highlights" ref={highlights} aria-hidden="true">
              {workspace.skillMentions.map((mention, index) => (
                <Fragment key={mention.id}>
                  {draft.slice(index ? workspace.skillMentions[index - 1]!.end : 0, mention.start)}
                  <mark>{draft.slice(mention.start, mention.end)}</mark>
                </Fragment>
              ))}
              {draft.slice(workspace.skillMentions.at(-1)?.end ?? 0)}
              {'\n'}
            </div>
            <InputGroupTextarea
              id="prompt"
              ref={textarea}
              disabled={loading || busy || unavailable}
              value={draft}
              onScroll={(event) => {
                if (highlights.current) {
                  highlights.current.scrollTop = event.currentTarget.scrollTop;
                  highlights.current.scrollLeft = event.currentTarget.scrollLeft;
                }
              }}
              aria-describedby="skill-prompt-help"
              onChange={(e) => {
                const edit = pendingEdit.current;
                pendingEdit.current = null;
                let range: { start: number; end: number } | undefined;
                if (
                  edit?.text === draft &&
                  edit.type !== 'insertCompositionText' &&
                  /^(insert|delete)/.test(edit.type)
                ) {
                  range = { start: edit.start, end: edit.end };
                  const removed = draft.length - e.target.value.length;
                  if (edit.start === edit.end && removed > 0) {
                    if (edit.type.endsWith('Backward')) range.start -= removed;
                    else if (edit.type.endsWith('Forward')) range.end += removed;
                  }
                }
                setDraft(e.target.value, range);
                setCaret(e.target.selectionStart);
                setDismissed(false);
                setActive(0);
              }}
              onSelect={(e) => setCaret(e.currentTarget.selectionStart)}
              onFocus={() => {
                setFocused(true);
                void workspace.refreshSkills();
              }}
              onBlur={() => setFocused(false)}
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={expanded}
              aria-controls={expanded ? 'skill-suggestions' : undefined}
              aria-activedescendant={
                expanded && matches[activeIndex]
                  ? `skill-option-${matches[activeIndex].id}`
                  : undefined
              }
              placeholder="Ask the agent..."
              maxLength={100000}
              rows={1}
              className="skill-prompt-textarea min-h-14 max-h-56"
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing) return;
                if (
                  expanded &&
                  ['ArrowDown', 'ArrowUp', 'Escape', 'Enter'].includes(event.key) &&
                  !event.shiftKey
                ) {
                  event.preventDefault();
                  if (event.key === 'Escape') setDismissed(true);
                  else if (event.key === 'ArrowDown')
                    setActive((activeIndex + 1) % Math.max(1, matches.length));
                  else if (event.key === 'ArrowUp')
                    setActive((activeIndex - 1 + matches.length) % Math.max(1, matches.length));
                  else if (matches[activeIndex]) choose(matches[activeIndex].id);
                  return;
                }
                if (
                  isPromptSubmit({
                    key: event.key,
                    shiftKey: event.shiftKey,
                    isComposing: event.nativeEvent.isComposing,
                  })
                ) {
                  event.preventDefault();
                  void send();
                }
              }}
            />
          </div>
          <span id="skill-prompt-help" className="sr-only">
            Enter로 스킬을 선택합니다. 선택한 스킬명을 지우거나 수정하면 적용을 해제합니다. 현재{' '}
            {workspace.skillMentions.map((mention) => mention.name).join(', ') ||
              '선택한 스킬 없음'}
          </span>
          <InputGroupAddon align="block-end" className="pt-1">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <InputGroupButton
                  aria-label="컨텍스트 추가"
                  type="button"
                  size="icon-sm"
                  variant="outline"
                >
                  <Plus />
                </InputGroupButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" side="top" className="w-44">
                <DropdownMenuItem disabled={!onOpenFiles || unavailable} onSelect={onOpenFiles}>
                  <Paperclip /> Add Photos &amp; Files
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem disabled>
                  <Telescope /> Deep Research
                </DropdownMenuItem>
                <DropdownMenuItem disabled>
                  <Globe /> Web Search
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <div className="ml-auto flex gap-2">
              {running && (
                <InputGroupButton
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  aria-label="현재 작업 중지"
                  disabled={busy}
                  onClick={() => void control('stop')}
                >
                  <Square size={13} />
                </InputGroupButton>
              )}
              <InputGroupButton
                type="submit"
                variant="default"
                size="icon-sm"
                disabled={
                  loading || busy || unavailable || (!draft.trim() && !workspace.skillIds.length)
                }
                aria-label={running ? '요청을 대기열에 추가' : '요청 전송'}
              >
                {busy ? <LoaderCircle className="spinning" size={17} /> : <ArrowUp size={18} />}
              </InputGroupButton>
            </div>
          </InputGroupAddon>
        </InputGroup>
        {expanded && (
          <div className="skill-suggestions">
            {workspace.skillsLoading && <p role="status">스킬을 불러오고 있습니다.</p>}
            {workspace.skillsError && <p role="alert">{workspace.skillsError}</p>}
            {workspace.skillIds.length >= 4 && (
              <p role="status">선택한 스킬을 해제한 뒤 추가하십시오.</p>
            )}
            <div id="skill-suggestions" role="listbox" aria-label="사용 가능한 스킬">
              {matches.map((skill, index) => (
                <button
                  key={skill.id}
                  id={`skill-option-${skill.id}`}
                  type="button"
                  role="option"
                  aria-selected={index === activeIndex}
                  disabled={workspace.skillIds.length >= 4}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => choose(skill.id)}
                >
                  <span>/{skill.name}</span>
                  <span className="muted">{skill.description}</span>
                </button>
              ))}
            </div>
            {!matches.length && !workspace.skillsLoading && !workspace.skillsError && (
              <p>일치하는 스킬이 없습니다. 설정의 스킬 탭에서 등록하십시오.</p>
            )}
            {workspace.skillsError && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => void workspace.refreshSkills()}
              >
                다시 불러오기
              </Button>
            )}
          </div>
        )}
      </form>
    </div>
  );
}

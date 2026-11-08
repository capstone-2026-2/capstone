'use client';
import { useRef, useState } from 'react';
import { LoaderCircle, MoreHorizontal, Trash2 } from 'lucide-react';
import type { ApiOutputs } from '@/lib/api';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from '@/components/ui/context-menu';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
} from '@/components/ui/alert-dialog';

export function SessionItem({
  session,
  selected,
  label,
  disabled,
  onSelect,
  onDelete,
}: {
  session: ApiOutputs['sessions']['list'][number];
  selected: boolean;
  label: string;
  disabled: boolean;
  onSelect: () => void;
  onDelete: () => Promise<void>;
}) {
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  const trigger = useRef<HTMLButtonElement>(null);
  function confirmDelete() {
    setError('');
    setConfirming(true);
  }
  async function remove() {
    if (deleting) return;
    setDeleting(true);
    setError('');
    try {
      await onDelete();
      setConfirming(false);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : '삭제하지 못했습니다. 다시 시도하십시오.',
      );
    } finally {
      setDeleting(false);
    }
  }
  return (
    <>
      <ContextMenu>
        <ContextMenuTrigger asChild disabled={disabled}>
          <div className="session-row">
            <button
              className={`session-item ${selected ? 'selected' : ''}`}
              onClick={onSelect}
              disabled={disabled}
              title={label}
              aria-current={selected ? 'page' : undefined}
            >
              <span className={`status-dot ${session.status}`} />
              <span className="session-title">
                <strong>{session.title}</strong>
              </span>
            </button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  ref={trigger}
                  variant="ghost"
                  size="icon-sm"
                  className="session-actions"
                  disabled={disabled}
                  aria-label={`${session.title} 메뉴`}
                >
                  <MoreHorizontal size={17} />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                <DropdownMenuItem variant="destructive" onSelect={confirmDelete}>
                  <Trash2 />
                  채팅 삭제
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem variant="destructive" disabled={disabled} onSelect={confirmDelete}>
            <Trash2 />
            채팅 삭제
          </ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>
      <AlertDialog
        open={confirming}
        onOpenChange={(open) => {
          if (!deleting) setConfirming(open);
        }}
      >
        <AlertDialogContent
          onEscapeKeyDown={(event) => {
            if (deleting) event.preventDefault();
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            trigger.current?.focus();
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>채팅을 삭제하시겠습니까?</AlertDialogTitle>
            <p className="font-medium break-words">{session.title}</p>
            <AlertDialogDescription>
              대화 기록과 샌드박스의 모든 파일을 영구 삭제합니다. 실행 중인 작업도 중지합니다. 삭제
              후에는 복구할 수 없습니다.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {error && (
            <p role="alert" className="form-error">
              {error}
            </p>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>취소</AlertDialogCancel>
            <Button variant="destructive" disabled={deleting} onClick={() => void remove()}>
              {deleting ? <LoaderCircle className="spinning" /> : <Trash2 />}
              {deleting ? '샌드박스 정리 중…' : '영구 삭제'}
            </Button>
          </AlertDialogFooter>
          {deleting && <p role="status">샌드박스 정리가 끝날 때까지 기다려 주십시오.</p>}
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

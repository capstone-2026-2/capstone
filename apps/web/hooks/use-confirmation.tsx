'use client';

import { useEffect, useRef, useState } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

export function useConfirmation() {
  const [description, setDescription] = useState<string>();
  const resolver = useRef<((confirmed: boolean) => void) | undefined>(undefined);
  useEffect(
    () => () => {
      resolver.current?.(false);
    },
    [],
  );
  function settle(confirmed: boolean) {
    resolver.current?.(confirmed);
    resolver.current = undefined;
    setDescription(undefined);
  }
  function confirm(text: string): Promise<boolean> {
    if (resolver.current) return Promise.resolve(false);
    return new Promise((resolve) => {
      resolver.current = resolve;
      setDescription(text);
    });
  }
  const confirmation = (
    <AlertDialog
      open={description !== undefined}
      onOpenChange={(open) => {
        if (!open) settle(false);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>변경 내용을 확인하세요</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>취소</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={() => settle(true)}>
            확인하고 진행
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
  return { confirm, confirmation };
}

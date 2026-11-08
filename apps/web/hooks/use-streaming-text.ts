'use client';

import { useEffect, useRef, useState } from 'react';
import { revealText } from '@/lib/streaming-text';

export function useStreamingText(text: string, streaming: boolean) {
  const [visible, setVisible] = useState(streaming ? '' : text);
  const target = useRef(text);
  useEffect(() => {
    target.current = text;
  }, [text]);
  useEffect(() => {
    if (!streaming) return;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let previous = 0;
    const update = (now: number) => {
      if (!previous) previous = now;
      const elapsed = now - previous;
      if (elapsed >= 12) {
        previous = now;
        setVisible((current) =>
          preference.matches
            ? target.current
            : revealText(
                current,
                target.current,
                Math.max(
                  Math.floor(elapsed / 12),
                  Math.ceil((target.current.length - current.length) / 20),
                ),
              ),
        );
      }
      frame = window.requestAnimationFrame(update);
    };
    frame = window.requestAnimationFrame(update);
    return () => window.cancelAnimationFrame(frame);
  }, [streaming]);
  return streaming ? visible : text;
}

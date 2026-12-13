'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Copy, Play, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { loadPreview } from '@/lib/preview';
import { tourSteps, type TourContext } from '@/lib/demo-tour';

type Phase = 'ready' | 'running' | 'done' | 'error';
const gap = 12;
const panelWidth = 248;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
async function waitFor<T>(find: () => T | null | undefined, timeout: number) {
  const end = Date.now() + timeout;
  for (;;) {
    const found = find();
    if (found) return found;
    if (Date.now() > end) return null;
    await sleep(100);
  }
}
/** Places the panel beside the ring: right, then left, then below, inside the viewport. */
function place(rect: DOMRect | null, height: number) {
  const [width, viewHeight] = [window.innerWidth, window.innerHeight];
  if (!rect) return { left: width - panelWidth - 16, top: viewHeight - height - 72 };
  const clampTop = (top: number) => Math.min(Math.max(top, 8), viewHeight - height - 64);
  const clampLeft = (left: number) => Math.min(Math.max(left, 8), width - panelWidth - 8);
  if (rect.right + gap + panelWidth <= width - 8)
    return { left: rect.right + gap, top: clampTop(rect.top) };
  if (rect.left - gap - panelWidth >= 8)
    return { left: rect.left - gap - panelWidth, top: clampTop(rect.top) };
  const below = rect.bottom + gap;
  return {
    left: clampLeft(rect.left),
    top: below + height <= viewHeight - 8 ? below : clampTop(rect.top - gap - height),
  };
}

/** Preview-only guided demo that highlights each target and then runs the step. */
export function DemoTour() {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>('ready');
  const [action, setAction] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState('');
  const [target, setTarget] = useState<Element | null>(null);
  const finder = useRef<(() => Element | null | undefined) | undefined>(undefined);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [position, setPosition] = useState({ left: 0, top: 0 });
  const panel = useRef<HTMLDivElement>(null);
  const context = useRef<TourContext>({ admin: { email: '', password: '' }, token: '' });
  const step = tourSteps[index]!;
  const total = tourSteps.length;
  const finished = phase === 'done' ? index + 1 : index;

  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
    void loadPreview().then(({ previewAdmin }) => {
      context.current.admin = { ...previewAdmin };
    });
  }, []);
  useEffect(() => {
    if (!open) return;
    let frame = 0;
    const track = () => {
      let element = target;
      if (element && !element.isConnected) {
        element = finder.current?.() ?? null;
        if (element) setTarget(element);
      }
      const next = element?.isConnected ? element.getBoundingClientRect() : null;
      setRect((previous) =>
        previous?.x === next?.x &&
        previous?.y === next?.y &&
        previous?.width === next?.width &&
        previous?.height === next?.height
          ? previous
          : next,
      );
      const spot = place(next?.width ? next : null, panel.current?.offsetHeight ?? 220);
      setPosition((previous) =>
        previous.left === spot.left && previous.top === spot.top ? previous : spot,
      );
      frame = requestAnimationFrame(track);
    };
    frame = requestAnimationFrame(track);
    return () => cancelAnimationFrame(frame);
  }, [open, target]);

  async function run(at: number) {
    const current = tourSteps[at]!;
    setIndex(at);
    setPhase('running');
    setError('');
    try {
      for (const item of current.actions) {
        setAction(item.label);
        let element: Element | null = null;
        if (item.target) {
          element = (await waitFor(item.target, item.timeout ?? 8000)) ?? null;
          if (!element) throw new Error(`화면에서 '${item.label}'을(를) 찾지 못했습니다.`);
          finder.current = item.target;
          setTarget(element);
          await sleep(item.run ? 700 : 300);
        }
        if (item.run) {
          await item.run(element, context.current);
          await sleep(350);
        }
      }
      setPhase('done');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '단계를 실행하지 못했습니다.');
      setPhase('error');
    } finally {
      setAction('');
    }
  }
  function copy(text: string) {
    void navigator.clipboard.writeText(text).then(() => {
      setCopied(text);
      setTimeout(() => setCopied(''), 1200);
    });
  }

  if (!mounted) return null;
  if (!open)
    return createPortal(
      <Button className="tour-launcher" data-tour-root onClick={() => setOpen(true)}>
        <Play size={15} />
        시연 안내
      </Button>,
      document.body,
    );
  const last = index === total - 1;
  const primary =
    phase === 'running'
      ? { label: '실행 중…', onClick: () => undefined }
      : phase === 'error'
        ? { label: '다시 시도', onClick: () => void run(index) }
        : phase === 'done'
          ? last
            ? { label: '처음부터', onClick: () => window.location.reload() }
            : { label: '다음', onClick: () => void run(index + 1) }
          : { label: index === 0 ? '시작' : '실행', onClick: () => void run(index) };
  return createPortal(
    <div data-tour-root>
      {rect && rect.width > 0 && (
        <div
          className="tour-ring"
          aria-hidden
          style={{
            left: rect.left - 6,
            top: rect.top - 6,
            width: rect.width + 12,
            height: rect.height + 12,
          }}
        />
      )}
      <section
        ref={panel}
        className="tour-panel"
        role="dialog"
        aria-label="시연 안내"
        style={{ left: position.left, top: position.top, width: panelWidth }}
      >
        <header>
          <span>
            {index + 1} / {total}
            <small>{total - finished ? `${total - finished}단계 남음` : '완료'}</small>
          </span>
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label="시연 안내 닫기"
            onClick={() => {
              setOpen(false);
              setTarget(null);
            }}
          >
            <X />
          </Button>
        </header>
        <div
          className="tour-progress"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={finished}
        >
          <span style={{ width: `${(finished / total) * 100}%` }} />
        </div>
        <div className="tour-main">
          <div>
            <h2>
              {phase === 'done' && <Check size={16} aria-label="완료" />}
              {step.title}
            </h2>
            {(phase === 'running' || phase === 'error') && (
              <p className="tour-status" data-error={phase === 'error'} aria-live="polite">
                {phase === 'running' ? action : error}
              </p>
            )}
          </div>
          <footer>
            {phase === 'error' && !last && (
              <Button variant="ghost" size="sm" onClick={() => void run(index + 1)}>
                건너뛰기
              </Button>
            )}
            <Button size="sm" disabled={phase === 'running'} onClick={primary.onClick}>
              {primary.label}
            </Button>
          </footer>
        </div>
        {step.copy?.(context.current).map((item) => (
          <button
            key={item.label}
            type="button"
            className="tour-copy"
            onClick={() => copy(item.text)}
          >
            <small>{item.label}</small>
            <code>{item.text}</code>
            {copied === item.text ? <Check size={14} /> : <Copy size={14} />}
          </button>
        ))}
      </section>
    </div>,
    document.body,
  );
}

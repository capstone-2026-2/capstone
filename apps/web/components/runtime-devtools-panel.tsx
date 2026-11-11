'use client';

import { TanStackDevtools } from '@tanstack/react-devtools';
import { Fragment, useEffect, useState } from 'react';
import { api, previewMode, type ApiOutputs } from '@/lib/api';

// eslint-disable-next-line no-control-regex
const ansi = /\x1b\[[0-?]*[ -/]*[@-~]|\r/g;

function ContainerPanel() {
  const [state, setState] = useState<ApiOutputs['diagnostics']['containers']>();
  const [error, setError] = useState('');
  const [probing, setProbing] = useState(false);
  const [result, setResult] = useState('');
  useEffect(() => {
    let disposed = false;
    let timer: ReturnType<typeof setTimeout>;
    const refresh = async () => {
      try {
        const next = await api.diagnostics.containers.query();
        if (!disposed) {
          setState(next);
          setError('');
        }
      } catch (error) {
        if (!disposed) setError(error instanceof Error ? error.message : '상태 조회 실패');
      } finally {
        if (!disposed) timer = setTimeout(() => void refresh(), 1000);
      }
    };
    void refresh();
    return () => {
      disposed = true;
      clearTimeout(timer);
    };
  }, []);
  const probe = async () => {
    setProbing(true);
    setResult('빈 컨테이너를 부팅하고 printf 명령을 실행합니다. 첫 부팅에는 시간이 걸립니다.');
    try {
      const result = await api.diagnostics.probe.mutate();
      setResult(`${result.isError ? '실패' : '완료'}: ${result.output}`);
    } catch (error) {
      setResult(error instanceof Error ? error.message : '실행 점검 실패');
    } finally {
      setProbing(false);
    }
  };
  return (
    <section
      className="h-full overflow-auto bg-background p-4 text-sm text-foreground"
      aria-label="컨테이너 상태"
    >
      <div className="mb-3 flex items-center justify-between gap-4">
        <h2 className="font-medium">
          Workspace ·{' '}
          {state?.runtime === 'almostnode'
            ? 'almostnode iframe'
            : state?.runtime === 'wasm'
              ? '브라우저 WASM'
              : 'OpenShell'}
        </h2>
        {previewMode && (
          <button
            type="button"
            className="rounded border px-3 py-1 disabled:opacity-50"
            disabled={probing}
            onClick={() => void probe()}
          >
            {probing ? '실행 점검 중…' : '실행 점검'}
          </button>
        )}
      </div>
      <p className="mb-3 text-muted-foreground">
        {previewMode
          ? '현재 탭의 컨테이너와 최근 종료 기록입니다. 1초마다 갱신합니다. Docker 컨테이너는 포함하지 않습니다.'
          : '현재 사용자의 작업에 연결된 OpenShell 샌드박스입니다.'}
      </p>
      {error && <p role="alert">{error}</p>}
      {result && (
        <pre className="mb-3 whitespace-pre-wrap" role="status">
          {result}
        </pre>
      )}
      {!state && !error && <p>상태 조회 중…</p>}
      {state?.containers.length === 0 && (
        <p>생성된 컨테이너가 없습니다. 첫 도구 호출 시 생성합니다.</p>
      )}
      {!!state?.containers.length && (
        <table className="w-full border-collapse text-left">
          <thead>
            <tr>
              {['컨테이너 / 작업', '상태', '도구', '갱신 / 오류'].map((label) => (
                <th className="border-b p-2 font-medium" key={label}>
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {state.containers.map((row) => (
              <Fragment key={row.id}>
                <tr>
                  <td className="max-w-64 break-all border-b p-2">
                    <code>{row.id}</code>
                    <div className="text-muted-foreground">{row.sessionId}</div>
                  </td>
                  <td className="border-b p-2">{row.phase}</td>
                  <td className="border-b p-2">{row.tool ?? '—'}</td>
                  <td className="max-w-96 border-b p-2">
                    <time>{new Date(row.updatedAt).toLocaleTimeString('ko-KR')}</time>
                    {row.error && <p role="alert">{row.error}</p>}
                  </td>
                </tr>
                <tr>
                  <td className="border-b p-2" colSpan={4}>
                    <details
                      open={
                        row.phase === 'loading' || row.phase === 'booting' || row.phase === 'error'
                      }
                    >
                      <summary>콘솔 로그 · 최근 4096자</summary>
                      <pre
                        className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap rounded border bg-muted p-2 font-mono text-xs"
                        aria-live="polite"
                      >
                        {row.bootOutput.replace(ansi, '') || '아직 출력이 없습니다.'}
                      </pre>
                    </details>
                  </td>
                </tr>
              </Fragment>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

export default function RuntimeDevtoolsPanel() {
  return (
    <TanStackDevtools
      plugins={[{ id: 'workspace-containers', name: '컨테이너', render: <ContainerPanel /> }]}
    />
  );
}

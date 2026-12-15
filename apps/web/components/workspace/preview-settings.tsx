'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useConfirmation } from '@/hooks/use-confirmation';
import { loadPreviewSettings } from '@/lib/preview';
import type { ModelSettings } from '@workspace/preview/settings';

export function PreviewSettings() {
  const [settings, setSettings] = useState<ModelSettings>();
  const [origins, setOrigins] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const { confirm, confirmation } = useConfirmation();
  useEffect(() => {
    let active = true;
    void loadPreviewSettings()
      .then(({ loadSettings }) => loadSettings())
      .then((value) => {
        if (active) {
          setSettings(value);
          setOrigins(value.allowedOrigins.join('\n'));
        }
      })
      .catch(() => {
        if (active) setError('프리뷰 설정을 불러오지 못했습니다. 다시 불러오십시오.');
      });
    return () => {
      active = false;
    };
  }, []);
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!settings || busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const { saveSettings } = await loadPreviewSettings();
      await saveSettings({
        ...settings,
        provider: settings.provider ?? 'server',
        allowedOrigins: origins
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean),
      });
      window.dispatchEvent(new CustomEvent('workspace-preview-settings-changed'));
      setNotice('프리뷰 설정을 저장했습니다. 새 요청부터 적용합니다.');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '설정을 저장하지 못했습니다.');
    } finally {
      setBusy(false);
    }
  }
  async function download(kind: 'model' | 'runtime') {
    setError('');
    const { loadLocalModel, downloadRuntime } = await loadPreviewSettings();
    await (
      kind === 'model' ? loadLocalModel(settings?.localModel ?? 'qwen3.5-2b') : downloadRuntime()
    ).catch(() => undefined);
  }
  async function reset() {
    if (
      busy ||
      !(await confirm(
        '현재 탭의 실행을 중단하고 메모리의 대화·파일·프로젝트·스킬·모델 설정·API 키와 WASM 캐시를 삭제합니다. 초기화하겠습니까?',
      ))
    )
      return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const { resetPreview } = await loadPreviewSettings();
      await resetPreview();
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : '초기화에 실패했습니다. 다시 시도하십시오.',
      );
      setBusy(false);
    }
  }
  return (
    <div className="preview-settings">
      <section aria-labelledby="preview-model-title">
        <h2 id="preview-model-title">프리뷰 모델</h2>
        <p>
          로컬 모델은 브라우저의 WebGPU로 Qwen3.5 2B 또는 Gemma 4 E2B를 실행합니다. 페이지를 열
          때마다 모델을 다시 내려받습니다. 모델 서버는 OpenAI 호환 Chat Completions 서버를 직접
          호출합니다. 서버에서 이 사이트의 CORS 요청을 허용해야 합니다.
        </p>
        <p>
          대화·파일·설정·API 키는 현재 탭의 메모리에만 보관하며 새로고침하면 사라집니다. API 키는
          컨테이너에 전달하지 않습니다.
        </p>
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
        {!settings ? (
          <p role="status">{error ? '설정을 다시 불러오십시오.' : '설정을 불러오는 중입니다.'}</p>
        ) : (
          <form onSubmit={save}>
            <label className="field-label">
              모델 실행 위치
              <NativeSelect
                value={settings.provider ?? 'server'}
                disabled={busy}
                onChange={(event) =>
                  setSettings({
                    ...settings,
                    provider:
                      event.target.value === 'terminal'
                        ? 'terminal'
                        : event.target.value === 'demo'
                          ? 'demo'
                          : event.target.value === 'local'
                            ? 'local'
                            : 'server',
                  })
                }
              >
                <NativeSelectOption value="local">로컬 모델 (WebGPU)</NativeSelectOption>
                <NativeSelectOption value="server">모델 서버</NativeSelectOption>
                <NativeSelectOption value="terminal">터미널 (모델 없이 테스트)</NativeSelectOption>
                <NativeSelectOption value="demo">예시 모델 (시연용)</NativeSelectOption>
              </NativeSelect>
            </label>
            {settings.provider === 'local' && (
              <label className="field-label">
                로컬 모델
                <NativeSelect
                  value={settings.localModel ?? 'qwen3.5-2b'}
                  disabled={busy}
                  onChange={(event) =>
                    setSettings({
                      ...settings,
                      localModel: event.target.value === 'gemma4-e2b' ? 'gemma4-e2b' : 'qwen3.5-2b',
                    })
                  }
                >
                  <NativeSelectOption value="qwen3.5-2b">Qwen3.5 2B · 약 1.3 GB</NativeSelectOption>
                  <NativeSelectOption value="gemma4-e2b">
                    Gemma 4 E2B · 약 3.0 GB
                  </NativeSelectOption>
                </NativeSelect>
              </label>
            )}
            {settings.provider === 'terminal' && (
              <p>
                입력한 명령을 bash 도구로 실행하고 출력을 그대로 응답합니다. 모델 다운로드와 모델
                서버 호출이 없습니다.
              </p>
            )}
            {settings.provider === 'demo' && (
              <p>
                월별 매출 차트 요청과 원본 파일 삭제 요청만 처리합니다. 실제 도구를 실행해 CSV를
                읽고 차트를 저장합니다. 모델 다운로드와 모델 서버 호출이 없습니다.
              </p>
            )}
            {(settings.provider ?? 'server') === 'server' && (
              <>
                <label className="field-label">
                  모델 서버 기본 주소
                  <Input
                    type="url"
                    required
                    maxLength={2048}
                    placeholder="https://your-provider.example/v1"
                    value={settings.baseUrl}
                    disabled={busy}
                    onChange={(event) => setSettings({ ...settings, baseUrl: event.target.value })}
                  />
                </label>
                <label className="field-label">
                  모델 ID
                  <Input
                    required
                    maxLength={200}
                    value={settings.model}
                    disabled={busy}
                    onChange={(event) => setSettings({ ...settings, model: event.target.value })}
                  />
                </label>
                <label className="field-label">
                  API 키
                  <Input
                    type="password"
                    autoComplete="off"
                    maxLength={10000}
                    value={settings.apiKey}
                    disabled={busy}
                    onChange={(event) => setSettings({ ...settings, apiKey: event.target.value })}
                  />
                </label>
              </>
            )}
            <label className="field-label">
              샌드박스 실행 방식
              <NativeSelect
                value={settings.sandbox ?? 'almostnode'}
                disabled={busy}
                onChange={(event) =>
                  setSettings({
                    ...settings,
                    sandbox: event.target.value === 'wasm' ? 'wasm' : 'almostnode',
                  })
                }
              >
                <NativeSelectOption value="almostnode">
                  almostnode · 교차 출처 iframe (기본값)
                </NativeSelectOption>
                <NativeSelectOption value="wasm">
                  Linux WASM (Python·네이티브 도구)
                </NativeSelectOption>
              </NativeSelect>
            </label>
            <p>
              almostnode는 별도 출처로 격리된 iframe에서 JavaScript와 가상 셸을 실행합니다. 지원하지
              않는 명령은 오류를 반환하며 WASM으로 자동 전환하지 않습니다.
            </p>
            <label className="field-label">
              컨테이너에서 허용할 출처
              <Textarea
                rows={4}
                placeholder="https://example.org"
                value={origins}
                disabled={busy}
                onChange={(event) => setOrigins(event.target.value)}
              />
            </label>
            <p>
              한 줄에 HTTP/HTTPS 출처 하나를 입력하십시오. 비워 두면 외부 접속을 차단합니다. 경로는
              지정하지 않습니다. 허용한 출처도 CORS 제한을 받습니다. 리디렉션은 차단합니다.
            </p>
            <Button type="submit" disabled={busy}>
              {busy ? '처리 중' : '설정 저장'}
            </Button>
          </form>
        )}
      </section>
      <section aria-labelledby="preview-download-title">
        <h2 id="preview-download-title">미리 다운로드</h2>
        <p>
          첫 요청 전에 로컬 모델과 컨테이너 WASM을 내려받습니다. 진행 상황은 화면 아래에 표시합니다.
        </p>
        <Button variant="outline" onClick={() => void download('model')}>
          로컬 모델 다운로드
        </Button>
        <Button variant="outline" onClick={() => void download('runtime')}>
          컨테이너 WASM 다운로드
        </Button>
      </section>
      <section aria-labelledby="preview-reset-title">
        <h2 id="preview-reset-title">프리뷰 초기화</h2>
        <p>
          현재 탭의 실행과 메모리 데이터를 삭제합니다. WASM 캐시도 삭제합니다. 다음 WASM 실행은
          이미지를 다시 다운로드합니다.
        </p>
        <Button variant="destructive" disabled={busy} onClick={() => void reset()}>
          프리뷰 전체 초기화
        </Button>
      </section>
      {confirmation}
    </div>
  );
}

# KVM 없는 Windows용 팀 기능 검증 패치

팀 인계용 ZIP에는 이 패치가 이미 통합되어 있습니다. 새 폴더에 압축을 풀고 Node.js 24 이상 및 pnpm 10.30.3으로 `pnpm.cmd install --frozen-lockfile`을 실행합니다. Docker Desktop을 시작하고 기존 Next.js 프리뷰를 Ctrl+C로 중지한 후 `start-team-test.cmd`를 실행합니다. 새 API 창과 웹 창을 유지합니다. 브라우저 주소는 http://127.0.0.1:3100 입니다. 최초 실행 시 `scripts/init-team-test-env.mjs`가 `.env.team-test.local`을 새로 생성합니다. 시험 계정은 이 파일의 TEST_ADMIN_EMAIL과 TEST_ADMIN_PASSWORD입니다. 기존 파일은 덮어쓰지 않습니다. 기존 테스트 Docker 볼륨을 재사용하려면 원래 로컬 설정 파일을 보존해야 합니다. 신규 설정과 기존 볼륨의 비밀번호가 다르면 연결에 실패할 수 있습니다. 운영 볼륨이나 기존 자료를 삭제하지 마십시오. 실제 개인정보나 업무자료를 업로드하지 마십시오.

다른 PowerShell에서 프로젝트 폴더로 이동한 뒤 `test-team-local.cmd`를 실행하면 기존 인증/권한/공유/감사 통합 시험을 실행하고 AI 작업 요청이 503으로 거절되는지도 확인합니다. `integration-results.json`이 기록됩니다. 실패한 항목은 수정 및 재시험이 필요합니다. `pnpm.cmd typecheck`로 추가 TypeScript 파일도 확인할 수 있습니다.

이 패치는 실제 Fastify 라우트, PostgreSQL, S3 호환 저장소, 기존 웹 UI 및 접근 권한 코드를 사용합니다. 별도 테스트용 RuntimeManager, Repository, OpenShell 서브클래스에서 AI 실행 및 도구 호출을 차단하고 VM을 만든 적 없는 작업의 메타데이터만 삭제합니다. microVM, Landlock, 네트워크 허용목록, LLM, 실행 복구, 실제 성능은 검증하지 않습니다. 운영 배포에 이 시작 스크립트를 사용하지 마십시오. 모든 포트는 루프백에만 연결되며 DB/S3 볼륨과 비밀번호가 운영 구성과 분리됩니다. 최초 패치 작성 환경에서는 TS 구문 및 YAML 파싱만 확인했으나, 이후 사용자 Windows PC에서 로컬 통합 시험 11/11과 AI 작업 차단 검사 통과, 관리자 및 공유 화면 작동이 확인되었습니다. 이번 인계본의 자동 자격증명 생성 변경을 포함한 전체 실행은 재검증해야 합니다.

종료: 웹 및 API 창에서 각각 Ctrl+C, 다음 명령으로 테스트 컨테이너만 종료합니다(시험 데이터는 보존):

`docker compose --env-file .env.team-test.local -f compose.team-test.yaml down`

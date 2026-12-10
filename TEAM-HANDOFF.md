# AI Agent Workspace — 팀 인계 안내 (2026-12-10)

## 구성

기존 `capstone-main` 확장본과 Windows 로컬 검증 패치를 하나로 통합했습니다. `scripts/sandbox-check.ts`에 실제 Windows 타입 검사에서 필요한 `as const` 수정도 반영했습니다. 운영용 엔트리포인트와 microVM 구조는 그대로 유지합니다. 기존 `.env`, 테스트 DB, 실제 API 키, node_modules, 빌드 캐시, 사용자 PC의 원본 결과 JSON은 포함하지 않습니다. 로컬 시험용 자격증명은 신규 설치마다 자동 생성합니다.

## 추가 기능

관리자 초대 기반 계정 등록, 로그인/로그아웃, 다중 사용자 및 사용자별 데이터 분리, 프로젝트/자료 읽기 전용 공유, 공유 권한 해제, 계정 활성화/비활성화, 관리자 운영 지표 및 감사 로그, 검증 및 평가 스크립트. 공유 멤버의 작업은 개인별로 분리되고, 이미 복사한 자료는 공유 해제 시 회수되지 않습니다. 관련 멤버 작업을 삭제하거나 이동해야 공유 해제가 가능합니다. 비밀번호 복구/MFA/비활성 계정의 실행 중 작업 자동 취소는 미구현입니다.

## 확인된 실행 결과 (사용자 제공 콘솔 및 화면 기록)

- Windows 10 Pro, Node.js 24.21.0, npm 11.19.0, pnpm 10.30.3: 전체 897개 패키지 설치 완료.
- 최초 확장본에서 sandbox-check.ts 수정 후 루트 및 7개 워크스페이스 타입 검사 통과.
- Vitest 인증 단위 테스트 4/4 통과. Next.js 16.4.5 Turbopack 프로덕션 빌드 성공.
- Turbopack 브라우저 프리뷰 화면 표시 성공. Webpack 프리뷰는 WASM 및 PostCSS 오류가 발생하므로 사용하지 않음.
- 로컬 검증 패치 적용 후 PostgreSQL/S3/API 연동, 관리자 로그인 및 통합 테스트 11/11 통과. AI 요청의 큐 삽입 전 차단 시험도 통과.
- 관리자 화면에서 초대, 계정 상태, 감사 기록 및 운영 지표 표시 확인. 일반 사용자 계정에서 공유 프로젝트 표시, 관리자 메뉴 미표시 및 읽기 전용 공유 화면 확인.

통합 시험에서 통과한 항목: 미인증 REST/tRPC 거부, 외부 Origin 변이 거부, 관리자 로그인, 일회용 초대 및 멤버 가입, 일반 멤버의 관리자 기능 접근 제한, 세션/프로젝트 격리, 비공유 파일 접근 제한, 읽기 전용 공유, 공유 해제 조건과 해제 후 읽기 제한, 관리자 전용 감사 기록/지표, 로그아웃 및 계정 비활성화.

위 결과는 사용자 PC에서 확인한 이전 실행의 기록이며, 이번 ZIP에서 다시 수행한 결과가 아닙니다. 특히 로컬 패치 적용 이후 전체 타입 검사 및 빌드는 다시 실행해야 합니다. 원본 `integration-results.json`은 사용자 PC에서 별도 보관 중이며 이 ZIP에는 가짜 결과 파일을 생성하지 않았습니다.

## 팀원 실행 방법: Windows 로컬 시험 (KVM 불필요)

압축 해제 후 `capstone-main` 폴더에서 PowerShell을 열고 Docker Desktop을 실행합니다.

```powershell
npm.cmd install -g pnpm@10.30.3
pnpm.cmd install --frozen-lockfile
pnpm.cmd typecheck
pnpm.cmd test
pnpm.cmd build
.\start-team-test.cmd
```

브라우저 `http://127.0.0.1:3100`에 접속합니다. 첫 실행 후 생성된 `.env.team-test.local`에서 TEST_ADMIN_EMAIL 및 TEST_ADMIN_PASSWORD를 확인합니다. 별도 PowerShell에서 같은 폴더로 이동하여 아래 명령을 실행합니다.

```powershell
.\test-team-local.cmd
```

시험용 서버에만 사용하십시오. 기존 테스트 볼륨을 재사용하려면 해당 볼륨의 기존 로컬 설정이 필요합니다. 운영 데이터/볼륨을 삭제하지 마십시오. 종료 방법은 LOCAL-TEAM-TEST.md 참조.

## 팀원 실행 방법: 실제 Linux/KVM 서버

README.md 및 docs/VALIDATION.md 참조. 기존 서버는 DB/S3/API 상태와 OpenShell 볼륨을 먼저 백업한 후 업그레이드하십시오. 실제 `.env`의 운영 자격증명과 조직 LLM 설정은 팀원 환경에서 별도로 지정합니다. 로컬 검증 스크립트 및 로컬 시험 자격증명을 운영에 사용하지 마십시오.

## 남은 필수 검증

- 실제 KVM microVM 및 자체 LLM 연결과 도구 실행
- 원본 보호, Landlock, 네트워크 정책, 키 분리, 프롬프트 주입 시나리오
- 장애 복구, 도구 중복 실행 방지, DB/S3 정합성
- 모델별 업무 성공률 및 성능, SUS 참가자 평가
- 실제 운영 배포 및 최종 시연

로컬 검증 모드의 AI 작업은 의도적으로 차단되므로 위 항목은 로컬 통합 시험 통과로 대체할 수 없습니다.

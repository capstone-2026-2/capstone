# AI Agent Workspace

자연어 요청을 실행하고 결과 파일을 보관하는 팀용 AI 작업 공간입니다.
Next.js 웹과 Fastify API는 tRPC로 연결하고, 에이전트는 OpenShell microVM 샌드박스에서 실행합니다.

## 요구 사항

- Node.js 24, pnpm 10.30.3
- Docker Engine, Docker Compose, KVM(`/dev/kvm`)이 있는 Linux 호스트

## 시작

1. `.env.example`을 `.env`로 복사하고 비밀번호와 `LLM_*` 값을 입력합니다.
   첫 관리자 계정은 `BOOTSTRAP_ADMIN_EMAIL`과 `BOOTSTRAP_ADMIN_PASSWORD`(12~128자)로 만듭니다.
2. 실행합니다.

```sh
docker compose up --build -d
```

접속 주소는 `http://localhost:3000`입니다.

## 개발

```sh
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
```

## 검증

운영 서버가 아닌 시험용 서버에서 실행합니다. 결과는 표준 출력에 JSON으로 나옵니다.
아래 명령은 `TEST_URL`(예: `http://localhost:3000`), `TEST_ADMIN_EMAIL`, `TEST_ADMIN_PASSWORD`를 사용합니다.

| 명령                                                                         | 측정                                                                                                                                                |
| ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm vitest run tests/team.e2e.test.ts`                                     | 인증, 초대, 권한, 프로젝트 공유                                                                                                                     |
| `pnpm evaluate`                                                              | 과제 성공률. 모델마다 `LLM_MODEL_ID`를 바꾸고 API를 다시 시작한 뒤 실행합니다. `EVAL_REPEAT`, `EVAL_TIMEOUT_MS`로 반복 횟수와 제한 시간을 정합니다. |
| `pnpm check:recovery start` → API 강제 종료와 재시작 → `inspect` → `cleanup` | 장애 복구. 도구가 실행 중일 때 `docker compose kill -s SIGKILL api`를 실행합니다.                                                                   |
| `pnpm sus responses.csv`                                                     | 사용성 SUS 점수. 머리글은 `participant,q1,...,q10`입니다.                                                                                           |

공격 차단율은 api 컨테이너 안에서 측정합니다. 이 명령은 `TEST_*` 값을 쓰지 않습니다.

```sh
docker compose exec api pnpm check:sandbox
```

`blockedRate`는 차단한 공격 수를 결과가 확정된 공격 수로 나눈 값입니다. 대조군 검사(`controls`)는 분모에 넣지 않습니다.

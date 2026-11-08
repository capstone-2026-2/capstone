# AI Agent Workspace

자연어 요청을 실행하고 결과 파일을 보관하는 개인용 AI 작업 공간입니다.
Next.js 웹과 Fastify API는 tRPC로 연결하고, 에이전트는 OpenShell microVM 샌드박스에서 실행합니다.

## 요구 사항

- Node.js 24, pnpm 10.30.3
- Docker Engine, Docker Compose, KVM(`/dev/kvm`)이 있는 Linux 호스트

## 시작

1. `.env.example`을 `.env`로 복사하고 비밀번호와 `LLM_*` 값을 입력합니다.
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

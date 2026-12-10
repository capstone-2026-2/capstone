# AI Agent Workspace

자체 배포 LLM을 비개발자가 브라우저에서 사용하는 조직용 작업 공간입니다. 기존 Next.js / Fastify / tRPC / PostgreSQL / VersityGW / OpenShell microVM 구조를 유지하고 계정, 팀 프로젝트 공유, 관리자, 감사 기록 및 검증 도구를 추가했습니다.

**팀 인계용 통합본입니다. Windows에서 확장본의 타입 검사, 단위 테스트, 빌드 및 별도 로컬 검증 모드의 통합 시험을 통과한 기록이 있습니다. 실제 Linux/KVM·LLM 실행 검증은 남아 있습니다.** 최신 인계 사항은 [TEAM-HANDOFF.md](TEAM-HANDOFF.md), 로컬 실행은 [LOCAL-TEAM-TEST.md](LOCAL-TEAM-TEST.md)를 먼저 참조하십시오. 상세 설계와 검증 절차는 [구현 내역](docs/IMPLEMENTATION.md)과 [검증 절차](docs/VALIDATION.md)에 있습니다.

## 빠른 시작 (Linux 호스트)

1. Docker Engine, Docker Compose, `/dev/kvm` 사용 가능 여부를 확인합니다. 로컬 개발에는 Node.js 24, pnpm 10.30.3이 필요합니다. Windows Docker Desktop 자체만으로 KVM 지원을 가정하지 마십시오. 학교 Linux 서버 등 실제 KVM 지원 환경을 권장합니다.
2. `.env.example`을 `.env`로 복사합니다. PostgreSQL 비밀번호 3개와 S3 키를 모두 서로 다른 강한 값으로 변경합니다. `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD`(12~128자), `LLM_BASE_URL`, `LLM_MODEL_ID`를 지정합니다. 실제 조직이 제어하는 LLM 서버를 사용하고 필요시 `LLM_API_KEY`를 넣습니다. 예시 Ollama 주소는 설치 및 연결이 전제입니다. LLM 다운로드/호스팅은 이 저장소에 포함되어 있지 않습니다.
3. 아래 명령을 실행합니다.

```sh
test -c /dev/kvm && ls -l /dev/kvm
cp -n .env.example .env
# 편집기에서 .env의 필수 값을 먼저 설정
nano .env
docker compose config --quiet
docker compose up --build -d
docker compose ps
docker compose logs --tail=100 api
```

접속: `http://localhost:3000` → 관리자 이메일/비밀번호 로그인 → 관리자 메뉴에서 팀원 초대 → 팀원은 초대 코드로 가입 → 프로젝트를 만들고 `프로젝트 공유` 메뉴에서 등록된 이메일을 추가합니다.

- 초대 코드는 24시간 동안 1회만 사용 가능합니다. 메일은 자동 발송하지 않으므로 안전한 채널로 전달하십시오.
- 첫 부팅에 기존 `DEFAULT_USER_ID`의 데이터를 관리자 계정에 연결합니다. 이후 부팅에서는 기존 관리자의 비밀번호를 환경변수로 덮어쓰지 않습니다. 최초 설정이 끝난 후 부트스트랩 비밀번호는 `.env`에서 제거하고 API 컨테이너를 재생성하십시오.
- 운영에서는 조직의 HTTPS 리버스 프록시를 앞에 두고 `APP_ORIGIN=https://실제-호스트`를 정확히 지정합니다. Web 포트와 OpenShell Gateway는 기본적으로 loopback에만 바인딩됩니다. PostgreSQL 및 S3를 공개하지 마십시오. OpenShell Gateway 자체는 기존 설계상 내부 신뢰 경계에 있고 인증이 비활성화되어 있으므로 호스트/내부 네트워크를 신뢰된 운영자에게만 허용하십시오.
- 브라우저 프리뷰는 기존 `NEXT_PUBLIC_PREVIEW_MODE=true` 빌드 방식 유지. 로그인이나 서버 공유 기능을 흉내 내지 않으며, 서버 보안의 증거가 아닙니다.

## 기존 서버 업그레이드

운영 데이터를 먼저 백업하십시오. PostgreSQL DB, S3 데이터, API 상태 및 `/var/lib/openshell`을 함께 보존합니다. `docker compose down -v`는 사용하지 마십시오. 기존 `.env`와 볼륨을 유지하면서 부트스트랩 관리자 정보를 추가한 뒤 다음을 실행합니다.

```sh
docker compose stop api web
docker compose build api web
docker compose run --rm migrate
docker compose up -d
```

마이그레이션 `0002_multi_user.sql`은 기존 ID와 자료를 삭제하지 않습니다. 기존 기본 계정이 아닌 다른 ID를 사용해 온 경우 `.env`의 `DEFAULT_USER_ID`를 기존 값으로 유지해야 합니다.

## 검증 명령

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm typecheck
pnpm test
pnpm test:local
pnpm build
# 실제 테스트용 배포가 가동된 뒤 아래 명령 실행
pnpm test:integration
pnpm evaluate
docker compose exec api pnpm exec tsx scripts/sandbox-check.ts
```

`test:integration`, `evaluate`는 테스트 계정과 프로젝트를 생성하므로 별도 검증용 서버에서 실행하십시오. 실사용자 자료나 외부 공격 대상은 사용하지 않습니다. 결과 JSON과 SUS 설문 기록은 직접 생성합니다. 상세 절차: [VALIDATION.md](docs/VALIDATION.md).

# Bellous

**함께라서 더 멋진 우리.** 내 옷을 기반으로 코디를 만들고, 개선하고, 구매 전에 활용도를 확인하는 모바일 웹 서비스입니다.

## 현재 개발 범위

초기 구성인 **[M0 · #1 프로젝트와 자동 검사 구성](https://github.com/Yoonhsub/Bellous_Clothing_service/issues/1)**에 이어, `feat/service-foundation`에서 Supabase 인증·프로필·옷장·비공개 사진 저장을 구현했습니다. 로그인한 사용자는 본인의 옷을 등록·조회·수정·삭제하고 종류·색상·계절·스타일로 필터링할 수 있습니다.

이메일 확인은 PKCE 콜백으로 처리하고, 서버의 세션 검증과 PostgreSQL RLS로 DB·사진에 대한 사용자별 접근을 제한합니다. 사진 교체·삭제 실패는 상태를 보관해 재시도할 수 있습니다. AI 분석·추천·코디 저장 화면은 후속 작업입니다. 공개 시작 화면과 기본 CI는 Supabase 연결 정보 없이도 실행할 수 있습니다. 전체 범위는 [MVP 개발 계획](docs/mvp.md)을 참고하세요.

인증 설정은 [인증 개발 안내](docs/auth.md), 옷장 실행·사진 저장소 설정·권한 검증은 [옷장 개발 안내](docs/wardrobe.md)를 참고하세요. 후속 기능은 `feat/anchor-styling`의 사진 자동 분류·한 옷 중심 추천·코디 저장·피드백입니다. GitHub 이슈 종료와 브랜치 병합은 검증 결과를 확인한 뒤 진행합니다.

## 기술 스택

### 현재 적용한 기술

| 영역 | 기술 | 사용 목적 |
| --- | --- | --- |
| 웹 프레임워크 | Next.js 16.4.6 · App Router | 페이지 라우팅, 레이아웃, 개발 서버와 빌드 |
| 화면 | React 19.3.0 · React DOM 19.3.0 | 화면과 공통 컴포넌트 구성 |
| 언어 | TypeScript 5.9.3 · strict 모드 | 데이터와 컴포넌트의 타입 검사 |
| 스타일 | CSS Modules · 전역 CSS | 반응형 화면과 컴포넌트별 스타일 |
| 실행 환경 | Node.js 24.x | 로컬 개발과 CI 실행 |
| 패키지 관리 | pnpm 11.25.0 | 의존성 설치와 잠금 파일 관리 |
| 코드 검사 | ESLint 9.39.5 · eslint-config-next 16.4.6 | Next.js·React·TypeScript 규칙 검사 |
| Supabase 연결 | @supabase/supabase-js 2.119.2 · @supabase/ssr 0.12.7 | 브라우저·서버 클라이언트와 쿠키 기반 세션 갱신 |
| 인증 | Supabase Auth · 이메일/비밀번호 · PKCE | 회원가입·이메일 확인·로그인·현재 브라우저 로그아웃 |
| 데이터베이스 | Supabase Database · PostgreSQL · SQL 마이그레이션 | 사용자 프로필·옷장 및 후속 코디 기능의 데이터 기반 |
| 사진 저장 | Supabase Storage · 비공개 버킷 | 옷 사진 저장, 사용자 세션으로 조회·교체·삭제 |
| 이미지 처리 | sharp 0.35.5 | 실제 이미지 검증·방향 보정·크기 조정·메타데이터 제거 후 WebP 저장 |
| 접근 제어 | PostgreSQL RLS · 역할/컬럼 권한 · 인증된 서버 처리 | DB·파일의 익명·타인 접근 차단과 소유권 검증 |
| 회귀 검사 | Node.js Test Runner · SQL 역할 테스트 | 인증·옷장·이미지 검증·부분 실패 복구·DB/Storage 접근 정책 검증 |
| 협업·자동 검사 | Git · GitHub Issues/PR · GitHub Actions | 작업 추적, 코드 검토, 타입 검사·린트·빌드 자동화 |

버전은 현재 `package.json`과 `pnpm-lock.yaml` 기준입니다. TypeScript와 ESLint는 선언된 범위 내에서 잠금 파일에 설치 버전이 고정되므로, 의존성 변경 시 이 표도 함께 갱신합니다.

### 도입 예정 기술

| 영역 | 기술 | 사용할 목적 | 현재 상태 |
| --- | --- | --- | --- |
| 사진 분석·코디 추천 | 이미지 입력을 지원하는 AI API | 사진 속성 분석과 보유 옷 기반 추천 | 제공사·모델 미정, 서버 연동 예정 |

DB 엔진은 PostgreSQL이며, 관리형 DB 서비스인 [Supabase Database](https://supabase.com/docs/guides/database/overview)를 사용합니다. DB 변경은 SQL 마이그레이션으로 관리합니다. AI SDK는 아직 설치하지 않았습니다.

## 개발 환경

- Node.js **24.x**
- pnpm **11.25.0** (`package.json`의 `packageManager`에 고정)

ESLint는 공식 Next.js 템플릿과 React 플러그인의 호환 범위에 맞춰 9.x를 사용합니다. 설치 시 지원 종료 경고가 표시되므로, 관련 플러그인의 ESLint 10 지원이 확인되면 함께 업데이트합니다.

pnpm이 설치되어 있지 않다면 Node.js 설치 후 다음 명령을 실행합니다.

```sh
npm install --global pnpm@11.25.0
```

## 로컬 실행

저장소 폴더에서 실행합니다.

```sh
pnpm install
pnpm dev
```

브라우저에서 [http://localhost:3000](http://localhost:3000)을 엽니다. 사용 중인 포트가 있으면 터미널에 표시된 주소를 사용하세요.

Supabase를 사용하려면 `.env.example`을 `.env.local`로 복사하고 프로젝트의 Connect 패널에서 복사한 값을 입력합니다. 공개 시작 화면만 보거나 CI를 실행할 때는 두 값을 모두 비워 둘 수 있습니다. 한 값만 입력했거나 형식이 잘못되면 설정 오류를 표시합니다. 환경변수 변경 후 개발 서버를 다시 시작하세요.

| 환경변수 | 용도 |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase 프로젝트 URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | 브라우저에서 사용할 Supabase publishable key |
| `NEXT_PUBLIC_SITE_URL` | 서비스의 고정 주소. 생략하면 `http://localhost:3000`, 배포 시 실제 HTTPS 주소 지정 |

서버 전용 비밀키와 AI API 키에는 `NEXT_PUBLIC_` 접두사를 붙이지 않습니다. 실제 환경변수 파일과 사용자 사진은 Git에 추가하지 않습니다.

## Supabase 연결 사용

- Client Component에서는 `@/lib/supabase/client`의 `createClient()`를 사용합니다.
- Server Component와 Server Action에서는 `@/lib/supabase/server`의 `await createClient()`를 사용합니다. 서버 클라이언트는 요청마다 생성합니다.
- `src/proxy.ts`가 정적 파일을 제외한 요청에서 세션을 검증·갱신합니다. 갱신 쿠키를 요청과 응답 양쪽에 반영하고, SDK가 제공하는 캐시 방지 헤더를 유지합니다.
- `/account`, `/wardrobe`, 옷장·프로필 Server Action과 사진 조회 API는 각각 `getUser()`로 사용자를 확인합니다. 소유자 ID와 사진 경로는 사용자 입력을 신뢰하지 않으며 DB와 Storage의 RLS도 별도로 적용합니다.
- `/auth/callback`은 PKCE 코드를 세션으로 교환하고 쿠키와 캐시 방지 헤더를 반환합니다. 로그인 이후 이동은 고정된 `/account`로 제한합니다. Server Component는 쿠키를 쓸 수 없으므로 Proxy의 세션 갱신에 의존합니다.

설정한 프로젝트에 연결되는지 확인하려면 다음 명령을 사용합니다.

```sh
pnpm supabase:check
```

이 명령은 `.env.local`을 읽고 Supabase Auth의 설정 API에 읽기 요청을 보냅니다. URL·키·응답 본문은 출력하지 않으며 계정이나 데이터를 만들지 않습니다. 성공하면 `Supabase Auth API 연결 확인 성공 (HTTP 200).`이 표시됩니다. 이 검사는 DB 권한과 실제 로그인 검증을 대신하지 않습니다. 외부 프로젝트가 필요하므로 기본 CI에는 포함하지 않습니다.

현재 개발용 `bellous-dev`에는 프로필 마이그레이션, 옷장 마이그레이션 `20261129000100`·`20261129000200`, 비공개 사진 버킷과 `http://localhost:3000/auth/callback` 리디렉션을 적용했습니다. SQL Editor로 수동 적용했으며 Supabase CLI 이력은 아직 등록하지 않았습니다. 새 Supabase 프로젝트를 사용할 때는 [인증 개발 안내](docs/auth.md)에 이어 [옷장 개발 안내](docs/wardrobe.md)의 마이그레이션·버킷 설정을 진행합니다.

## 검증 명령

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

전체 검사를 한 번에 실행하려면 다음 명령을 사용합니다.

```sh
pnpm check
```

`typecheck`는 Next.js 경로 타입 생성 후 TypeScript를 검사하고, `lint`는 경고도 실패로 처리합니다. `test`는 실제 인증·옷장 소스에 테스트용 응답을 주입하고 실제 이미지 디코더도 검사하며 외부 네트워크나 실제 계정을 사용하지 않습니다. DB 정책 테스트는 [인증](docs/auth.md)과 [옷장](docs/wardrobe.md)의 별도 절차를 따릅니다. 프로덕션 빌드를 확인하려면 `pnpm build` 완료 후 `pnpm start`를 실행합니다.

2026-11-29 개발 환경 검증에서 자동 테스트 47개, 타입 검사, 린트와 프로덕션 빌드를 통과했습니다. 실제 개발 DB의 옷장·Storage 접근 정책 및 사진 교체·삭제 재시도 SQL 검사도 통과했고, 롤백 후 테스트 데이터가 남지 않는 것을 확인했습니다.

같은 날 실제 Supabase Storage에 연결한 브라우저에서 테스트 사진 등록·조회·새로고침 후 유지·사진 교체·삭제도 확인했습니다. 삭제 후 테스트 옷과 저장 파일은 0건이며 사진 API는 HTTP 404를 반환했습니다. 지연 업로드 복구를 위한 삭제 이력은 정상적으로 유지됩니다. 상세 결과는 [옷장 개발 안내](docs/wardrobe.md)의 검증 기록을 참고하세요.

## 프로젝트 구조

```text
.github/
  ISSUE_TEMPLATE/          # 기능 개발·버그 신고 양식
  workflows/ci.yml         # PR 및 main push 자동 검사
  pull_request_template.md
docs/
  auth.md                  # 인증 실행·Supabase 설정·DB 적용 및 검증
  wardrobe.md              # 옷장·비공개 사진 저장·부분 실패 복구 및 검증
  mvp.md                   # 기능 범위·개발 순서·완료 기준
scripts/
  check-supabase.mjs        # 환경변수를 읽는 Supabase Auth 연결 확인
src/
  app/                     # App Router 페이지·레이아웃·스타일
  components/              # 공통 화면 컴포넌트
  lib/                     # 스타일링 모드·공통 정의
    supabase/              # 환경변수·브라우저/서버 클라이언트·세션 갱신
  proxy.ts                 # Next.js 요청별 세션 갱신 진입점
supabase/
  migrations/              # DB 변경 SQL
  tests/                   # 롤백되는 사용자별 접근 정책 검사
tests/                     # 인증·옷장·이미지 처리 회귀 검사
.env.example               # 값이 없는 환경변수 예시
package.json
pnpm-lock.yaml
```

## GitHub 작업 방식

1. [이슈 목록](https://github.com/Yoonhsub/Bellous_Clothing_service/issues)에서 다음 작업과 완료 기준을 확인합니다.
2. 아래 기능 묶음별 브랜치에서 관련 이슈를 함께 구현합니다. 이슈는 완료 기준을 관리하는 단위로 유지합니다.
3. `pnpm check`와 변경한 기능의 필요한 검증을 실행합니다.
4. 사용자가 변경 내용을 검토하고 **직접 커밋·푸시**합니다. 에이전트는 별도의 명시적 요청 없이 커밋·푸시하지 않습니다.
5. PR에 관련 이슈와 검증 결과를 기록하고 검토 후 `main`에 반영합니다. 완료 기준을 모두 충족한 이슈만 종료하며, 다음 브랜치는 선행 작업이 반영된 `main`에서 생성합니다.

| 작업 브랜치 | 범위 | 관련 이슈 |
| --- | --- | --- |
| `feat/service-foundation` | 로그인·사용자별 접근 제어·옷장·사진 저장 | #2, #3 |
| `feat/anchor-styling` | 사진 자동 분류·한 옷 중심 추천·코디 저장·피드백 | #4, #5, #6 |
| `feat/outfit-refresh` | 현재 코디의 1~2개 아이템 교체 | #7 |
| `feat/purchase-match` | 구매 후보와 보유 옷 매칭 | #8 |
| `feat/reference-styling` | 참고룩을 보유 옷으로 재현 | #9 |

AI 실패·사용량 관리(#10), 사진·계정 삭제(#11), 전체 검증·베타 배포(#12)는 관련 기능에 걸친 완료 기준으로 관리합니다. 마지막 보완 코드가 필요할 때만 `chore/mvp-release` 브랜치를 추가합니다.

CI는 `main` 대상 PR과 `main` push에서 의존성 고정 설치, 타입 검사, 린트, 인증·옷장 회귀 검사, 프로덕션 빌드를 수행합니다. 배포나 코드 변경은 실행하지 않습니다. 워크플로 파일이 GitHub에 올라간 뒤 실제 실행 결과를 확인할 수 있습니다.

## 참고 문서

- [Next.js App Router](https://nextjs.org/docs/app)
- [pnpm 설치](https://pnpm.io/installation)
- [Supabase Next.js SSR 클라이언트](https://supabase.com/docs/guides/auth/server-side/creating-a-client)
- [Supabase 저장소 접근 제어](https://supabase.com/docs/guides/storage/security/access-control)
- [GitHub Actions](https://docs.github.com/en/actions/get-started/understand-github-actions)

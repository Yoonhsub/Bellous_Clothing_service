# Bellous

**함께라서 더 멋진 우리.** 내 옷을 기반으로 코디를 만들고, 개선하고, 구매 전에 활용도를 확인하는 모바일 웹 서비스입니다.

## 현재 개발 범위

현재는 **[M0 · #1 프로젝트와 자동 검사 구성](https://github.com/Yoonhsub/Bellous_Clothing_service/issues/1)** 단계입니다. Next.js App Router·TypeScript 기반 프로젝트, 반응형 시작 화면, 실행 문서, GitHub 이슈·PR 템플릿과 CI를 준비했습니다.

로그인, 옷장 저장, Supabase 연결, AI 분석·추천은 후속 작업입니다. 시작 화면과 빌드는 외부 서비스 계정이나 API 키 없이 실행할 수 있습니다. 전체 범위와 개발 순서는 [MVP 개발 계획](docs/mvp.md)을 참고하세요.

## 개발 환경

- Node.js **24.x**
- pnpm **11.25.0** (`package.json`의 `packageManager`에 고정)
- Next.js **16.4.6**, React **19.3.0**, TypeScript
- 후속 연동 예정: Supabase Auth·Database·Storage, 이미지 입력을 지원하는 AI API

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

현재 단계에서는 `.env.local`이 필요하지 않습니다. Supabase 연동을 구현할 때 `.env.example`을 `.env.local`로 복사하고 자신의 프로젝트 값을 입력합니다.

| 환경변수 | 용도 |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase 프로젝트 URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | 브라우저에서 사용할 Supabase publishable key |

서버 전용 비밀키와 AI API 키에는 `NEXT_PUBLIC_` 접두사를 붙이지 않습니다. 실제 환경변수 파일과 사용자 사진은 Git에 추가하지 않습니다.

## 검증 명령

```sh
pnpm typecheck
pnpm lint
pnpm build
```

전체 검사를 한 번에 실행하려면 다음 명령을 사용합니다.

```sh
pnpm check
```

`typecheck`는 Next.js 경로 타입 생성 후 TypeScript를 검사하고, `lint`는 경고도 실패로 처리합니다. 프로덕션 빌드를 확인하려면 `pnpm build` 완료 후 `pnpm start`를 실행합니다.

## 프로젝트 구조

```text
.github/
  ISSUE_TEMPLATE/          # 기능 개발·버그 신고 양식
  workflows/ci.yml         # PR 및 main push 자동 검사
  pull_request_template.md
docs/
  mvp.md                   # 기능 범위·개발 순서·완료 기준
src/
  app/                     # App Router 페이지·레이아웃·스타일
  components/              # 공통 화면 컴포넌트
  lib/                     # 스타일링 모드·공통 정의
.env.example               # 값이 없는 환경변수 예시
package.json
pnpm-lock.yaml
```

## GitHub 작업 방식

1. [이슈 목록](https://github.com/Yoonhsub/Bellous_Clothing_service/issues)에서 다음 작업과 완료 기준을 확인합니다.
2. 이슈별 작업 브랜치에서 구현합니다. 예: `feat/wardrobe`.
3. `pnpm check`와 변경한 기능의 필요한 검증을 실행합니다.
4. 사용자가 변경 내용을 검토하고 **직접 커밋·푸시**합니다. 에이전트는 별도의 명시적 요청 없이 커밋·푸시하지 않습니다.
5. PR에 관련 이슈와 검증 결과를 기록하고 검토 후 `main`에 반영합니다.

CI는 `main` 대상 PR과 `main` push에서 의존성 고정 설치, 타입 검사, 린트, 프로덕션 빌드를 수행합니다. 배포나 코드 변경은 실행하지 않습니다. 워크플로 파일이 GitHub에 올라간 뒤 실제 실행 결과를 확인할 수 있습니다.

## 참고 문서

- [Next.js App Router](https://nextjs.org/docs/app)
- [pnpm 설치](https://pnpm.io/installation)
- [Supabase 저장소 접근 제어](https://supabase.com/docs/guides/storage/security/access-control)
- [GitHub Actions](https://docs.github.com/en/actions/get-started/understand-github-actions)

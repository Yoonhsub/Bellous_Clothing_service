# Bellous 인증 개발 안내

이메일/비밀번호 회원가입·로그인, 이메일 확인용 PKCE 콜백, 현재 브라우저 로그아웃과 본인 프로필 조회·수정을 제공합니다. 이어서 구현한 옷장 CRUD와 비공개 사진 저장은 [옷장 개발 안내](wardrobe.md)를 참고하세요.

## 실행과 환경변수

프로젝트 루트의 `.env.local`에 `.env.example`의 Supabase URL과 `sb_publishable_` 키를 입력합니다. `NEXT_PUBLIC_SITE_URL`은 기본값이 `http://localhost:3000`입니다. 이 값에는 경로가 없는 서비스 origin을 지정하며, 배포할 때는 실제 HTTPS 주소로 설정합니다. 개발 서버 포트를 바꾼다면 아래 Supabase URL 설정과 이 값도 함께 맞춥니다.

```powershell
pnpm.cmd dev
```

실제 환경변수나 DB 비밀번호를 Git에 추가하지 않습니다. 이번 기능은 secret/service-role key를 사용하지 않습니다.

## Supabase 설정

현재 `bellous-dev`에는 다음 로컬 개발 설정과 프로필 마이그레이션을 적용했습니다. 새 프로젝트를 구성할 때 동일한 절차를 따릅니다.

1. Authentication → URL Configuration의 Site URL을 `http://localhost:3000`으로 설정합니다.
2. Redirect URLs에 `http://localhost:3000/auth/callback`을 등록합니다. 배포 환경에서는 해당 서비스의 정확한 HTTPS 콜백 주소를 추가합니다.
3. Email 로그인과 이메일 확인을 활성화하고 기본 가입 확인 메일의 `ConfirmationURL` 링크를 사용합니다. 코드가 이메일 확인 설정을 끄지는 않습니다.
4. 신규 DB에는 아래 마이그레이션을 적용합니다.

Supabase 기본 메일 서버는 조직 팀원 주소로만 메일을 보낼 수 있고 발송 제한이 있습니다. 다른 사용자에게 가입 확인 메일을 보내려면 [Custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp)를 먼저 구성해야 합니다. 앱은 발송 실패·요청 제한을 사용자에게 안내합니다.

## DB 변경 적용

초기 변경 파일은 [`20261128000100_user_profiles.sql`](../supabase/migrations/20261128000100_user_profiles.sql)입니다. SQL Editor에서 파일 전체를 한 번 실행합니다. 트랜잭션으로 묶여 있으며 기존 프로필 테이블을 삭제하거나 덮어쓰지 않습니다. 회원가입 후 프로필 생성과 기존 계정의 프로필 보완도 포함합니다.

현재 개발 프로젝트에는 SQL Editor로 수동 적용했으므로 같은 초기 파일을 다시 실행하지 않습니다. Supabase CLI 마이그레이션 이력은 아직 등록하지 않았습니다. 이후 CLI로 이 프로젝트를 관리할 때 원격 스키마가 이 파일과 일치하는지 먼저 확인하고, `supabase migration repair --status applied 20261128000100`으로 이미 적용된 버전을 기록한 뒤 새 마이그레이션부터 적용합니다. 새 DB에는 기존 이력을 임의로 완료 표시하지 않습니다.

마이그레이션을 수정해서 재실행하는 대신 후속 SQL 파일을 추가합니다. 프로필은 본인 조회와 닉네임 수정만 허용하며, 익명 접근·타인 접근·소유자 ID 변경·클라이언트의 프로필 생성 및 삭제를 차단합니다.

## 화면 흐름

1. `/signup`에서 닉네임·이메일·비밀번호·비밀번호 확인을 입력합니다.
2. 가입 안내가 표시되면 **가입한 같은 브라우저**에서 확인 메일의 링크를 엽니다. PKCE 검증 정보가 그 브라우저 쿠키에 있기 때문입니다.
3. `/auth/callback`이 인증 코드를 세션으로 교환하고 `/account`로 이동합니다. 링크 만료·다른 브라우저·이미 사용한 코드라면 로그인 안내로 돌아갑니다.
4. `/login`에서 이메일/비밀번호로 로그인합니다. 미인증 이메일에는 인증 안내가 표시됩니다.
5. `/account`에서 본인 닉네임을 수정하고, 로그아웃 버튼으로 현재 브라우저 세션을 종료합니다.

로그아웃은 다른 기기의 세션을 종료하지 않습니다. 발급된 access token 자체가 즉시 만료되는 것은 아니므로 민감한 서버 작업은 매번 사용자 확인과 DB 권한 검사를 유지합니다.

## 검증

`pnpm test`는 입력 검증, 인증 실패, 확인 대기, 콜백, 로그아웃, 미인증 접근, 소유자 ID 변조 방지와 쿠키·캐시 헤더 처리를 검사합니다. 실제 메일을 발송하거나 외부 Supabase 계정을 만들지 않습니다.

DB 정책은 [`profiles_rls.sql`](../supabase/tests/profiles_rls.sql)을 **개발 프로젝트의 SQL Editor**에서 전체 실행하여 검사합니다. 두 테스트 사용자와 `authenticated`/`anon` 역할을 사용해 본인 조회·수정, 타인 접근 차단, 컬럼 권한, 익명 접근 차단을 검증합니다. 끝까지 성공하면 `PASS`를 반환하고 `ROLLBACK`하므로 테스트 데이터가 남지 않습니다. 오류가 발생하면 해당 세션을 롤백한 뒤 원인을 수정합니다. 이 파일은 pgTAP이나 실제 이메일을 요구하지 않습니다.

실제 개발 DB에서 이 접근 정책 검사를 통과했고 테스트 계정이 남지 않는 것을 확인했습니다. 회원가입부터 확인 메일 수신까지의 전체 실제 환경 검증은 발송 가능한 이메일 주소로 별도 수행해야 합니다.

## 참고

- [Supabase 비밀번호 인증](https://supabase.com/docs/guides/auth/passwords)
- [PKCE 흐름](https://supabase.com/docs/guides/auth/sessions/pkce-flow)
- [사용자 데이터 관리](https://supabase.com/docs/guides/auth/managing-user-data)
- [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security)

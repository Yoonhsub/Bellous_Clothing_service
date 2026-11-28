// A read-only Auth API probe. Never print configuration values or API responses.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();

async function main() {
  if (!url || !key) {
    throw new Error(".env.local에 Supabase URL과 publishable key를 모두 설정하세요.");
  }
  if (!key.startsWith("sb_publishable_")) {
    throw new Error("sb_publishable_로 시작하는 공개 키를 사용하세요.");
  }

  let endpoint;
  try {
    endpoint = new URL(`${url.replace(/\/$/, "")}/auth/v1/settings`);
  } catch {
    throw new Error("Supabase 프로젝트 URL 형식을 확인하세요.");
  }
  if (
    !["https:", "http:"].includes(endpoint.protocol) ||
    endpoint.username || endpoint.password || endpoint.search || endpoint.hash
  ) {
    throw new Error("인증 정보가 없는 HTTP(S) 프로젝트 URL을 사용하세요.");
  }

  let response;
  try {
    response = await fetch(endpoint, {
      headers: { apikey: key },
      signal: AbortSignal.timeout(10_000),
      redirect: "error",
    });
  } catch {
    throw new Error("Supabase에 연결하지 못했습니다. 프로젝트 URL·실행 상태·네트워크를 확인하세요.");
  }
  if (!response.ok) {
    throw new Error(`Supabase Auth API가 HTTP ${response.status}를 반환했습니다. URL과 공개 키를 확인하세요.`);
  }

  const settings = await response.json().catch(() => null);
  if (!settings || typeof settings.external !== "object" || settings.external === null) {
    throw new Error("Supabase Auth 설정 응답을 확인하지 못했습니다. 프로젝트 URL을 확인하세요.");
  }

  console.log("Supabase Auth API 연결 확인 성공 (HTTP 200).");
  console.log("DB 테이블·RLS·Storage 권한과 실제 로그인 흐름은 후속 구현에서 검증합니다.");
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});

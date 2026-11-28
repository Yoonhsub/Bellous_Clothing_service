export function getSiteUrl(): string {
  const value = process.env.NEXT_PUBLIC_SITE_URL?.trim() || "http://localhost:3000";
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("NEXT_PUBLIC_SITE_URL에 올바른 서비스 주소를 설정하세요.");
  }

  const localHttp = url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (
    (!localHttp && url.protocol !== "https:") || url.username || url.password ||
    url.search || url.hash || url.pathname !== "/"
  ) {
    throw new Error("NEXT_PUBLIC_SITE_URL에는 HTTPS 서비스 주소 또는 로컬 개발 주소를 설정하세요.");
  }
  return url.origin;
}

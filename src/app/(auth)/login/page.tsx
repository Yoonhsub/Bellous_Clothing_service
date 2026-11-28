import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";
import { getOptionalUser, isAuthConfigured } from "@/lib/auth/session";
import styles from "@/components/auth.module.css";

export const metadata: Metadata = { title: "로그인 | Bellous", robots: { index: false, follow: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const configured = isAuthConfigured();
  if (configured && await getOptionalUser()) redirect("/account");
  const { notice } = await searchParams;
  const message = notice === "confirmation_error"
    ? "이메일 확인을 완료하지 못했어요. 가입한 브라우저에서 링크를 다시 열어 주세요. 이미 인증했다면 로그인해 주세요."
    : notice === "signed_out" ? "로그아웃했어요. 다음에 다시 만나요." : null;

  return (
    <AuthShell title="다시 만나 반가워요." description="내 옷에서 시작하는 나다운 스타일. Bellous 계정으로 이어가세요.">
      {message && <p className={styles.notice} role="status">{message}</p>}
      {configured ? <AuthForm mode="login" /> : (
        <section className={styles.unavailable}>
          <h2>계정 서비스를 준비하고 있어요</h2>
          <p>지금은 로그인할 수 없어요. 잠시 후 다시 방문해 주세요.</p>
        </section>
      )}
    </AuthShell>
  );
}

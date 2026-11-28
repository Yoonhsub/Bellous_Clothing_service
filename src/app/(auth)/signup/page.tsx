import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";
import { getOptionalUser, isAuthConfigured } from "@/lib/auth/session";
import styles from "@/components/auth.module.css";

export const metadata: Metadata = { title: "회원가입 | Bellous", robots: { index: false, follow: false } };

export default async function SignupPage() {
  const configured = isAuthConfigured();
  if (configured && await getOptionalUser()) redirect("/account");

  return (
    <AuthShell title="나다운 스타일의 시작." description="Bellous에 가입하고 나만의 프로필을 만들어 보세요.">
      {configured ? <AuthForm mode="signup" /> : (
        <section className={styles.unavailable}>
          <h2>계정 서비스를 준비하고 있어요</h2>
          <p>지금은 회원가입할 수 없어요. 잠시 후 다시 방문해 주세요.</p>
        </section>
      )}
    </AuthShell>
  );
}

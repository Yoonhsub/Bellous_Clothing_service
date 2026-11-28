import type { Metadata } from "next";
import Link from "next/link";
import { LogoutButton } from "@/components/logout-button";
import { ProfileForm, RetryProfileButton } from "@/components/profile-form";
import { requireUser } from "@/lib/auth/session";
import styles from "@/components/auth.module.css";

export const metadata: Metadata = { title: "내 계정 | Bellous", robots: { index: false, follow: false } };

export default async function AccountPage() {
  const { supabase, user } = await requireUser();
  const { data: profile, error } = await supabase.from("profiles").select("display_name").eq("id", user.id).single();

  return (
    <div className={styles.shell}>
      <a className={styles.skipLink} href="#account-content">본문으로 바로가기</a>
      <header className={styles.header}>
        <Link href="/" className={styles.wordmark} aria-label="Bellous 홈">bellous<span aria-hidden="true">.</span></Link>
        <LogoutButton />
      </header>
      <main id="account-content" className={styles.accountMain}>
        <div className={styles.accountIntro}>
          <p className={styles.eyebrow}>MY BELLOUS</p>
          <h1>내 계정</h1>
          <p className={styles.description}>나를 표현하는 이름으로 Bellous를 시작해 보세요.</p>
        </div>
        <section className={styles.card} aria-labelledby="profile-heading">
          <h2 id="profile-heading" className={styles.profileHeading}>나의 프로필</h2>
          <dl className={styles.accountEmail}>
            <dt>로그인 이메일</dt>
            <dd>{user.email ?? "이메일 정보가 없어요"}</dd>
          </dl>
          {error || !profile ? (
            <div className={styles.loadError}>
              <p role="alert">프로필을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.</p>
              <RetryProfileButton />
            </div>
          ) : <ProfileForm displayName={profile.display_name} />}
        </section>
        <p className={styles.accountNote}>자주 입는 옷부터 하나씩 모아 보세요. <Link href="/wardrobe">내 옷장으로 이동 →</Link></p>
      </main>
      <footer className={styles.footer}>bellous. 함께라서 더 멋진 우리.</footer>
    </div>
  );
}

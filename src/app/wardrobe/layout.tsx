import type { Metadata } from "next";
import Link from "next/link";
import { LogoutButton } from "@/components/logout-button";
import { requireUser } from "@/lib/auth/session";
import styles from "@/components/wardrobe.module.css";

export const metadata: Metadata = { title: "내 옷장 | Bellous", robots: { index: false, follow: false } };

export default async function WardrobeLayout({ children }: { children: React.ReactNode }) {
  await requireUser();
  return <div className={styles.shell}>
    <a className={styles.skipLink} href="#wardrobe-content">본문으로 바로가기</a>
    <header className={styles.header}><Link className={styles.wordmark} href="/" aria-label="Bellous 홈">bellous<span aria-hidden="true">.</span></Link><nav className={styles.nav} aria-label="서비스 메뉴"><Link href="/wardrobe">내 옷장</Link><Link href="/account">내 계정</Link><LogoutButton /></nav></header>
    <main id="wardrobe-content" className={styles.main}>{children}</main>
    <footer className={styles.footer}>bellous. 함께라서 더 멋진 우리.</footer>
  </div>;
}

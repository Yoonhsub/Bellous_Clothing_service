import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./auth.module.css";

type AuthShellProps = {
  title: string;
  description: string;
  children: ReactNode;
};

export function AuthShell({ title, description, children }: AuthShellProps) {
  return (
    <div className={styles.shell}>
      <a className={styles.skipLink} href="#auth-content">본문으로 바로가기</a>
      <header className={styles.header}>
        <Link href="/" className={styles.wordmark} aria-label="Bellous 홈">
          bellous<span aria-hidden="true">.</span>
        </Link>
        <Link href="/" className={styles.textLink}>홈으로</Link>
      </header>
      <main id="auth-content" className={styles.authMain}>
        <div className={styles.intro}>
          <p className={styles.eyebrow}>YOUR STYLE STARTS HERE</p>
          <h1>{title}</h1>
          <p className={styles.description}>{description}</p>
          <p className={styles.brandNote}>함께라서 더 멋진 우리.<br />내 옷에서 시작하는 나다운 스타일.</p>
        </div>
        <div className={styles.card}>{children}</div>
      </main>
      <footer className={styles.footer}>bellous. 함께라서 더 멋진 우리.</footer>
    </div>
  );
}

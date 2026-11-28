import Link from "next/link";
import { FeatureIcon } from "@/components/feature-icon";
import { stylingFeatures } from "@/lib/styling-features";
import styles from "./page.module.css";

export default function Home() {
  return (
    <div className={styles.page}>
      <a className={styles.skipLink} href="#main-content">본문으로 바로가기</a>
      <header className={styles.header}>
        <Link className={styles.wordmark} href="/" aria-label="Bellous 홈">
          bellous<span aria-hidden="true">.</span>
        </Link>
        <nav className={styles.headerActions} aria-label="계정 메뉴">
          <Link className={styles.headerLink} href="/wardrobe">내 옷장</Link>
          <Link className={styles.headerLink} href="/login">로그인</Link>
          <Link className={styles.headerLink} href="/signup">회원가입</Link>
        </nav>
      </header>
      <main id="main-content">
        <section className={styles.hero} aria-labelledby="hero-heading">
          <div>
            <p className={styles.eyebrow}>YOUR WARDROBE, NEW POSSIBILITIES</p>
            <h1 id="hero-heading">내 옷에서 시작하는<br /><span>나다운 스타일.</span></h1>
            <p className={styles.description}>
              좋아하는 옷 한 벌이 새로운 조합이 되도록.<br />
              Bellous와 함께 옷장 속 가능성을 발견하세요.
            </p>
            <Link className={styles.primaryLink} href="/wardrobe">내 옷장 시작하기</Link>
            <p className={styles.comingSoon}>처음이라면 회원가입 후 자주 입는 옷부터 등록해 보세요.</p>
          </div>
          <div className={styles.wardrobe} role="img" aria-label="니트, 팬츠, 스니커즈를 조합한 스타일링 예시 일러스트">
            <div className={styles.wardrobeHeading}>
              <span>EVERYDAY, YOUR WAY</span>
              <span className={styles.exampleLabel}>스타일링 예시</span>
            </div>
            <div className={styles.outfitIllustration} aria-hidden="true">
              <div className={styles.knit}>
                <svg viewBox="0 0 240 220" fill="none">
                  <path d="m76 38 27-12c4 17 30 17 34 0l27 12 48 48-30 29-19-18v99H77V97l-19 18-30-29 48-48Z" fill="#e5ece4" stroke="#c4d2c2" strokeWidth="3" strokeLinejoin="round" />
                  <path d="M103 26c4 27 30 27 34 0M87 181h66M90 91v80M105 95v76M120 97v74M135 95v76M150 91v80" stroke="#c4d2c2" strokeWidth="3" strokeLinecap="round" />
                </svg>
                <span>자주 손이 가는 니트</span>
              </div>
              <div>
                <svg viewBox="0 0 120 180" fill="none">
                  <path d="M29 15h62l9 144-33 4-7-100-7 100-33-4L29 15Z" fill="#48504b" stroke="#343d36" strokeWidth="2" strokeLinejoin="round" />
                  <path d="M29 29h62M60 29v34M36 29l-3 24M84 29l3 24" stroke="#727c74" strokeWidth="2" />
                </svg>
                <span>편안한 팬츠</span>
              </div>
              <div>
                <svg viewBox="0 0 160 110" fill="none">
                  <path d="m27 32 23 12 18-6 25 24 34 9c10 3 15 9 14 19H19l-2-17 10-41Z" fill="#fafbf9" stroke="#c3c9c0" strokeWidth="2" strokeLinejoin="round" />
                  <path d="M19 81h122M65 49l12-7M73 57l12-7M82 64l11-7" stroke="#a8b1a4" strokeWidth="3" strokeLinecap="round" />
                </svg>
                <span>매일 신는 스니커즈</span>
              </div>
            </div>
            <p className={styles.wardrobeNote}>익숙한 옷도, 함께 입으면 새로워지니까.</p>
          </div>
        </section>
        <section className={styles.possibilities} id="possibilities" aria-labelledby="possibilities-heading">
          <div className={styles.sectionHeading}>
            <div>
              <p className={styles.eyebrow}>MADE FOR YOUR EVERYDAY</p>
              <h2 id="possibilities-heading">오늘의 고민에서 시작해요.</h2>
            </div>
            <p>내 옷을 더 잘 입는 네 가지 방법</p>
          </div>
          <ul className={styles.features}>
            {stylingFeatures.map((feature) => (
              <li className={styles.featureCard} key={feature.id}>
                <div className={styles.featureIcon}><FeatureIcon kind={feature.id} /></div>
                <h3>{feature.title}</h3>
                <p>{feature.description}</p>
                <span className={styles.featureStatus}>준비 중</span>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <footer className={styles.footer}>
        <span className={styles.footerBrand}>bellous.</span>
        <p>함께라서 더 멋진 우리.</p>
      </footer>
    </div>
  );
}

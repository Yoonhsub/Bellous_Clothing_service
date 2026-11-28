import styles from "@/components/wardrobe.module.css";

export default function WardrobeLoading() {
  return <div role="status" aria-live="polite"><p className={styles.srOnly}>옷장을 불러오고 있어요.</p><div className={`${styles.skeleton} ${styles.skeletonTitle}`} aria-hidden="true" /><div className={styles.grid} aria-hidden="true">{[0, 1, 2, 3].map(value => <div key={value} className={`${styles.skeleton} ${styles.skeletonCard}`} />)}</div></div>;
}

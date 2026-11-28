import Link from "next/link";
import styles from "@/components/wardrobe.module.css";

export default function WardrobeNotFound() {
  return <section className={styles.errorPage}><p className={styles.eyebrow}>MY WARDROBE</p><h1>옷을 찾을 수 없어요</h1><p>삭제된 옷이거나 현재 계정에서 볼 수 없는 옷이에요.</p><Link href="/wardrobe" className={styles.primaryLink}>내 옷장으로 돌아가기</Link></section>;
}

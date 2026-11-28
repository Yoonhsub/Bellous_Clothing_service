"use client";

import Image from "next/image";
import { useState } from "react";
import styles from "./wardrobe.module.css";

export function WardrobeHanger() {
  return <svg className={styles.hanger} viewBox="0 0 80 80" fill="none" aria-hidden="true"><path d="M32 25a8 8 0 1 1 12 7c-3 2-4 4-4 7v3M40 42 12 58c-4 2-2 7 2 7h52c4 0 6-5 2-7L40 42Z" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/><path d="M24 65v5M56 65v5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/></svg>;
}

export function WardrobeImage({ id, imageId, name, retry = false, emptyMessage = "사진 등록을 완료해 주세요" }: { id: string; imageId: string | null; name: string; retry?: boolean; emptyMessage?: string }) {
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const failed = imageId !== null && failedImage === imageId;
  if (!imageId || failed) {
    return <div className={styles.imageFallback}><WardrobeHanger /><p>{failed ? "사진을 불러오지 못했어요" : emptyMessage}</p>{failed && retry && <button type="button" className={styles.textButton} onClick={() => { setAttempt(value => value + 1); setFailedImage(null); }}>사진 다시 불러오기</button>}</div>;
  }
  return <Image key={`${imageId}-${attempt}`} src={`/api/wardrobe/${id}/image?v=${encodeURIComponent(imageId)}&retry=${attempt}`} alt={`${name} 사진`} width={800} height={1000} unoptimized onError={() => setFailedImage(imageId)} />;
}

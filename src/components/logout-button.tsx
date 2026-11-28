"use client";

import { useFormStatus } from "react-dom";
import { logout } from "@/app/(auth)/actions";
import styles from "./auth.module.css";

function LogoutSubmit() {
  const { pending } = useFormStatus();
  return <button type="submit" className={styles.secondaryButton} disabled={pending}>{pending ? "로그아웃 중…" : "로그아웃"}</button>;
}

export function LogoutButton() {
  return <form action={logout}><LogoutSubmit /></form>;
}

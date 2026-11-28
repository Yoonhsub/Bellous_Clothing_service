"use client";

import Image from "next/image";
import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { saveWardrobeItem } from "@/app/wardrobe/actions";
import { CATEGORIES, COLORS, SEASONS, STYLES, IMAGE_ACCEPT, MAX_IMAGE_BYTES } from "@/lib/wardrobe/options";
import type { WardrobeItem, WardrobeState } from "@/lib/wardrobe/types";
import { WardrobeImage, WardrobeHanger } from "./wardrobe-image";
import styles from "./wardrobe.module.css";

const initialState: WardrobeState = { status: "idle" };
const selectionFields = [
  { name: "category", label: "종류", options: CATEGORIES },
  { name: "color", label: "주색", options: COLORS },
  { name: "season", label: "계절", options: SEASONS },
  { name: "style", label: "스타일", options: STYLES },
] as const;

export function WardrobeForm({ id, item }: { id: string; item?: WardrobeItem }) {
  const [stableId] = useState(id);
  const [values, setValues] = useState({ name: item?.name ?? "", category: item?.category ?? "", color: item?.color ?? "", season: item?.season ?? "", style: item?.style ?? "", notes: item?.notes ?? "" });
  const [file, setFile] = useState<File | null>(null);
  const [imageId, setImageId] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");
  const [fileError, setFileError] = useState("");
  const [inputKey, setInputKey] = useState(0);
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

  const [state, action, pending] = useActionState(async (previous: WardrobeState, formData: FormData): Promise<WardrobeState> => {
    if (fileError) return { status: "error", message: "사진을 확인해 주세요.", fieldErrors: { image: fileError } };
    if (!file && !item?.image_id) return { status: "error", message: "옷 사진 한 장을 선택해 주세요.", fieldErrors: { image: "사진을 선택해 주세요." } };
    formData.set("id", stableId);
    formData.set("intent", item ? "edit" : "create");
    // React resets uncontrolled inputs after an action. Keep the selected File
    // here so retrying a failed upload does not require picking it again.
    formData.delete("image");
    if (file) { formData.set("image", file); formData.set("imageId", imageId); }
    try {
      return await saveWardrobeItem(previous, formData);
    } catch (error) {
      // Preserve Next's redirect control flow while making network failures retryable.
      if (error && typeof error === "object" && "digest" in error && typeof error.digest === "string" && error.digest.startsWith("NEXT_REDIRECT")) throw error;
      return { status: "error", message: "연결이 원활하지 않아요. 입력한 내용은 유지됩니다. 잠시 후 다시 저장해 주세요." };
    }
  }, initialState);

  function chooseFile(selected: File | null) {
    setFile(null); setPreviewUrl(""); setImageId(""); setFileError("");
    if (!selected) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(selected.type)) {
      setFileError("JPG, PNG, WebP 사진을 선택해 주세요."); return;
    }
    if (selected.size === 0 || selected.size > MAX_IMAGE_BYTES) {
      setFileError("0바이트보다 크고 5MB 이하인 사진을 선택해 주세요."); return;
    }
    setFile(selected); setImageId(crypto.randomUUID()); setPreviewUrl(URL.createObjectURL(selected));
  }

  const imageError = fileError || state.fieldErrors?.image;
  const cancelHref = item ? `/wardrobe/${stableId}` : "/wardrobe";
  return <form action={action} noValidate aria-busy={pending} className={styles.formPanel}>
    <input type="hidden" name="id" value={stableId} />
    <input type="hidden" name="intent" value={item ? "edit" : "create"} />
    <fieldset className={styles.formFields} disabled={pending}>
      <legend className={styles.srOnly}>{item ? "옷 정보 수정" : "옷 등록"}</legend>
      <div className={styles.uploadBlock}>
        <div className={styles.uploadPreview}>{previewUrl ? <Image src={previewUrl} alt="선택한 옷 사진 미리보기" width={800} height={1000} unoptimized /> : item?.image_id ? <WardrobeImage id={stableId} imageId={item.image_id} name={item.name} /> : <div className={styles.imageFallback}><WardrobeHanger /><p>사진 한 장에 옷 한 벌</p></div>}</div>
        <div className={styles.uploadFields}>
          <h2><label htmlFor="wardrobe-image">옷 사진{item?.image_id ? " 바꾸기" : ""}</label></h2>
          <p id="wardrobe-image-hint" className={styles.hint}>옷이 잘 보이는 사진 한 장을 골라 주세요.<br />JPG · PNG · WebP, 최대 5MB</p>
          <input key={inputKey} className={styles.fileInput} id="wardrobe-image" type="file" accept={IMAGE_ACCEPT} onChange={event => chooseFile(event.currentTarget.files?.[0] ?? null)} aria-invalid={!!imageError} aria-describedby={`wardrobe-image-hint${imageError ? " wardrobe-image-error" : ""}`} />
          {file && <><p className={styles.fileName}>선택한 사진: {file.name}</p><button type="button" className={styles.textButton} onClick={() => { chooseFile(null); setInputKey(key => key + 1); }}>선택 취소</button></>}
          {item?.image_id && !file && <p className={styles.hint}>새 사진을 선택하지 않으면 기존 사진이 유지돼요.</p>}
          {imageError && <p id="wardrobe-image-error" className={styles.fieldError} role="alert">{imageError}</p>}
        </div>
      </div>
      <div className={styles.field}>
        <label htmlFor="wardrobe-name">옷 이름</label>
        <input id="wardrobe-name" name="name" value={values.name} onChange={event => setValues(current => ({ ...current, name: event.target.value }))} maxLength={80} required placeholder="예: 아이보리 라운드 니트" aria-invalid={!!state.fieldErrors?.name} aria-describedby={state.fieldErrors?.name ? "wardrobe-name-error" : undefined} />
        {state.fieldErrors?.name && <p id="wardrobe-name-error" className={styles.fieldError}>{state.fieldErrors.name}</p>}
      </div>
      <div className={styles.formColumns}>
        {selectionFields.map(field => <div key={field.name} className={styles.field}>
          <label htmlFor={`wardrobe-${field.name}`}>{field.label}</label>
          <select id={`wardrobe-${field.name}`} name={field.name} value={values[field.name]} onChange={event => setValues(current => ({ ...current, [field.name]: event.target.value }))} required aria-invalid={!!state.fieldErrors?.[field.name]} aria-describedby={state.fieldErrors?.[field.name] ? `wardrobe-${field.name}-error` : undefined}>
            <option value="">선택해 주세요</option>
            {field.options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
          {state.fieldErrors?.[field.name] && <p id={`wardrobe-${field.name}-error`} className={styles.fieldError}>{state.fieldErrors[field.name]}</p>}
        </div>)}
      </div>
      <div className={styles.field}>
        <label htmlFor="wardrobe-notes">메모 <span className={styles.hint}>(선택)</span></label>
        <textarea id="wardrobe-notes" name="notes" value={values.notes} onChange={event => setValues(current => ({ ...current, notes: event.target.value }))} maxLength={500} rows={4} placeholder="핏이나 소재, 자주 입는 상황을 기록해 보세요." aria-invalid={!!state.fieldErrors?.notes} aria-describedby="wardrobe-notes-hint" />
        <p id="wardrobe-notes-hint" className={styles.hint}>최대 500자 · {values.notes.length}/500</p>
        {state.fieldErrors?.notes && <p className={styles.fieldError}>{state.fieldErrors.notes}</p>}
      </div>
      {state.message && <p role={state.status === "error" ? "alert" : "status"} className={state.status === "error" ? styles.errorMessage : styles.successMessage}>{state.message}</p>}
      <div className={styles.actions}><Link href={cancelHref} className={styles.secondaryLink} aria-disabled={pending} onClick={event => { if (pending) event.preventDefault(); }}>취소</Link><button type="submit" className={styles.primaryButton} disabled={pending}>{pending ? "저장 중…" : item ? "변경 내용 저장" : "내 옷장에 등록"}</button></div>
    </fieldset>
  </form>;
}

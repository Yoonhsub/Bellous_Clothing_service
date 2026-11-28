import "server-only";
import { readText } from "@/lib/auth/validation";
import { normalizeWardrobeImage } from "./image";
import { WARDROBE_BUCKET } from "./options";
import { isUuid, validateWardrobeFields } from "./validation";
import type { WardrobeClient, WardrobeImage, WardrobeState } from "./types";

function failure(message: string, itemId?: string): WardrobeState {
  return { status: "error", message, itemId };
}

export function isOwnedImagePath(image: Pick<WardrobeImage, "path" | "id" | "item_id" | "extension" | "user_id">, userId: string) {
  return image.user_id === userId && isUuid(image.id) && isUuid(image.item_id)
    && ["jpg", "png", "webp"].includes(image.extension)
    && image.path === `${userId}/${image.item_id}/${image.id}.${image.extension}`;
}

// The journal survives partial network failures. Never remove storage metadata
// with SQL: first delete through Storage, then let the RPC verify it is absent.
export async function cleanupWardrobeImages(supabase: WardrobeClient, userId: string, itemId?: string) {
  const { data: images, error } = await supabase.rpc("list_wardrobe_cleanup", { p_item_id: itemId ?? null });
  if (error) return false;
  let complete = true;
  for (const image of images ?? []) {
    if (!isOwnedImagePath(image, userId)) { complete = false; continue; }
    try {
      const { error: removeError } = await supabase.storage.from(WARDROBE_BUCKET).remove([image.path]);
      if (removeError) { complete = false; continue; }
      const { error: finishError } = await supabase.rpc("finish_wardrobe_image_cleanup", { p_image_id: image.id });
      if (finishError) complete = false;
    } catch { complete = false; }
  }
  const result = await supabase.rpc("list_wardrobe_cleanup", { p_item_id: itemId ?? null });
  return complete && !result.error && result.data?.length === 0;
}

export async function saveWardrobe(supabase: WardrobeClient, userId: string, form: FormData): Promise<WardrobeState> {
  const id = readText(form, "id");
  const intent = readText(form, "intent");
  if (!isUuid(id) || !["create", "edit"].includes(intent)) return failure("요청을 확인하지 못했어요. 화면을 새로고침해 주세요.");
  const validation = validateWardrobeFields(form);
  if (!validation.valid) return { status: "error", message: "입력한 내용을 확인해 주세요.", fieldErrors: validation.fieldErrors, itemId: id };
  const candidate = form.get("image");
  const file = candidate instanceof File && (candidate.size > 0 || candidate.name !== "") ? candidate : null;
  const imageId = readText(form, "imageId");
  if (file && !isUuid(imageId)) return failure("사진을 다시 선택해 주세요.", id);

  const { data: existing, error: lookupError } = await supabase.from("wardrobe_items").select("*").eq("id", id).eq("user_id", userId).maybeSingle();
  if (lookupError) return failure("옷 정보를 확인하지 못했어요. 다시 시도해 주세요.", id);
  if (intent === "edit" && !existing) return failure("옷을 찾을 수 없어요. 옷장에서 다시 선택해 주세요.", id);
  if (existing?.deleting) return failure("삭제 중인 옷이에요. 옷장에서 삭제를 마무리해 주세요.", id);
  if (!existing?.image_id && !file) return { ...failure("옷이 잘 보이는 사진 한 장을 선택해 주세요.", id), fieldErrors: { image: "사진 한 장이 필요해요." } };

  let bytes: Buffer | null = null;
  if (file) {
    try { bytes = await normalizeWardrobeImage(file); }
    catch (error) {
      const message = error instanceof Error ? error.message : "사진을 읽지 못했어요. 다른 사진을 선택해 주세요.";
      return { ...failure(message, id), fieldErrors: { image: message } };
    }
  }

  if (!existing) {
    const { error } = await supabase.from("wardrobe_items").insert({ id, user_id: userId, ...validation.values });
    if (error) {
      // A response may have been lost or two submissions may share an operation ID.
      // Only an existing row owned by this user permits an idempotent retry.
      const retry = await supabase.from("wardrobe_items").select("id").eq("id", id).eq("user_id", userId).maybeSingle();
      if (retry.error || !retry.data) return failure("옷을 저장하지 못했어요. 다시 시도해 주세요.", id);
    }
  }
  const { data: item, error: updateError } = await supabase.from("wardrobe_items").update(validation.values)
    .eq("id", id).eq("user_id", userId).eq("deleting", false).select("*").single();
  if (updateError || !item) return failure("옷 정보를 저장하지 못했어요. 다시 시도해 주세요.", id);

  if (bytes && item.image_id !== imageId) {
    const prepared = await supabase.rpc("prepare_wardrobe_image", { p_item_id: id, p_image_id: imageId, p_extension: "webp" }).single();
    if (prepared.error || !prepared.data || !isOwnedImagePath(prepared.data, userId)) {
      return failure("사진 저장을 준비하지 못했어요. 사진을 다시 선택한 뒤 시도해 주세요.", id);
    }
    const image = prepared.data;
    if (image.status !== "pending") return failure("이 사진 요청은 이미 처리됐어요. 사진을 다시 선택해 주세요.", id);
    const upload = await supabase.storage.from(WARDROBE_BUCKET).upload(image.path, bytes, {
      contentType: "image/webp", cacheControl: "0", upsert: false,
    });
    if (upload.error) {
      // An immutable object may already exist after a lost upload response.
      // Compare bytes before completing that exact operation; never overwrite it.
      const retry = await supabase.storage.from(WARDROBE_BUCKET).download(image.path);
      if (retry.error || !retry.data || !bytes.equals(Buffer.from(await retry.data.arrayBuffer()))) {
        return failure("사진을 업로드하지 못했어요. 선택한 사진을 유지한 채 다시 저장해 주세요. 옷 정보는 보관되어 있어요.", id);
      }
    }
    const activated = await supabase.rpc("activate_wardrobe_image", { p_item_id: id, p_image_id: imageId }).single();
    if (activated.error) return failure("사진은 업로드했지만 등록을 마무리하지 못했어요. 같은 사진으로 다시 저장해 주세요.", id);
  }

  // Cleanup failure must not undo a successful save. The wardrobe banner exposes
  // durable cleanup rows and lets the owner retry without losing the new image.
  const cleaned = await cleanupWardrobeImages(supabase, userId, id).catch(() => false);
  return { status: "success", message: "옷을 저장했어요.", itemId: id, cleanupPending: !cleaned };
}

export async function deleteWardrobe(supabase: WardrobeClient, userId: string, id: string): Promise<WardrobeState> {
  if (!isUuid(id)) return failure("옷을 다시 선택해 주세요.");
  const existing = await supabase.from("wardrobe_items").select("id").eq("id", id).eq("user_id", userId).maybeSingle();
  if (existing.error) return failure("옷 정보를 확인하지 못했어요. 다시 시도해 주세요.", id);
  if (!existing.data) return { status: "success", message: "옷이 삭제되었어요." };
  const started = await supabase.rpc("begin_wardrobe_delete", { p_item_id: id });
  if (started.error) return failure("삭제를 시작하지 못했어요. 다시 시도해 주세요.", id);
  const cleaned = await cleanupWardrobeImages(supabase, userId, id);
  if (!cleaned) return failure("사진 삭제가 아직 완료되지 않았어요. 삭제 다시 시도를 눌러 마무리해 주세요.", id);
  const finished = await supabase.rpc("finish_wardrobe_delete", { p_item_id: id });
  if (finished.error) return failure("사진 정리는 끝났지만 옷 삭제를 마무리하지 못했어요. 다시 시도해 주세요.", id);
  return { status: "success", message: "옷과 사진을 삭제했어요." };
}

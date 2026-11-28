import { NextResponse, type NextRequest } from "next/server";
import { createRouteClient } from "@/lib/supabase/route";
import { WARDROBE_BUCKET } from "@/lib/wardrobe/options";
import { isUuid } from "@/lib/wardrobe/validation";
import { isOwnedImagePath } from "@/lib/wardrobe/service";

export const runtime = "nodejs";

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { supabase, withSession } = createRouteClient(request);
  const respond = (status: number) => withSession(new NextResponse(null, { status }));
  try {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return respond(401);
    const { id } = await context.params;
    if (!isUuid(id)) return respond(404);
    const result = await supabase.from("wardrobe_items").select("image_id")
      .eq("id", id).eq("user_id", data.user.id).eq("deleting", false).maybeSingle();
    if (result.error) return respond(503);
    if (!result.data?.image_id) return respond(404);
    const image = await supabase.from("wardrobe_images").select("*")
      .eq("id", result.data.image_id).eq("user_id", data.user.id).eq("item_id", id).eq("status", "active").maybeSingle();
    if (image.error) return respond(503);
    if (!image.data || !isOwnedImagePath(image.data, data.user.id)) return respond(404);
    const file = await supabase.storage.from(WARDROBE_BUCKET).download(image.data.path);
    if (file.error || !file.data) return respond(404);
    const contentType = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" }[image.data.extension];
    return withSession(new NextResponse(new Uint8Array(await file.data.arrayBuffer()), {
      headers: {
        "Content-Type": contentType ?? "application/octet-stream",
        "Content-Disposition": `inline; filename="bellous-wardrobe.${image.data.extension}"`,
        "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store",
        "Vary": "Cookie", "Cross-Origin-Resource-Policy": "same-origin",
      },
    }));
  } catch { return respond(503); }
}

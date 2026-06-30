import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase";
import { resolveRole } from "@/lib/server-auth";

export const runtime = "nodejs";

const MAX_BYTES = 15 * 1024 * 1024; // 15MB
const ALLOWED_IMAGE = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const ALLOWED_VIDEO = ["video/mp4", "video/webm", "video/quicktime"];

// Sube una foto/video a la galería (cualquier rol no-spectator). multipart/form-data.
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "Formulario inválido" }, { status: 400 });

  const token = String(form.get("token") ?? "");
  const title = String(form.get("title") ?? "").trim();
  const uploadedBy = String(form.get("uploadedBy") ?? "").trim() || "Anónimo";
  const file = form.get("file");

  const svc = createServiceClient();
  const role = await resolveRole(svc, params.id, token);
  if (role.role === "spectator")
    return NextResponse.json({ error: "Necesitas un enlace válido para subir contenido" }, { status: 403 });

  if (!(file instanceof File)) return NextResponse.json({ error: "Falta el archivo" }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "El archivo es muy grande (máx 15MB)" }, { status: 400 });

  const isImage = ALLOWED_IMAGE.includes(file.type);
  const isVideo = ALLOWED_VIDEO.includes(file.type);
  if (!isImage && !isVideo)
    return NextResponse.json({ error: "Formato no soportado" }, { status: 400 });

  const ext = file.name.split(".").pop()?.toLowerCase().slice(0, 8) || (isImage ? "jpg" : "mp4");
  const storagePath = `${params.id}/${crypto.randomUUID()}.${ext}`;

  const { error: upErr } = await svc.storage
    .from("media")
    .upload(storagePath, await file.arrayBuffer(), { contentType: file.type, upsert: false });
  if (upErr) return NextResponse.json({ error: upErr.message }, { status: 500 });

  const { data: pub } = svc.storage.from("media").getPublicUrl(storagePath);

  const { error: insErr } = await svc.from("media_items").insert({
    tournament_id: params.id,
    type: isImage ? "image" : "video",
    storage_path: storagePath,
    url: pub.publicUrl,
    title: title ? title.slice(0, 150) : null,
    uploaded_by: uploadedBy.slice(0, 40),
  });
  if (insErr) return NextResponse.json({ error: insErr.message }, { status: 500 });

  return NextResponse.json({ ok: true });
}

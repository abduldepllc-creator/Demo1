import { readLocalImage } from "@/lib/storage";

/** Photos uploaded while using the local test database. */
export async function GET(_: Request, { params }: { params: Promise<{ name: string }> }) {
  const image = await readLocalImage((await params).name);
  if (!image) return new Response("Not found", { status: 404 });
  return new Response(image.bytes, {
    headers: {
      "Content-Type": image.type,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

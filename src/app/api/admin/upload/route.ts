import { isAdmin } from "@/lib/auth";
import { storeImage } from "@/lib/storage";

const MAX_BYTES = 4 * 1024 * 1024;

/** Receives one image as the request body. */
export async function POST(request: Request) {
  if (!(await isAdmin())) return Response.json({ message: "Log in again." }, { status: 401 });
  // Other websites must not be able to upload with the admin's cookie.
  const origin = request.headers.get("origin");
  if (
    !origin ||
    !URL.canParse(origin) ||
    new URL(origin).host !== (request.headers.get("x-forwarded-host") ?? request.headers.get("host"))
  ) {
    return Response.json({ message: "Not allowed." }, { status: 403 });
  }
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES) {
    return Response.json({ message: "This image is too large." }, { status: 413 });
  }
  const bytes = Buffer.from(await request.arrayBuffer());
  if (bytes.length > MAX_BYTES)
    return Response.json({ message: "This image is too large." }, { status: 413 });
  try {
    const url = await storeImage(bytes);
    if (!url) return Response.json({ message: "Use a JPG, PNG or WebP image." }, { status: 415 });
    return Response.json({ url });
  } catch (error) {
    console.error("Upload failed:", error);
    return Response.json(
      { message: 'The image was not saved. Check the storage bucket "media".' },
      { status: 500 },
    );
  }
}

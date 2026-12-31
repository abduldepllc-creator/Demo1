const MAX_SIDE = 1600;

const encode = (canvas: HTMLCanvasElement, type: string) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.86));

/** Makes a photo smaller in the browser and uploads it. Returns its address. */
export async function uploadImage(file: File): Promise<string> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error(`${file.name} is not a photo this browser can open. Use JPG, PNG or WebP.`);
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  // Browsers that cannot write WebP answer with a PNG, which may be large.
  let blob = await encode(canvas, "image/webp");
  if (blob && blob.type !== "image/webp" && blob.size > 2_000_000) blob = await encode(canvas, "image/jpeg");
  if (!blob) throw new Error(`${file.name} could not be read.`);

  let response: Response;
  try {
    response = await fetch("/api/admin/upload", {
      method: "POST",
      headers: { "Content-Type": blob.type },
      body: blob,
    });
  } catch {
    throw new Error("The upload was interrupted. Check your internet and try again.");
  }
  const result = (await response.json().catch(() => ({}))) as { url?: string; message?: string };
  if (!response.ok || !result.url) throw new Error(result.message ?? "The upload failed. Please try again.");
  return result.url;
}

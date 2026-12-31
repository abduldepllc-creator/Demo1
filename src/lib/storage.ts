import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { DbError, getSecretClient, localFolder, usesSupabase } from "@/lib/db";

/** Uploaded photos: Supabase Storage, or a local folder for the test database. */

const BUCKET = "media";
const uploads = path.join(/*turbopackIgnore: true*/ localFolder, "uploads");

const types = { webp: "image/webp", jpg: "image/jpeg", png: "image/png" };

/** Looks at the file itself, because names and types can lie. */
function detect(bytes: Buffer): keyof typeof types | null {
  if (
    bytes.subarray(0, 4).toString("latin1") === "RIFF" &&
    bytes.subarray(8, 12).toString("latin1") === "WEBP"
  ) {
    return "webp";
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  if (bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return "png";
  return null;
}

/** Saves an image and returns its address, or null when it is not an image. */
export async function storeImage(bytes: Buffer): Promise<string | null> {
  const type = detect(bytes);
  if (!type) return null;
  const name = `${randomUUID()}.${type}`;

  if (!usesSupabase) {
    await mkdir(uploads, { recursive: true });
    await writeFile(path.join(/*turbopackIgnore: true*/ uploads, name), bytes);
    return `/media/${name}`;
  }
  const bucket = getSecretClient().storage.from(BUCKET);
  const { error } = await bucket.upload(name, bytes, { contentType: types[type], cacheControl: "31536000" });
  if (error) throw new DbError(error.message);
  return bucket.getPublicUrl(name).data.publicUrl;
}

export async function readLocalImage(name: string) {
  const match = /^[0-9a-f-]{36}\.(webp|jpg|png)$/.exec(name);
  if (usesSupabase || !match) return null;
  try {
    const bytes = await readFile(path.join(/*turbopackIgnore: true*/ uploads, name));
    return { bytes: new Uint8Array(bytes), type: types[match[1] as keyof typeof types] };
  } catch {
    return null;
  }
}

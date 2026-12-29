import crypto from "node:crypto";

export const ALLOWED_PHOTO_FORMATS = ["jpg", "jpeg", "png", "webp"] as const;
export const MAX_PHOTOS_PER_PROPERTY = 5;
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

export function getCloudinaryConfig() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim() || "";
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim() || "";
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim() || "";
  return { cloudName, apiKey, apiSecret };
}

export function getAgencyPhotoFolder(orgId: string): string {
  const env = process.env.NODE_ENV === "production" ? "prod" : "dev";
  return `tervix/${env}/${orgId}`;
}

export function signCloudinaryParams(
  params: Record<string, string | number>,
  apiSecret: string
): string {
  const toSign = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join("&");
  return crypto.createHash("sha1").update(`${toSign}${apiSecret}`).digest("hex");
}

export function createSignedUploadPayload(orgId: string) {
  const { cloudName, apiKey, apiSecret } = getCloudinaryConfig();
  if (!cloudName || !apiKey || !apiSecret) {
    return null;
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const folder = getAgencyPhotoFolder(orgId);
  const allowed_formats = ALLOWED_PHOTO_FORMATS.join(",");
  const signature = signCloudinaryParams(
    { allowed_formats, folder, timestamp },
    apiSecret
  );

  return {
    cloudName,
    apiKey,
    timestamp,
    signature,
    folder,
    allowedFormats: allowed_formats,
  };
}

export function extractAgencyPublicId(
  url: string,
  orgId: string,
  cloudNameOverride?: string
): string | null {
  const cloudName = cloudNameOverride ?? getCloudinaryConfig().cloudName;
  if (!cloudName || !url) return null;

  const folder = getAgencyPhotoFolder(orgId);
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:" || parsed.hostname !== "res.cloudinary.com") {
    return null;
  }

  const prefix = `/${cloudName}/image/upload/`;
  if (!parsed.pathname.startsWith(prefix)) return null;

  const rest = parsed.pathname.slice(prefix.length).replace(/^v\d+\//, "");
  if (!rest.startsWith(`${folder}/`) || rest.includes("..")) return null;

  const publicId = rest.replace(/\.[a-zA-Z0-9]+$/, "");
  return publicId.startsWith(`${folder}/`) ? publicId : null;
}

export function isValidAgencyPhotoUrl(
  url: string,
  orgId: string,
  cloudNameOverride?: string
): boolean {
  return extractAgencyPublicId(url, orgId, cloudNameOverride) !== null;
}

export async function deleteCloudinaryPhotosByUrls(
  urls: string[],
  orgId: string
): Promise<void> {
  if (!urls || urls.length === 0) return;
  const { cloudName, apiKey, apiSecret } = getCloudinaryConfig();
  if (!cloudName || !apiKey || !apiSecret) return;

  const publicIds = Array.from(
    new Set(
      urls
        .map((url) => extractAgencyPublicId(url, orgId, cloudName))
        .filter((id): id is string => Boolean(id))
    )
  );

  await Promise.all(
    publicIds.map(async (publicId) => {
      try {
        const timestamp = Math.floor(Date.now() / 1000);
        const signature = signCloudinaryParams(
          { public_id: publicId, timestamp },
          apiSecret
        );
        const body = new URLSearchParams({
          public_id: publicId,
          timestamp: String(timestamp),
          api_key: apiKey,
          signature,
        });
        await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/destroy`, {
          method: "POST",
          body,
        });
      } catch (err) {
        console.error(
          "Cloudinary delete failed:",
          err instanceof Error ? err.message : "unknown error"
        );
      }
    })
  );
}

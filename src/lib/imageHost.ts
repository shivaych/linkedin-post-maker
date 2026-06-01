// Uploads PNG buffers to catbox.moe — free, no auth, indefinite retention.
// Returns the public URL or undefined on failure.
//
// We use this so Slack incoming webhooks can render images inline (webhook
// API has no file upload; it only supports image_url against a public host).

const CATBOX_URL = "https://catbox.moe/user/api.php";

export async function uploadPng(buf: Buffer, filename = "draft.png"): Promise<string | undefined> {
  try {
    const fd = new FormData();
    fd.append("reqtype", "fileupload");
    fd.append("fileToUpload", new Blob([new Uint8Array(buf)], { type: "image/png" }), filename);
    const res = await fetch(CATBOX_URL, { method: "POST", body: fd });
    if (!res.ok) {
      console.warn(`[host] catbox HTTP ${res.status}`);
      return undefined;
    }
    const url = (await res.text()).trim();
    if (!url.startsWith("http")) {
      console.warn(`[host] catbox bad response: ${url.slice(0, 80)}`);
      return undefined;
    }
    return url;
  } catch (err) {
    console.warn(`[host] catbox upload failed:`, (err as Error).message);
    return undefined;
  }
}

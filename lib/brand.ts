export async function getBrandLogoDataUrl(request: Request): Promise<string> {
  const response = await fetch(new URL("/focusroom-logo.png", request.url));
  if (!response.ok) {
    throw new Error("The FocusRoom logo could not be loaded.");
  }

  const bytes = new Uint8Array(await response.arrayBuffer());
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }

  return `data:image/png;base64,${btoa(binary)}`;
}

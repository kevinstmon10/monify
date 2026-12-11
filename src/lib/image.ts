/**
 * Reduce una foto (p. ej. de un ticket) a JPEG de hasta ~`maxBytes`, bajando calidad y tamaño
 * hasta que quepa. Devuelve un data URL listo para guardar en Firestore.
 */
export async function compressImage(file: File, maxBytes = 220_000): Promise<string> {
  const bitmap = await createImageBitmap(file).catch(async () => {
    // Safari antiguo: cargar con <img>.
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  });
  const w0 = "width" in bitmap ? bitmap.width : 0;
  const h0 = "height" in bitmap ? bitmap.height : 0;
  let side = 1600;
  for (let attempt = 0; attempt < 8; attempt++) {
    const scale = Math.min(1, side / Math.max(w0, h0));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(w0 * scale);
    canvas.height = Math.round(h0 * scale);
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap as CanvasImageSource, 0, 0, canvas.width, canvas.height);
    for (const q of [0.8, 0.65, 0.5]) {
      const url = canvas.toDataURL("image/jpeg", q);
      // Tamaño aproximado en bytes del data URL (base64 ≈ 4/3).
      if (url.length * 0.75 <= maxBytes) return url;
    }
    side = Math.round(side * 0.75);
  }
  throw new Error("image-too-large");
}

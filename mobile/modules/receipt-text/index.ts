import { requireOptionalNativeModule } from "expo";

const native = requireOptionalNativeModule<{ recognize(uri: string): Promise<string[]>; recognizePdf(uri: string): Promise<string[]> }>("ReceiptText");

/** Líneas de texto de la foto (Vision, en el teléfono). Vacío si el módulo no está compilado. */
export async function recognizeText(uri: string): Promise<string[]> {
  return native ? native.recognize(uri) : [];
}

/** Renglones de un PDF (hasta 30 páginas), leídos en el teléfono. */
export async function recognizePdf(uri: string): Promise<string[]> {
  return native ? native.recognizePdf(uri) : [];
}

import type { Translator } from "@core/i18n";

/** Mensaje de error legible para operaciones de Firestore. */
export function saveErrorMessage(err: unknown, t: Translator): string {
  const code = (err as { code?: string })?.code;
  return code === "permission-denied" ? t("common.errorPermission") : t("common.errorSave");
}

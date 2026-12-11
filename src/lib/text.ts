/** Primera letra en mayúscula ("diciembre de 2026" -> "Diciembre de 2026"). */
export const capitalize = (s: string) => (s ? s[0].toLocaleUpperCase() + s.slice(1) : s);

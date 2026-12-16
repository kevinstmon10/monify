import { useEffect } from "react";
import { Appearance, useColorScheme } from "react-native";
import { useFinance } from "./finance";

/** Aplica la apariencia del perfil (la misma que en la web): sistema, claro u oscuro. */
export function useThemeMode() {
  const mode = useFinance().profile?.themeMode;
  useEffect(() => {
    Appearance.setColorScheme(mode === "light" || mode === "dark" ? mode : "unspecified");
  }, [mode]);
}

/** Tema activo. useColorScheme sigue reportando el de iOS tras setColorScheme, así que el perfil manda. */
export function useIsDark() {
  const mode = useFinance().profile?.themeMode;
  const system = useColorScheme();
  return mode === "dark" || (mode !== "light" && system === "dark");
}

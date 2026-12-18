import { Children, type ReactNode } from "react";
import { StyleSheet, Text as RNText, View, type ColorValue, type TextProps, type TextStyle } from "react-native";
import { colors } from "./theme";

/**
 * Modo discreto: `money` devuelve "•••••" entre dos marcas invisibles. En avisos y notificaciones se ve "•••••";
 * en pantalla este Text cambia esa parte (y su signo, si lo tiene) por asteriscos difuminados: no se adivina ni el monto ni si es negativo.
 */
export const HIDE = "\u2063";
export const hiddenMoney = `${HIDE}•••••${HIDE}`;
const FAKE = "******";
// Signo pegado antes del monto ("-", "−", "+"), con espacio opcional: también se oculta.
const SIGN = /[-−+]\s?$/;

const hasHidden = (v: unknown) => typeof v === "string" && v.includes(HIDE);

export function Text({ children, style, accessibilityLabel, ...props }: TextProps) {
  const list = Children.toArray(children);
  if (!list.some(hasHidden) && !hasHidden(accessibilityLabel)) return <RNText style={style} accessibilityLabel={accessibilityLabel} {...props}>{children}</RNText>;
  const flat = StyleSheet.flatten(style) ?? {};
  // Color neutro: el rojo o el verde dirían si el monto es negativo.
  const color = colors.muted;
  const size = flat.fontSize ?? 17;
  const out: ReactNode[] = [];
  let plain = "";
  list.forEach((c, i) => {
    if (typeof c !== "string") return void out.push(c);
    c.split(HIDE).forEach((part, j) => {
      // Las partes impares son montos ocultos.
      if (j % 2) {
        const last = out[out.length - 1];
        if (typeof last === "string" && SIGN.test(last)) out[out.length - 1] = last.replace(SIGN, "");
        out.push(<Blurred key={`${i}-${j}`} color={color} size={size} weight={flat.fontWeight} />);
      }
      else if (part) out.push(part);
      plain += j % 2 ? part : part.replace(SIGN, "");
    });
  });
  // VoiceOver lee "•••••", como antes, sin el signo.
  const label = accessibilityLabel?.split(HIDE).join("") ?? (list.every((c) => typeof c === "string") ? plain : undefined);
  return (
    <RNText style={style} accessibilityLabel={label} {...props}>
      {out}
    </RNText>
  );
}

/**
 * Monto difuminado en línea con el texto. iOS no difumina texto: se dibuja el monto falso fuera del recuadro
 * (recortado) y solo su sombra borrosa cae en su lugar.
 */
function Blurred({ color, size, weight }: { color: ColorValue; size: number; weight?: TextStyle["fontWeight"] }) {
  const w = Math.round(size * 0.55 * FAKE.length);
  const h = Math.round(size * 1.25);
  // La vista interna cruza el recuadro (si quedara toda fuera, React Native no la dibuja); el texto queda en su mitad izquierda, recortada.
  const far = w + 8;
  return (
    <View style={{ width: w, height: h, overflow: "hidden" }}>
      <View style={{ position: "absolute", left: -far, top: 0, width: far * 2, height: h, shadowColor: color, shadowOpacity: 1, shadowRadius: Math.max(2.5, size / 8), shadowOffset: { width: far, height: size * 0.32 } }}>
        <RNText style={{ color, fontSize: size, fontWeight: weight }} numberOfLines={1}>
          {FAKE}
        </RNText>
      </View>
    </View>
  );
}

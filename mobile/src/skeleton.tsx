import { useEffect, type ReactNode } from "react";
import { Animated, Easing, View, type DimensionValue, type StyleProp, type ViewStyle } from "react-native";
import { useReduceMotion } from "./motion";
import { colors } from "./theme";
import { Card } from "./ui";

// Un solo pulso para todos los bloques: laten a la vez, como en iOS.
const pulse = new Animated.Value(1);
let running = false;
function startPulse() {
  if (running) return;
  running = true;
  const to = (v: number) => Animated.timing(pulse, { toValue: v, duration: 750, easing: Easing.inOut(Easing.ease), useNativeDriver: true });
  Animated.loop(Animated.sequence([to(0.45), to(1)])).start();
}

/** Bloque gris que late mientras carga. `h` null: el alto sale del estilo (por ejemplo `aspectRatio`). */
export function Bone({ w = "100%", h = 14, r = 7, style }: { w?: DimensionValue; h?: number | null; r?: number; style?: StyleProp<ViewStyle> }) {
  const reduce = useReduceMotion();
  useEffect(() => {
    if (!reduce) startPulse();
  }, [reduce]);
  return <Animated.View style={[{ width: w, height: h ?? undefined, borderRadius: r, backgroundColor: colors.border, opacity: reduce ? 0.7 : pulse }, style]} />;
}

/** Contenedor de la carga: VoiceOver lo anuncia como "Cargando" una vez. */
function Loading({ children, label }: { children: ReactNode; label: string }) {
  return (
    <View accessible accessibilityLabel={label} accessibilityState={{ busy: true }} style={{ gap: 12 }}>
      {children}
    </View>
  );
}

function RowBone() {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 }}>
      <Bone w={44} h={44} r={22} />
      <View style={{ flex: 1, gap: 8 }}>
        <Bone w="60%" />
        <Bone w="35%" h={11} />
      </View>
      <Bone w={70} />
    </View>
  );
}

/** Resumen: la tarjeta principal y un par de tarjetas. */
export function HomeSkeleton({ label }: { label: string }) {
  return (
    <Loading label={label}>
      <Card style={{ gap: 12 }}>
        <Bone w="45%" />
        <Bone w="70%" h={40} r={10} />
        <Bone w="85%" h={12} />
        <View style={{ height: 1, backgroundColor: colors.border, marginVertical: 4 }} />
        <Bone w="55%" />
      </Card>
      <Card>
        <Bone w="40%" h={16} />
        <RowBone />
        <RowBone />
      </Card>
      <View style={{ flexDirection: "row", gap: 12 }}>
        <Card style={{ flex: 1, gap: 10 }}>
          <Bone w="70%" h={16} />
          <Bone h={8} r={4} />
          <Bone w="60%" h={11} />
        </Card>
        <Card style={{ flex: 1, alignItems: "center", gap: 10 }}>
          <Bone w={96} h={96} r={48} />
        </Card>
      </View>
    </Loading>
  );
}

/** Lista de movimientos. */
export function RowsSkeleton({ label, rows = 6 }: { label: string; rows?: number }) {
  return (
    <Loading label={label}>
      <Bone w="40%" style={{ marginTop: 12, marginLeft: 16 }} />
      <Card style={{ paddingVertical: 4 }}>
        {Array.from({ length: rows }, (_, i) => (
          <RowBone key={i} />
        ))}
      </Card>
    </Loading>
  );
}

/** Cuentas: total y tarjetas con forma de tarjeta de crédito. */
export function CardsSkeleton({ label }: { label: string }) {
  return (
    <Loading label={label}>
      <Card style={{ gap: 12 }}>
        <Bone w="40%" />
        <Bone w="60%" h={32} r={9} />
      </Card>
      <Bone h={null} r={22} style={{ aspectRatio: 1.75 }} />
      <Bone h={null} r={22} style={{ aspectRatio: 1.75 }} />
    </Loading>
  );
}

/** Ahorro: total y reglas. */
export function ListSkeleton({ label }: { label: string }) {
  return (
    <Loading label={label}>
      <Card style={{ gap: 12 }}>
        <Bone w="40%" />
        <Bone w="55%" h={32} r={9} />
      </Card>
      <Card style={{ paddingVertical: 4 }}>
        <RowBone />
        <RowBone />
        <RowBone />
      </Card>
    </Loading>
  );
}

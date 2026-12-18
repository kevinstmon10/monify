import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import * as Haptics from "expo-haptics";
import { disableNetwork, enableNetwork } from "firebase/firestore";
import { db } from "./lib/firebase";
import { usePref } from "./prefs";
import { colors } from "./theme";
import { AccessibilityInfo, Animated, Easing, PanResponder, Pressable, StyleSheet, View, type PressableProps, type StyleProp, type TextProps, type ViewStyle } from "react-native";
import { Text } from "./hiddenText";

/** Sube cada vez que la pantalla vuelve a verse o se refresca: las animaciones se repiten (las pestañas no se desmontan). */
export const MotionKey = createContext(0);

// Las pestañas nativas no avisan "enfocada" a la pantalla de dentro: la barra de pestañas sube este contador y las pantallas lo leen.
let tabFocus = 0;
const tabListeners = new Set<() => void>();
export function bumpTabFocus() {
  tabFocus++;
  tabListeners.forEach((l) => l());
}
export const useTabFocus = () =>
  useSyncExternalStore(
    (l) => (tabListeners.add(l), () => tabListeners.delete(l)),
    () => tabFocus,
  );

/** true si iOS tiene "Reducir movimiento": entonces nada se anima, los valores aparecen ya puestos. */
export function useReduceMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduce);
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduce);
    return () => sub.remove();
  }, []);
  return reduce;
}

/** Monto que cuenta hasta su valor al aparecer y cuando cambia. */
export function CountUp({ value, format, ...props }: TextProps & { value: number; format: (n: number) => string }) {
  const reduce = useReduceMotion();
  const [anim] = useState(() => new Animated.Value(0));
  const [shown, setShown] = useState(0);
  const key = useContext(MotionKey);
  // Al volver a la pantalla cuenta desde 0; si solo cambia el valor, desde el anterior.
  useEffect(() => {
    if (!reduce) anim.setValue(0);
  }, [anim, key, reduce]);
  useEffect(() => {
    const id = anim.addListener(({ value: v }) => setShown(Math.round(v)));
    if (reduce) anim.setValue(value);
    else Animated.timing(anim, { toValue: value, duration: 800, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    return () => anim.removeListener(id);
  }, [anim, value, reduce, key]);
  // Lectores de pantalla oyen el valor final, no los intermedios.
  return (
    <Text accessibilityLabel={format(value)} {...props}>
      {format(reduce ? value : shown)}
    </Text>
  );
}

/** Desde dónde entran las filas: 1 = desde la derecha (mes siguiente), -1 = desde la izquierda, 0 = desde abajo. */
export const SlideFrom = createContext(0);

/** Aparece con un leve desvanecido y deslizamiento; `index` escalona una lista. */
export function Appear({ index = 0, still, style, children }: { index?: number; still?: boolean; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const reduce = useReduceMotion() || !!still;
  const [anim] = useState(() => new Animated.Value(0));
  const key = useContext(MotionKey);
  const from = useContext(SlideFrom);
  useEffect(() => {
    if (reduce) return anim.setValue(1);
    anim.setValue(0);
    Animated.timing(anim, { toValue: 1, duration: 420, delay: Math.min(index, 8) * (from ? 35 : 70), easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [anim, index, reduce, key, from]);
  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [from ? 0 : 24, 0] });
  const translateX = anim.interpolate({ inputRange: [0, 1], outputRange: [from * 60, 0] });
  return <Animated.View style={[style, { opacity: anim, transform: [{ translateX }, { translateY }] }]}>{children}</Animated.View>;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Botón que se encoge un poco al tocarlo y rebota al soltarlo. */
export function ScalePress({ style, children, onPressIn, onPressOut, ...props }: Omit<PressableProps, "style" | "children"> & { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const reduce = useReduceMotion();
  const [scale] = useState(() => new Animated.Value(1));
  const to = (v: number) => Animated.spring(scale, { toValue: v, useNativeDriver: true, speed: 40, bounciness: v === 1 ? 10 : 0 }).start();
  return (
    <AnimatedPressable
      {...props}
      onPressIn={(e) => {
        if (!reduce) to(0.97);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        to(1);
        onPressOut?.(e);
      }}
      style={[style, { transform: [{ scale }] }]}
    >
      {children}
    </AnimatedPressable>
  );
}

/** Escala que sube con un resorte mientras `on` (tarjeta levantada al mantener presionado). */
export function useLift(on: boolean) {
  const reduce = useReduceMotion();
  const [v] = useState(() => new Animated.Value(1));
  useEffect(() => {
    Animated.spring(v, { toValue: on && !reduce ? 1.05 : 1, useNativeDriver: true, speed: 16, bounciness: 8 }).start();
  }, [v, on, reduce]);
  return v;
}

/** Ancho animado (0-1) para barras de progreso: se llenan suavemente. */
export function useFill(ratio: number) {
  const reduce = useReduceMotion();
  const [anim] = useState(() => new Animated.Value(0));
  const key = useContext(MotionKey);
  useEffect(() => {
    if (reduce) return anim.setValue(ratio);
    anim.setValue(0);
    Animated.timing(anim, { toValue: ratio, duration: 800, delay: 150, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [anim, ratio, reduce, key]);
  return anim.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] });
}

/**
 * Clave de animación de una pantalla y su "estirar para refrescar": las animaciones se repiten al volver a la pestaña
 * y al refrescar. Refrescar reabre la conexión con Firestore (los datos llegan en vivo; útil tras "Sin conexión").
 */
export function useScreenMotion() {
  const [refreshes, setRefreshes] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const key = useTabFocus() + refreshes;
  async function refresh() {
    setRefreshing(true);
    try {
      await disableNetwork(db);
      await enableNetwork(db);
    } catch {
      // Sin red: se siguen mostrando los datos guardados.
    } finally {
      setRefreshing(false);
      setRefreshes((k) => k + 1);
    }
  }
  return { key, refreshing, refresh };
}

/** Avance 0→1 de una gráfica al aparecer (dona que gira, barras que crecen). Vuelve a dibujarse al volver a la pantalla. */
export function useDraw(duration = 900) {
  const reduce = useReduceMotion();
  const key = useContext(MotionKey);
  const [anim] = useState(() => new Animated.Value(0));
  const [p, setP] = useState(1);
  useEffect(() => {
    if (reduce) return;
    const id = anim.addListener(({ value }) => setP(value));
    anim.setValue(0);
    Animated.timing(anim, { toValue: 1, duration, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    return () => anim.removeListener(id);
  }, [anim, duration, reduce, key]);
  return reduce ? 1 : p;
}

/** Sacudida corta (para un presupuesto rebasado): devuelve el desplazamiento horizontal. */
export function useShake(active: boolean) {
  const reduce = useReduceMotion();
  const key = useContext(MotionKey);
  const [x] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!active || reduce) return;
    const step = (v: number) => Animated.timing(x, { toValue: v, duration: 55, useNativeDriver: true });
    Animated.sequence([Animated.delay(900), step(6), step(-6), step(4), step(-4), step(0)]).start();
  }, [x, active, reduce, key]);
  return x;
}

/** Al ocultar o mostrar montos (botón del ojo), el contenido se desvanece y vuelve en vez de cambiar de golpe. */
export function useHiddenFade() {
  const hidden = usePref("hidden") === true;
  const reduce = useReduceMotion();
  const [o] = useState(() => new Animated.Value(1));
  const first = useRef(true);
  useEffect(() => {
    if (first.current) return void (first.current = false);
    if (reduce) return;
    o.setValue(0.15);
    Animated.timing(o, { toValue: 1, duration: 320, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [hidden, o, reduce]);
  return o;
}

const CONFETTI = ["#F59E0B", "#10B981", "#3B82F6", "#EF4444", "#8B5CF6", "#EC4899"];

/** Confeti que cae una vez (meta cumplida). No bloquea toques. */
export function Confetti({ run }: { run: boolean }) {
  const reduce = useReduceMotion();
  const [bits] = useState(() =>
    Array.from({ length: 36 }, (_, i) => ({
      x: Math.random(),
      drift: (Math.random() - 0.5) * 120,
      spin: (Math.random() - 0.5) * 900,
      delay: Math.random() * 350,
      color: CONFETTI[i % CONFETTI.length],
      w: 6 + Math.random() * 6,
      v: new Animated.Value(0),
    })),
  );
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!run || reduce) return;
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Animated.parallel(bits.map((b) => Animated.timing(b.v, { toValue: 1, duration: 1800, delay: b.delay, easing: Easing.in(Easing.quad), useNativeDriver: true }))).start();
  }, [run, reduce, bits]);
  if (!run || reduce) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {bits.map((b, i) => (
        <Animated.View
          key={i}
          style={{
            position: "absolute",
            top: -20,
            left: b.x * width,
            width: b.w,
            height: b.w * 1.6,
            borderRadius: 2,
            backgroundColor: b.color,
            opacity: b.v.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0] }),
            transform: [
              { translateY: b.v.interpolate({ inputRange: [0, 1], outputRange: [0, 700] }) },
              { translateX: b.v.interpolate({ inputRange: [0, 1], outputRange: [0, b.drift] }) },
              { rotate: b.v.interpolate({ inputRange: [0, 1], outputRange: ["0deg", `${b.spin}deg`] }) },
            ],
          }}
        />
      ))}
    </View>
  );
}

/** Palomita grande al terminar algo (guardar un movimiento). Llama `onDone` cuando acaba (o al instante con Reducir movimiento). */
export function SuccessCheck({ onDone }: { onDone: () => void }) {
  const reduce = useReduceMotion();
  const [v] = useState(() => new Animated.Value(0));
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (reduce) return done.current();
    Animated.sequence([Animated.spring(v, { toValue: 1, useNativeDriver: true, speed: 18, bounciness: 12 }), Animated.delay(280)]).start(() => done.current());
  }, [v, reduce]);
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center" }]}>
      <Animated.View
        style={{
          width: 120,
          height: 120,
          borderRadius: 60,
          backgroundColor: colors.income,
          alignItems: "center",
          justifyContent: "center",
          opacity: v,
          transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }],
          shadowColor: "#000",
          shadowOpacity: 0.2,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: 6 },
        }}
      >
        <Text style={{ color: "#FFFFFF", fontSize: 64, fontWeight: "800", marginTop: -4 }}>✓</Text>
      </Animated.View>
    </View>
  );
}

/**
 * Fila que se desliza: a la derecha descubre "Editar" y a la izquierda "Eliminar". Solo toma gestos horizontales,
 * así el desplazamiento vertical de la lista sigue igual.
 */
export function SwipeRow({ children, onEdit, onDelete, editLabel, deleteLabel }: { children: ReactNode; onEdit: () => void; onDelete: () => void; editLabel: string; deleteLabel: string }) {
  const W = 88;
  const [x] = useState(() => new Animated.Value(0));
  const snap = (to: number) => Animated.spring(x, { toValue: to, useNativeDriver: false, speed: 20, bounciness: 4 }).start();
  // La posición en reposo vive en el offset del valor animado: el gesto solo suma su desplazamiento.
  const [pan] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.6,
      // Una vez tomado el gesto horizontal, la lista no se lo quita.
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => x.extractOffset(),
      onPanResponderMove: (_, g) => x.setValue(g.dx),
      onPanResponderRelease: (_, g) => {
        x.flattenOffset();
        x.stopAnimation((end) => {
          const to = end > W / 2 ? W : end < -W / 2 ? -W : 0;
          if (to !== 0 && Math.abs(end - g.dx - to) > 1) void Haptics.selectionAsync();
          Animated.spring(x, { toValue: to, useNativeDriver: false, speed: 20, bounciness: 4 }).start();
        });
      },
      onPanResponderTerminate: () => {
        x.flattenOffset();
        Animated.spring(x, { toValue: 0, useNativeDriver: false }).start();
      },
    }),
  );
  const shown = x.interpolate({ inputRange: [-W * 1.3, W * 1.3], outputRange: [-W * 1.3, W * 1.3], extrapolate: "clamp" });
  const act = (fn: () => void) => () => {
    snap(0);
    fn();
  };
  return (
    <View>
      <View style={[StyleSheet.absoluteFill, { flexDirection: "row", justifyContent: "space-between" }]}>
        <Pressable accessibilityRole="button" onPress={act(onEdit)} style={{ width: W, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ color: colors.onPrimary, fontWeight: "700" }}>{editLabel}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={act(onDelete)} style={{ width: W, backgroundColor: colors.expense, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ color: "#FFFFFF", fontWeight: "700" }}>{deleteLabel}</Text>
        </Pressable>
      </View>
      <Animated.View
        {...pan.panHandlers}
        // VoiceOver: las acciones de deslizar también están como acciones del elemento.
        accessibilityActions={[{ name: "edit", label: editLabel }, { name: "delete", label: deleteLabel }]}
        onAccessibilityAction={(e) => (e.nativeEvent.actionName === "edit" ? onEdit() : onDelete())}
        style={{ backgroundColor: colors.card, transform: [{ translateX: shown }] }}
      >
        {children}
      </Animated.View>
    </View>
  );
}

/** Reflejo de luz que cruza una tarjeta una vez al aparecer (como en Wallet). Va dentro de una vista con overflow hidden. */
export function CardShine({ index = 0 }: { index?: number }) {
  const reduce = useReduceMotion();
  const key = useContext(MotionKey);
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduce) return;
    v.setValue(0);
    Animated.timing(v, { toValue: 1, duration: 900, delay: 450 + Math.min(index, 6) * 140, easing: Easing.inOut(Easing.quad), useNativeDriver: true }).start();
  }, [v, index, reduce, key]);
  if (reduce) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute",
        top: -80,
        bottom: -80,
        width: 70,
        left: 0,
        backgroundColor: "rgba(255,255,255,0.22)",
        transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [-160, 560] }) }, { rotate: "20deg" }],
      }}
    />
  );
}

/** Tarjeta que se inclina en 3D hacia donde está el dedo y vuelve con rebote al soltar. */
export function TiltPress({ style, children, onPressIn, onPressOut, ...props }: Omit<PressableProps, "style" | "children"> & { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const reduce = useReduceMotion();
  const [tilt] = useState(() => new Animated.ValueXY({ x: 0, y: 0 }));
  const [scale] = useState(() => new Animated.Value(1));
  const [size, setSize] = useState({ w: 1, h: 1 });
  const spring = (a: Animated.Value | Animated.ValueXY, to: number | { x: number; y: number }, bounce = 0) =>
    Animated.spring(a as Animated.Value, { toValue: to as number, useNativeDriver: true, speed: 30, bounciness: bounce }).start();
  return (
    <AnimatedPressable
      {...props}
      onLayout={(e) => setSize({ w: e.nativeEvent.layout.width || 1, h: e.nativeEvent.layout.height || 1 })}
      onPressIn={(e) => {
        if (!reduce) {
          // -1 a 1 desde el centro: la orilla tocada se hunde.
          const x = (e.nativeEvent.locationX / size.w) * 2 - 1;
          const y = (e.nativeEvent.locationY / size.h) * 2 - 1;
          spring(tilt, { x, y });
          spring(scale, 0.97);
        }
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        spring(tilt, { x: 0, y: 0 }, 12);
        spring(scale, 1, 10);
        onPressOut?.(e);
      }}
      style={[
        style,
        {
          transform: [
            { perspective: 800 },
            { rotateY: tilt.x.interpolate({ inputRange: [-1, 1], outputRange: ["-9deg", "9deg"] }) },
            { rotateX: tilt.y.interpolate({ inputRange: [-1, 1], outputRange: ["9deg", "-9deg"] }) },
            { scale },
          ],
        },
      ]}
    >
      {children}
    </AnimatedPressable>
  );
}

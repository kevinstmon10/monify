import { BRAND_LOGOS } from "@core/brandLogos";
import type { Brand } from "@core/brands";
import Svg, { Path } from "react-native-svg";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useFinance } from "./finance";
import { createContext, useContext, useState, type ComponentProps, type ReactNode } from "react";
import { ActionSheetIOS, Alert, Animated, RefreshControl, FlatList, Modal, Platform, Pressable, StyleSheet, Switch, TextInput, useColorScheme, View, type StyleProp, type TextInputProps, type ViewStyle, type ColorValue } from "react-native";
import { Text } from "./hiddenText";
import { iconSymbol } from "@core/defaults";
import { normalizeText } from "@core/utils/filters";
import { formatAmountTyping } from "@core/utils/money";
import { colors, hex, lines } from "./theme";
import { MotionKey, ScalePress, useFill, useHiddenFade, useScreenMotion, useShake } from "./motion";

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type IconName = ComponentProps<typeof MaterialIcons>["name"];

/** Nombre de Material Symbols (web, "local_cafe") -> MaterialIcons de Expo ("local-cafe"). */
export function materialName(icon: string | undefined): IconName {
  const name = iconSymbol(icon).replace(/_/g, "-");
  return (name in MaterialIcons.glyphMap ? name : "category") as IconName;
}

export function Icon({ name, size = 22, color = colors.muted }: { name: IconName; size?: number; color?: ColorValue }) {
  return <MaterialIcons name={name} size={size} color={color as string} />;
}

/** Círculo de color con el icono de la categoría. */
export function CatIcon({ icon, color, size = 40 }: { icon?: string; color?: ColorValue; size?: number }) {
  const c = color ?? colors.faint;
  // Fondo con el mismo color al 13 %: funciona igual con colores de categoría y con los dinámicos del tema.
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size, borderRadius: size / 2, alignItems: "center", justifyContent: "center", overflow: "hidden" }}
    >
      <View style={[StyleSheet.absoluteFill, { backgroundColor: c, opacity: 0.13 }]} />
      <MaterialIcons name={materialName(icon)} size={size * 0.5} color={c as string} />
    </View>
  );
}

/** Insignia de una marca (servicio o banco): su logotipo, o sus iniciales si no hay, sobre su color. */
export function BrandIcon({ brand, size = 40 }: { brand: Brand; size?: number }) {
  const n = brand.label.length;
  const logo = BRAND_LOGOS[brand.id];
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: brand.color, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.border }}
    >
      {logo ? (
        <Svg width={size * 0.54} height={size * 0.54} viewBox="0 0 24 24">
          <Path d={logo.d} fill={brand.fg ?? "#FFFFFF"} />
        </Svg>
      ) : (
        <Text style={{ color: brand.fg ?? "#FFFFFF", fontWeight: "800", fontSize: size * (n <= 1 ? 0.48 : n === 2 ? 0.38 : n === 3 ? 0.3 : 0.24), letterSpacing: -0.3 }} numberOfLines={1}>
          {brand.label}
        </Text>
      )}
    </View>
  );
}

/** Pantalla con scroll que respeta la barra superior translúcida de iOS. */
export function Screen({ children, padded = true, scrollEnabled, refreshable }: { children: ReactNode; padded?: boolean; scrollEnabled?: boolean; refreshable?: boolean }) {
  const { key, refreshing, refresh } = useScreenMotion();
  const fade = useHiddenFade();
  return (
    <MotionKey.Provider value={key}>
    <Animated.ScrollView
      refreshControl={refreshable ? <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary as string} /> : undefined}
      scrollEnabled={scrollEnabled}
      style={{ flex: 1, backgroundColor: colors.bg, opacity: fade }}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
      contentContainerStyle={[padded && { padding: 16 }, { gap: 12, paddingBottom: 48 }]}
    >
      {children}
    </Animated.ScrollView>
    </MotionKey.Provider>
  );
}

/** Dentro de una cuadrícula (Resumen): la tarjeta crece hasta la altura de la de al lado, sin dejar hueco debajo. */
export const CardFill = createContext(false);

export function Card({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  const fill = useContext(CardFill) && { flexGrow: 1 };
  const inner = <CardFill.Provider value={false}>{children}</CardFill.Provider>;
  if (onPress)
    return (
      <ScalePress accessibilityRole="button" onPress={onPress} style={[s.card, fill, style]}>
        {inner}
      </ScalePress>
    );
  return <View style={[s.card, fill, style]}>{inner}</View>;
}

export function Title({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 8 }}>
      <Text style={s.title}>{children}</Text>
      {right}
    </View>
  );
}

export function Muted({ children, style }: { children: ReactNode; style?: StyleProp<any> }) {
  return <Text style={[{ color: colors.muted, fontSize: 14 }, style]}>{children}</Text>;
}

export function Big({ children, color = colors.text }: { children: ReactNode; color?: ColorValue }) {
  return <Text style={{ fontSize: 30, fontWeight: "700", color, letterSpacing: -0.5 }}>{children}</Text>;
}

/** Fila de lista: icono, título, subtítulo y valor a la derecha. */
export function Row({
  left,
  title,
  subtitle,
  right,
  onPress,
  onLongPress,
  last,
  dim,
}: {
  left?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  right?: ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  last?: boolean;
  dim?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole={onPress ? "button" : undefined}
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={!onPress && !onLongPress}
      style={({ pressed }) => [s.row, !last && s.rowBorder, pressed && { backgroundColor: colors.soft }, dim && { opacity: 0.55 }]}
    >
      {left}
      <View style={{ flex: 1, minWidth: 0 }}>
        {typeof title === "string" ? (
          <Text style={s.rowTitle} numberOfLines={1}>
            {title}
          </Text>
        ) : (
          title
        )}
        {subtitle ? (
          typeof subtitle === "string" ? (
            <Text style={s.rowSub} numberOfLines={2}>
              {subtitle}
            </Text>
          ) : (
            subtitle
          )
        ) : null}
      </View>
      {right}
      {onPress && !right ? <Icon name="chevron-right" color={colors.faint} /> : null}
    </Pressable>
  );
}

/** Tarjeta con filas dentro (las filas llevan su propio padding). */
/** Cifra secundaria con icono y etiqueta (Ingresos/Gastos, Tienes/Debes): el icono evita depender solo del color. */
export function Stat({ icon, label, value, color }: { icon: IconName; label: string; value: string; color: ColorValue }) {
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`} style={{ flex: 1, backgroundColor: colors.soft, borderRadius: 12, padding: 12, gap: 2 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
        <Icon name={icon} size={16} color={color} />
        <Muted style={{ fontSize: 13 }}>{label}</Muted>
      </View>
      <Text style={{ fontSize: 17, fontWeight: "700", color, fontVariant: ["tabular-nums"] }} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </View>
  );
}

/** Encabezado de grupo al estilo de iOS, con un dato o una acción opcional a la derecha. */
export function SectionHeader({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 4, marginHorizontal: 16, minHeight: 24 }}>
      <Text accessibilityRole="header" style={{ fontSize: 13, fontWeight: "600", color: colors.muted, textTransform: "uppercase", letterSpacing: 0.5 }}>
        {title}
      </Text>
      {right}
    </View>
  );
}

export function ListCard({ children }: { children: ReactNode }) {
  const fill = useContext(CardFill) && { flexGrow: 1 };
  return (
    <View style={[s.card, fill, { padding: 0, overflow: "hidden" }]}>
      <CardFill.Provider value={false}>{children}</CardFill.Provider>
    </View>
  );
}

export function Button({
  label,
  onPress,
  kind = "primary",
  icon,
  disabled,
  small,
}: {
  label: string;
  onPress: () => void;
  kind?: "primary" | "secondary" | "danger";
  icon?: IconName;
  disabled?: boolean;
  small?: boolean;
}) {
  const bg = kind === "primary" ? colors.primary : kind === "danger" ? colors.expenseSoft : colors.card;
  const fg = kind === "primary" ? colors.onPrimary : kind === "danger" ? colors.expense : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        s.button,
        small && { paddingVertical: 8, paddingHorizontal: 12, minHeight: 44 },
        { backgroundColor: bg },
        kind === "secondary" && { borderWidth: 1, borderColor: colors.border },
        (pressed || disabled) && { opacity: 0.6 },
      ]}
    >
      {icon && <Icon name={icon} size={small ? 18 : 20} color={fg} />}
      <Text style={{ color: fg, fontWeight: "600", fontSize: small ? 14 : 16 }}>{label}</Text>
    </Pressable>
  );
}

/** Botón de icono para la barra superior. */
export function HeaderButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={10} style={{ padding: 4 }}>
      <Icon name={icon} size={26} color={colors.primary} />
    </Pressable>
  );
}

export function Field({ label, error, help, ...props }: TextInputProps & { label: string; error?: string; help?: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.faint}
        accessibilityLabel={label}
        {...props}
        style={[s.input, error ? { borderColor: lines.expense } : null, props.style]}
      />
      {error ? <Text style={s.error}>{error}</Text> : help ? <Text style={s.help}>{help}</Text> : null}
    </View>
  );
}

/** Campo de monto: agrupa miles mientras se escribe ("1000" -> "1,000"). */
export function AmountField({ value, onChangeText, ...props }: Omit<TextInputProps, "value" | "onChangeText"> & { label: string; error?: string; help?: string; value: string; onChangeText: (v: string) => void }) {
  const { numLocale } = useFinance();
  return <Field keyboardType="decimal-pad" {...props} value={formatAmountTyping(value, numLocale)} onChangeText={(v) => onChangeText(formatAmountTyping(v, numLocale))} />;
}

export function Label({ children }: { children: ReactNode }) {
  return <Text style={s.label}>{children}</Text>;
}

export function ErrorText({ children }: { children: ReactNode }) {
  return children ? <Text style={s.error}>{children}</Text> : null;
}

export function Help({ children }: { children: ReactNode }) {
  return <Text style={s.help}>{children}</Text>;
}

/** Opciones en píldoras; para pocas opciones (tipo, frecuencia, modo...). */
export function Chips<T extends string>({
  items,
  value,
  onChange,
}: {
  items: { value: T; label: string }[];
  value: string;
  onChange: (v: T) => void;
}) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {items.map((it) => {
        const on = it.value === value;
        return (
          <Pressable
            key={it.value}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(it.value)}
            style={({ pressed }) => [s.chip, on && { backgroundColor: colors.primary, borderColor: "transparent" }, pressed && { opacity: 0.6 }]}
          >
            <Text style={{ color: on ? colors.onPrimary : colors.text, fontWeight: on ? "600" : "400" }}>{it.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export interface SelectOption {
  value: string;
  label: string;
  /** 1 = subcategoría (se muestra con sangría). */
  depth?: number;
  icon?: string;
  color?: string;
  /** Si se da, se muestra su insignia en lugar del icono. */
  brand?: Brand;
  hint?: string;
}

/** Selector que abre una hoja con la lista (para listas largas: categorías, cuentas). */
export function SelectField({
  label,
  value,
  options,
  onChange,
  placeholder = "—",
  noneLabel,
  error,
  help,
  searchable,
}: {
  label: string;
  value: string;
  options: SelectOption[];
  onChange: (v: string) => void;
  placeholder?: string;
  /** Si se da, añade una opción vacía con este texto. */
  noneLabel?: string;
  error?: string;
  help?: string;
  searchable?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const current = options.find((o) => o.value === value);
  const list = [...(noneLabel ? [{ value: "", label: noneLabel }] : []), ...options].filter(
    (o) => !q || normalizeText(o.label).includes(normalizeText(q)),
  );
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${current?.label ?? placeholder}`}
        onPress={() => setOpen(true)}
        style={[s.input, { flexDirection: "row", alignItems: "center", gap: 10 }, error ? { borderColor: lines.expense } : null]}
      >
        {current?.brand ? <BrandIcon brand={current.brand} size={28} /> : current?.icon !== undefined && <CatIcon icon={current.icon} color={current.color} size={28} />}
        <Text style={{ flex: 1, fontSize: 17, color: current ? colors.text : colors.faint }} numberOfLines={1}>
          {current?.label ?? (value === "" && noneLabel ? noneLabel : placeholder)}
        </Text>
        <Icon name="unfold-more" color={colors.faint} />
      </Pressable>
      {help && !error ? <Text style={s.help}>{help}</Text> : null}
      <ErrorText>{error}</ErrorText>
      <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
          <View style={s.sheetHeader}>
            <Text style={{ fontSize: 17, fontWeight: "600", color: colors.text }}>{label}</Text>
            <Pressable accessibilityRole="button" onPress={() => setOpen(false)} hitSlop={10}>
              <Text style={{ color: colors.primary, fontSize: 17 }}>OK</Text>
            </Pressable>
          </View>
          {searchable && (
            <TextInput
              value={q}
              onChangeText={setQ}
              placeholder="Buscar"
              placeholderTextColor={colors.faint}
              style={[s.input, { marginHorizontal: 16, marginBottom: 8 }]}
              clearButtonMode="while-editing"
            />
          )}
          <FlatList
            data={list}
            keyExtractor={(o) => o.value || "__none"}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingBottom: 40 }}
            renderItem={({ item: o }) => {
              const on = o.value === value;
              return (
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  onPress={() => {
                    onChange(o.value);
                    setOpen(false);
                    setQ("");
                  }}
                  style={({ pressed }) => [s.option, { paddingLeft: 16 + (o.depth ?? 0) * 28 }, pressed && { backgroundColor: colors.soft }]}
                >
                  {o.brand ? <BrandIcon brand={o.brand} size={32} /> : o.icon !== undefined && <CatIcon icon={o.icon} color={o.color} size={32} />}
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 17, color: colors.text }}>{o.label}</Text>
                    {o.hint ? <Text style={s.help}>{o.hint}</Text> : null}
                  </View>
                  {on && <Icon name="check" color={colors.primary} />}
                </Pressable>
              );
            }}
          />
        </View>
      </Modal>
    </View>
  );
}

/** Primera letra en mayúscula ("diciembre de 2026" → "Diciembre de 2026"); textTransform capitalize pondría "De". */
export const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);

/** Fecha (millis a mediodía local) con el selector compacto nativo. */
export function DateField({ label, value, onChange, minimumDate, help, error }: { label: string; value: number; onChange: (ms: number) => void; minimumDate?: number; help?: string; error?: string }) {
  const { locale } = useFinance();
  const scheme = useColorScheme();
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 44 }}>
        <Text style={s.label}>{label}</Text>
        <DateTimePicker
          value={new Date(value)}
          mode="date"
          display={Platform.OS === "ios" ? "compact" : "default"}
          minimumDate={minimumDate !== undefined ? new Date(minimumDate) : undefined}
          accentColor={hex("primary", scheme === "dark")}
          locale={locale}
          onValueChange={(_, d) => onChange(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12).getTime())}
        />
      </View>
      {error ? <Text style={s.error}>{error}</Text> : help ? <Text style={s.help}>{help}</Text> : null}
    </View>
  );
}

export function SwitchRow({ label, help, value, onChange }: { label: string; help?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 16, color: colors.text }}>{label}</Text>
        {help ? <Text style={s.help}>{help}</Text> : null}
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.primary }} accessibilityLabel={label} />
    </View>
  );
}

/** `shake`: se sacude una vez al aparecer (presupuesto rebasado). */
export function Progress({ ratio, color = colors.primary, height = 8, shake }: { ratio: number; color?: ColorValue; height?: number; shake?: boolean }) {
  const fill = useFill(Math.max(0, Math.min(1, ratio)));
  const x = useShake(!!shake);
  return (
    <Animated.View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(Math.max(0, Math.min(1, ratio)) * 100) }}
      style={{ height, borderRadius: height / 2, backgroundColor: colors.soft, overflow: "hidden", transform: [{ translateX: x }] }}
    >
      <Animated.View style={{ width: fill, height, backgroundColor: color, borderRadius: height / 2 }} />
    </Animated.View>
  );
}

export function Empty({ icon = "inbox", title, desc, action }: { icon?: IconName; title: string; desc?: string; action?: ReactNode }) {
  return (
    <View style={{ alignItems: "center", paddingVertical: 32, paddingHorizontal: 24, gap: 8 }}>
      <Icon name={icon} size={40} color={colors.faint} />
      <Text style={{ fontSize: 17, fontWeight: "600", color: colors.text, textAlign: "center" }}>{title}</Text>
      {desc ? <Text style={[s.help, { textAlign: "center", fontSize: 14 }]}>{desc}</Text> : null}
      {action}
    </View>
  );
}

/** Pareja etiqueta/valor en una línea. */
export function KV({ k, v, color }: { k: string; v: string; color?: ColorValue }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
      <Text style={{ color: colors.muted, flex: 1 }}>{k}</Text>
      <Text style={{ color: color ?? colors.text, fontWeight: "600" }}>{v}</Text>
    </View>
  );
}

/** Confirmación nativa (para borrar y acciones irreversibles). */
export function confirm(title: string, message: string, okLabel: string, onOk: () => void, cancelLabel = "Cancelar") {
  Alert.alert(title, message, [
    { text: cancelLabel, style: "cancel" },
    { text: okLabel, style: "destructive", onPress: onOk },
  ]);
}

export interface SheetAction {
  label: string;
  onPress: () => void;
  destructive?: boolean;
}

/** Menú de acciones nativo (hoja inferior en iOS). */
export function actionSheet(title: string, actions: SheetAction[], cancelLabel = "Cancelar") {
  if (Platform.OS === "ios") {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title,
        options: [...actions.map((a) => a.label), cancelLabel],
        cancelButtonIndex: actions.length,
        destructiveButtonIndex: actions.map((a, i) => (a.destructive ? i : -1)).filter((i) => i >= 0),
      },
      (i) => actions[i]?.onPress(),
    );
  } else {
    Alert.alert(title, undefined, [...actions.map((a) => ({ text: a.label, onPress: a.onPress, style: a.destructive ? ("destructive" as const) : undefined })), { text: cancelLabel, style: "cancel" }]);
  }
}

/** Mensaje de error de guardado con el texto de la web. */
export function showSaveError(e: unknown, t: (k: "common.errorSave" | "common.errorPermission") => string) {
  console.error(e);
  const code = (e as { code?: string })?.code;
  Alert.alert(t(code === "permission-denied" ? "common.errorPermission" : "common.errorSave"));
}

export const s = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: 16, padding: 16, gap: 8, borderCurve: "continuous" },
  title: { fontSize: 20, fontWeight: "700", color: colors.text },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12, minHeight: 56 },
  rowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  rowTitle: { fontSize: 16, color: colors.text },
  rowSub: { fontSize: 13, color: colors.muted, marginTop: 2 },
  label: { color: colors.muted, fontWeight: "600", fontSize: 14 },
  input: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 17, minHeight: 48, color: colors.text },
  error: { color: colors.expense, fontSize: 13 },
  help: { color: colors.muted, fontSize: 13 },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, minHeight: 44, justifyContent: "center" },
  button: { flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", paddingVertical: 14, paddingHorizontal: 18, borderRadius: 14, minHeight: 48 },
  sheetHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 16 },
  option: { flexDirection: "row", alignItems: "center", gap: 12, paddingRight: 16, paddingVertical: 12, minHeight: 52 },
});

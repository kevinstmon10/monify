import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Image, Keyboard, Modal, Pressable, View } from "react-native";
import { Text } from "./hiddenText";
import { getReceipt } from "@core/services/finance";
import { recognizeText } from "../modules/receipt-text";
import { useFinance } from "./finance";
import { db } from "./lib/firebase";
import { colors } from "./theme";
import { actionSheet, Button, Muted } from "./ui";

/** Cambio pendiente de la foto: se aplica al guardar el movimiento (igual que la web). */
export type ReceiptChange = { kind: "keep" } | { kind: "new"; dataUrl: string } | { kind: "remove" };

/** Igual que src/lib/image.ts de la web: JPEG de hasta ~220 KB para que quepa en Firestore. */
const MAX_BYTES = 220_000;

async function compress(asset: ImagePicker.ImagePickerAsset): Promise<{ dataUrl: string; uri: string }> {
  const long = Math.max(asset.width, asset.height);
  for (const side of [1600, 1200, 900, 700]) {
    const scale = Math.min(1, side / long);
    const ctx = ImageManipulator.manipulate(asset.uri).resize({ width: Math.round(asset.width * scale) });
    const ref = await ctx.renderAsync();
    for (const compress of [0.75, 0.6, 0.45]) {
      const out = await ref.saveAsync({ compress, format: SaveFormat.JPEG, base64: true });
      if (out.base64 && out.base64.length * 0.75 <= MAX_BYTES) return { dataUrl: `data:image/jpeg;base64,${out.base64}`, uri: out.uri };
    }
  }
  throw new Error("La foto no se pudo reducir lo suficiente");
}

/** Foto del ticket: tomarla o elegirla, verla en grande y quitarla. Al tomarla, lee su texto. */
export function ReceiptField({
  txId,
  sharedId,
  hasReceipt,
  value,
  onChange,
  onRead,
  autoOpen,
}: {
  txId?: string;
  sharedId?: string;
  hasReceipt?: boolean;
  value: ReceiptChange;
  onChange: (v: ReceiptChange) => void;
  /** Líneas de texto leídas de la foto recién tomada o elegida. */
  onRead?: (lines: string[]) => void;
  /** Abrir la cámara al aparecer (atajo "Escanear ticket"). */
  autoOpen?: "camera";
}) {
  const { uid, t } = useFinance();
  const [stored, setStored] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [zoom, setZoom] = useState(false);

  useEffect(() => {
    setStored(null);
    if (!txId || !hasReceipt) return;
    let alive = true;
    setBusy(true);
    getReceipt(db, uid, txId, sharedId)
      .then((d) => alive && setStored(d))
      .catch((e) => console.error(e))
      .finally(() => alive && setBusy(false));
    return () => {
      alive = false;
    };
  }, [txId, sharedId, hasReceipt, uid]);

  useEffect(() => {
    if (!autoOpen) return;
    // Tras la animación de la hoja modal; antes iOS no presenta la cámara.
    const timer = setTimeout(() => void pick(autoOpen), 700);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpen]);

  const shown = value.kind === "new" ? value.dataUrl : value.kind === "remove" ? null : stored;

  async function pick(source: "camera" | "library") {
    try {
      if (source === "camera" && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return;
      const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 1 };
      const res = source === "camera" ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
      if (res.canceled || !res.assets[0]) return;
      setBusy(true);
      const { dataUrl, uri } = await compress(res.assets[0]);
      onChange({ kind: "new", dataUrl });
      if (onRead) {
        const lines = await recognizeText(uri).catch(() => [] as string[]);
        if (lines.length) onRead(lines);
      }
    } catch (e) {
      console.error(e);
      Alert.alert(t("receipt.error"));
    } finally {
      setBusy(false);
    }
  }

  // iOS descarta el selector si se abre mientras el menú aún se está cerrando.
  const later = (source: "camera" | "library") => () => setTimeout(() => void pick(source), 400);
  const choose = () => {
    Keyboard.dismiss();
    actionSheet(t("receipt.add"), [
      { label: t("receipt.camera"), onPress: later("camera") },
      { label: t("receipt.library"), onPress: later("library") },
    ], t("common.cancel"));
  };

  if (busy)
    return (
      <View style={{ flexDirection: "row", gap: 8, alignItems: "center", paddingVertical: 8 }}>
        <ActivityIndicator />
        <Muted>{t("receipt.processing")}</Muted>
      </View>
    );
  if (!shown) return <Button kind="secondary" icon="add-a-photo" label={t("receipt.add")} onPress={choose} />;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <Pressable accessibilityRole="imagebutton" accessibilityLabel={t("receipt.view")} onPress={() => setZoom(true)}>
        <Image source={{ uri: shown }} style={{ width: 64, height: 64, borderRadius: 10, borderWidth: 1, borderColor: colors.border }} />
      </Pressable>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={{ fontWeight: "600", color: colors.text }}>{t("receipt.attached")}</Text>
        <View style={{ flexDirection: "row", gap: 16 }}>
          <Pressable accessibilityRole="button" onPress={choose} hitSlop={8}>
            <Text style={{ color: colors.primary }}>{t("receipt.replace")}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => onChange({ kind: "remove" })} hitSlop={8}>
            <Text style={{ color: colors.expense }}>{t("receipt.remove")}</Text>
          </Pressable>
        </View>
      </View>
      <Modal visible={zoom} animationType="fade" presentationStyle="fullScreen" onRequestClose={() => setZoom(false)}>
        <Pressable accessibilityRole="button" accessibilityLabel={t("common.close")} onPress={() => setZoom(false)} style={{ flex: 1, backgroundColor: "#000", justifyContent: "center" }}>
          <Image source={{ uri: shown }} style={{ width: "100%", height: "100%" }} resizeMode="contain" />
        </Pressable>
      </Modal>
    </View>
  );
}

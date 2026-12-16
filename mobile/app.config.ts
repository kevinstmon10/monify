import type { ExpoConfig } from "expo/config";

// El esquema de URL de Google es el client ID de iOS al revés (GoogleService-Info.plist → REVERSED_CLIENT_ID).
const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? "";
const iosUrlScheme = `com.googleusercontent.apps.${iosClientId.replace(".apps.googleusercontent.com", "") || "missing"}`;

const config: ExpoConfig = {
  name: "Monify",
  slug: "monify",
  scheme: "monify",
  version: "1.0.0",
  orientation: "portrait",
  icon: "./assets/icon.png",
  userInterfaceStyle: "automatic",
  ios: {
    bundleIdentifier: "com.kevinmontoya.monify",
    supportsTablet: false,
    // Compartido con el widget y el reloj (solo el resumen ya formateado, ver modules/app-shortcuts).
    entitlements: { "com.apple.security.application-groups": ["group.com.kevinmontoya.monify"] },
  },
  plugins: [
    "expo-router",
    ["@react-native-google-signin/google-signin", { iosUrlScheme }],
    ["expo-local-authentication", { faceIDPermission: "Monify usa Face ID para proteger tus finanzas." }],
    [
      "expo-image-picker",
      {
        cameraPermission: "Monify usa la cámara para fotografiar tus tickets.",
        photosPermission: "Monify abre tus fotos para adjuntar un ticket.",
        microphonePermission: false,
      },
    ],
    "expo-quick-actions",
    "expo-sharing",
    // Solo notificaciones locales: sin el permiso de push, que el Apple ID gratuito no permite firmar.
    "./plugins/without-push",
    // Acciones para Siri y la app Atajos (App Intents).
    "./plugins/shortcuts",
    // Widgets (targets/widget) y app del Apple Watch (targets/watch).
    "@bacons/apple-targets",
  ],
};

export default config;

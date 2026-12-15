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
  userInterfaceStyle: "light",
  ios: { bundleIdentifier: "com.kevinmontoya.monify", supportsTablet: false },
  plugins: ["expo-router", ["@react-native-google-signin/google-signin", { iosUrlScheme }]],
};

export default config;

/** Widgets de inicio y pantalla bloqueada: leen el resumen que la app deja en el App Group. */
/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = (config) => ({
  type: "widget",
  name: "MonifyWidget",
  displayName: "Monify",
  deploymentTarget: "17.0",
  colors: { $accent: "#10B981", brand: "#10B981", expense: "#EF4444" },
  entitlements: { "com.apple.security.application-groups": config.ios.entitlements["com.apple.security.application-groups"] },
});

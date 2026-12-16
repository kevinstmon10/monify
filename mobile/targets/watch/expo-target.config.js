/** App del Apple Watch: ve "Puedes gastar hoy" y anota gastos (llegan al iPhone por WatchConnectivity). */
/** @type {import('@bacons/apple-targets/app.plugin').Config} */
module.exports = {
  type: "watch",
  name: "MonifyWatch",
  displayName: "Monify",
  deploymentTarget: "10.0",
  colors: { $accent: "#10B981", brand: "#10B981", expense: "#EF4444" },
};

// Corre las pruebas de firestore.rules en el emulador y, en Windows, cierra el proceso
// Java del emulador que a veces queda vivo (si no, la siguiente corrida encuentra el puerto ocupado).
import { spawnSync } from "node:child_process";

const run = spawnSync(
  'npx firebase emulators:exec --only firestore --project demo-monify "vitest run --config vitest.rules.mts"',
  { stdio: "inherit", shell: true },
);
if (run.error) console.error(run.error);

if (process.platform === "win32") {
  spawnSync(
    "powershell",
    [
      "-NoProfile",
      "-Command",
      "Get-CimInstance Win32_Process -Filter \"Name='java.exe'\" | Where-Object { $_.CommandLine -like '*cloud-firestore-emulator*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }",
    ],
    { stdio: "ignore" },
  );
}
process.exit(run.status ?? 1);

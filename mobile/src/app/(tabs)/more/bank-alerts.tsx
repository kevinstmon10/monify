import { ShortcutGuide } from "./applepay";

const STEPS = ["bankAlerts.step1", "bankAlerts.step2", "bankAlerts.step3", "bankAlerts.step4", "bankAlerts.step5", "bankAlerts.step6"] as const;

/** Cómo anotar cargos y depósitos desde los SMS o correos del banco con Atajos. */
export default function BankAlertsGuide() {
  return <ShortcutGuide title="bankAlerts.title" headline="bankAlerts.headline" desc="bankAlerts.desc" steps={STEPS} note="bankAlerts.note" />;
}

import { describe, expect, it } from "vitest";
import { accountForAlert, parseBankAlert } from "../utils/bankAlert";

describe("parseBankAlert", () => {
  it("lee compras con monto, comercio, tarjeta y banco", () => {
    expect(parseBankAlert("BBVA: Compra aprobada por $1,250.50 en OXXO SUCURSAL 23 con tu tarjeta *1234 el 12/03 a las 14:05.")).toEqual({ type: "expense", amount: 125050, merchant: "OXXO SUCURSAL 23", last4: "1234", bank: "bbva" });
    expect(parseBankAlert("Banorte: Se realizó compra por $350.00 MXN en WALMART con Tarjeta terminación 9876")).toEqual({ type: "expense", amount: 35000, merchant: "WALMART", last4: "9876", bank: "banorte" });
    expect(parseBankAlert("Santander: Cargo de 89.90 MXN en NETFLIX.COM, tarjeta x4455")).toMatchObject({ type: "expense", amount: 8990, merchant: "NETFLIX.COM", last4: "4455" });
  });

  it("lee depósitos y transferencias recibidas como ingreso", () => {
    expect(parseBankAlert("Recibiste un depósito de $5,000.00 en tu cuenta terminación 1111")).toMatchObject({ type: "income", amount: 500000, last4: "1111" });
    expect(parseBankAlert("Nu: Te enviaron $1,500 de JUAN PEREZ LOPEZ a tu cuenta.")).toMatchObject({ type: "income", amount: 150000, merchant: "JUAN PEREZ LOPEZ", bank: "nu" });
  });

  it("toma el primer monto, no el saldo", () => {
    expect(parseBankAlert("Retiro de efectivo por $800.00 en CAJERO BANAMEX. Saldo disponible $12,000.00")?.amount).toBe(80000);
  });

  it("ignora lo que no es un movimiento", () => {
    expect(parseBankAlert("Tu código de verificación es 482913. No lo compartas.")).toBeNull();
    expect(parseBankAlert("Compra rechazada por $500.00 en AMAZON con tarjeta *1234")).toBeNull();
    expect(parseBankAlert("¡Aprovecha! 12 meses sin intereses en compras desde $3,000")).toBeNull();
    expect(parseBankAlert("Recibimos tu pago de $2,000.00 a tu tarjeta *5678")).toBeNull();
    expect(parseBankAlert("Hola, tu estado de cuenta ya está disponible")).toBeNull();
  });
});

describe("accountForAlert", () => {
  const accounts = [
    { id: "a", name: "Débito", bank: "bbva", cardLast4: "1234" },
    { id: "b", name: "Crédito", bank: "bbva", cardLast4: "5678" },
    { id: "c", name: "Nómina", bank: "banorte" },
  ];
  it("elige por los 4 dígitos y luego por el único del banco", () => {
    expect(accountForAlert(accounts, { type: "expense", amount: 1, last4: "5678", bank: "bbva" })?.id).toBe("b");
    expect(accountForAlert(accounts, { type: "expense", amount: 1, bank: "banorte" })?.id).toBe("c");
  });
  it("no adivina entre dos del mismo banco", () => {
    expect(accountForAlert(accounts, { type: "expense", amount: 1, bank: "bbva" })).toBeUndefined();
  });
});

import { describe, expect, it } from "vitest";
import { guessMerchant, guessReceiptDate, guessReceiptTotal, readReceipt } from "../utils/receipt";

describe("guessReceiptTotal", () => {
  it("toma la línea TOTAL y no el subtotal ni el efectivo", () => {
    expect(guessReceiptTotal(["OXXO", "Leche 2L 32.50", "Pan 18.00", "SUBTOTAL 50.50", "IVA 8.08", "TOTAL $58.58", "EFECTIVO 100.00", "CAMBIO 41.42"])).toBe(5858);
  });
  it("lee el valor en la línea siguiente cuando el OCR los separa", () => {
    expect(guessReceiptTotal(["Café 45,00", "TOTAL", "1.245,90", "Gracias"])).toBe(124590);
  });
  it("entiende miles con coma", () => {
    expect(guessReceiptTotal(["Amount due: $1,234.56"])).toBe(123456);
  });
  it("sin TOTAL no toma el efectivo ni el cambio", () => {
    expect(guessReceiptTotal(["Papas 22.00", "Pan 17.50", "EFECTIVO 100.00", "CAMBIO 60.50"])).toBe(2200);
  });
  it("sin TOTAL usa el monto mayor", () => {
    expect(guessReceiptTotal(["Taco 25.00", "Refresco 30.00"])).toBe(3000);
  });
  it("null si no hay montos", () => {
    expect(guessReceiptTotal(["Gracias por su compra", "Tel 5551234"])).toBeNull();
  });
});

const NOW = new Date(2026, 11, 15, 18).getTime();
const day = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12).getTime();

describe("guessReceiptDate", () => {
  it("día primero: 14/12/2026", () => expect(guessReceiptDate(["FECHA: 14/12/2026 13:05"], NOW)).toBe(day(2026, 12, 14)));
  it("año corto y guiones: 03-12-26", () => expect(guessReceiptDate(["03-12-26"], NOW)).toBe(day(2026, 12, 3)));
  it("ISO: 2026-12-01", () => expect(guessReceiptDate(["2026-12-01 10:00"], NOW)).toBe(day(2026, 12, 1)));
  it("mes por nombre: 15 dic 2026 y Dec 10, 2026", () => {
    expect(guessReceiptDate(["15 de dic de 2026"], NOW)).toBe(day(2026, 12, 15));
    expect(guessReceiptDate(["Dec 10, 2026"], NOW)).toBe(day(2026, 12, 10));
  });
  it("mes primero si el segundo número no puede ser mes: 12/13/2026", () => expect(guessReceiptDate(["12/13/2026"], NOW)).toBe(day(2026, 12, 13)));
  it("ignora fechas futuras (vigencias) y toma la de compra", () => expect(guessReceiptDate(["Vigencia 31/12/2027", "Fecha 10/12/2026"], NOW)).toBe(day(2026, 12, 10)));
  it("null sin fecha", () => expect(guessReceiptDate(["Total 58.58"], NOW)).toBeNull());
});

describe("guessMerchant", () => {
  it("salta RFC, dirección y folio; pone mayúscula inicial", () => {
    expect(guessMerchant(["RFC: CCO8605231N4", "OXXO TIENDAS", "Av. Juárez 123"])).toBe("Oxxo Tiendas");
  });
  it("respeta nombres con minúsculas", () => expect(guessMerchant(["Starbucks Coffee", "Tel 555"])).toBe("Starbucks Coffee"));
  it("null si solo hay números", () => expect(guessMerchant(["123456", "00:12"])).toBeNull());
});

describe("readReceipt", () => {
  it("junta total, fecha y comercio", () => {
    expect(readReceipt(["WALMART", "RFC NWM9709244W4", "14/12/2026", "TOTAL 412.30"], NOW)).toEqual({ total: 41230, date: day(2026, 12, 14), merchant: "Walmart" });
  });
});

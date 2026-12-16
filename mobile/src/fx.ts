import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import { fetchRates, type Rates } from "@core/utils/fx";
import type { CurrencyCode } from "@core/types/finance";

const key = (base: CurrencyCode) => `monify.fx.${base}`;
const today = () => new Date().toISOString().slice(0, 10);

/**
 * Tipos de cambio del día para `base`, guardados en el teléfono: se piden una vez al día y, sin
 * conexión, se usa la última copia. Solo se piden si `needed`.
 */
export function useRates(base: CurrencyCode, needed: boolean): { rates: Rates | null; loading: boolean; error: boolean } {
  const [state, setState] = useState<{ rates: Rates | null; loading: boolean; error: boolean }>({ rates: null, loading: false, error: false });
  useEffect(() => {
    if (!needed) return;
    let alive = true;
    (async () => {
      setState((s) => ({ ...s, loading: true }));
      const cached = await AsyncStorage.getItem(key(base)).then((r) => (r ? (JSON.parse(r) as Rates & { fetched: string }) : null)).catch(() => null);
      if (cached?.fetched === today()) return alive && setState({ rates: cached, loading: false, error: false });
      try {
        const fresh = await fetchRates(base);
        await AsyncStorage.setItem(key(base), JSON.stringify({ ...fresh, fetched: today() }));
        if (alive) setState({ rates: fresh, loading: false, error: false });
      } catch {
        if (alive) setState({ rates: cached, loading: false, error: !cached });
      }
    })();
    return () => {
      alive = false;
    };
  }, [base, needed]);
  return state;
}

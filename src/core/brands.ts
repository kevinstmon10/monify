import type { CurrencyCode } from "./types/finance";

/**
 * Servicios y bancos comunes en México, para iconos y para llenar formularios.
 * El icono es una insignia con el color de la marca y sus iniciales (no se incluyen logotipos).
 */
export interface Brand {
  id: string;
  name: string;
  /** Fondo de la insignia. */
  color: string;
  /** Texto de la insignia (1-4 caracteres). */
  label: string;
  /** Color del texto; blanco si no se indica. */
  fg?: string;
  /** Palabras que la identifican en una descripción o nombre de cuenta (sin acentos, minúsculas). */
  match: string[];
  /** Moneda en la que suele cobrarse, si no es la principal. */
  currency?: CurrencyCode;
}

export const SUBSCRIPTIONS: Brand[] = [
  { id: "claude", name: "Claude", color: "#D97757", label: "C", match: ["claude", "anthropic"], currency: "USD" },
  { id: "chatgpt", name: "ChatGPT", color: "#10A37F", label: "GPT", match: ["chatgpt", "openai"], currency: "USD" },
  { id: "gemini", name: "Google One / Gemini", color: "#4285F4", label: "G", match: ["google one", "gemini", "google storage"] },
  { id: "spotify", name: "Spotify", color: "#1DB954", label: "S", fg: "#000000", match: ["spotify"] },
  { id: "apple_music", name: "Apple Music", color: "#FA243C", label: "♫", match: ["apple music"] },
  { id: "apple_one", name: "Apple One", color: "#1C1C1E", label: "One", match: ["apple one"] },
  { id: "icloud", name: "iCloud+", color: "#3693F3", label: "☁", match: ["icloud"] },
  { id: "apple_tv", name: "Apple TV+", color: "#000000", label: "tv", match: ["apple tv"] },
  { id: "netflix", name: "Netflix", color: "#E50914", label: "N", match: ["netflix"] },
  { id: "disney", name: "Disney+", color: "#113CCF", label: "D+", match: ["disney"] },
  { id: "max", name: "Max", color: "#002BE7", label: "max", match: ["hbo", "hbo max", "max com"] },
  { id: "prime", name: "Amazon Prime", color: "#00A8E1", label: "a", match: ["amazon prime", "prime video", "amzn prime"] },
  { id: "youtube", name: "YouTube Premium", color: "#FF0000", label: "▶", match: ["youtube"] },
  { id: "paramount", name: "Paramount+", color: "#0064FF", label: "P+", match: ["paramount"] },
  { id: "vix", name: "ViX Premium", color: "#FF5A00", label: "ViX", match: ["vix"] },
  { id: "crunchyroll", name: "Crunchyroll", color: "#F47521", label: "CR", match: ["crunchyroll"] },
  { id: "xbox", name: "Xbox Game Pass", color: "#107C10", label: "X", match: ["xbox", "game pass"] },
  { id: "playstation", name: "PlayStation Plus", color: "#0070D1", label: "PS", match: ["playstation", "ps plus"] },
  { id: "nintendo", name: "Nintendo Switch Online", color: "#E60012", label: "N", match: ["nintendo"] },
  { id: "microsoft365", name: "Microsoft 365", color: "#D83B01", label: "365", match: ["microsoft 365", "office 365", "microsoft"] },
  { id: "adobe", name: "Adobe", color: "#FA0F00", label: "A", match: ["adobe"] },
  { id: "canva", name: "Canva", color: "#00C4CC", label: "C", match: ["canva"] },
  { id: "notion", name: "Notion", color: "#000000", label: "N", match: ["notion"] },
  { id: "duolingo", name: "Duolingo", color: "#58CC02", label: "D", match: ["duolingo"] },
  { id: "meli", name: "Meli+", color: "#FFE600", fg: "#2D3277", label: "M+", match: ["meli", "mercado libre"] },
  { id: "rappi", name: "Rappi Pro", color: "#FF441F", label: "R", match: ["rappi"] },
  { id: "uber_one", name: "Uber One", color: "#000000", label: "U1", match: ["uber one"] },
  { id: "smartfit", name: "Smart Fit", color: "#FFB800", fg: "#000000", label: "SF", match: ["smart fit", "smartfit"] },
  { id: "telcel", name: "Telcel", color: "#0F2B8F", label: "T", match: ["telcel"] },
  { id: "att", name: "AT&T", color: "#00A8E0", label: "AT", match: ["at t", "att"] },
  { id: "izzi", name: "izzi", color: "#00B2E3", label: "izzi", match: ["izzi"] },
  { id: "totalplay", name: "Totalplay", color: "#00A859", label: "TP", match: ["totalplay", "total play"] },
  { id: "telmex", name: "Telmex", color: "#0067B1", label: "Tx", match: ["telmex", "infinitum"] },
  { id: "megacable", name: "Megacable", color: "#E4002B", label: "M", match: ["megacable"] },
];

export const BANKS: Brand[] = [
  { id: "bbva", name: "BBVA", color: "#004481", label: "BBVA", match: ["bbva", "bancomer"] },
  { id: "santander", name: "Santander", color: "#EC0000", label: "S", match: ["santander"] },
  { id: "banorte", name: "Banorte", color: "#EB0029", label: "B", match: ["banorte"] },
  { id: "banamex", name: "Banamex", color: "#003A70", label: "B", match: ["banamex", "citibanamex"] },
  { id: "hsbc", name: "HSBC", color: "#DB0011", label: "H", match: ["hsbc"] },
  { id: "scotiabank", name: "Scotiabank", color: "#EC111A", label: "S", match: ["scotiabank", "scotia"] },
  { id: "inbursa", name: "Inbursa", color: "#002F6C", label: "I", match: ["inbursa"] },
  { id: "azteca", name: "Banco Azteca", color: "#00843D", label: "A", match: ["azteca"] },
  { id: "bancoppel", name: "BanCoppel", color: "#FFD400", fg: "#00529B", label: "BC", match: ["bancoppel", "coppel"] },
  { id: "banregio", name: "Banregio", color: "#F37021", label: "R", match: ["banregio"] },
  { id: "afirme", name: "Afirme", color: "#00539F", label: "A", match: ["afirme"] },
  { id: "nu", name: "Nu", color: "#820AD1", label: "nu", match: ["nu", "nubank", "nu mexico"] },
  { id: "hey", name: "Hey Banco", color: "#000000", label: "hey", match: ["hey banco", "hey"] },
  { id: "mercadopago", name: "Mercado Pago", color: "#00B1EA", label: "MP", match: ["mercado pago", "mercadopago"] },
  { id: "spin", name: "Spin by OXXO", color: "#E31B23", label: "S", match: ["spin", "oxxo"] },
  { id: "stori", name: "Stori", color: "#13C6B3", label: "S", match: ["stori"] },
  { id: "klar", name: "Klar", color: "#111111", label: "K", match: ["klar"] },
  { id: "uala", name: "Ualá", color: "#3E6BFD", label: "U", match: ["uala"] },
  { id: "openbank", name: "Openbank", color: "#EC0000", label: "O", match: ["openbank"] },
  { id: "amex", name: "American Express", color: "#016FD0", label: "AX", match: ["american express", "amex"] },
  { id: "liverpool", name: "Liverpool", color: "#E10098", label: "L", match: ["liverpool"] },
  { id: "rappicard", name: "RappiCard", color: "#FF441F", label: "R", match: ["rappicard", "rappi card"] },
  { id: "didicard", name: "DiDi Card", color: "#FF7E33", label: "D", match: ["didi"] },
  { id: "plata", name: "Plata", color: "#1E1E1E", label: "P", match: ["plata card", "plata"] },
  { id: "fondeadora", name: "Fondeadora", color: "#6C5CE7", label: "F", match: ["fondeadora"] },
  { id: "vexi", name: "Vexi", color: "#5B2C83", label: "V", match: ["vexi"] },
  { id: "cetes", name: "Cetes Directo", color: "#0B4F6C", label: "CD", match: ["cetes"] },
  { id: "gbm", name: "GBM", color: "#000000", label: "GBM", match: ["gbm"] },
  { id: "bajio", name: "BanBajío", color: "#5B2C83", label: "BB", match: ["banbajio", "bajio"] },
  { id: "bienestar", name: "Banco del Bienestar", color: "#9D2449", label: "B", match: ["bienestar"] },
  { id: "multiva", name: "Multiva", color: "#00205B", label: "Mv", match: ["multiva"] },
  { id: "monex", name: "Monex", color: "#0B2A4A", label: "M", match: ["monex"] },
  { id: "intercam", name: "Intercam", color: "#0083C1", label: "I", match: ["intercam"] },
  { id: "banjercito", name: "Banjército", color: "#3B5323", label: "BJ", match: ["banjercito"] },
  { id: "mifel", name: "Banca Mifel", color: "#8A1538", label: "Mf", match: ["mifel"] },
  { id: "bxmas", name: "Bx+ (Ve por Más)", color: "#E4002B", label: "Bx+", match: ["ve por mas", "bx"] },
  { id: "actinver", name: "Actinver", color: "#00205B", label: "A", match: ["actinver"] },
  { id: "invex", name: "Invex", color: "#6D2077", label: "IX", match: ["invex"] },
  { id: "sabadell", name: "Sabadell", color: "#006DFF", label: "S", match: ["sabadell"] },
  { id: "cibanco", name: "CIBanco", color: "#C8102E", label: "CI", match: ["cibanco"] },
  { id: "bancobase", name: "Banco Base", color: "#00965E", label: "B", match: ["banco base"] },
  { id: "compartamos", name: "Compartamos", color: "#6C2C91", label: "C", match: ["compartamos"] },
  { id: "bankaool", name: "Bankaool", color: "#00A6CE", label: "B", match: ["bankaool"] },
  { id: "albo", name: "albo", color: "#3C3CFF", label: "a", match: ["albo"] },
  { id: "cuenca", name: "Cuenca", color: "#1F1F1F", label: "C", match: ["cuenca"] },
  { id: "finsus", name: "Finsus", color: "#6C3FDB", label: "F", match: ["finsus"] },
  { id: "konfio", name: "Konfío", color: "#3E2BCE", label: "K", match: ["konfio"] },
  { id: "kueski", name: "Kueski", color: "#0075FF", label: "K", match: ["kueski"] },
  { id: "bitso", name: "Bitso", color: "#00C28C", label: "B", match: ["bitso"] },
  { id: "binance", name: "Binance", color: "#1E2329", fg: "#F0B90B", label: "B", match: ["binance"] },
  { id: "revolut", name: "Revolut", color: "#191C1F", label: "R", match: ["revolut"] },
  { id: "wise", name: "Wise", color: "#9FE870", fg: "#163300", label: "W", match: ["wise"] },
  { id: "paypal", name: "PayPal", color: "#002991", label: "PP", match: ["paypal"] },
  { id: "applecard", name: "Apple Card", color: "#F2F2F7", fg: "#1C1C1E", label: "AC", match: ["apple card"] },
  { id: "palacio", name: "Palacio de Hierro", color: "#000000", label: "PH", match: ["palacio de hierro", "palacio"] },
  { id: "sears", name: "Sears", color: "#0F4D92", label: "S", match: ["sears"] },
  { id: "suburbia", name: "Suburbia", color: "#E6007E", label: "S", match: ["suburbia"] },
  { id: "chase", name: "Chase", color: "#117ACA", label: "C", match: ["chase"] },
  { id: "bofa", name: "Bank of America", color: "#012169", label: "BoA", match: ["bank of america", "bofa"] },
  { id: "wellsfargo", name: "Wells Fargo", color: "#D71E28", fg: "#FFCD41", label: "WF", match: ["wells fargo"] },
  { id: "capitalone", name: "Capital One", color: "#004977", label: "C1", match: ["capital one"] },
  { id: "citi", name: "Citi", color: "#003B70", label: "citi", match: ["citi", "citibank"] },
  { id: "discover", name: "Discover", color: "#FF6000", label: "D", match: ["discover"] },
];

const byId = new Map([...SUBSCRIPTIONS, ...BANKS].map((b) => [b.id, b]));

/** "Netflix.com MX*" → " netflix com mx ": comparar por palabras completas, sin acentos. */
const words = (text: string) => ` ${text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;

/** La marca cuyo nombre aparece en el texto (la coincidencia más larga gana: "apple one" antes que "one"). */
export function findBrand(list: Brand[], text: string | undefined): Brand | undefined {
  if (!text) return undefined;
  const w = words(text);
  let best: Brand | undefined;
  let bestLen = 0;
  for (const b of list)
    for (const m of b.match)
      if (m.length > bestLen && w.includes(` ${m} `)) {
        best = b;
        bestLen = m.length;
      }
  return best;
}

export const brandById = (id: string | undefined) => (id ? byId.get(id) : undefined);

/** Banco de una cuenta: el elegido o, si no hay, el que se lee en su nombre. */
export const accountBrand = (a: { bank?: string; name: string }) => brandById(a.bank) ?? findBrand(BANKS, a.name);

/**
 * Cuenta de una tarjeta de Wallet ("BBVA Azul", "Nu"): la que el usuario ligó (`walletCard`); si no, por nombre
 * de cuenta dentro del de la tarjeta, luego por banco. Solo si hay una sola candidata, para no adivinar entre dos.
 */
export function accountForCard<T extends { id: string; name: string; bank?: string; walletCard?: string; archived?: boolean; sharedId?: string }>(accounts: T[], card: string | undefined): T | undefined {
  if (!card?.trim()) return undefined;
  const live = accounts.filter((a) => !a.archived && !a.sharedId);
  const w = words(card);
  // La tarjeta que el usuario ligó a mano gana siempre.
  const linked = live.find((a) => a.walletCard && words(a.walletCard) === w);
  if (linked) return linked;
  const byName = live.filter((a) => words(a.name).trim() && w.includes(words(a.name)));
  if (byName.length === 1) return byName[0];
  const bank = findBrand(BANKS, card);
  const byBank = bank ? live.filter((a) => accountBrand(a)?.id === bank.id) : [];
  return byBank.length === 1 ? byBank[0] : undefined;
}

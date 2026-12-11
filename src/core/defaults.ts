import type { CategoryIcon, CategoryKind, CurrencyCode, Locale } from "./types/finance";

export interface DefaultCategory {
  id: string;
  kind: CategoryKind;
  icon: CategoryIcon;
  color: string;
  name: Record<Locale, string>;
  parentId?: string;
}

/**
 * Subcategorías por defecto. Heredan tipo y color de su categoría principal.
 * Se añadieron en la versión 2 de los datos por defecto.
 */
const SUBCATEGORIES: [parentId: string, id: string, icon: CategoryIcon, es: string, en: string][] = [
  ["def_food", "def_food_restaurants", "restaurant", "Restaurantes", "Restaurants"],
  ["def_food", "def_food_coffee", "local_cafe", "Cafeterías", "Coffee shops"],
  ["def_food", "def_food_delivery", "takeout_dining", "Comida a domicilio", "Food delivery"],
  ["def_transport", "def_transport_fuel", "local_gas_station", "Combustible", "Fuel"],
  ["def_transport", "def_transport_taxi", "local_taxi", "Taxi y apps", "Taxi & rideshare"],
  ["def_transport", "def_transport_public", "directions_bus", "Transporte público", "Public transit"],
  ["def_transport", "def_transport_parking", "local_parking", "Estacionamiento", "Parking"],
  ["def_home", "def_home_rent", "home", "Alquiler", "Rent"],
  ["def_home", "def_home_maintenance", "category", "Mantenimiento", "Maintenance"],
  ["def_bills", "def_bills_power", "bolt", "Electricidad", "Electricity"],
  ["def_bills", "def_bills_water", "water_drop", "Agua", "Water"],
  ["def_bills", "def_bills_internet", "wifi", "Internet", "Internet"],
  ["def_bills", "def_bills_phone", "smartphone", "Teléfono", "Phone"],
  ["def_health", "def_health_pharmacy", "local_pharmacy", "Farmacia", "Pharmacy"],
  ["def_health", "def_health_doctor", "local_hospital", "Consultas médicas", "Doctor visits"],
  ["def_health", "def_health_gym", "fitness_center", "Gimnasio", "Gym"],
  ["def_entertainment", "def_ent_games", "sports_esports", "Videojuegos", "Video games"],
  ["def_entertainment", "def_ent_streaming", "live_tv", "Streaming", "Streaming"],
  ["def_entertainment", "def_ent_movies", "movie", "Cine", "Movies"],
  ["def_entertainment", "def_ent_music", "music_note", "Música y conciertos", "Music & concerts"],
  ["def_entertainment", "def_ent_outings", "redeem", "Salidas", "Going out"],
  ["def_shopping", "def_shop_clothes", "checkroom", "Ropa", "Clothing"],
  ["def_shopping", "def_shop_electronics", "devices", "Electrónica", "Electronics"],
  ["def_salary", "def_salary_bonus", "payments", "Bonos", "Bonuses"],
  ["def_investment", "def_inv_dividends", "trending_up", "Dividendos", "Dividends"],
  ["def_investment", "def_inv_interest", "savings", "Intereses", "Interest"],
];

/** Versión actual de los datos por defecto (sube cuando se añaden nuevos). */
export const DEFAULTS_VERSION = 2;

const ROOT_CATEGORIES: DefaultCategory[] = [
  { id: "def_food", kind: "expense", icon: "restaurant", color: "#F47230", name: { es: "Comida", en: "Food" } },
  { id: "def_groceries", kind: "expense", icon: "shopping_cart", color: "#008A17", name: { es: "Supermercado", en: "Groceries" } },
  { id: "def_transport", kind: "expense", icon: "directions_bus", color: "#257DE0", name: { es: "Transporte", en: "Transport" } },
  { id: "def_home", kind: "expense", icon: "home", color: "#6A4CE2", name: { es: "Hogar", en: "Home" } },
  { id: "def_bills", kind: "expense", icon: "bolt", color: "#F2A600", name: { es: "Servicios", en: "Bills" } },
  { id: "def_health", kind: "expense", icon: "local_hospital", color: "#EC4647", name: { es: "Salud", en: "Health" } },
  { id: "def_entertainment", kind: "expense", icon: "movie", color: "#EE7FAC", name: { es: "Ocio", en: "Entertainment" } },
  { id: "def_shopping", kind: "expense", icon: "shopping_bag", color: "#00B894", name: { es: "Compras", en: "Shopping" } },
  { id: "def_subscriptions", kind: "expense", icon: "subscriptions", color: "#6A4CE2", name: { es: "Suscripciones", en: "Subscriptions" } },
  { id: "def_other_exp", kind: "expense", icon: "category", color: "#64748B", name: { es: "Otros", en: "Other" } },
  { id: "def_salary", kind: "income", icon: "payments", color: "#008A17", name: { es: "Sueldo", en: "Salary" } },
  { id: "def_business", kind: "income", icon: "business_center", color: "#257DE0", name: { es: "Negocio", en: "Business" } },
  { id: "def_investment", kind: "income", icon: "trending_up", color: "#6A4CE2", name: { es: "Inversiones", en: "Investments" } },
  { id: "def_other_inc", kind: "income", icon: "category", color: "#64748B", name: { es: "Otros ingresos", en: "Other income" } },
];

const rootById = new Map(ROOT_CATEGORIES.map((c) => [c.id, c]));

export const DEFAULT_SUBCATEGORIES: DefaultCategory[] = SUBCATEGORIES.map(([parentId, id, icon, es, en]) => {
  const parent = rootById.get(parentId)!;
  return { id, parentId, icon, kind: parent.kind, color: parent.color, name: { es, en } };
});

/** Categorías iniciales. Id fijo => sembrarlas es idempotente (no se duplican). */
export const DEFAULT_CATEGORIES: DefaultCategory[] = [...ROOT_CATEGORIES, ...DEFAULT_SUBCATEGORIES];

export const DEFAULT_ACCOUNT_ID = "def_cash";

/** Paleta categórica validada (daltonismo y contraste) + gris neutro para "Otros". */
export const CATEGORY_COLORS = [
  "#257DE0", "#F47230", "#00B894", "#F2A600", "#EE7FAC", "#008A17", "#6A4CE2", "#EC4647", "#64748B",
];

/** Iconos sugeridos en el selector (el resto se encuentra con la búsqueda). */
export const CATEGORY_ICONS: CategoryIcon[] = ["restaurant", "local_cafe", "fastfood", "shopping_cart", "takeout_dining", "local_bar", "directions_bus", "directions_car", "local_gas_station", "local_taxi", "local_parking", "flight", "train", "two_wheeler", "home", "bolt", "water_drop", "wifi", "smartphone", "local_fire_department", "cleaning_services", "handyman", "local_hospital", "local_pharmacy", "fitness_center", "spa", "psychology", "dentistry", "movie", "live_tv", "sports_esports", "music_note", "theater_comedy", "sports_soccer", "celebration", "nightlife", "shopping_bag", "checkroom", "devices", "chair", "redeem", "local_mall", "school", "menu_book", "child_care", "pets", "volunteer_activism", "favorite", "subscriptions", "receipt_long", "credit_card", "account_balance", "request_quote", "percent", "payments", "work", "business_center", "storefront", "trending_up", "savings", "currency_exchange", "attach_money", "beach_access", "luggage", "cake", "category"];

/** Claves de icono de versiones anteriores -> nombre de Material Symbols. */
const LEGACY_ICONS: Record<string, string> = {
  food: "restaurant",
  groceries: "shopping_cart",
  transport: "directions_bus",
  car: "directions_car",
  home: "home",
  bills: "bolt",
  health: "local_hospital",
  education: "school",
  shopping: "shopping_bag",
  entertainment: "movie",
  travel: "flight",
  pets: "pets",
  gift: "redeem",
  subscriptions: "subscriptions",
  phone: "smartphone",
  salary: "payments",
  business: "business_center",
  investment: "trending_up",
  savings: "savings",
  other: "category",
  games: "sports_esports",
  streaming: "live_tv",
  music: "music_note",
  coffee: "local_cafe",
  delivery: "takeout_dining",
  fuel: "local_gas_station",
  taxi: "local_taxi",
  parking: "local_parking",
  water: "water_drop",
  internet: "wifi",
  pharmacy: "local_pharmacy",
  gym: "fitness_center",
  clothes: "checkroom",
  electronics: "devices",
};

/** Nombre de Material Symbols para un icono guardado (acepta claves antiguas). */
export function iconSymbol(icon: CategoryIcon | undefined): string {
  if (!icon) return "category";
  return LEGACY_ICONS[icon] ?? icon;
}

export const CURRENCIES: CurrencyCode[] = [
  "USD", "EUR", "MXN", "COP", "ARS", "CLP", "PEN", "BRL", "GTQ", "CRC", "DOP", "UYU", "BOB", "PYG", "GBP", "CAD",
];

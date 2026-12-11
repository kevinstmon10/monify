# Monify

App de finanzas personales en **Next.js + Firebase** (Auth con Google y Firestore),
preparada para migrar a **React Native / Expo** más adelante.

## Puesta en marcha

1. Instala dependencias: `npm install`
2. Crea un proyecto en [Firebase Console](https://console.firebase.google.com):
   - **Authentication → Método de acceso → Google**: habilítalo.
   - **Authentication → Configuración → Dominios autorizados**: `localhost` ya viene;
     añade tu dominio de producción cuando despliegues.
   - **Firestore Database**: créala (modo producción).
   - **Configuración del proyecto → Tus apps → Agregar app web**: copia la config.
3. `cp .env.example .env.local` y pega los valores.
4. Publica las reglas de seguridad (`firestore.rules`): pégalas en la consola
   (Firestore → Reglas) o con la CLI: `npx firebase-tools deploy --only firestore:rules`.
5. `npm run dev` → http://localhost:3000

## Estructura

```
src/
  core/            ← TypeScript puro, reutilizable en React Native
    types/         modelos de dominio (Account, Transaction, Category…)
    utils/         dinero (centavos), fechas, resúmenes
    services/      repositorios Firestore (reciben `db` por parámetro)
  lib/
    env.ts         lectura/validación de variables de entorno
    firebase/      inicialización del SDK web  ← se reemplaza en RN
  features/        hooks y componentes por funcionalidad (auth, transactions)
  app/             rutas de Next.js (App Router)
    login/         inicio de sesión con Google
    (app)/         rutas protegidas (dashboard…)
```

## Modelo de datos (Firestore)

```
users/{uid}                       perfil + defaultCurrency
users/{uid}/accounts/{id}         cuentas (efectivo, banco, tarjeta…)
users/{uid}/categories/{id}       categorías de ingreso/gasto
users/{uid}/transactions/{id}     movimientos
users/{uid}/budgets/{id}          presupuesto mensual por categoría
users/{uid}/recurring/{id}        reglas de movimientos recurrentes
```

- Al primer inicio de sesión se crean la cuenta «Efectivo» y unas categorías por defecto
  (ids fijos, así no se duplican).
- Los recurrentes se registran desde el cliente al abrir la app, con ids deterministas
  (`rec_<regla>_<fecha>`) para que dos pestañas no generen duplicados.
- Idioma (es/en), moneda y tema (claro/oscuro/sistema) se guardan en `users/{uid}`
  y se sincronizan entre dispositivos.

Los montos se guardan como **enteros en centavos** (`1234` = 12.34) para evitar
errores de redondeo.

## Camino a React Native

- `src/core` no importa nada de Next ni del DOM: se puede mover a `packages/core`
  en un monorepo (Turborepo/pnpm workspaces) y compartirlo con una app Expo.
- En RN solo hay que reescribir:
  - `lib/firebase/client.ts` → `initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) })`.
  - El login con Google → `expo-auth-session` / `@react-native-google-signin/google-signin`
    para obtener el `idToken` y luego `signInWithCredential(auth, GoogleAuthProvider.credential(idToken))`.
    Necesitarás los Client IDs de Android/iOS de Google Cloud.
  - La UI (componentes con Tailwind → NativeWind o StyleSheet).
- Hooks de `features/` que solo usan React y `core` se pueden reutilizar casi tal cual.

## Emuladores (opcional)

`npx firebase-tools emulators:start` y pon `NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true` en `.env.local`.

# core/

Lógica de negocio **independiente de la plataforma**. Aquí NO se importa nada de
`next/*`, `react-dom`, `window` ni `document`. Todo lo de este directorio debe poder
copiarse (o moverse a un paquete compartido de un monorepo) y usarse tal cual
desde React Native / Expo.

- `types/`     Modelos de dominio (cuentas, transacciones, categorías).
- `utils/`     Funciones puras (formato de dinero, fechas).
- `services/`  Acceso a Firestore. Reciben la instancia `Firestore` por parámetro,
               así la misma función sirve con el SDK web o el de React Native.

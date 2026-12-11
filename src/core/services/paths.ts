/** Rutas de Firestore. Todo cuelga de users/{uid} para aislar datos por usuario. */
export const paths = {
  user: (uid: string) => `users/${uid}`,
  accounts: (uid: string) => `users/${uid}/accounts`,
  categories: (uid: string) => `users/${uid}/categories`,
  transactions: (uid: string) => `users/${uid}/transactions`,
  budgets: (uid: string) => `users/${uid}/budgets`,
  recurring: (uid: string) => `users/${uid}/recurring`,
  savings: (uid: string) => `users/${uid}/savings`,
  receipts: (uid: string) => `users/${uid}/receipts`,
  shared: () => "shared",
  sharedTransactions: (sharedId: string) => `shared/${sharedId}/transactions`,
  sharedReceipts: (sharedId: string) => `shared/${sharedId}/receipts`,
} as const;

"use client";

import Container from "@mui/material/Container";
import { TopBar } from "@/components/layout/TopBar";
import { RequireAuth } from "@/features/auth/RequireAuth";
import { FinanceDataProvider } from "@/features/data/FinanceDataProvider";
import { QuickAddFab } from "@/features/transactions/QuickAddFab";
import { TransactionDialogProvider } from "@/features/transactions/TransactionDialogProvider";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireAuth>
      <FinanceDataProvider>
        <TransactionDialogProvider>
          <TopBar />
          {/* Espacio extra abajo en móvil para que el botón flotante no tape el último elemento. */}
          <Container component="main" maxWidth="lg" sx={{ pt: { xs: 3, sm: 5 }, pb: { xs: 12, md: 5 } }}>
            {children}
          </Container>
          <QuickAddFab />
        </TransactionDialogProvider>
      </FinanceDataProvider>
    </RequireAuth>
  );
}

import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import Typography from "@mui/material/Typography";
import { useId } from "react";

/** Tarjeta estándar de un widget del panel: título, acción opcional y contenido. */
export function WidgetCard({
  title,
  action,
  children,
  padded = true,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  /** false para listas que van de borde a borde. */
  padded?: boolean;
}) {
  const id = useId();
  return (
    <Card component="section" aria-labelledby={id} sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 2,
          px: 3,
          pt: 2.5,
          pb: padded ? 1 : 1.5,
          minHeight: 36,
        }}
      >
        <Typography id={id} variant="h2">
          {title}
        </Typography>
        {action}
      </Box>
      <Box sx={{ flex: 1, minWidth: 0, ...(padded && { px: 3, pb: 3 }) }}>{children}</Box>
    </Card>
  );
}

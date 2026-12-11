import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";

/** Cabecera de página: título (y antetítulo opcional) a la izquierda, acciones a la derecha. */
export function PageHeader({
  title,
  overline,
  actions,
}: {
  title: string;
  overline?: string;
  actions?: React.ReactNode;
}) {
  return (
    <Box
      component="header"
      sx={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 2, flexWrap: "wrap", mb: 4 }}
    >
      <div>
        {overline && (
          <Typography variant="overline" color="text.secondary">
            {overline}
          </Typography>
        )}
        <Typography variant="h1">{title}</Typography>
      </div>
      {actions && <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>{actions}</Box>}
    </Box>
  );
}

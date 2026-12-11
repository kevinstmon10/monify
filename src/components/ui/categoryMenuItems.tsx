import MenuItem from "@mui/material/MenuItem";
import type { Category } from "@core/types/finance";
import type { CategoryNode } from "@core/utils/categories";
import { CategoryAvatar } from "./CategoryAvatar";

/**
 * Opciones de un `<TextField select>` con las categorías en árbol:
 * cada principal seguida de sus subcategorías con sangría.
 * Se devuelve un array (no un componente) porque Select necesita los MenuItem como hijos directos.
 */
export function categoryMenuItems(
  tree: CategoryNode[],
  { avatars = true, isDisabled }: { avatars?: boolean; isDisabled?: (c: Category) => boolean } = {},
) {
  return tree.flatMap(({ category, children }) =>
    [category, ...children].map((c) => {
      const sub = c !== category;
      return (
        <MenuItem
          key={c.id}
          value={c.id}
          disabled={isDisabled?.(c)}
          sx={{ gap: 1.5, pl: sub ? (avatars ? 6 : 4) : 2 }}
        >
          {avatars && <CategoryAvatar category={c} size={sub ? 24 : 28} />}
          {c.name}
        </MenuItem>
      );
    }),
  );
}

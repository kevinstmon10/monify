"use client";

import AddRounded from "@mui/icons-material/AddRounded";
import CreateNewFolderOutlined from "@mui/icons-material/CreateNewFolderOutlined";
import DeleteOutlineRounded from "@mui/icons-material/DeleteOutlineRounded";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import Card from "@mui/material/Card";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import TextField from "@mui/material/TextField";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { Fragment, useState } from "react";
import { CATEGORY_COLORS } from "@core/defaults";
import { categoriesRepo } from "@core/services/finance";
import type { Category, CategoryIcon, CategoryKind } from "@core/types/finance";
import { CategoryAvatar } from "@/components/ui/CategoryAvatar";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormDialog } from "@/components/ui/FormDialog";
import { IconPicker } from "@/components/ui/IconPicker";
import { PageHeader } from "@/components/ui/PageHeader";
import { useFinance } from "@/features/data/FinanceDataProvider";
import { useT } from "@/features/preferences/PreferencesProvider";
import { saveErrorMessage } from "@/lib/errors";
import { firestore } from "@/lib/firebase/client";

interface Draft {
  name: string;
  kind: CategoryKind;
  icon: CategoryIcon;
  color: string;
  /** "" = categoría principal. */
  parentId: string;
}

export default function CategoriesPage() {
  const t = useT();
  const { uid, categories, categoryTree, categoryById } = useFinance();
  const [kind, setKind] = useState<CategoryKind>("expense");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [draft, setDraft] = useState<Draft>({
    name: "",
    kind: "expense",
    icon: "other",
    color: CATEGORY_COLORS[0],
    parentId: "",
  });
  const [nameError, setNameError] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState<Category | null>(null);

  const tree = categoryTree.filter((n) => n.category.kind === kind);
  const childrenOf = (id: string) => categories.filter((c) => c.parentId === id);
  const editingHasChildren = editing ? childrenOf(editing.id).length > 0 : false;
  // Posibles categorías principales: las principales del mismo tipo, salvo la que se edita.
  const parentOptions = categoryTree
    .map((n) => n.category)
    .filter((c) => c.kind === draft.kind && c.id !== editing?.id);
  const deleteChildren = toDelete ? childrenOf(toDelete.id) : [];

  function openNew(parent?: Category) {
    setEditing(null);
    setDraft({
      name: "",
      kind,
      icon: "other",
      color: parent?.color ?? CATEGORY_COLORS[0],
      parentId: parent?.id ?? "",
    });
    setOpen(true);
  }
  function openEdit(c: Category) {
    setEditing(c);
    setDraft({
      name: c.name,
      kind: c.kind,
      icon: c.icon,
      color: c.color,
      parentId: c.parentId && categoryById.has(c.parentId) ? c.parentId : "",
    });
    setOpen(true);
  }

  function changeParent(parentId: string) {
    // Una subcategoría nueva toma el color de su principal.
    const parent = categoryById.get(parentId);
    setDraft({ ...draft, parentId, color: !editing && parent ? parent.color : draft.color });
  }

  async function remove(c: Category) {
    const db = firestore();
    await Promise.all(childrenOf(c.id).map((child) => categoriesRepo.remove(db, uid, child.id)));
    await categoriesRepo.remove(db, uid, c.id);
  }

  async function submit() {
    setError(null);
    const name = draft.name.trim();
    setNameError(!name);
    if (!name) return;
    setSaving(true);
    try {
      const { parentId, ...rest } = draft;
      const data = { ...rest, name };
      if (editing) await categoriesRepo.update(firestore(), uid, editing.id, { ...data, parentId: parentId || null });
      else await categoriesRepo.create(firestore(), uid, { ...data, parentId: parentId || undefined });
      setOpen(false);
    } catch (e) {
      console.error(e);
      setError(saveErrorMessage(e, t));
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader
        title={t("nav.categories")}
        actions={
          <Button variant="contained" startIcon={<AddRounded />} onClick={() => openNew()}>
            {t("categories.new")}
          </Button>
        }
      />

      <Card>
        <Tabs value={kind} onChange={(_, v) => setKind(v)} sx={{ px: 2, minHeight: 48, "& .MuiTab-root": { minHeight: 48 } }}>
          <Tab value="expense" label={t("categories.expense")} />
          <Tab value="income" label={t("categories.income")} />
        </Tabs>
        <Divider />
        {tree.length === 0 ? (
          <EmptyState title={t("categories.emptyTitle")} />
        ) : (
          <List disablePadding>
            {tree.map(({ category: c, children }, i) => (
              <Fragment key={c.id}>
                {i > 0 && <Divider component="li" />}
                <ListItem
                  disablePadding
                  secondaryAction={
                    <Box sx={{ display: "flex", gap: 0.5 }}>
                      <Tooltip title={t("categories.addSub")}>
                        <IconButton
                          aria-label={`${t("categories.addSub")}: ${c.name}`}
                          onClick={() => openNew(c)}
                          sx={{ color: "text.secondary" }}
                        >
                          <CreateNewFolderOutlined fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <DeleteButton name={c.name} onClick={() => setToDelete(c)} />
                    </Box>
                  }
                  sx={{ "& .MuiListItemSecondaryAction-root": { right: 12 } }}
                >
                  <ListItemButton onClick={() => openEdit(c)} sx={{ px: 3, py: 1.25, gap: 2, pr: "112px !important" }}>
                    <CategoryAvatar category={c} />
                    <Box sx={{ minWidth: 0 }}>
                      <Typography sx={{ fontWeight: 500 }} noWrap>
                        {c.name}
                      </Typography>
                      {children.length > 0 && (
                        <Typography variant="body2" color="text.secondary">
                          {t("categories.subCount", { count: children.length })}
                        </Typography>
                      )}
                    </Box>
                  </ListItemButton>
                </ListItem>
                {children.map((child) => (
                  <ListItem
                    key={child.id}
                    disablePadding
                    secondaryAction={<DeleteButton name={child.name} onClick={() => setToDelete(child)} />}
                    sx={{ "& .MuiListItemSecondaryAction-root": { right: 12 } }}
                  >
                    <ListItemButton onClick={() => openEdit(child)} sx={{ pl: 9, pr: "64px !important", py: 0.75, gap: 1.5 }}>
                      <CategoryAvatar category={child} size={32} />
                      <Typography variant="body2" noWrap>
                        {child.name}
                      </Typography>
                    </ListItemButton>
                  </ListItem>
                ))}
              </Fragment>
            ))}
          </List>
        )}
      </Card>

      <FormDialog
        open={open}
        title={editing ? t("categories.edit") : draft.parentId ? t("categories.newSub") : t("categories.new")}
        saving={saving}
        error={error}
        onClose={() => setOpen(false)}
        onSubmit={submit}
        onExited={() => {
          setNameError(false);
          setError(null);
        }}
      >
        <Stack spacing={3}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
            <CategoryAvatar category={draft} size={48} />
            <TextField
              label={t("categories.name")}
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              error={nameError}
              helperText={nameError ? t("common.required") : undefined}
              required
              autoFocus
              fullWidth
              size="medium"
            />
          </Box>

          <TextField
            select
            label={t("categories.parent")}
            value={draft.parentId}
            onChange={(e) => changeParent(e.target.value)}
            disabled={editingHasChildren}
            helperText={editingHasChildren ? t("categories.hasSubs") : undefined}
            fullWidth
            size="medium"
            slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
          >
            <MenuItem value="">{t("categories.noParent")}</MenuItem>
            {parentOptions.map((p) => (
              <MenuItem key={p.id} value={p.id} sx={{ gap: 1.5 }}>
                <CategoryAvatar category={p} size={28} />
                {p.name}
              </MenuItem>
            ))}
          </TextField>

          <IconPicker value={draft.icon} color={draft.color} onChange={(icon) => setDraft({ ...draft, icon })} />

          <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
            <Typography component="legend" variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>
              {t("categories.color")}
            </Typography>
            <Box role="radiogroup" sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
              {CATEGORY_COLORS.map((color) => {
                const selected = draft.color === color;
                return (
                  <ButtonBase
                    key={color}
                    role="radio"
                    aria-checked={selected}
                    aria-label={color}
                    onClick={() => setDraft({ ...draft, color })}
                    sx={{
                      width: 32,
                      height: 32,
                      borderRadius: "50%",
                      bgcolor: color,
                      outline: selected ? 2 : 0,
                      outlineColor: color,
                      outlineOffset: 3,
                      "&:focus-visible": { outline: 2, outlineColor: "primary.main", outlineOffset: 3 },
                    }}
                  />
                );
              })}
            </Box>
          </fieldset>
        </Stack>
      </FormDialog>

      <ConfirmDialog
        open={Boolean(toDelete)}
        title={t("common.delete")}
        message={[
          t("common.confirmDelete", { name: toDelete?.name ?? "" }),
          deleteChildren.length ? t("categories.deleteSubsHint", { count: deleteChildren.length }) : "",
          t("categories.deleteHint"),
        ]
          .filter(Boolean)
          .join(" ")}
        onConfirm={() => remove(toDelete!)}
        onClose={() => setToDelete(null)}
      />
    </>
  );
}

function DeleteButton({ name, onClick }: { name: string; onClick: () => void }) {
  const t = useT();
  return (
    <Tooltip title={t("common.delete")}>
      <IconButton aria-label={`${t("common.delete")}: ${name}`} onClick={onClick} sx={{ color: "text.secondary" }}>
        <DeleteOutlineRounded fontSize="small" />
      </IconButton>
    </Tooltip>
  );
}

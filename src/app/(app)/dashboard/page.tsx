"use client";

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  rectSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import AddRounded from "@mui/icons-material/AddRounded";
import ArrowDownwardRounded from "@mui/icons-material/ArrowDownwardRounded";
import ArrowUpwardRounded from "@mui/icons-material/ArrowUpwardRounded";
import DeleteOutlineRounded from "@mui/icons-material/DeleteOutlineRounded";
import DragIndicatorRounded from "@mui/icons-material/DragIndicatorRounded";
import EditOutlined from "@mui/icons-material/EditOutlined";
import TuneRounded from "@mui/icons-material/TuneRounded";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import IconButton from "@mui/material/IconButton";
import Snackbar from "@mui/material/Snackbar";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { useRef, useState } from "react";
import { updateDashboard } from "@core/services/users";
import type { CustomChartConfig, DashboardWidget, WidgetSize, WidgetType } from "@core/types/dashboard";
import { DEFAULT_DASHBOARD, newWidgetId, WIDGET_DEFAULT_SIZE } from "@core/utils/charts";
import { startOfMonth } from "@core/utils/dates";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { SavingsAlerts } from "@/features/savings/SavingsAlerts";
import { useAuth } from "@/features/auth/AuthProvider";
import { AddWidgetDialog } from "@/features/dashboard/AddWidgetDialog";
import { ChartBuilderDialog } from "@/features/dashboard/ChartBuilderDialog";
import { widgetTitleKey } from "@/features/dashboard/widgetMeta";
import { WidgetView } from "@/features/dashboard/widgets";
import { useFinance } from "@/features/data/FinanceDataProvider";
import { usePreferences } from "@/features/preferences/PreferencesProvider";
import { useTransactionDialog } from "@/features/transactions/TransactionDialogProvider";
import { saveErrorMessage } from "@/lib/errors";
import { firestore } from "@/lib/firebase/client";

/** Columnas que ocupa cada tamaño en una rejilla de 6 (escritorio). */
/** Columnas (de 6) que ocupa cada tamaño en escritorio. */
const SPAN: Record<WidgetSize, number> = { small: 2, medium: 3, wide: 4, large: 6 };
const SIZES: WidgetSize[] = ["small", "medium", "wide", "large"];
const SIZE_SHORT: Record<WidgetSize, string> = { small: "1/3", medium: "1/2", wide: "2/3", large: "1/1" };

/** Tamaño más cercano a un número de columnas (al estirar con el mouse). */
function sizeForSpan(span: number): WidgetSize {
  return SIZES.reduce((best, s) => (Math.abs(SPAN[s] - span) < Math.abs(SPAN[best] - span) ? s : best), SIZES[0]);
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { t, locale } = usePreferences();
  const { uid, profile } = useFinance();
  const { openNew } = useTransactionDialog();

  const saved = profile?.dashboard ?? DEFAULT_DASHBOARD;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<DashboardWidget[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [builder, setBuilder] = useState<{ open: boolean; widgetId?: string }>({ open: false });

  const widgets = editing ? draft : saved;
  const firstName = user?.displayName?.split(" ")[0];
  const builderWidget = draft.find((w) => w.id === builder.widgetId);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function startEditing() {
    setDraft(saved.map((w) => ({ ...w })));
    setEditing(true);
  }

  async function save() {
    setSaving(true);
    try {
      await updateDashboard(firestore(), uid, draft);
      setEditing(false);
    } catch (e) {
      console.error(e);
      setError(saveErrorMessage(e, t));
    } finally {
      setSaving(false);
    }
  }

  const update = (id: string, patch: Partial<DashboardWidget>) =>
    setDraft((d) => d.map((w) => (w.id === id ? { ...w, ...patch } : w)));
  const remove = (id: string) => setDraft((d) => d.filter((w) => w.id !== id));
  const move = (id: string, delta: number) =>
    setDraft((d) => {
      const i = d.findIndex((w) => w.id === id);
      const j = i + delta;
      return j < 0 || j >= d.length ? d : arrayMove(d, i, j);
    });

  function addPreset(type: Exclude<WidgetType, "custom" | "stat">) {
    setDraft((d) => [...d, { id: newWidgetId(), type, size: WIDGET_DEFAULT_SIZE[type] }]);
    setAddOpen(false);
  }

  function saveCustom(config: CustomChartConfig) {
    if (builder.widgetId) update(builder.widgetId, { custom: config });
    else setDraft((d) => [...d, { id: newWidgetId(), type: "custom", size: WIDGET_DEFAULT_SIZE.custom, custom: config }]);
    setBuilder({ open: false });
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    setDraft((d) => arrayMove(d, d.findIndex((w) => w.id === active.id), d.findIndex((w) => w.id === over.id)));
  }

  const titleOf = (w: DashboardWidget) => {
    const key = widgetTitleKey(w.type);
    return key ? t(key) : (w.custom?.title ?? w.stat?.title ?? "");
  };

  return (
    <Box sx={{ display: "grid", gap: 3 }}>
      <PageHeader
        overline={new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(startOfMonth())}
        title={firstName ? t("dashboard.hello", { name: firstName }) : t("nav.dashboard")}
        actions={
          editing ? null : (
            <Box sx={{ display: "flex", gap: 1 }}>
              <Tooltip title={t("widgets.customize")}>
                <Button variant="outlined" onClick={startEditing} aria-label={t("widgets.customize")} sx={{ minWidth: 44, px: { xs: 1.25, sm: 2 } }}>
                  <TuneRounded fontSize="small" />
                  <Box component="span" sx={{ display: { xs: "none", sm: "inline" }, ml: 1 }}>
                    {t("widgets.customize")}
                  </Box>
                </Button>
              </Tooltip>
              <Button variant="contained" startIcon={<AddRounded />} onClick={() => openNew()}>
                {t("tx.new")}
              </Button>
            </Box>
          )
        }
      />

      {!editing && <SavingsAlerts />}

      {editing && (
        <Card
          sx={{
            p: 2,
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: 1.5,
            position: "sticky",
            top: { xs: 64, sm: 72 },
            zIndex: 5,
            borderColor: "primary.main",
          }}
        >
          <Box sx={{ flex: "1 1 220px", minWidth: 0 }}>
            <Typography sx={{ fontWeight: 600 }}>{t("widgets.editing")}</Typography>
            <Typography variant="body2" color="text.secondary">
              {t("widgets.editingHint")}
            </Typography>
          </Box>
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
            <Button onClick={() => setDraft(DEFAULT_DASHBOARD.map((w) => ({ ...w })))} disabled={saving}>
              {t("widgets.reset")}
            </Button>
            <Button variant="outlined" startIcon={<AddRounded />} onClick={() => setAddOpen(true)} disabled={saving}>
              {t("widgets.add")}
            </Button>
            <Button onClick={() => setEditing(false)} disabled={saving}>
              {t("common.cancel")}
            </Button>
            <Button variant="contained" onClick={save} disabled={saving}>
              {saving ? t("common.saving") : t("common.save")}
            </Button>
          </Box>
        </Card>
      )}

      {widgets.length === 0 ? (
        <Card>
          <EmptyState
            title={t("widgets.emptyTitle")}
            description={t("widgets.emptyDesc")}
            action={
              <Button variant="contained" startIcon={<AddRounded />} onClick={() => (editing ? setAddOpen(true) : startEditing())}>
                {t("widgets.add")}
              </Button>
            }
          />
        </Card>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={widgets.map((w) => w.id)} strategy={rectSortingStrategy}>
            <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", md: "repeat(6, minmax(0, 1fr))" } }}>
              {widgets.map((w, i) => (
                <SortableWidget
                  key={w.id}
                  widget={w}
                  editing={editing}
                  title={titleOf(w)}
                  isFirst={i === 0}
                  isLast={i === widgets.length - 1}
                  onMove={(delta) => move(w.id, delta)}
                  onResize={(size) => update(w.id, { size })}
                  onRemove={() => remove(w.id)}
                  onEdit={w.type === "custom" ? () => setBuilder({ open: true, widgetId: w.id }) : undefined}
                />
              ))}
            </Box>
          </SortableContext>
        </DndContext>
      )}

      <AddWidgetDialog
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onAdd={addPreset}
        onCreateCustom={() => {
          setAddOpen(false);
          setBuilder({ open: true });
        }}
      />
      <ChartBuilderDialog
        open={builder.open}
        initial={builderWidget?.custom}
        onClose={() => setBuilder({ open: false })}
        onSave={saveCustom}
      />
      <Snackbar open={Boolean(error)} autoHideDuration={6000} onClose={() => setError(null)}>
        <Alert severity="error" variant="filled" onClose={() => setError(null)}>
          {error}
        </Alert>
      </Snackbar>
    </Box>
  );
}

function SortableWidget({
  widget,
  editing,
  title,
  isFirst,
  isLast,
  onMove,
  onResize,
  onRemove,
  onEdit,
}: {
  widget: DashboardWidget;
  editing: boolean;
  title: string;
  isFirst: boolean;
  isLast: boolean;
  onMove: (delta: number) => void;
  onResize: (size: WidgetSize) => void;
  onRemove: () => void;
  onEdit?: () => void;
}) {
  const { t } = usePreferences();
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: widget.id,
    disabled: !editing,
  });
  /** Tamaño mientras se estira (vista previa); se guarda al soltar. */
  const [liveSize, setLiveSize] = useState<WidgetSize | null>(null);
  const size = liveSize ?? widget.size;
  const boxRef = useRef<HTMLDivElement | null>(null);

  function startResize(e: React.PointerEvent<HTMLElement>) {
    const node = boxRef.current;
    const grid = node?.parentElement;
    if (!node || !grid) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const gap = parseFloat(getComputedStyle(grid).columnGap) || 0;
    const colWidth = (grid.clientWidth + gap) / 6;
    const left = node.getBoundingClientRect().left;
    let current = widget.size;
    const onMove = (ev: PointerEvent) => {
      // Columnas cubiertas desde el borde izquierdo del elemento hasta el puntero.
      const span = Math.min(6, Math.max(1, (ev.clientX - left + gap) / colWidth));
      current = sizeForSpan(span);
      setLiveSize(current);
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      setLiveSize(null);
      if (current !== widget.size) onResize(current);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }

  function resizeByKey(e: React.KeyboardEvent) {
    const i = SIZES.indexOf(widget.size);
    const next = e.key === "ArrowRight" ? SIZES[i + 1] : e.key === "ArrowLeft" ? SIZES[i - 1] : undefined;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") e.preventDefault();
    if (next) onResize(next);
  }

  return (
    <Box
      ref={(el: HTMLDivElement | null) => {
        setNodeRef(el);
        boxRef.current = el;
      }}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      sx={{
        gridColumn: { xs: "1 / -1", md: `span ${SPAN[size]}` },
        minWidth: 0,
        position: "relative",
        zIndex: isDragging ? 10 : undefined,
        ...(editing && {
          borderRadius: 4,
          outline: "2px dashed",
          outlineColor: isDragging || liveSize ? "primary.main" : "divider",
          outlineOffset: 4,
          boxShadow: isDragging ? 8 : 0,
        }),
      }}
    >
      {editing && (
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 0.5,
            mb: 1,
            p: 0.5,
            borderRadius: 2,
            bgcolor: "background.paper",
            border: 1,
            borderColor: "divider",
          }}
        >
          <Tooltip title={t("widgets.drag")}>
            <IconButton
              ref={setActivatorNodeRef}
              {...attributes}
              {...listeners}
              aria-label={`${t("widgets.drag")}: ${title}`}
              sx={{ cursor: isDragging ? "grabbing" : "grab", touchAction: "none" }}
            >
              <DragIndicatorRounded />
            </IconButton>
          </Tooltip>
          <Typography variant="body2" noWrap sx={{ flex: 1, minWidth: 0, fontWeight: 500 }}>
            {title}
          </Typography>
          <IconButton aria-label={t("widgets.moveUp")} onClick={() => onMove(-1)} disabled={isFirst} size="small">
            <ArrowUpwardRounded fontSize="small" />
          </IconButton>
          <IconButton aria-label={t("widgets.moveDown")} onClick={() => onMove(1)} disabled={isLast} size="small">
            <ArrowDownwardRounded fontSize="small" />
          </IconButton>
          <ToggleButtonGroup
            exclusive
            size="small"
            value={size}
            onChange={(_, v: WidgetSize | null) => v && onResize(v)}
            aria-label={t("widgets.size")}
            sx={{ display: { xs: "none", md: "inline-flex" }, mx: 0.5 }}
          >
            {SIZES.map((s) => (
              <Tooltip key={s} title={t(`widgets.size.${s}`)}>
                <ToggleButton value={s} aria-label={t(`widgets.size.${s}`)} sx={{ px: 1, minWidth: 32, fontSize: 12, fontWeight: 600 }}>
                  {SIZE_SHORT[s]}
                </ToggleButton>
              </Tooltip>
            ))}
          </ToggleButtonGroup>
          {onEdit && (
            <Tooltip title={t("common.edit")}>
              <IconButton aria-label={`${t("common.edit")}: ${title}`} onClick={onEdit} size="small">
                <EditOutlined fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
          <Tooltip title={t("widgets.remove")}>
            <IconButton aria-label={`${t("widgets.remove")}: ${title}`} onClick={onRemove} size="small" sx={{ color: "error.main" }}>
              <DeleteOutlineRounded fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      )}
      {editing && (
        <Tooltip title={t("widgets.resize")} placement="right">
          <Box
            role="slider"
            tabIndex={0}
            aria-label={`${t("widgets.size")}: ${title}`}
            aria-valuemin={1}
            aria-valuemax={SIZES.length}
            aria-valuenow={SIZES.indexOf(size) + 1}
            aria-valuetext={t(`widgets.size.${size}`)}
            onPointerDown={startResize}
            onKeyDown={resizeByKey}
            sx={{
              // Solo en escritorio: en móvil todos los elementos ocupan el ancho completo.
              display: { xs: "none", md: "flex" },
              position: "absolute",
              top: 0,
              bottom: 0,
              right: -14,
              width: 20,
              zIndex: 2,
              alignItems: "center",
              justifyContent: "center",
              cursor: "ew-resize",
              touchAction: "none",
              "&::after": {
                content: '""',
                width: 6,
                height: 56,
                borderRadius: 3,
                bgcolor: liveSize ? "primary.main" : "text.disabled",
                transition: "background-color 120ms, height 120ms",
              },
              "&:hover::after, &:focus-visible::after": { bgcolor: "primary.main", height: 80 },
              "&:focus-visible": { outline: "none" },
            }}
          />
        </Tooltip>
      )}
      {liveSize && (
        <Box
          aria-hidden
          sx={{
            position: "absolute",
            top: 56,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 3,
            px: 1.5,
            py: 0.5,
            borderRadius: 2,
            bgcolor: "primary.main",
            color: "primary.contrastText",
            fontWeight: 600,
            fontSize: 14,
            boxShadow: 4,
            pointerEvents: "none",
          }}
        >
          {t(`widgets.size.${liveSize}`)}
        </Box>
      )}
      {/* En modo edición el contenido no responde a clics para no abrir cosas por error. */}
      <Box sx={{ height: editing ? "auto" : "100%", ...(editing && { pointerEvents: "none", userSelect: "none" }) }} inert={editing || undefined}>
        <WidgetView widget={widget} />
      </Box>
    </Box>
  );
}

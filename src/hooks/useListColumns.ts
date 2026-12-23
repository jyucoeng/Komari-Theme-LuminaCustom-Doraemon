import { useCallback, useMemo, useSyncExternalStore } from "react";
import { useThemeSettings } from "@/hooks/useThemeSettings";
import {
  DEFAULT_LIST_COLUMNS,
  isNodeFieldId,
  LIST_COLUMN_PRESETS,
  migrateLegacyDefaultListColumns,
  orderListColumns,
  type ListColumnPresetId,
  type NodeFieldId,
} from "@/utils/nodeFields";

// Doraemon 定制：存档 key 升 v3——旧 key（v2 及更早）存档只迁移一次
// （旧默认补分组/价格列），迁移后写入 v3 并删旧 key；之后用户隐藏
// 分组/价格列存的是 v3，不会被反复加回。
const STORAGE_KEY = "komaritheme:list-columns:v3";
const LEGACY_STORAGE_KEYS = [
  "komaritheme:list-columns:v2",
  "komaritheme:list-columns",
];

function parseStoredColumns(raw: string | null): NodeFieldId[] | null {
  if (!raw) return null;
  const parsed = JSON.parse(raw) as unknown;
  if (!Array.isArray(parsed)) return null;
  const valid = Array.from(
    new Set(parsed.filter((item): item is NodeFieldId => isNodeFieldId(item))),
  );
  // Doraemon 定制：旧存档里网络在在线/到期前面的，读出时按相对顺序纠正。
  return valid.length > 0 ? orderListColumns(valid) : null;
}

function readStoredColumns(): NodeFieldId[] | null {
  try {
    const current = parseStoredColumns(localStorage.getItem(STORAGE_KEY));
    if (current) return current;
    // Doraemon 定制：v3 无存档时迁移旧 key——恰好是旧默认列的补上分组/价格列，
    // 自定义组合原样搬过来；写 v3 后删旧 key，迁移只发生一次。
    for (const legacyKey of LEGACY_STORAGE_KEYS) {
      const legacy = parseStoredColumns(localStorage.getItem(legacyKey));
      if (!legacy) continue;
      const migrated = orderListColumns(migrateLegacyDefaultListColumns(legacy));
      writeStoredColumns(migrated);
      for (const key of LEGACY_STORAGE_KEYS) localStorage.removeItem(key);
      return migrated;
    }
    return null;
  } catch {
    return null;
  }
}

function writeStoredColumns(columns: NodeFieldId[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(columns));
  } catch {
    // 忽略隐私模式或配额异常
  }
}

function clearStoredColumns() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // 忽略异常
  }
}

function sameColumns(left: readonly NodeFieldId[] | null, right: readonly NodeFieldId[] | null) {
  if (left === right) return true;
  if (!left || !right) return false;
  if (left.length !== right.length) return false;
  return left.every((col, index) => col === right[index]);
}

const listeners = new Set<() => void>();
let snapshot: NodeFieldId[] | null = null;
let initialized = false;

function getSnapshot(): NodeFieldId[] | null {
  if (!initialized) {
    initialized = true;
    snapshot = readStoredColumns();
  }
  return snapshot;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function emitChange(next: NodeFieldId[] | null) {
  snapshot = next;
  initialized = true;
  listeners.forEach((listener) => listener());
}

export interface ListColumnsControlState {
  columns: NodeFieldId[];
  isCustomized: boolean;
  setColumns: (next: NodeFieldId[]) => void;
  toggleColumn: (field: NodeFieldId) => void;
  moveColumn: (field: NodeFieldId, delta: -1 | 1) => void;
  reorderColumns: (fromIndex: number, toIndex: number) => void;
  applyPreset: (presetId: ListColumnPresetId) => void;
  resetColumns: () => void;
}

export function useListColumns(): ListColumnsControlState {
  const themeSettings = useThemeSettings();
  const defaultColumns = useMemo(
    () => orderListColumns(themeSettings.listDefaultColumns ?? DEFAULT_LIST_COLUMNS),
    [themeSettings.listDefaultColumns],
  );
  const override = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  const columns = override ?? defaultColumns;
  const isCustomized = override !== null && !sameColumns(override, defaultColumns);

  const setColumns = useCallback(
    (next: NodeFieldId[]) => {
      // Doraemon 定制：显隐/拖拽后统一纠正相对顺序，在线/到期恒在网络前。
      const normalized = orderListColumns(
        Array.from(new Set(next.filter((id) => isNodeFieldId(id)))),
      );
      if (normalized.length === 0) return;
      if (sameColumns(normalized, defaultColumns)) {
        clearStoredColumns();
        emitChange(null);
      } else {
        writeStoredColumns(normalized);
        emitChange(normalized);
      }
    },
    [defaultColumns],
  );

  const toggleColumn = useCallback(
    (field: NodeFieldId) => {
      const exists = columns.includes(field);
      if (exists) {
        if (columns.length <= 1) return; // 至少保留 1 列
        setColumns(columns.filter((col) => col !== field));
      } else {
        setColumns([...columns, field]);
      }
    },
    [columns, setColumns],
  );

  const moveColumn = useCallback(
    (field: NodeFieldId, delta: -1 | 1) => {
      const idx = columns.indexOf(field);
      if (idx === -1) return;
      const targetIdx = idx + delta;
      if (targetIdx < 0 || targetIdx >= columns.length) return;
      const next = [...columns];
      const [item] = next.splice(idx, 1);
      next.splice(targetIdx, 0, item);
      setColumns(next);
    },
    [columns, setColumns],
  );

  const reorderColumns = useCallback(
    (fromIndex: number, toIndex: number) => {
      if (
        fromIndex === toIndex ||
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= columns.length ||
        toIndex >= columns.length
      ) {
        return;
      }
      const next = [...columns];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      setColumns(next);
    },
    [columns, setColumns],
  );

  const applyPreset = useCallback(
    (presetId: ListColumnPresetId) => {
      if (presetId === "default") {
        clearStoredColumns();
        emitChange(null);
        return;
      }
      const preset = LIST_COLUMN_PRESETS.find((p) => p.id === presetId);
      if (preset) {
        setColumns([...preset.columns]);
      }
    },
    [setColumns],
  );

  const resetColumns = useCallback(() => {
    clearStoredColumns();
    emitChange(null);
  }, []);

  return useMemo(
    () => ({
      columns,
      isCustomized,
      setColumns,
      toggleColumn,
      moveColumn,
      reorderColumns,
      applyPreset,
      resetColumns,
    }),
    [
      columns,
      isCustomized,
      setColumns,
      toggleColumn,
      moveColumn,
      reorderColumns,
      applyPreset,
      resetColumns,
    ],
  );
}

import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { clsx } from "clsx";
import { useAuth } from "@/hooks/useAuth";
import { useAllNodeMeta, useHomeNodeSummaries } from "@/hooks/useNode";
import { useThemeSettings } from "@/hooks/useThemeSettings";
import { collectMatchingNodeUuids } from "@/utils/nodeIdentity";
import {
  filterNodesByGroupSelection,
  getGroupFilterOptions,
  HOME_ALL_GROUP,
  UNGROUPED_GROUP,
} from "@/utils/homeNodes";
import { Flag } from "@/components/ui/Flag";

// 详情页分栏布局的左侧服务器列表。与首页保持同一套可见性规则
// （隐藏节点过滤 + 未登录不看 hidden 节点），点击切换实例。
export function InstanceSidebar({ currentUuid }: { currentUuid: string }) {
  const allMeta = useAllNodeMeta();
  const summaries = useHomeNodeSummaries();
  const { hiddenNodes, homeGroupOrder, isReady } = useThemeSettings();
  const { data: me } = useAuth();
  const navigate = useNavigate();

  const onlineByUuid = useMemo(
    () => new Map(summaries.map((node) => [node.uuid, node.online] as const)),
    [summaries],
  );

  const hiddenUuids = useMemo(
    () => collectMatchingNodeUuids(allMeta, hiddenNodes),
    [allMeta, hiddenNodes],
  );

  const nodes = useMemo(
    () =>
      allMeta
        .filter(
          (node) => !hiddenUuids.has(node.uuid) && (me?.logged_in === true || !node.hidden),
        )
        .map((node) => ({
          uuid: node.uuid,
          name: node.name?.trim() || node.uuid,
          region: node.region,
          group: node.group ?? "",
          weight: node.weight,
          online: onlineByUuid.get(node.uuid) ?? null,
        }))
        .sort(
          (left, right) =>
            left.weight - right.weight || left.name.localeCompare(right.name, "zh-Hans-CN"),
        ),
    [allMeta, hiddenUuids, me?.logged_in, onlineByUuid],
  );

  // Doraemon 定制 v1.0.73：标题旁分组下拉，默认不选择分组（全部分组）显示全部
  // 节点；选分组只过滤下方列表，当前节点不在该组时列表不含它、详情不变。
  // 分组顺序与首页一致（homeGroupOrder 生效），无分组节点归「未分组」。
  const [selectedGroup, setSelectedGroup] = useState(HOME_ALL_GROUP);
  const { groups: groupOptions, ungroupedCount } = useMemo(
    () => getGroupFilterOptions(nodes, isReady ? homeGroupOrder : []),
    [nodes, homeGroupOrder, isReady],
  );
  // 选中分组消失（节点改组/被隐藏）时回退全部，不留空列表。
  const effectiveGroup =
    selectedGroup === HOME_ALL_GROUP ||
    (selectedGroup === UNGROUPED_GROUP && ungroupedCount > 0) ||
    groupOptions.some((group) => group.label === selectedGroup)
      ? selectedGroup
      : HOME_ALL_GROUP;
  const visibleNodes = useMemo(
    () => filterNodesByGroupSelection(nodes, effectiveGroup),
    [nodes, effectiveGroup],
  );

  if (nodes.length <= 1) return null;

  return (
    <nav className="instance-sidebar" aria-label="服务器列表">
      <div className="instance-sidebar-head">
        <div className="instance-sidebar-title">服务器</div>
        {groupOptions.length > 0 && (
          <select
            className="instance-sidebar-group-select"
            value={effectiveGroup}
            aria-label="按分组筛选服务器"
            title="按分组筛选"
            onChange={(event) => setSelectedGroup(event.target.value)}
          >
            <option value={HOME_ALL_GROUP}>全部分组 ({nodes.length})</option>
            {groupOptions.map((group) => (
              <option key={group.label} value={group.label}>
                {group.label} ({group.count})
              </option>
            ))}
            {ungroupedCount > 0 && (
              <option value={UNGROUPED_GROUP}>未分组 ({ungroupedCount})</option>
            )}
          </select>
        )}
      </div>
      <div className="instance-sidebar-list">
        {visibleNodes.map((node) => {
          const isActive = node.uuid === currentUuid;
          const status =
            node.online === true ? "online" : node.online === false ? "offline" : "unknown";
          return (
            <button
              key={node.uuid}
              type="button"
              className={clsx("instance-sidebar-item", isActive && "is-active")}
              aria-current={isActive ? "page" : undefined}
              onClick={() => {
                if (!isActive) navigate(`/instance/${encodeURIComponent(node.uuid)}`);
              }}
            >
              <span className="instance-switcher-dot" data-status={status} aria-hidden />
              {/* Doraemon 定制 v1.0.2：侧栏与卡片一致 状态点→国旗→名称，
                  无国旗时 Flag 不渲染，名称直接顶上不留空位。 */}
              <Flag region={node.region} size={14} />
              <span className="instance-sidebar-name" title={node.name}>{node.name}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { ChevronDownIcon } from "@radix-ui/react-icons";
import { MonitorWithDailyStatsAndStatusHistory } from "../types/monitors";
import { cn } from "@/lib/utils";

interface TreeNode {
  name: string;
  path: string;
  children: TreeNode[];
  monitors: MonitorWithDailyStatsAndStatusHistory[];
  isExpanded: boolean;
}

interface MonitorTreeProps {
  monitors: MonitorWithDailyStatsAndStatusHistory[];
  selectedMonitor: MonitorWithDailyStatsAndStatusHistory | null;
  onSelectMonitor: (monitor: MonitorWithDailyStatsAndStatusHistory) => void;
  onShowOverview?: () => void;
}

// 构建树形结构
const buildTree = (
  monitors: MonitorWithDailyStatsAndStatusHistory[],
  selectedMonitor: MonitorWithDailyStatsAndStatusHistory | null
): TreeNode => {
  const root: TreeNode = {
    name: "root",
    path: "",
    children: [],
    monitors: [],
    isExpanded: true,
  };

  // 获取选中监控的路径部分
  const selectedPaths = new Set<string>();
  if (selectedMonitor) {
    const parts = selectedMonitor.name.split("/").map(part => part.trim()).filter(part => part !== "");
    for (let i = 0; i < parts.length - 1; i++) {
      selectedPaths.add(parts.slice(0, i + 1).join("/"));
    }
  }

  monitors.forEach((monitor) => {
    // 分割并清理每个部分（trim 去除空格）
    const parts = monitor.name.split("/").map(part => part.trim()).filter(part => part !== "");

    if (parts.length === 1) {
      // 没有目录层级，直接放在根节点
      root.monitors.push(monitor);
    } else {
      // 有目录层级
      let currentNode = root;

      // 遍历除最后一个部分外的所有部分（目录部分）
      for (let i = 0; i < parts.length - 1; i++) {
        const part = parts[i];
        const path = parts.slice(0, i + 1).join("/");

        let childNode = currentNode.children.find(child => child.name === part);

        if (!childNode) {
          childNode = {
            name: part,
            path,
            children: [],
            monitors: [],
            isExpanded: selectedPaths.has(path), // 只展开选中监控所在的路径
          };
          currentNode.children.push(childNode);
        }

        currentNode = childNode;
      }

      // 将监控添加到最后一个目录节点
      currentNode.monitors.push(monitor);
    }
  });

  // 递归排序所有节点的子节点和监控项
  const sortNode = (node: TreeNode) => {
    // 按字典序排序子目录
    node.children.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
    // 按字典序排序监控项
    node.monitors.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
    // 递归排序子节点
    node.children.forEach(sortNode);
  };

  sortNode(root);

  return root;
};

// 统计节点状态
const getNodeStats = (node: TreeNode): { up: number; down: number; pending: number; paused: number } => {
  let stats = { up: 0, down: 0, pending: 0, paused: 0 };

  // 统计当前节点的监控
  node.monitors.forEach(monitor => {
    if (!monitor.active) {
      stats.paused++;
    } else if (monitor.status === "up") {
      stats.up++;
    } else if (monitor.status === "down") {
      stats.down++;
    } else {
      stats.pending++;
    }
  });

  // 递归统计子节点
  node.children.forEach(child => {
    const childStats = getNodeStats(child);
    stats.up += childStats.up;
    stats.down += childStats.down;
    stats.pending += childStats.pending;
    stats.paused += childStats.paused;
  });

  return stats;
};

const MonitorTree = ({ monitors, selectedMonitor, onSelectMonitor, onShowOverview }: MonitorTreeProps) => {
  const { t } = useTranslation();
  const [tree, setTree] = useState(() => buildTree(monitors, selectedMonitor));

  // 当 selectedMonitor 改变时重建树
  useEffect(() => {
    setTree(buildTree(monitors, selectedMonitor));
  }, [monitors, selectedMonitor]);

  // 切换节点展开/折叠状态
  const toggleNode = (path: string) => {
    const updateNode = (node: TreeNode): TreeNode => {
      if (node.path === path) {
        return { ...node, isExpanded: !node.isExpanded };
      }
      return {
        ...node,
        children: node.children.map(updateNode),
      };
    };

    setTree(updateNode(tree));
  };

  function renderContents(node: TreeNode): React.ReactNode {
    return (
      <>
        {node.children.map(child => {
          const stats = getNodeStats(child);
          return (
            <div key={child.path}>
              <button
                className="flex w-full items-center gap-2 rounded-lg p-2 text-sm font-medium hover:bg-muted"
                aria-expanded={child.isExpanded}
                onClick={() => toggleNode(child.path)}
              >
                <ChevronDownIcon className={cn("shrink-0 transition-transform", !child.isExpanded && "-rotate-90")} />
                <span className="mr-auto truncate">{child.name}</span>
                {stats.down > 0 && <span className="text-rose-500">{stats.down}</span>}
                <span className="text-xs text-muted-foreground">{stats.up + stats.down + stats.pending + stats.paused}</span>
              </button>
              {child.isExpanded && <div className="ml-4 border-l pl-2">{renderContents(child)}</div>}
            </div>
          );
        })}
        {node.monitors.map(monitor => (
          <button
            key={monitor.id}
            title={monitor.name}
            onClick={() => onSelectMonitor(monitor)}
            aria-current={selectedMonitor?.id === monitor.id}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm hover:bg-muted aria-current:bg-primary/10 aria-current:text-primary"
          >
            <span className={cn("size-2 shrink-0 rounded-full",
              !monitor.active ? "bg-slate-400" : monitor.status === "up" ? "bg-emerald-500" : monitor.status === "down" ? "bg-rose-500" : "bg-amber-500"
            )} />
            <span className="mr-auto truncate">{monitor.name.split("/").filter(Boolean).pop() || monitor.name}</span>
            <span className="text-xs tabular-nums text-muted-foreground">
              {!monitor.active ? t("sites.paused") : monitor.response_time != null ? monitor.response_time + " ms" : "—"}
            </span>
          </button>
        ))}
      </>
    );
  }

  return (
    <nav aria-label={t("sites.directory")}>
      <button
        className="mb-2 w-full rounded-lg px-3 py-2.5 text-left text-sm font-semibold hover:bg-muted aria-current:bg-primary/10 aria-current:text-primary"
        aria-current={!selectedMonitor}
        onClick={onShowOverview}
      >
        {t("sites.summary")}
      </button>
      {renderContents(tree)}
    </nav>
  );
};

export default MonitorTree;

import { useState, useEffect } from "react";
import { Box, Flex, Text } from "@radix-ui/themes";
import { ChevronDownIcon } from "@radix-ui/react-icons";
import { MonitorWithDailyStatsAndStatusHistory } from "../types/monitors";
import { Badge } from "@/components/ui";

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

  // 渲染树节点
  const renderNode = (node: TreeNode, level: number = 0) => {
    const stats = getNodeStats(node);
    const hasChildren = node.children.length > 0 || node.monitors.length > 0;

    return (
      <Box key={node.path || "root"}>
        {node.name !== "root" && (
          <Flex
            align="center"
            py="2"
            px="2"
            style={{
              paddingLeft: `${level * 16 + 8}px`,
              cursor: hasChildren ? "pointer" : "default",
              backgroundColor: "var(--gray-a2)",
              borderRadius: "var(--radius-2)",
              marginBottom: "2px",
              transition: "all 0.2s ease",
            }}
            onClick={() => hasChildren && toggleNode(node.path)}
            className="hover:bg-[var(--gray-a3)]"
          >
            {hasChildren && (
              <Box mr="2" style={{
                transition: "transform 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
                transform: node.isExpanded ? "rotate(0deg)" : "rotate(-90deg)"
              }}>
                <ChevronDownIcon width="16" height="16" />
              </Box>
            )}
            <Text weight="medium" size="2" style={{ flex: 1 }}>
              {node.name}
            </Text>
            <Flex gap="1" align="center">
              {stats.up > 0 && (
                <Badge color="green">
                  {stats.up}
                </Badge>
              )}
              {stats.down > 0 && (
                <Badge color="red">
                  {stats.down}
                </Badge>
              )}
              {stats.paused > 0 && (
                <Badge color="amber">
                  {stats.paused}
                </Badge>
              )}
              {stats.pending > 0 && (
                <Badge color="gray">
                  {stats.pending}
                </Badge>
              )}
            </Flex>
          </Flex>
        )}

        <Box
          style={{
            maxHeight: node.name === "root" || node.isExpanded ? "5000px" : "0",
            overflow: "hidden",
            transition: "max-height 0.4s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.3s ease",
            opacity: node.name === "root" || node.isExpanded ? 1 : 0,
          }}
        >
          {/* 渲染子目录 */}
          {node.children.map((child) => renderNode(child, level + 1))}

          {/* 渲染监控项 */}
          {node.monitors.map((monitor) => (
            <Flex
              key={monitor.id}
              align="center"
              py="2"
              px="2"
              style={{
                paddingLeft: `${(level + 1) * 16 + 24}px`,
                cursor: "pointer",
                backgroundColor: selectedMonitor?.id === monitor.id
                  ? "var(--accent-a3)"
                  : "transparent",
                borderRadius: "var(--radius-2)",
                marginBottom: "2px",
                transition: "all 0.2s ease",
              }}
              onClick={() => onSelectMonitor(monitor)}
              className="hover:bg-[var(--accent-a2)]"
            >
              <Box
                style={{
                  width: "8px",
                  height: "8px",
                  borderRadius: "50%",
                  backgroundColor:
                    !monitor.active
                      ? "var(--orange-9)"
                      : monitor.is_retrying
                        ? "var(--yellow-9)"
                        : monitor.is_checking
                          ? "var(--blue-9)"
                          : monitor.status === "up"
                            ? "var(--green-9)"
                            : monitor.status === "down"
                              ? "var(--red-9)"
                              : "var(--gray-9)",
                  marginRight: "8px",
                }}
              />
              <Text size="2" style={{ flex: 1, opacity: !monitor.active ? 0.6 : 1 }}>
                {monitor.name.split("/").pop()}
              </Text>
              {!monitor.active ? (
                <Badge color="amber" style={{ fontSize: "10px" }}>
                  暂停
                </Badge>
              ) : monitor.is_retrying ? (
                <Badge color="yellow" style={{ fontSize: "10px" }}>
                  重试中
                </Badge>
              ) : monitor.is_checking ? (
                <Badge color="blue" style={{ fontSize: "10px" }}>
                  检查中
                </Badge>
              ) : monitor.response_time ? (
                <Text size="1" color="gray">
                  {monitor.response_time}ms
                </Text>
              ) : null}
            </Flex>
          ))}
        </Box>
      </Box>
    );
  };

  // 计算全局统计
  const globalStats = getNodeStats(tree);

  return (
    <Box style={{ overflowY: "auto", height: "100%" }}>
      {/* 全局概览按钮 */}
      {onShowOverview && (
        <Flex
          align="center"
          py="2"
          px="3"
          mb="2"
          style={{
            cursor: "pointer",
            backgroundColor: !selectedMonitor ? "var(--accent-a3)" : "var(--gray-a2)",
            borderRadius: "var(--radius-2)",
            transition: "all 0.2s ease",
          }}
          onClick={onShowOverview}
          className="hover:bg-[var(--accent-a2)]"
        >
          <Text weight="bold" size="2" style={{ flex: 1 }}>
            📊 全局概览
          </Text>
          <Flex gap="1" align="center">
            {globalStats.up > 0 && (
              <Badge color="green">
                {globalStats.up}
              </Badge>
            )}
            {globalStats.down > 0 && (
              <Badge color="red">
                {globalStats.down}
              </Badge>
            )}
            {globalStats.paused > 0 && (
              <Badge color="amber">
                {globalStats.paused}
              </Badge>
            )}
            {globalStats.pending > 0 && (
              <Badge color="gray">
                {globalStats.pending}
              </Badge>
            )}
          </Flex>
        </Flex>
      )}

      {tree.children.length === 0 && tree.monitors.length === 0 ? (
        <Flex align="center" justify="center" p="4">
          <Text color="gray" size="2">暂无监控项</Text>
        </Flex>
      ) : (
        renderNode(tree)
      )}
    </Box>
  );
};

export default MonitorTree;

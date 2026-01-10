import { Box, Flex, Text, Tooltip } from "@radix-ui/themes";
import {
  CheckCircledIcon,
  CrossCircledIcon,
  QuestionMarkCircledIcon,
  ExclamationTriangleIcon,
} from "@radix-ui/react-icons";
import { Card, Badge } from "./ui";
import { MonitorWithDailyStatsAndStatusHistory } from "../types/monitors";
import { useTranslation } from "react-i18next";
import StatusBar from "./MonitorStatusBar";
import ResponseTimeChart from "./ResponseTimeChart";

interface MonitorCardProps {
  monitor: MonitorWithDailyStatsAndStatusHistory;
}

/**
 * 网站监控卡片组件
 * 用于显示单个网站监控服务的状态信息
 */
const MonitorCard = ({ monitor }: MonitorCardProps) => {
  const { t } = useTranslation();

  // 状态图标组件
  const StatusIcon = ({ status }: { status: string }) => {
    switch (status) {
      case "up":
        return (
          <CheckCircledIcon width="16" height="16" color="var(--green-9)" />
        );
      case "pending":
        return (
          <QuestionMarkCircledIcon
            width="16"
            height="16"
            color="var(--amber-9)"
          />
        );
      case "checking":
      case "retrying":
        return (
          <QuestionMarkCircledIcon
            width="16"
            height="16"
            color="var(--blue-9)"
            style={{ animation: "spin 2s linear infinite" }}
          />
        );
      case "down":
      default:
        return <CrossCircledIcon width="16" height="16" color="var(--red-9)" />;
    }
  };

  // 状态颜色映射
  const statusColors: { [key: string]: string } = {
    up: "green",
    down: "red",
    pending: "amber",
    retrying: "yellow",
    checking: "blue",
    paused: "amber",
  };

  // 状态文本映射
  const statusText: { [key: string]: string } = {
    up: t("monitorCard.status.up"),
    down: t("monitorCard.status.down"),
    pending: t("monitorCard.status.pending"),
    retrying: t("monitorCard.status.retrying"),
    checking: t("monitorCard.status.checking") || "检查中",
    paused: t("monitorCard.status.paused") || "已暂停",
  };

  // 获取当前监控的状态（优先级：暂停 > 重试中 > 检查中 > 其他）
  const currentStatus = !monitor.active
    ? "paused"
    : monitor.is_retrying
      ? "retrying"
      : monitor.is_checking
        ? "checking"
        : monitor.status || "pending";

  // 生成简短的错误摘要
  const getErrorSummary = () => {
    if (currentStatus !== "down") return null;

    const parts: string[] = [];

    // 添加状态码
    if (monitor.last_status_code) {
      parts.push(`${monitor.last_status_code}`);
    }

    // 添加简短错误信息
    if (monitor.last_error) {
      // 截取错误信息的关键部分，最多50个字符
      let shortError = monitor.last_error;
      if (shortError.length > 50) {
        shortError = shortError.substring(0, 50) + "...";
      }
      parts.push(shortError);
    }

    return parts.length > 0 ? parts.join(" - ") : null;
  };

  const errorSummary = getErrorSummary();

  return (
    <Card>
      <Flex justify="between" align="start" p="4" gap="2" direction="column">
        <Flex justify="between" align="center" style={{ width: "100%" }}>
          <Flex align="center" gap="2">
            <StatusIcon status={currentStatus} />
            <Text weight="medium">{monitor.name}</Text>
          </Flex>
          <Badge color={statusColors[currentStatus] as any}>
            {statusText[currentStatus]}
          </Badge>
        </Flex>

        {/* 故障信息摘要 */}
        {errorSummary && (
          <Tooltip content={monitor.last_error || ""}>
            <Flex
              align="center"
              gap="1"
              style={{
                width: "100%",
                padding: "6px 8px",
                backgroundColor: "var(--red-a3)",
                borderRadius: "4px",
                cursor: "pointer",
              }}
            >
              <ExclamationTriangleIcon
                width="14"
                height="14"
                color="var(--red-9)"
              />
              <Text size="1" style={{ color: "var(--red-11)" }}>
                {errorSummary}
              </Text>
            </Flex>
          </Tooltip>
        )}

        {/* 状态条显示 */}
        <Box pt="2" style={{ width: "100%" }}>
          <StatusBar dailyStats={monitor.dailyStats} />
        </Box>

        {/* 响应时间图表 */}
        <Box pt="2" style={{ width: "100%" }}>
          <ResponseTimeChart
            history={monitor.history}
            height={150}
            showTimeLabels={true}
          />
        </Box>
      </Flex>
    </Card>
  );
};

export default MonitorCard;

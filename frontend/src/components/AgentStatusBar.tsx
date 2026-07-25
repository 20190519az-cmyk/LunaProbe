import type { ReactNode } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faAndroid,
  faApple,
  faLinux,
  faWindows,
} from "@fortawesome/free-brands-svg-icons";
import { faLaptop } from "@fortawesome/free-solid-svg-icons";
import {
  Activity,
  ArrowDown,
  ArrowUp,
  Clock3,
  Cpu,
  HardDrive,
  MemoryStick,
  Server,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { AgentWithLatestMetrics, MetricHistory } from "../types";
import { cn } from "../lib/utils";
import { Badge } from "./ui/badge";

interface AgentStatusBarProps {
  latestMetric?: MetricHistory;
  agent: AgentWithLatestMetrics;
  actions?: ReactNode;
}

interface DiskMetric {
  total: number;
  used: number;
}

interface NetworkMetric {
  bytes_sent: number;
  bytes_recv: number;
}

interface MetricBlockProps {
  icon: ReactNode;
  label: string;
  value: string;
  detail: string;
  percent?: number;
  ringClassName: string;
  iconClassName: string;
}

const formatBytes = (bytes?: number): string => {
  if (bytes === undefined || Number.isNaN(bytes)) return "--";
  if (bytes === 0) return "0 B";

  const unitSize = 1024;
  const units = ["B", "KB", "MB", "GB", "TB", "PB"];
  const unitIndex = Math.min(
    Math.floor(Math.log(bytes) / Math.log(unitSize)),
    units.length - 1
  );
  const value = bytes / Math.pow(unitSize, unitIndex);
  return `${value >= 100 ? value.toFixed(0) : value.toFixed(1)} ${units[unitIndex]}`;
};

const formatPercent = (value?: number) =>
  value === undefined || Number.isNaN(value) ? "--" : `${value.toFixed(1)}%`;

const formatLoad = (value?: number) =>
  value === undefined || Number.isNaN(value) ? "--" : value.toFixed(2);

const clampPercent = (percent?: number) =>
  Math.min(100, Math.max(0, percent || 0));

const getOsIcon = (os?: string) => {
  if (!os) return faLaptop;
  const normalizedOs = os.toLowerCase();
  if (normalizedOs.includes("windows")) return faWindows;
  if (normalizedOs.includes("mac") || normalizedOs.includes("darwin")) {
    return faApple;
  }
  if (normalizedOs.includes("linux")) return faLinux;
  if (normalizedOs.includes("android")) return faAndroid;
  if (normalizedOs.includes("ios")) return faApple;
  return faLaptop;
};

const getIpAddress = (ipAddresses?: string) => {
  if (!ipAddresses) return "--";

  try {
    const parsed = JSON.parse(ipAddresses);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return `${parsed[0]}${parsed.length > 1 ? ` +${parsed.length - 1}` : ""}`;
    }
  } catch {
    // 状态页可能返回已格式化的 IP 字符串，直接展示即可。
  }

  return ipAddresses;
};

function MetricBlock({
  icon,
  label,
  value,
  detail,
  percent,
  ringClassName,
  iconClassName,
}: MetricBlockProps) {
  const progress = clampPercent(percent);

  return (
    <div className="flex min-w-0 flex-col items-center rounded-lg bg-muted/45 px-2 py-2.5 text-center">
      <div className="relative size-14">
        <svg
          viewBox="0 0 48 48"
          className="size-14 -rotate-90"
          aria-label={`${label}: ${value}`}
          role="img"
        >
          <circle
            cx="24"
            cy="24"
            r="19"
            fill="none"
            stroke="currentColor"
            strokeWidth="4"
            className="text-border/80"
          />
          <circle
            cx="24"
            cy="24"
            r="19"
            fill="none"
            pathLength="100"
            stroke="currentColor"
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray="100"
            strokeDashoffset={100 - progress}
            className={cn(
              "transition-[stroke-dashoffset] duration-500",
              ringClassName
            )}
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-[11px] font-semibold tabular-nums">
          {value}
        </span>
      </div>
      <div className="mt-1.5 flex max-w-full items-center gap-1.5 text-xs font-medium">
        <span className={iconClassName}>{icon}</span>
        <span className="truncate">{label}</span>
      </div>
      <div className="mt-1 max-w-full truncate text-[10px] text-muted-foreground" title={detail}>
        {detail}
      </div>
    </div>
  );
}

export default function AgentStatusBar({
  latestMetric,
  agent,
  actions,
}: AgentStatusBarProps) {
  const { t } = useTranslation();
  const isOnline = agent.status === "active" || agent.status === "online";
  const isConnecting = agent.status === "connecting";

  let totalStorage: number | undefined;
  let usedStorage: number | undefined;
  let storageUsageRate: number | undefined;
  let totalUpload: number | undefined;
  let totalDownload: number | undefined;

  if (latestMetric?.disk_metrics) {
    try {
      const disks = JSON.parse(latestMetric.disk_metrics) as DiskMetric[];
      totalStorage = disks.reduce((total, disk) => total + (disk.total || 0), 0);
      usedStorage = disks.reduce((total, disk) => total + (disk.used || 0), 0);
      storageUsageRate = totalStorage > 0 ? (usedStorage / totalStorage) * 100 : 0;
    } catch (error) {
      console.error("解析磁盘数据失败:", error);
    }
  }

  if (latestMetric?.network_metrics) {
    try {
      const networks = JSON.parse(latestMetric.network_metrics) as NetworkMetric[];
      totalUpload = networks.reduce(
        (total, network) => total + (network.bytes_sent || 0),
        0
      );
      totalDownload = networks.reduce(
        (total, network) => total + (network.bytes_recv || 0),
        0
      );
    } catch (error) {
      console.error("解析网络数据失败:", error);
    }
  }

  const memoryDetail = latestMetric
    ? `${formatBytes(latestMetric.memory_used)} / ${formatBytes(latestMetric.memory_total)}`
    : "--";
  const storageDetail = latestMetric
    ? `${formatBytes(usedStorage)} / ${formatBytes(totalStorage)}`
    : "--";
  const cpuDetail = [
    latestMetric?.cpu_cores
      ? `${latestMetric.cpu_cores} ${t("agent.metrics.cpu.cores")}`
      : null,
    latestMetric?.cpu_model,
  ]
    .filter(Boolean)
    .join(" · ") || "--";
  const systemText = [agent.os, agent.version].filter(Boolean).join(" · ") || "--";
  const updatedAt = agent.updated_at
    ? new Date(agent.updated_at).toLocaleString()
    : "--";

  return (
    <article
      className={cn(
        "relative overflow-hidden rounded-xl border bg-card text-card-foreground shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md",
        isOnline
          ? "border-emerald-500/25"
          : isConnecting
            ? "border-amber-500/25"
            : "border-border"
      )}
    >
      <div
        className={cn(
          "absolute inset-x-0 top-0 h-0.5",
          isOnline
            ? "bg-emerald-500"
            : isConnecting
              ? "bg-amber-500"
              : "bg-slate-400"
        )}
      />

      <div className="p-4">
        <div className="flex min-w-0 items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                <FontAwesomeIcon icon={getOsIcon(agent.os)} className="size-4" />
              </span>
              <h3 className="truncate text-base font-semibold" title={agent.name}>
                {agent.name}
              </h3>
              <Badge
                variant="outline"
                className={cn(
                  "h-5 shrink-0 gap-1 px-1.5 text-[10px]",
                  isOnline
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                    : isConnecting
                      ? "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400"
                      : "text-muted-foreground"
                )}
              >
                <span
                  className={cn(
                    "size-1.5 rounded-full",
                    isOnline
                      ? "bg-emerald-500"
                      : isConnecting
                        ? "bg-amber-500"
                        : "bg-slate-400"
                  )}
                />
                {isOnline
                  ? t("agent.status.online")
                  : isConnecting
                    ? t("agent.status.connecting")
                    : t("agent.status.offline")}
              </Badge>
            </div>
            <div className="mt-1.5 flex min-w-0 items-center gap-2 pl-9 text-xs text-muted-foreground">
              <span className="max-w-[48%] truncate" title={agent.hostname || "--"}>
                {agent.hostname || "--"}
              </span>
              <span className="text-border">/</span>
              <span className="truncate font-mono" title={getIpAddress(agent.ip_addresses)}>
                {getIpAddress(agent.ip_addresses)}
              </span>
            </div>
          </div>
        </div>

        {actions && (
          <div className="mt-2 flex min-h-7 justify-end border-t border-border/60 pt-2">
            {actions}
          </div>
        )}

        <div className="mt-3 grid grid-cols-3 gap-2">
          <MetricBlock
            icon={<Cpu className="size-3.5" />}
            label={t("agent.metrics.cpu.title")}
            value={formatPercent(latestMetric?.cpu_usage)}
            detail={cpuDetail}
            percent={latestMetric?.cpu_usage}
            ringClassName="text-blue-500"
            iconClassName="text-blue-500"
          />
          <MetricBlock
            icon={<MemoryStick className="size-3.5" />}
            label={t("agent.metrics.memory.title")}
            value={formatPercent(latestMetric?.memory_usage_rate)}
            detail={memoryDetail}
            percent={latestMetric?.memory_usage_rate}
            ringClassName="text-amber-500"
            iconClassName="text-amber-500"
          />
          <MetricBlock
            icon={<HardDrive className="size-3.5" />}
            label={t("agent.metrics.disk.title")}
            value={formatPercent(storageUsageRate)}
            detail={storageDetail}
            percent={storageUsageRate}
            ringClassName="text-cyan-500"
            iconClassName="text-cyan-500"
          />
        </div>

        <div className="mt-2 grid grid-cols-2 gap-2">
          <div className="rounded-lg border border-border/60 px-2.5 py-2">
            <div className="mb-1 flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <Activity className="size-3.5 text-violet-500" />
              {t("agent.metrics.load.title")}
            </div>
            <div className="flex items-center justify-between gap-1 text-xs font-medium tabular-nums">
              <span>1m {formatLoad(latestMetric?.load_1)}</span>
              <span>5m {formatLoad(latestMetric?.load_5)}</span>
              <span>15m {formatLoad(latestMetric?.load_15)}</span>
            </div>
          </div>
          <div className="rounded-lg border border-border/60 px-2.5 py-2">
            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="min-w-0">
                <div className="mb-1 flex items-center justify-center gap-1 text-[11px] text-muted-foreground">
                  <ArrowUp className="size-3.5 shrink-0 text-rose-500" />
                  <span className="truncate">{t("agent.metrics.network.sent")}</span>
                </div>
                <div className="truncate text-xs font-medium tabular-nums text-rose-600 dark:text-rose-400">
                  {formatBytes(totalUpload)}
                </div>
              </div>
              <div className="min-w-0">
                <div className="mb-1 flex items-center justify-center gap-1 text-[11px] text-muted-foreground">
                  <ArrowDown className="size-3.5 shrink-0 text-emerald-500" />
                  <span className="truncate">{t("agent.metrics.network.received")}</span>
                </div>
                <div className="truncate text-xs font-medium tabular-nums text-emerald-600 dark:text-emerald-400">
                  {formatBytes(totalDownload)}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between gap-3 border-t border-border/60 pt-2.5 text-[11px] text-muted-foreground">
          <span className="flex min-w-0 items-center gap-1.5" title={systemText}>
            <Server className="size-3.5 shrink-0" />
            <span className="truncate">{systemText}</span>
          </span>
          <span className="flex shrink-0 items-center gap-1.5" title={updatedAt}>
            <Clock3 className="size-3.5" />
            <span className="max-w-32 truncate">{updatedAt}</span>
          </span>
        </div>
      </div>
    </article>
  );
}

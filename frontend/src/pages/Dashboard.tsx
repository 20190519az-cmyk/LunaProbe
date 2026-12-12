import { useCallback, useEffect, useState } from "react";
import { Globe, RefreshCw, Server } from "lucide-react";
import { useTranslation } from "react-i18next";
import { getDashboardData } from "../api/dashboard";
import StatusSummaryCard from "../components/StatusSummaryCard";
import LoadingSpinner from "../components/LoadingSpinner";
import { Button } from "../components/ui";

export default function Dashboard() {
  const { t } = useTranslation();
  const [data, setData] = useState<Awaited<ReturnType<typeof getDashboardData>>>();
  const [updatedAt, setUpdatedAt] = useState<Date>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setData(await getDashboardData());
      setUpdatedAt(new Date());
      setError(false);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const interval = setInterval(refresh, 180000);
    return () => clearInterval(interval);
  }, [refresh]);

  const active = data?.monitors.filter(item => item.active !== 0) ?? [];
  return (
    <div className="mx-auto max-w-[1200px] px-2 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{t("dashboard.summary")}</h1>
        <div className="flex items-center gap-3">
          {updatedAt && (
            <span className="text-sm text-muted-foreground">
              {t("dashboard.updated")} {updatedAt.toLocaleTimeString()}
            </span>
          )}
          <Button variant="outline" size="sm" disabled={loading} onClick={refresh}>
            <RefreshCw className={loading ? "animate-spin" : ""} />{t("dashboard.refresh")}
          </Button>
        </div>
      </div>
      {error && <p role="alert" className="mb-4 text-sm text-destructive">{t("dashboard.failed")}</p>}
      {!data && loading && <LoadingSpinner />}
      {data && (
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <StatusSummaryCard
            icon={Globe}
            title={t("navbar.apiMonitors")}
            path="/monitors"
            addLabel={t("monitors.addOne")}
            total={data.monitors.length}
            healthyLabel={t("monitors.status.up")}
            healthy={active.filter(item => item.status === "up").length}
            failedLabel={t("monitors.status.down")}
            failures={active.filter(item => item.status === "down" || item.status === "error")}
          />
          <StatusSummaryCard
            icon={Server}
            title={t("navbar.agentMonitors")}
            path="/agents"
            addLabel={t("agents.create")}
            total={data.agents.length}
            healthyLabel={t("agent.status.online")}
            healthy={data.agents.filter(item => item.status === "active").length}
            failedLabel={t("agent.status.offline")}
            failures={data.agents.filter(item => item.status === "inactive")}
          />
        </div>
      )}
    </div>
  );
}

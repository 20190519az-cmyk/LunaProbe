import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ListTree, Pause, Pencil, Play, Plus, RotateCw, Trash2 } from "lucide-react";
import {
  Button, Card, Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle,
} from "@/components/ui";
import LoadingSpinner from "@/components/LoadingSpinner";
import {
  getAllMonitors, deleteMonitor, updateMonitor, getAllDailyStats, getAllMonitorHistory,
} from "@/api/monitors";
import type { MonitorWithDailyStatsAndStatusHistory as Site } from "@/types/monitors";
import MonitorCard from "@/components/MonitorCard";
import MonitorTree from "@/components/MonitorTree";

export default function MonitorsList() {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const [monitors, setMonitors] = useState<Site[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [selectedId, setSelectedId] = useState(() => Number(localStorage.getItem("selectedMonitorId")));
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const selected = monitors.find(site => site.id === selectedId);

  const fetchData = useCallback(async () => {
    setRefreshing(true);
    try {
      const [sites, stats, history] = await Promise.all([
        getAllMonitors(), getAllDailyStats(), getAllMonitorHistory(),
      ]);
      if (!sites.success || !stats.success || !history.success) {
        setError(t("monitors.loadingError"));
        return;
      }
      setMonitors((sites.monitors || []).map(site => ({
        ...site,
        dailyStats: (stats.dailyStats || []).filter(stat => stat.monitor_id === site.id),
        history: (history.history || []).filter(item => item.monitor_id === site.id),
      })));
      setError("");
    } catch {
      setError(t("monitors.loadingError"));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [t]);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 60000);
    return () => clearInterval(interval);
  }, [fetchData]);

  function select(id: number) {
    if (id) localStorage.setItem("selectedMonitorId", String(id));
    else localStorage.removeItem("selectedMonitorId");
    setSelectedId(id);
    setSidebarOpen(false);
  }

  async function changeSite(action: "delete" | "toggle") {
    if (!selected) return;
    setSaving(true);
    try {
      const response = action === "delete"
        ? await deleteMonitor(selected.id)
        : await updateMonitor(selected.id, { active: !selected.active });
      if (!response.success) {
        setError(response.message || t("dashboard.failed"));
        return;
      }
      if (action === "delete") select(0);
      await fetchData();
    } catch {
      setError(action === "delete" ? t("monitors.delete.failed") : t("dashboard.failed"));
    } finally {
      setDeleteOpen(false);
      setSaving(false);
    }
  }

  // 计算统计数据
  const getStats = () => {
    const total = monitors.length;
    const up = monitors.filter((m: Site) => m.status === "up" && m.active).length;
    const down = monitors.filter((m: Site) => m.status === "down" && m.active).length;
    const paused = monitors.filter((m: Site) => !m.active).length;
    return { total, up, down, paused };
  };

  // 获取最近动态 - 从历史记录中提取状态变化
  const getRecentActivities = () => {
    interface Activity {
      monitorId: number;
      monitorName: string;
      previousStatus: string;
      currentStatus: string;
      timestamp: string;
    }

    const activities: Activity[] = [];

    monitors.forEach((monitor: Site) => {
      if (monitor.history && monitor.history.length > 1) {
        // 按时间排序
        const sortedHistory = [...monitor.history].sort((a, b) =>
          new Date(b.timestamp || '').getTime() - new Date(a.timestamp || '').getTime()
        );

        // 检查最近的状态变化
        for (let i = 0; i < sortedHistory.length - 1; i++) {
          const current = sortedHistory[i];
          const previous = sortedHistory[i + 1];

          if (current.status !== previous.status) {
            activities.push({
              monitorId: monitor.id,
              monitorName: monitor.name,
              previousStatus: previous.status,
              currentStatus: current.status,
              timestamp: current.timestamp || '',
            });
            break; // 只取最近一次变化
          }
        }
      }
    });

    // 按时间倒序排列，取最近10条
    return activities
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 10);
  };

  if (loading) return <LoadingSpinner />;

  const stats = getStats();
  const counters = [
    [t("dashboard.totalMonitors"), stats.total, "text-foreground"],
    [t("monitors.status.up"), stats.up, "text-primary"],
    [t("monitors.status.down"), stats.down, "text-rose-500"],
    [t("sites.paused"), stats.paused, "text-muted-foreground"],
  ];
  const activities = getRecentActivities();

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-semibold">{t("monitors.pageTitle")}</h1>
        <Button variant="secondary" className="lg:hidden" aria-expanded={sidebarOpen}
          aria-label={t("sites.directory")} onClick={() => setSidebarOpen(!sidebarOpen)}>
          <ListTree />
        </Button>
        <Button variant="secondary" aria-label={t("monitors.refresh")} onClick={fetchData} disabled={refreshing}>
          <RotateCw className={refreshing ? "animate-spin" : ""} />
          <span className="hidden sm:inline">{t("monitors.refresh")}</span>
        </Button>
        <Button onClick={() => navigate("/monitors/create")}>
          <Plus />{t("monitors.create")}
        </Button>
      </header>
      {error && <p role="alert" className="text-rose-500">{error}</p>}
      {!monitors.length ? (
        !error && <Card className="items-center py-16 text-muted-foreground">{t("monitors.notFound")}</Card>
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
          <Card className={`max-h-[55vh] overflow-auto p-3 lg:sticky lg:top-20 lg:block lg:max-h-[calc(100dvh-7rem)] ${sidebarOpen ? "" : "hidden"}`}>
            <MonitorTree monitors={monitors} selectedMonitor={selected || null}
              onSelectMonitor={site => select(site.id)} onShowOverview={() => select(0)} />
          </Card>
          {selected ? (
            <section className="min-w-0 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <Button onClick={() => navigate("/monitors/" + selected.id)}>{t("monitors.viewDetails")}</Button>
                <Button variant="secondary" onClick={() => changeSite("toggle")} disabled={saving}>
                  {selected.active ? <Pause /> : <Play />}
                  {t(selected.active ? "monitors.pause" : "monitors.resume")}
                </Button>
                <Button variant="secondary" aria-label={t("monitors.edit")} title={t("monitors.edit")}
                  onClick={() => navigate("/monitors/edit/" + selected.id + "?from=list")}><Pencil /></Button>
                <Button variant="ghost" className="text-rose-500" aria-label={t("monitors.delete")}
                  title={t("monitors.delete")} onClick={() => setDeleteOpen(true)}><Trash2 /></Button>
              </div>
              <MonitorCard monitor={selected} />
              <Card className="gap-3 px-5 text-sm">
                <a className="break-all text-primary hover:underline" href={/^https?:\/\//i.test(selected.url) ? selected.url : undefined}
                  target="_blank" rel="noreferrer">{selected.url}</a>
                <div className="flex flex-wrap gap-x-6 gap-y-2 text-muted-foreground">
                  <span>{t("monitors.table.responseTime")} · {selected.response_time ?? "—"} ms</span>
                  {selected.last_checked && <span>{t("sites.last")} · {new Date(selected.last_checked).toLocaleString(i18n.language)}</span>}
                </div>
              </Card>
            </section>
          ) : (
            <section className="min-w-0 space-y-5">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {counters.map(([label, value, color]) => (
                  <Card key={label} className="gap-2 px-5">
                    <span className="text-sm text-muted-foreground">{label}</span>
                    <strong className={"text-3xl font-semibold tabular-nums " + color}>{value}</strong>
                  </Card>
                ))}
              </div>
              <Card className="divide-y overflow-hidden py-0">
                {monitors.map(site => (
                  <button key={site.id} className="flex items-center gap-4 px-5 py-4 text-sm hover:bg-muted" onClick={() => select(site.id)}>
                    <span className="mr-auto truncate text-left font-medium">{site.name}</span>
                    <span className="text-muted-foreground tabular-nums">{site.response_time != null && site.active ? site.response_time + " ms" : "—"}</span>
                    <span className={!site.active ? "text-muted-foreground" : site.status === "up" ? "text-primary" : "text-rose-500"}>
                      {t(!site.active ? "sites.paused" : site.status === "up" || site.status === "down" ? "monitors.status." + site.status : "monitorCard.status.pending")}
                    </span>
                  </button>
                ))}
              </Card>
              <Card className="gap-3 px-5">
                <h2 className="font-semibold">{t("sites.activity")}</h2>
                {activities.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">{t("sites.stable")}</p>}
                {activities.map(item => (
                  <button key={item.monitorId} onClick={() => select(item.monitorId)}
                    className="flex flex-wrap items-center gap-3 text-sm hover:text-primary">
                    <span className="mr-auto truncate">{item.monitorName}</span>
                    <span>{t("monitors.status." + item.previousStatus)} → {t("monitors.status." + item.currentStatus)}</span>
                    <time className="text-xs text-muted-foreground">{new Date(item.timestamp).toLocaleString(i18n.language)}</time>
                  </button>
                ))}
              </Card>
            </section>
          )}
        </div>
      )}
      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogTitle>{t("common.deleteConfirmation")}</DialogTitle>
          <DialogDescription>{selected?.name} · {t("monitors.delete.confirm")}</DialogDescription>
          <div className="flex justify-end gap-2">
            <DialogClose asChild><Button variant="outline">{t("common.cancel")}</Button></DialogClose>
            <Button variant="destructive" disabled={saving} onClick={() => changeSite("delete")}>{t("common.delete")}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

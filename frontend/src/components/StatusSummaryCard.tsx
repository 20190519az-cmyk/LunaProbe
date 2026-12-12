import { Link } from "react-router-dom";
import { ArrowUpRight, Plus, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button, Card } from "./ui";

interface StatusSummaryCardProps {
  icon: LucideIcon;
  title: string;
  path: string;
  addLabel: string;
  total: number;
  healthy: number;
  healthyLabel: string;
  failedLabel: string;
  failures: { id: number; name: string }[];
}

export default function StatusSummaryCard({
  icon: Icon, title, path, addLabel, total, healthy, healthyLabel, failedLabel, failures,
}: StatusSummaryCardProps) {
  const { t } = useTranslation();
  const other = total - healthy - failures.length;
  return (
    <Card className="gap-6 p-5 sm:p-6">
      <div className="flex items-center justify-between">
        <Link to={path} className="flex items-center gap-2 text-lg font-semibold hover:text-indigo-500">
          <Icon size={20} className="text-indigo-500" />{title}<ArrowUpRight size={16} />
        </Link>
        <Button asChild variant="outline" size="sm">
          <Link to={path + "/create"}><Plus />{addLabel}</Link>
        </Button>
      </div>
      <dl className="grid grid-cols-3 divide-x text-center text-sm text-muted-foreground">
        {[
          { label: t("dashboard.totalMonitors"), value: total, color: "text-foreground" },
          { label: healthyLabel, value: healthy, color: "text-emerald-600 dark:text-emerald-400" },
          { label: failedLabel, value: failures.length, color: failures.length ? "text-red-500" : "text-foreground" },
        ].map(({ label, value, color }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd className={`mt-1 text-3xl font-semibold tabular-nums ${color}`}>{value}</dd>
          </div>
        ))}
      </dl>
      {other > 0 && <p className="text-sm text-muted-foreground">{t("dashboard.other", { count: other })}</p>}
      {failures.length > 0 && (
        <ul className="divide-y border-t">
          {failures.slice(0, 6).map(item => (
            <li key={item.id}>
              <Link className="flex items-center gap-3 py-3 text-sm hover:text-indigo-500" to={path + "/" + item.id}>
                <span className="size-2 shrink-0 rounded-full bg-red-500" />
                <span className="truncate">{item.name}</span>
                <span className="ml-auto shrink-0 text-destructive">{failedLabel}</span>
                <ArrowUpRight size={15} />
              </Link>
            </li>
          ))}
          {failures.length > 6 && <li className="pt-3"><Link className="text-sm text-indigo-500" to={path}>{t("dashboard.viewAll")}</Link></li>}
        </ul>
      )}
    </Card>
  );
}

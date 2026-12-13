import { useEffect, useState, type ChangeEventHandler } from "react";
import { useTranslation } from "react-i18next";
import { getAllMonitors } from "@/api/monitors";
import { splitMonitorName } from "@/lib/monitorGroups";
import { Input } from "./ui";

interface MonitorNameFieldsProps {
  name: string;
  group: string;
  onChange: ChangeEventHandler<HTMLInputElement>;
}

export default function MonitorNameFields({ name, group, onChange }: MonitorNameFieldsProps) {
  const { t } = useTranslation();
  const [groups, setGroups] = useState<string[]>([]);
  useEffect(() => {
    getAllMonitors().then(response => {
      const paths = response.monitors?.map(site => splitMonitorName(site.name).group).filter(Boolean);
      setGroups([...new Set(paths)].sort());
    }).catch(() => setGroups([]));
  }, []);

  return (
    <div className="grid gap-3 text-sm sm:grid-cols-2">
      <label className="space-y-1">
        <span>{t("monitor.form.name")} *</span>
        <Input name="name" value={name} onChange={onChange} required pattern={String.raw`.*[^\/\s].*`}
          placeholder={t("monitor.form.namePlaceholder")} />
      </label>
      <label className="space-y-1">
        <span>{t("sites.group")}</span>
        <Input name="group" list="site-groups" value={group} onChange={onChange}
          placeholder={t("sites.groupPlaceholder")} />
        <datalist id="site-groups">
          {groups.map(path => <option value={path} key={path} />)}
        </datalist>
      </label>
    </div>
  );
}

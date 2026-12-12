import { Suspense } from "react";
import { Navigate, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Bell, DatabaseBackup, PanelsTopLeft, Users, UserRound } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../providers/AuthProvider";
import LoadingSpinner from "../../components/LoadingSpinner";

const sections = [
  { path: "notifications", label: "navbar.notifications", icon: Bell },
  { path: "status", label: "navbar.statusPage", icon: PanelsTopLeft },
  { path: "profile", label: "navbar.profile", icon: UserRound },
  { path: "users", label: "navbar.userManagement", icon: Users, admin: true },
  { path: "backup", label: "backup.title", icon: DatabaseBackup, admin: true },
];

export default function Settings() {
  const { user, isLoading } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { t } = useTranslation();
  if (isLoading) return <LoadingSpinner />;
  if (!user) return <Navigate to="/login" replace />;
  const visible = sections.filter(item => !item.admin || user.role === "admin");
  const section = pathname.split("/")[2];
  if (section && !visible.some(item => item.path === section)) {
    return <Navigate to="/settings" replace />;
  }

  return (
    <div className="settings-shell mx-auto grid max-w-[1200px] gap-6 px-2 md:grid-cols-[200px_minmax(0,1fr)] md:gap-10 md:px-6">
      <aside className="min-w-0">
        <div className="flex items-center justify-between md:sticky md:top-32 md:block">
          <h1 className="text-2xl font-semibold tracking-tight md:mb-4 md:px-2">{t("navbar.settings")}</h1>
          <select
            value={section}
            aria-label={t("navbar.settings")}
            onChange={event => navigate(event.target.value)}
            className="rounded-lg border bg-card px-3 py-2 text-sm md:hidden"
          >
            {visible.map(item => <option key={item.path} value={item.path}>{t(item.label)}</option>)}
          </select>
          <nav aria-label={t("navbar.settings")} className="hidden flex-col gap-1 md:flex">
            {visible.map(({ path, label, icon: Icon }) => (
              <NavLink key={path} to={path} className="settings-link">
                <Icon size={17} />{t(label)}
              </NavLink>
            ))}
          </nav>
        </div>
      </aside>
      <section className="settings-panel min-w-0">
        <Suspense fallback={<LoadingSpinner />}><Outlet /></Suspense>
      </section>
    </div>
  );
}

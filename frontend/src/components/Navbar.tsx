import { Link, NavLink, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ChartNoAxesCombined, ChevronDown, Globe, LogOut, Server, Settings, UserRound } from "lucide-react";
import {
  Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "./ui";
import { useAuth } from "../providers/AuthProvider";
import LanguageSelector from "./LanguageSelector";
import ThemeSelector from "./ThemeSelector";

const navigation = [
  { path: "/dashboard", icon: ChartNoAxesCombined, label: "navbar.dashboard" },
  { path: "/monitors", icon: Globe, label: "navbar.apiMonitors" },
  { path: "/agents", icon: Server, label: "navbar.agentMonitors" },
  { path: "/settings", icon: Settings, label: "navbar.settings" },
];

export default function Navbar() {
  const { isAuthenticated, user, logout } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();

  return (
    <header className="sticky top-0 z-30 mb-6 border-b bg-card/95 backdrop-blur-md md:mb-9">
      <div className="mx-auto flex max-w-[1380px] flex-wrap items-center justify-between gap-x-4 px-3 sm:px-6">
        <Link to={isAuthenticated ? "/dashboard" : "/"} className="flex h-16 items-center gap-2 text-lg font-bold tracking-tight">
          <img src="/logo.svg" width="32" height="32" alt="" />LunaProbe
        </Link>
        {isAuthenticated && (
          <nav className="main-nav order-last flex w-full justify-between overflow-x-auto lg:order-none lg:w-auto lg:gap-5">
            {navigation.map(({ path, icon: Icon, label }) => (
              <NavLink to={path} key={path} className="flex shrink-0 items-center justify-center gap-2 px-2 py-3 text-sm font-medium lg:h-16">
                <Icon className="hidden sm:block" size={17} />{t(label)}
              </NavLink>
            ))}
          </nav>
        )}
        <div className="flex items-center">
          <LanguageSelector />
          <ThemeSelector />
          {isAuthenticated ? (
            <DropdownMenu>
              <DropdownMenuTrigger className="ml-1 flex items-center gap-2 rounded-lg p-1 hover:bg-accent" aria-label={user?.username}>
                <span className="grid size-8 place-items-center rounded-full bg-indigo-100 font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-200">
                  {user?.username.slice(0, 1).toUpperCase()}
                </span>
                <span className="hidden max-w-28 truncate text-sm xl:block">{user?.username}</span>
                <ChevronDown size={14} className="hidden sm:block" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-40">
                <DropdownMenuItem onClick={() => navigate("/settings/profile")}>
                  <UserRound />{t("navbar.profile")}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate("/settings")}>
                  <Settings />{t("navbar.settings")}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={logout} className="text-destructive">
                  <LogOut />{t("navbar.logout")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Button variant="ghost" onClick={() => navigate("/login")}>{t("navbar.login")}</Button>
          )}
        </div>
      </div>
    </header>
  );
}

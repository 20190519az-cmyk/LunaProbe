import { ReactNode } from "react";
import { Theme } from "@radix-ui/themes";
import { useLocation } from "react-router-dom";
import { Toaster } from "./ui";
import Navbar from "./Navbar";
import { useTheme } from "../providers/ThemeProvider";
import { useAuth } from "../providers/AuthProvider";

interface LayoutProps {
  children: ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  const { appearance } = useTheme();
  const { isAuthenticated } = useAuth();
  const { pathname } = useLocation();
  const workspace = isAuthenticated && !["/login", "/register"].includes(pathname);
  return (
    <Theme appearance={appearance} accentColor="teal" grayColor="slate" radius="large" className="app-theme">
      <Navbar workspace={workspace} />
      <div className={workspace ? "flex min-h-[calc(100dvh-64px)] flex-col pb-20 md:pl-24 md:pb-0" : "auth-shell"}>
        <main className={workspace ? "app-main grow px-4 py-6 sm:px-7 lg:px-10 lg:py-9" : ""}>{children}</main>
        <footer className="py-6 text-center text-xs text-muted-foreground">
          <a href="https://github.com/MarSeventh/LunaProbe" target="_blank" rel="noopener noreferrer" className="hover:text-primary">© {new Date().getFullYear()} LunaProbe</a>
        </footer>
      </div>
      <Toaster />
    </Theme>
  );
}

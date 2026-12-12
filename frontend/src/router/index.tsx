import { createBrowserRouter, RouteObject, Outlet, Navigate, useLocation } from "react-router-dom";
import { lazy, Suspense, ReactNode } from "react";

// 布局
import Settings from "../pages/settings/Settings";
import Layout from "../components/Layout";
import UsersList from "../pages/users/UsersList";
import UserProfile from "../pages/users/UserProfile";

function LegacyUsers() {
  const { pathname } = useLocation();
  return <Navigate replace to={`/settings${pathname}`} />;
}

const Backups = lazy(() => import("../pages/settings/Backups"));
// 懒加载页面组件
const Dashboard = lazy(() => import("../pages/Dashboard"));
const NotFound = lazy(() => import("../pages/NotFound"));

// 代理页面组件
const AgentsList = lazy(() => import("../pages/agents/AgentsList"));
const AgentTerminal = lazy(() => import("../pages/agents/AgentTerminal"));
const AgentDetail = lazy(() => import("../pages/agents/AgentDetail"));
const CreateAgent = lazy(() => import("../pages/agents/CreateAgent"));
const EditAgent = lazy(() => import("../pages/agents/EditAgent"));

// 状态页面组件
const StatusPage = lazy(() => import("../pages/status/StatusPage"));
const StatusPageConfig = lazy(() => import("../pages/status/StatusPageConfig"));

// 监控页面组件
const MonitorsList = lazy(() => import("../pages/monitors/MonitorsList"));
const MonitorDetail = lazy(() => import("../pages/monitors/MonitorDetail"));
const CreateMonitor = lazy(() => import("../pages/monitors/CreateMonitor"));
const EditMonitor = lazy(() => import("../pages/monitors/EditMonitor"));

// 通知页面组件
const NotificationsConfig = lazy(
  () => import("../pages/notifications/NotificationsConfig")
);

// 认证页面组件
const Login = lazy(() => import("../pages/auth/Login"));
const Register = lazy(() => import("../pages/auth/Register"));

// 用户管理页面组件
const CreateUser = lazy(() => import("../pages/users/CreateUser"));
const EditUser = lazy(() => import("../pages/users/EditUser"));

// 用于包装Layout并提供children
interface LayoutWrapperProps {
  children: ReactNode;
}
const LayoutWrapper: React.FC<LayoutWrapperProps> = ({ children }) => {
  // 检查当前路径是否为状态页面，如果是则不使用Layout包裹
  const isStatusPage = window.location.pathname.startsWith("/status/public");
  return isStatusPage ? <>{children}</> : <Layout>{children}</Layout>;
};

// 需要授权的路由
const protectedRoutes: RouteObject[] = [
  {
    path: "/dashboard",
    element: (
      <Suspense>
        <Dashboard />
      </Suspense>
    ),
  },
  // 代理页面
  {
    path: "/agents",
    children: [
      {
        path: "",
        element: (
          <Suspense>
            <AgentsList />
          </Suspense>
        ),
      },
      {
        path: ":id/ssh",
        element: <Suspense><AgentTerminal /></Suspense>,
      },
      {
        path: ":id",
        element: (
          <Suspense>
            <AgentDetail />
          </Suspense>
        ),
      },
      {
        path: "create",
        element: (
          <Suspense>
            <CreateAgent />
          </Suspense>
        ),
      },
      {
        path: "edit/:id",
        element: (
          <Suspense>
            <EditAgent />
          </Suspense>
        ),
      },
    ],
  },
  // 状态页面
  {
    path: "/status",
    children: [
      {
        path: "public/:userId",
        element: (
          <Suspense>
            <StatusPage />
          </Suspense>
        ),
      },
      { path: "config", element: <Navigate to="/settings/status" replace /> },
    ],
  },
  // 监控页面
  {
    path: "/monitors",
    children: [
      {
        path: "",
        element: (
          <Suspense>
            <MonitorsList />
          </Suspense>
        ),
      },
      {
        path: ":id",
        element: (
          <Suspense>
            <MonitorDetail />
          </Suspense>
        ),
      },
      {
        path: "create",
        element: (
          <Suspense>
            <CreateMonitor />
          </Suspense>
        ),
      },
      {
        path: "edit/:id",
        element: (
          <Suspense>
            <EditMonitor />
          </Suspense>
        ),
      },
    ],
  },
  { path: "/notifications", element: <Navigate to="/settings/notifications" replace /> },
  { path: "/users/*", element: <LegacyUsers /> },
  { path: "/profile", element: <Navigate to="/settings/profile" replace /> },
  {
    path: "/settings",
    element: <Settings />,
    children: [
      { index: true, element: <Navigate to="notifications" replace /> },
      { path: "notifications", element: <NotificationsConfig /> },
      { path: "status", element: <StatusPageConfig /> },
      { path: "profile", element: <UserProfile /> },
      { path: "users", element: <UsersList /> },
      { path: "users/create", element: <CreateUser /> },
      { path: "users/:id", element: <EditUser /> },
      { path: "backup", element: <Backups /> },
    ],
  },
];

// 公共路由
const publicRoutes: RouteObject[] = [
  {
    path: "/",
    element: (
      <Suspense>
        <Dashboard />
      </Suspense>
    ),
  },
  {
    path: "/login",
    element: (
      <Suspense>
        <Login />
      </Suspense>
    ),
  },
  {
    path: "/register",
    element: (
      <Suspense>
        <Register />
      </Suspense>
    ),
  },
  {
    path: "*",
    element: (
      <Suspense>
        <NotFound />
      </Suspense>
    ),
  },
];

// 创建路由
const router = createBrowserRouter(
  [
    {
      element: (
        <LayoutWrapper>
          <Outlet />
        </LayoutWrapper>
      ),
      children: [...protectedRoutes, ...publicRoutes],
    },
  ],
  {
    future: {
      v7_relativeSplatPath: true,
      v7_fetcherPersist: true,
      v7_normalizeFormMethod: true,
      v7_partialHydration: true,
      v7_skipActionErrorRevalidation: true,
    },
  }
);

export default router;

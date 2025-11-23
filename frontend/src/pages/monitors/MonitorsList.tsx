import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box,
  Flex,
  Heading,
  Text,
  IconButton,
} from "@radix-ui/themes";
import {
  Button,
  Badge,
  Card,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui";

import {
  PlusIcon,
  Pencil1Icon,
  TrashIcon,
  CheckCircledIcon,
  CrossCircledIcon,
  QuestionMarkCircledIcon,
  ReloadIcon,
  HamburgerMenuIcon,
  Cross2Icon,
  PlayIcon,
  PauseIcon,
} from "@radix-ui/react-icons";
import {
  getAllMonitors,
  deleteMonitor,
  updateMonitor,
  getAllDailyStats,
  getAllMonitorHistory,
} from "../../api/monitors";
import { MonitorWithDailyStatsAndStatusHistory } from "../../types/monitors";
import MonitorCard from "../../components/MonitorCard";
import MonitorTree from "../../components/MonitorTree";
import { useTranslation } from "react-i18next";

const MonitorsList = () => {
  const navigate = useNavigate();
  const [monitors, setMonitors] = useState<
    MonitorWithDailyStatsAndStatusHistory[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedMonitor, setSelectedMonitor] = useState<MonitorWithDailyStatsAndStatusHistory | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedMonitorId, setSelectedMonitorId] = useState<number | null>(
    null
  );
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { t } = useTranslation();

  useEffect(() => {
    fetchData();

    // 设置定时器，每分钟刷新一次数据
    const intervalId = setInterval(() => {
      console.log("MonitorsList: 自动刷新数据...");
      fetchData();
    }, 60000); // 60000ms = 1分钟

    // 组件卸载时清除定时器
    return () => clearInterval(intervalId);
  }, []);

  // 获取监控数据
  const fetchData = async () => {
    setLoading(true);
    const response = await getAllMonitors();
    const responseDailyStats = await getAllDailyStats();
    const responseMonitorHistory = await getAllMonitorHistory();

    console.log("responseDailyStats: ", responseDailyStats);

    if (
      response.success &&
      responseDailyStats.success &&
      responseMonitorHistory.success
    ) {
      const monitorsWithData = response.monitors?.map((monitor) => {
        // 将与当前监控相关的 dailyStats 数据附加到 monitor 上
        const dailyStats = (responseDailyStats.dailyStats || []).filter(
          (stat) => stat.monitor_id === monitor.id
        );
        // 将与当前监控相关的 monitorHistory 数据附加到 monitor 上
        const history = (responseMonitorHistory.history || []).filter(
          (item) => item.monitor_id === monitor.id
        );
        // 返回附加了相关数据的 monitor
        return {
          ...monitor,
          dailyStats: dailyStats,
          history: history,
        };
      });
      console.log("monitorsWithData: ", monitorsWithData);
      setMonitors(monitorsWithData || []);
    } else {
      setError(response.message || t("monitors.loadingError"));
    }
    setLoading(false);
  };

  // 处理刷新
  const handleRefresh = () => {
    fetchData();
  };

  // 打开删除确认对话框
  const handleDeleteClick = (id: number) => {
    setSelectedMonitorId(id);
    setDeleteDialogOpen(true);
  };

  // 确认删除监控
  const handleDeleteConfirm = async () => {
    if (selectedMonitorId) {
      try {
        setLoading(true);
        const response = await deleteMonitor(selectedMonitorId);

        if (response.success) {
          // 更新列表，移除已删除的监控
          setMonitors(
            monitors.filter((monitor) => monitor.id !== selectedMonitorId)
          );
        } else {
          setError(response.message || t("monitors.delete.failed"));
        }
      } catch (err) {
        console.error(t("monitors.delete.failed"), err);
        setError(t("monitors.delete.failed"));
      } finally {
        setDeleteDialogOpen(false);
        setSelectedMonitorId(null);
        setLoading(false);
      }
    }
  };

  // 切换监控激活状态
  const handleToggleActive = async (monitor: MonitorWithDailyStatsAndStatusHistory) => {
    try {
      // 乐观更新：先更新UI，再发送请求
      // 但因为后端有"立即检查"的逻辑，可能会更新状态，所以最好还是等待响应
      // 不过为了响应速度，我们可以先切换active状态
      
      const newActiveState = !monitor.active;
      
      // 发送请求
      const response = await updateMonitor(monitor.id, { active: newActiveState });
      
      if (response.success && response.monitor) {
        // 更新本地状态
        // 注意：如果后端进行了立即检查，response.monitor 中可能包含新的 status
        const updatedMonitor = {
          ...monitor,
          ...response.monitor,
          // 确保保留原有的统计数据，因为 updateMonitor 返回的可能不包含这些
          dailyStats: monitor.dailyStats,
          history: monitor.history
        };
        
        setMonitors(monitors.map(m => m.id === monitor.id ? updatedMonitor : m));
        if (selectedMonitor?.id === monitor.id) {
          setSelectedMonitor(updatedMonitor);
        }
      }
    } catch (error) {
      console.error("Error toggling monitor status:", error);
    }
  };

  // 状态图标
  const StatusIcon = ({ status }: { status: string }) => {
    switch (status) {
      case "up":
        return <CheckCircledIcon style={{ color: "var(--green-9)" }} />;
      case "down":
        return <CrossCircledIcon style={{ color: "var(--red-9)" }} />;
      default:
        return <QuestionMarkCircledIcon style={{ color: "var(--gray-9)" }} />;
    }
  };

  // 状态颜色映射
  const statusColors: { [key: string]: "green" | "red" | "gray" } = {
    up: "green",
    down: "red",
    pending: "gray",
  };

  // 当数据加载完成并且有监控项时，自动选择第一个监控
  useEffect(() => {
    if (!loading && monitors.length > 0 && !selectedMonitor) {
      setSelectedMonitor(monitors[0]);
    }
  }, [loading, monitors, selectedMonitor]);

  // 加载中显示
  if (loading) {
    return (
      <Box style={{ padding: "24px" }}>
        <Flex justify="center" align="center" style={{ minHeight: "400px" }}>
          <Text>{t("common.loading")}</Text>
        </Flex>
      </Box>
    );
  }

  // 错误显示
  if (error) {
    return (
      <Box style={{ padding: "24px" }}>
        <Card>
          <Flex direction="column" gap="3" p="4">
            <Text>{error}</Text>
            <Button variant="outline" onClick={() => window.location.reload()}>
              {t("monitors.retry")}
            </Button>
          </Flex>
        </Card>
      </Box>
    );
  }

  return (
    <Box style={{ height: "100vh", display: "flex", flexDirection: "column", overflow: "hidden" }}>
      {/* 顶部工具栏 */}
      <Box style={{ 
        borderBottom: "1px solid var(--gray-a5)", 
        padding: "16px 24px",
        flexShrink: 0
      }}>
        <Flex justify="between" align="center">
          <Heading size="6">{t("monitors.pageTitle")}</Heading>
          <Flex gap="2">
            <Button
              variant="outline"
              onClick={handleRefresh}
              disabled={loading}
              style={{ display: "flex", alignItems: "center", gap: "4px" }}
            >
              <ReloadIcon />
              <Text className="hidden sm:inline">{t("monitors.refresh")}</Text>
            </Button>
            <Button
              onClick={() => navigate("/monitors/create")}
              style={{ display: "flex", alignItems: "center", gap: "4px" }}
            >
              <PlusIcon />
              <Text className="hidden sm:inline">{t("monitors.create")}</Text>
            </Button>
          </Flex>
        </Flex>
      </Box>

      {/* 主内容区域 */}
      {monitors.length === 0 ? (
        <Box style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Card>
            <Flex
              direction="column"
              align="center"
              justify="center"
              p="6"
              gap="3"
            >
              <Text>{t("monitors.notFound")}</Text>
              <Button onClick={() => navigate("/monitors/create")}>
                <PlusIcon />
                {t("monitors.addOne")}
              </Button>
            </Flex>
          </Card>
        </Box>
      ) : (
        <Box style={{ flex: 1, display: "flex", overflow: "hidden", position: "relative" }}>
          {/* 移动端遮罩层 */}
          {sidebarOpen && (
            <Box
              onClick={() => setSidebarOpen(false)}
              style={{
                position: "fixed",
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                backgroundColor: "rgba(0, 0, 0, 0.5)",
                zIndex: 9,
              }}
              className="lg:hidden"
            />
          )}

          {/* 左侧目录树 */}
          <Box
            style={{
              width: "100%",
              maxWidth: "320px",
              borderRight: "1px solid var(--gray-a5)",
              backgroundColor: "var(--color-background)",
              overflowY: "auto",
            }}
            className="hidden lg:block lg:relative"
          >
            <Box style={{ padding: "16px" }}>
              <MonitorTree
                monitors={monitors}
                selectedMonitor={selectedMonitor}
                onSelectMonitor={(monitor) => {
                  setSelectedMonitor(monitor);
                }}
              />
            </Box>
          </Box>

          {/* 移动端侧边栏 */}
          <Box
            style={{
              width: "100%",
              maxWidth: "320px",
              borderRight: "1px solid var(--gray-a5)",
              backgroundColor: "var(--color-background)",
              overflowY: "auto",
              position: "fixed",
              top: 0,
              left: sidebarOpen ? 0 : "-100%",
              bottom: 0,
              zIndex: 10,
              transition: "left 0.3s ease-in-out",
            }}
            className="lg:hidden"
          >
            {/* 移动端侧边栏头部 */}
            <Box style={{ 
              padding: "16px", 
              borderBottom: "1px solid var(--gray-a5)",
              position: "sticky",
              top: 0,
              backgroundColor: "var(--color-background)",
              zIndex: 1,
            }}>
              <Flex justify="between" align="center">
                <Heading size="4">监控目录</Heading>
                <IconButton
                  variant="ghost"
                  onClick={() => setSidebarOpen(false)}
                >
                  <Cross2Icon />
                </IconButton>
              </Flex>
            </Box>
            <Box style={{ padding: "16px" }}>
              <MonitorTree
                monitors={monitors}
                selectedMonitor={selectedMonitor}
                onSelectMonitor={(monitor) => {
                  setSelectedMonitor(monitor);
                  setSidebarOpen(false); // 移动端选择后关闭侧边栏
                }}
              />
            </Box>
          </Box>

          {/* 右侧详情区域 */}
          <Box style={{ flex: 1, overflowY: "auto", backgroundColor: "var(--gray-a1)" }}>
            {selectedMonitor ? (
              <Box style={{ padding: "16px", paddingBottom: "80px" }}>
                {/* 移动端菜单按钮 */}
                <Card className="lg:hidden" style={{ marginBottom: "16px", padding: "12px" }}>
                  <Flex align="center" gap="2">
                    <IconButton
                      variant="soft"
                      onClick={() => setSidebarOpen(!sidebarOpen)}
                    >
                      <HamburgerMenuIcon />
                    </IconButton>
                    <Box style={{ flex: 1 }}>
                      <Text size="2" weight="bold">
                        {selectedMonitor.name}
                      </Text>
                    </Box>
                  </Flex>
                </Card>

                {/* 桌面端标题 */}
                <Box className="hidden lg:block" style={{ marginBottom: "16px" }}>
                  <Heading size="5">{selectedMonitor.name}</Heading>
                </Box>

                {/* 监控卡片 */}
                <Box style={{ marginBottom: "16px" }}>
                  <MonitorCard monitor={selectedMonitor} />
                </Box>

                {/* 操作按钮 */}
                <Flex gap="2" style={{ marginBottom: "24px" }}>
                  <Button
                    variant="outline"
                    onClick={() => navigate(`/monitors/${selectedMonitor.id}`)}
                    style={{ flex: 1 }}
                  >
                    {t("monitors.viewDetails")}
                  </Button>
                  
                  <IconButton
                    variant="outline"
                    onClick={() => handleToggleActive(selectedMonitor)}
                    title={selectedMonitor.active ? t("monitors.pause") : t("monitors.resume")}
                    color={selectedMonitor.active ? "orange" : "green"}
                  >
                    {selectedMonitor.active ? <PauseIcon /> : <PlayIcon />}
                  </IconButton>

                  <IconButton
                    variant="outline"
                    onClick={() => navigate(`/monitors/edit/${selectedMonitor.id}`)}
                    title={t("monitors.edit")}
                  >
                    <Pencil1Icon />
                  </IconButton>
                  <IconButton
                    variant="soft"
                    color="red"
                    onClick={() => handleDeleteClick(selectedMonitor.id)}
                    title={t("monitors.delete")}
                  >
                    <TrashIcon />
                  </IconButton>
                </Flex>

                {/* 监控详细信息 */}
                <Card>
                  <Box p="4">
                    <Heading size="4" mb="4">{t("monitors.details")}</Heading>
                    
                    <Flex direction="column" gap="4">
                      <Box>
                        <Text size="2" weight="bold" color="gray" mb="1" style={{ display: "block" }}>
                          {t("monitors.table.name")}
                        </Text>
                        <Text size="2">{selectedMonitor.name}</Text>
                      </Box>

                      <Box>
                        <Text size="2" weight="bold" color="gray" mb="1" style={{ display: "block" }}>
                          {t("monitors.table.url")}
                        </Text>
                        <Text size="2" style={{ wordBreak: "break-all" }}>
                          {selectedMonitor.url}
                        </Text>
                      </Box>

                      <Box>
                        <Text size="2" weight="bold" color="gray" mb="1" style={{ display: "block" }}>
                          {t("monitors.table.status")}
                        </Text>
                        <Flex align="center" gap="2">
                          <StatusIcon status={selectedMonitor.status} />
                          <Badge color={statusColors[selectedMonitor.status]}>
                            {selectedMonitor.status === "up"
                              ? t("monitors.status.up")
                              : selectedMonitor.status === "down"
                              ? t("monitors.status.down")
                              : t("monitor.status.pending")}
                          </Badge>
                        </Flex>
                      </Box>

                      <Box>
                        <Text size="2" weight="bold" color="gray" mb="1" style={{ display: "block" }}>
                          {t("monitors.table.responseTime")}
                        </Text>
                        <Text size="2">
                          {selectedMonitor.response_time
                            ? `${selectedMonitor.response_time}ms`
                            : "-"}
                        </Text>
                      </Box>

                      {selectedMonitor.last_checked && (
                        <Box>
                          <Text size="2" weight="bold" color="gray" mb="1" style={{ display: "block" }}>
                            最后检查时间
                          </Text>
                          <Text size="2">
                            {new Date(selectedMonitor.last_checked).toLocaleString()}
                          </Text>
                        </Box>
                      )}
                    </Flex>
                  </Box>
                </Card>
              </Box>
            ) : (
              <Flex 
                align="center" 
                justify="center" 
                style={{ height: "100%", padding: "24px" }}
              >
                <Text color="gray">{t("monitors.selectOne")}</Text>
              </Flex>
            )}
          </Box>
        </Box>
      )}

      {/* 删除确认对话框 */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogTitle>{t("common.deleteConfirmation")}</DialogTitle>
          <DialogDescription>
            {t("common.deleteConfirmMessage")}
          </DialogDescription>
          <Flex gap="3" mt="4" justify="end">
            <DialogClose>
              <Button variant="outline">{t("common.cancel")}</Button>
            </DialogClose>
            <Button onClick={handleDeleteConfirm}>{t("common.delete")}</Button>
          </Flex>
        </DialogContent>
      </Dialog>
    </Box>
  );
};

export default MonitorsList;

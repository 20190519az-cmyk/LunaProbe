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

import LoadingSpinner from "../../components/LoadingSpinner";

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
  const [showOverview, setShowOverview] = useState(true); // 默认显示概览
  const { t } = useTranslation();

  // 从 localStorage 恢复选中的监控
  useEffect(() => {
    const savedMonitorId = localStorage.getItem('selectedMonitorId');
    if (savedMonitorId && monitors.length > 0) {
      const monitor = monitors.find(m => m.id === parseInt(savedMonitorId));
      if (monitor) {
        setSelectedMonitor(monitor);
        setShowOverview(false); // 如果有选中的监控，关闭概览
      }
    }
  }, [monitors]);

  useEffect(() => {
    fetchData(true); // 初次加载显示loading

    // 设置定时器，每分钟刷新一次数据
    const intervalId = setInterval(() => {
      console.log("MonitorsList: 自动刷新数据...");
      fetchData(false); // 定时刷新不显示loading，避免闪烁
    }, 60000); // 60000ms = 1分钟

    // 组件卸载时清除定时器
    return () => clearInterval(intervalId);
  }, []);

  // 获取监控数据 - 修改为不重置loading状态（定时刷新时）
  const fetchData = async (showLoading = true) => {
    if (showLoading) {
      setLoading(true);
    }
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
      
      // 如果有选中的监控，更新选中的监控数据
      if (selectedMonitor && monitorsWithData) {
        const updatedSelectedMonitor = monitorsWithData.find(
          (m: MonitorWithDailyStatsAndStatusHistory) => m.id === selectedMonitor.id
        );
        if (updatedSelectedMonitor) {
          setSelectedMonitor(updatedSelectedMonitor);
        }
      }
    } else {
      setError(response.message || t("monitors.loadingError"));
    }
    if (showLoading) {
      setLoading(false);
    }
  };

  // 处理刷新
  const handleRefresh = () => {
    fetchData(false); // 手动刷新不显示loading
  };

  // 处理选择监控
  const handleSelectMonitor = (monitor: MonitorWithDailyStatsAndStatusHistory) => {
    setSelectedMonitor(monitor);
    setShowOverview(false);
    // 保存到 localStorage
    localStorage.setItem('selectedMonitorId', monitor.id.toString());
  };

  // 返回概览
  const handleShowOverview = () => {
    setShowOverview(true);
    setSelectedMonitor(null);
    localStorage.removeItem('selectedMonitorId');
  };

  // 计算统计数据
  const getStats = () => {
    const total = monitors.length;
    const up = monitors.filter((m: MonitorWithDailyStatsAndStatusHistory) => m.status === "up" && m.active).length;
    const down = monitors.filter((m: MonitorWithDailyStatsAndStatusHistory) => m.status === "down" && m.active).length;
    const paused = monitors.filter((m: MonitorWithDailyStatsAndStatusHistory) => !m.active).length;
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
    
    monitors.forEach((monitor: MonitorWithDailyStatsAndStatusHistory) => {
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

  // 格式化相对时间
  const formatRelativeTime = (timestamp: string) => {
    const now = new Date().getTime();
    const time = new Date(timestamp).getTime();
    const diff = now - time;
    
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);
    
    if (minutes < 1) return '刚刚';
    if (minutes < 60) return `${minutes}分钟前`;
    if (hours < 24) return `${hours}小时前`;
    if (days < 7) return `${days}天前`;
    return new Date(timestamp).toLocaleDateString('zh-CN');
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

  // 移除自动选择第一个监控的逻辑，改为显示概览
  // useEffect(() => {
  //   if (!loading && monitors.length > 0 && !selectedMonitor) {
  //     setSelectedMonitor(monitors[0]);
  //   }
  // }, [loading, monitors, selectedMonitor]);

  // 加载中显示
  if (loading) {
    return (
      <Box style={{ padding: "24px" }}>
        <Flex justify="center" align="center" style={{ minHeight: "400px" }} direction="column" gap="3">
          <LoadingSpinner />
          <Text color="gray">{t("common.loading")}</Text>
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
              style={{ display: "flex", alignItems: "center", gap: "4px", cursor: "pointer" }}
            >
              <ReloadIcon />
              <Text className="hidden sm:inline">{t("monitors.refresh")}</Text>
            </Button>
            <Button
              onClick={() => navigate("/monitors/create")}
              style={{ display: "flex", alignItems: "center", gap: "4px", cursor: "pointer" }}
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
                onSelectMonitor={handleSelectMonitor}
                onShowOverview={handleShowOverview}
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
                  handleSelectMonitor(monitor);
                  setSidebarOpen(false); // 移动端选择后关闭侧边栏
                }}
                onShowOverview={() => {
                  handleShowOverview();
                  setSidebarOpen(false);
                }}
              />
            </Box>
          </Box>

          {/* 右侧详情区域 */}
          <Box style={{ flex: 1, overflowY: "auto", backgroundColor: "var(--gray-a1)" }}>
            {showOverview ? (
              <Box style={{ padding: "24px" }}>
                {/* 移动端菜单按钮 */}
                <Card className="lg:hidden" style={{ marginBottom: "16px", padding: "12px" }}>
                  <Flex align="center" gap="2">
                    <IconButton
                      variant="soft"
                      onClick={() => setSidebarOpen(!sidebarOpen)}
                      style={{ cursor: "pointer" }}
                    >
                      <HamburgerMenuIcon />
                    </IconButton>
                    <Box style={{ flex: 1 }}>
                      <Text size="2" weight="bold">
                        监控概览
                      </Text>
                    </Box>
                  </Flex>
                </Card>

                {/* 全局统计概览 */}
                <Heading size="6" mb="4">监控概览</Heading>
                
                <Flex gap="4" mb="6" wrap="wrap">
                  <Card style={{ flex: "1 1 200px", minWidth: "200px" }}>
                    <Flex direction="column" p="4" gap="2">
                      <Text size="2" color="gray">总数</Text>
                      <Heading size="7">{getStats().total}</Heading>
                    </Flex>
                  </Card>
                  
                  <Card style={{ flex: "1 1 200px", minWidth: "200px", borderLeft: "3px solid var(--green-9)" }}>
                    <Flex direction="column" p="4" gap="2">
                      <Flex align="center" gap="2">
                        <CheckCircledIcon color="var(--green-9)" />
                        <Text size="2" color="gray">正常</Text>
                      </Flex>
                      <Heading size="7" style={{ color: "var(--green-11)" }}>{getStats().up}</Heading>
                    </Flex>
                  </Card>
                  
                  <Card style={{ flex: "1 1 200px", minWidth: "200px", borderLeft: "3px solid var(--red-9)" }}>
                    <Flex direction="column" p="4" gap="2">
                      <Flex align="center" gap="2">
                        <CrossCircledIcon color="var(--red-9)" />
                        <Text size="2" color="gray">异常</Text>
                      </Flex>
                      <Heading size="7" style={{ color: "var(--red-11)" }}>{getStats().down}</Heading>
                    </Flex>
                  </Card>
                  
                  <Card style={{ flex: "1 1 200px", minWidth: "200px", borderLeft: "3px solid var(--orange-9)" }}>
                    <Flex direction="column" p="4" gap="2">
                      <Flex align="center" gap="2">
                        <PauseIcon color="var(--orange-9)" />
                        <Text size="2" color="gray">暂停</Text>
                      </Flex>
                      <Heading size="7" style={{ color: "var(--orange-11)" }}>{getStats().paused}</Heading>
                    </Flex>
                  </Card>
                </Flex>

                {/* 最近动态 */}
                <Card style={{ marginTop: "24px" }}>
                  <Box p="4">
                    <Flex align="center" gap="2" mb="3">
                      <Heading size="4">📋 最近动态</Heading>
                      <Badge color="gray" style={{ fontSize: "11px" }}>
                        最近24小时
                      </Badge>
                    </Flex>
                    
                    {getRecentActivities().length > 0 ? (
                      <Flex direction="column" gap="2">
                        {getRecentActivities().map((activity, index) => (
                          <Flex
                            key={`${activity.monitorId}-${index}`}
                            align="center"
                            p="3"
                            gap="3"
                            style={{
                              backgroundColor: "var(--gray-a2)",
                              borderRadius: "var(--radius-3)",
                              borderLeft: `4px solid ${
                                activity.currentStatus === "up"
                                  ? "var(--green-9)"
                                  : activity.currentStatus === "down"
                                  ? "var(--red-9)"
                                  : "var(--gray-9)"
                              }`,
                              cursor: "pointer",
                              transition: "all 0.2s cubic-bezier(0.4, 0, 0.2, 1)",
                            }}
                            onClick={() => {
                              const monitor = monitors.find((m: MonitorWithDailyStatsAndStatusHistory) => m.id === activity.monitorId);
                              if (monitor) {
                                handleSelectMonitor(monitor);
                              }
                            }}
                            className="hover:bg-[var(--gray-a3)] hover:shadow-sm"
                          >
                            <Box
                              style={{
                                width: "4px",
                                height: "40px",
                                backgroundColor: activity.currentStatus === "up" ? "var(--green-9)" : "var(--red-9)",
                                borderRadius: "2px",
                              }}
                            />
                            <Box style={{ flex: 1 }}>
                              <Text size="2" weight="medium" mb="1" style={{ display: "block" }}>
                                {activity.monitorName}
                              </Text>
                              <Flex align="center" gap="2">
                                <Flex align="center" gap="1">
                                  <Badge color={activity.previousStatus === "up" ? "green" : "red"} style={{ fontSize: "10px" }}>
                                    {activity.previousStatus === "up" ? "正常" : "异常"}
                                  </Badge>
                                  <Text size="1" color="gray" weight="bold">→</Text>
                                  <Badge color={activity.currentStatus === "up" ? "green" : "red"} style={{ fontSize: "10px" }}>
                                    {activity.currentStatus === "up" ? "正常" : "异常"}
                                  </Badge>
                                </Flex>
                                <Text size="1" color="gray">•</Text>
                                <Text size="1" color="gray">
                                  {formatRelativeTime(activity.timestamp)}
                                </Text>
                              </Flex>
                            </Box>
                            <Box
                              style={{
                                padding: "8px",
                                backgroundColor: activity.currentStatus === "up" 
                                  ? "var(--green-a3)" 
                                  : "var(--red-a3)",
                                borderRadius: "var(--radius-2)",
                              }}
                            >
                              {activity.currentStatus === "up" ? (
                                <CheckCircledIcon color="var(--green-11)" width="18" height="18" />
                              ) : (
                                <CrossCircledIcon color="var(--red-11)" width="18" height="18" />
                              )}
                            </Box>
                          </Flex>
                        ))}
                      </Flex>
                    ) : (
                      <Flex align="center" justify="center" p="6">
                        <Text color="gray" size="2">暂无状态变化记录</Text>
                      </Flex>
                    )}
                  </Box>
                </Card>

                <Text size="2" color="gray" mt="4">
                  点击左侧目录选择具体监控项查看详情
                </Text>
              </Box>
            ) : selectedMonitor ? (
              <Box style={{ padding: "16px", paddingBottom: "80px" }}>
                {/* 移动端菜单按钮 */}
                <Card className="lg:hidden" style={{ marginBottom: "16px", padding: "12px" }}>
                  <Flex align="center" gap="2">
                    <IconButton
                      variant="soft"
                      onClick={() => setSidebarOpen(!sidebarOpen)}
                      style={{ cursor: "pointer" }}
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
                <Flex gap="2" style={{ marginBottom: "24px", flexWrap: "wrap" }}>
                  <Button
                    variant="outline"
                    onClick={() => navigate(`/monitors/${selectedMonitor.id}`)}
                    style={{ flex: "1 1 auto", cursor: "pointer" }}
                  >
                    {t("monitors.viewDetails")}
                  </Button>
                  
                  <IconButton
                    variant="outline"
                    onClick={() => handleToggleActive(selectedMonitor)}
                    title={selectedMonitor.active ? t("monitors.pause") : t("monitors.resume")}
                    color={selectedMonitor.active ? "orange" : "green"}
                    style={{ cursor: "pointer" }}
                  >
                    {selectedMonitor.active ? <PauseIcon /> : <PlayIcon />}
                  </IconButton>

                  <IconButton
                    variant="outline"
                    onClick={() => navigate(`/monitors/edit/${selectedMonitor.id}`)}
                    title={t("monitors.edit")}
                    style={{ cursor: "pointer" }}
                  >
                    <Pencil1Icon />
                  </IconButton>
                  <IconButton
                    variant="soft"
                    color="red"
                    onClick={() => handleDeleteClick(selectedMonitor.id)}
                    title={t("monitors.delete")}
                    style={{ cursor: "pointer" }}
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
                          <a 
                            href={selectedMonitor.url} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            style={{ color: "var(--accent-9)", textDecoration: "underline" }}
                          >
                            {selectedMonitor.url}
                          </a>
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

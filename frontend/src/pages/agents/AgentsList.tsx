import { useAuth } from "@/providers/AuthProvider";
import { SquareTerminal } from "lucide-react";
import { Ellipsis } from "lucide-react";
import { Link } from "react-router-dom";
import { locationOf, locationText, flag } from "../../lib/location";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box,
  Container,
  Flex,
  Heading,
  IconButton,
  Text,
} from "@radix-ui/themes";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  DragHandleDots2Icon,
  InfoCircledIcon,
  LayersIcon,
  LayoutIcon,
  Pencil1Icon,
  PlusIcon,
  ReloadIcon,
  TrashIcon,
  ViewGridIcon,
} from "@radix-ui/react-icons";
import { useTranslation } from "react-i18next";
import {
  Badge,
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem,
  Button,
  Card,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  Input,
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableRow,
  Tabs,
  TabsList,
  TabsTrigger,
} from "@/components/ui";
import LoadingSpinner from "../../components/LoadingSpinner";
import AgentStatusBar from "../../components/AgentStatusBar";
import {
  deleteAgent,
  getAllAgents,
  getLatestAgentMetrics,
  updateAgentLayout,
} from "../../api/agents";
import { AgentWithLatestMetrics } from "../../types";

const statusColors: Record<string, "red" | "green" | "yellow" | "gray"> = {
  active: "green",
  inactive: "red",
  connecting: "yellow",
  unknown: "gray",
};

interface AgentGroup {
  name: string | null;
  agents: AgentWithLatestMetrics[];
}

const normalizeGroupName = (groupName?: string | null) =>
  groupName?.trim() || null;

const sortGroupAgents = (groupAgents: AgentWithLatestMetrics[]) =>
  [...groupAgents].sort(
    (left, right) => (left.sort_order ?? 0) - (right.sort_order ?? 0)
  );

export default function AgentsList() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t, i18n } = useTranslation();
  const [agents, setAgents] = useState<AgentWithLatestMetrics[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedAgentId, setSelectedAgentId] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<"table" | "card">("card");
  const [sortMode, setSortMode] = useState(false);
  const [savingLayout, setSavingLayout] = useState(false);
  const [groupDialogOpen, setGroupDialogOpen] = useState(false);
  const [groupAgent, setGroupAgent] =
    useState<AgentWithLatestMetrics | null>(null);
  const [groupName, setGroupName] = useState("");

  const groupedAgents = useMemo<AgentGroup[]>(() => {
    const groups = new Map<string | null, AgentWithLatestMetrics[]>();

    agents.forEach((agent) => {
      const name = normalizeGroupName(agent.group_name);
      const current = groups.get(name) || [];
      current.push(agent);
      groups.set(name, current);
    });

    return Array.from(groups.entries())
      .map(([name, groupItems]) => ({
        name,
        agents: sortGroupAgents(groupItems),
      }))
      .sort((left, right) => {
        if (left.name === null) return 1;
        if (right.name === null) return -1;
        return left.name.localeCompare(right.name);
      });
  }, [agents]);

  const existingGroupNames = useMemo(
    () =>
      groupedAgents
        .map((group) => group.name)
        .filter((name): name is string => name !== null),
    [groupedAgents]
  );

  const fetchAgents = async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError(null);

    try {
      const response = await getAllAgents();
      if (!response.success || !response.agents) {
        setError(response.message || t("agents.loadingList"));
        return;
      }

      const agentsWithMetrics = await Promise.all(
        response.agents.map(async (agent) => {
          try {
            const metricsResponse = await getLatestAgentMetrics(agent.id);
            const latestMetric = Array.isArray(metricsResponse.agent)
              ? metricsResponse.agent[0]
              : metricsResponse.agent;
            return { ...agent, metrics: latestMetric } as AgentWithLatestMetrics;
          } catch (metricsError) {
            console.error("获取指标数据失败:", metricsError);
            return { ...agent, metrics: undefined } as AgentWithLatestMetrics;
          }
        })
      );

      setAgents(agentsWithMetrics);
    } catch (fetchError) {
      console.error("获取客户端列表失败:", fetchError);
      setError(t("agents.loadingList"));
    } finally {
      if (showLoading) setLoading(false);
    }
  };

  useEffect(() => {
    void fetchAgents();
    const intervalId = window.setInterval(() => void fetchAgents(false), 60000);
    return () => window.clearInterval(intervalId);
  }, [t]);

  const saveLayout = async (nextAgents: AgentWithLatestMetrics[]) => {
    const previousAgents = agents;
    setAgents(nextAgents);
    setSavingLayout(true);
    setActionError(null);

    try {
      const response = await updateAgentLayout(
        nextAgents.map((agent) => ({
          id: agent.id,
          group_name: normalizeGroupName(agent.group_name),
          sort_order: agent.sort_order ?? 0,
        }))
      );

      if (!response.success) throw new Error(response.message);
    } catch (layoutError) {
      console.error("保存服务器布局失败:", layoutError);
      setAgents(previousAgents);
      setActionError(t("agents.layout.saveFailed"));
    } finally {
      setSavingLayout(false);
    }
  };

  const moveAgent = (agent: AgentWithLatestMetrics, direction: -1 | 1) => {
    const currentGroupName = normalizeGroupName(agent.group_name);
    const groupItems = sortGroupAgents(
      agents.filter(
        (item) => normalizeGroupName(item.group_name) === currentGroupName
      )
    );
    const currentIndex = groupItems.findIndex((item) => item.id === agent.id);
    const targetIndex = currentIndex + direction;
    if (currentIndex < 0 || targetIndex < 0 || targetIndex >= groupItems.length) {
      return;
    }

    [groupItems[currentIndex], groupItems[targetIndex]] = [
      groupItems[targetIndex],
      groupItems[currentIndex],
    ];
    const orders = new Map(
      groupItems.map((item, index) => [item.id, index] as const)
    );
    const nextAgents = agents.map((item) =>
      orders.has(item.id) ? { ...item, sort_order: orders.get(item.id)! } : item
    );
    void saveLayout(nextAgents);
  };

  const openGroupDialog = (agent: AgentWithLatestMetrics) => {
    setGroupAgent(agent);
    setGroupName(agent.group_name || "");
    setGroupDialogOpen(true);
  };

  const saveAgentGroup = () => {
    if (!groupAgent) return;
    const nextGroupName = normalizeGroupName(groupName);
    const currentGroupName = normalizeGroupName(groupAgent.group_name);

    if (nextGroupName === currentGroupName) {
      setGroupDialogOpen(false);
      return;
    }

    const targetOrder = agents
      .filter((agent) => normalizeGroupName(agent.group_name) === nextGroupName)
      .reduce((maximum, agent) => Math.max(maximum, agent.sort_order ?? 0), -1);
    const nextAgents = agents.map((agent) =>
      agent.id === groupAgent.id
        ? {
            ...agent,
            group_name: nextGroupName,
            sort_order: targetOrder + 1,
          }
        : agent
    );

    setGroupDialogOpen(false);
    void saveLayout(nextAgents);
  };

  const handleDeleteConfirm = async () => {
    if (selectedAgentId === null) return;
    setLoading(true);

    try {
      const response = await deleteAgent(selectedAgentId);
      if (!response.success) {
        setError(response.message || t("common.error.delete"));
        return;
      }
      await fetchAgents(false);
    } catch (deleteError) {
      console.error("删除客户端错误:", deleteError);
      setError(t("common.error.delete"));
    } finally {
      setDeleteDialogOpen(false);
      setSelectedAgentId(null);
      setLoading(false);
    }
  };

  const renderActions = (
    agent: AgentWithLatestMetrics,
    index: number,
    groupLength: number,
    soft = false
  ) => (
    <Flex gap="1" align="center">
      {sortMode && (
        <>
          <IconButton
            variant={soft ? "soft" : "ghost"}
            size="1"
            disabled={savingLayout || index === 0}
            onClick={() => moveAgent(agent, -1)}
            title={t("agents.sort.moveUp")}
          >
            <ArrowUpIcon />
          </IconButton>
          <IconButton
            variant={soft ? "soft" : "ghost"}
            size="1"
            disabled={savingLayout || index === groupLength - 1}
            onClick={() => moveAgent(agent, 1)}
            title={t("agents.sort.moveDown")}
          >
            <ArrowDownIcon />
          </IconButton>
        </>
      )}
      {!sortMode && user?.role === "admin" && (
        <Button variant="ghost" size="icon" className="size-8 text-primary" title={t("ssh.title")}
          aria-label={t("ssh.title")} onClick={() => navigate("/agents/" + agent.id + "/ssh")}>
          <SquareTerminal />
        </Button>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="size-8 text-muted-foreground" aria-label={t("nav.actions")}><Ellipsis /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => navigate(`/agents/${agent.id}`)}><InfoCircledIcon />{t("agent.details")}</DropdownMenuItem>
          <DropdownMenuItem disabled={savingLayout} onSelect={() => openGroupDialog(agent)}><LayersIcon />{t("agents.group.assign")}</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => navigate(`/agents/edit/${agent.id}?from=list`)}><Pencil1Icon />{t("agent.edit")}</DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onSelect={() => {
            setSelectedAgentId(agent.id);
            setDeleteDialogOpen(true);
          }}><TrashIcon />{t("agent.delete")}</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </Flex>
  );

  const renderGroupHeader = (group: AgentGroup) => (
    <Flex align="center" gap="2" mb="3">
      <LayersIcon />
      <Heading size="4">{group.name || t("agents.group.ungrouped")}</Heading>
      <Badge variant="secondary">{group.agents.length}</Badge>
    </Flex>
  );

  const renderCardView = () => (
    <Flex direction="column" gap="5">
      {groupedAgents.map((group) => (
        <Box key={group.name || "__ungrouped__"}>
          {renderGroupHeader(group)}
          <div className="grid grid-cols-1 gap-4 min-[840px]:grid-cols-2 min-[1250px]:grid-cols-3">
            {group.agents.map((agent, index) => (
              <AgentStatusBar
                key={agent.id}
                latestMetric={agent.metrics}
                agent={agent}
                actions={renderActions(agent, index, group.agents.length)}
              />
            ))}
          </div>
        </Box>
      ))}
    </Flex>
  );

  const renderTableView = () => (
    <Flex direction="column" gap="5">
      {groupedAgents.map((group) => (
        <Box key={group.name || "__ungrouped__"}>
          {renderGroupHeader(group)}
          <div className="surface overflow-hidden"><Table>
            <TableHeader>
              <TableRow>
                <TableCell>{t("agents.table.name")}</TableCell>
                <TableCell>{t("geo.location")}</TableCell>
                <TableCell>{t("agents.table.host")}</TableCell>
                <TableCell>{t("agents.table.ip")}</TableCell>
                <TableCell>{t("agents.table.status")}</TableCell>
                <TableCell>{t("agents.table.os")}</TableCell>
                <TableCell>{t("agents.table.version")}</TableCell>
                <TableCell>{t("agents.table.actions")}</TableCell>
              </TableRow>
            </TableHeader>
            <TableBody>
              {group.agents.map((agent, index) => (
                <TableRow key={agent.id}>
                  <TableCell><Link className="font-medium hover:text-primary" to={`/agents/${agent.id}`}>{agent.name}</Link></TableCell>
                  <TableCell>{flag(locationOf(agent)?.country || "")} {locationText(locationOf(agent), i18n.language) || "—"}</TableCell>
                  <TableCell>{agent.hostname || t("common.notFound")}</TableCell>
                  <TableCell>{formatIpAddresses(agent.ip_addresses, t("common.notFound"))}</TableCell>
                  <TableCell>
                    <Badge color={statusColors[agent.status || "unknown"]}>
                      {agent.status === "active"
                        ? t("agent.status.online")
                        : agent.status === "connecting"
                          ? t("agent.status.connecting")
                          : t("agent.status.offline")}
                    </Badge>
                  </TableCell>
                  <TableCell>{agent.os || t("common.notFound")}</TableCell>
                  <TableCell>{agent.version || t("common.notFound")}</TableCell>
                  <TableCell>
                    {renderActions(agent, index, group.agents.length, true)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table></div>
        </Box>
      ))}
    </Flex>
  );

  if (loading) {
    return (
      <Flex justify="center" align="center" p="4" direction="column" gap="3" className="min-h-[400px]">
        <LoadingSpinner />
        <Text color="gray">{t("common.loading")}</Text>
      </Flex>
    );
  }

  if (error) {
    return (
      <Box className="page-container detail-page">
        <Card><Flex p="4"><Text>{error}</Text></Flex></Card>
        <Button variant="secondary" onClick={() => void fetchAgents()}>
          {t("common.retry")}
        </Button>
      </Box>
    );
  }

  return (
    <Container size="4">
      <Flex justify="between" align="start" gap="3" direction={{ initial: "column", sm: "row" }}>
        <Heading size="6">{t("agents.pageTitle")}</Heading>
        <Flex gap="2" wrap="wrap">
          <Tabs value={viewMode} onValueChange={value => setViewMode(value === "card" ? "card" : "table")}>
            <TabsList>
              <TabsTrigger value="card" title={t("agents.cardView")}>
                <ViewGridIcon />
              </TabsTrigger>
              <TabsTrigger value="table" title={t("agents.tableView")}>
                <LayoutIcon />
              </TabsTrigger>
            </TabsList>
          </Tabs>
          <Button
            variant={sortMode ? "default" : "secondary"}
            onClick={() => setSortMode((enabled) => !enabled)}
            disabled={savingLayout || agents.length < 2}
          >
            <DragHandleDots2Icon />
            {t(sortMode ? "agents.sort.finish" : "agents.sort.enable")}
          </Button>
          <Button variant="secondary" onClick={() => void fetchAgents()} disabled={savingLayout}>
            <ReloadIcon />
            {t("common.refresh")}
          </Button>
          <Button onClick={() => navigate("/agents/create")}>
            <PlusIcon />
            {t("agents.create")}
          </Button>
        </Flex>
      </Flex>

      {savingLayout && <Text size="2" color="gray" mt="3">{t("agents.layout.saving")}</Text>}
      {actionError && <Text size="2" color="red" mt="3">{actionError}</Text>}

      <Box my="5">
        {agents.length === 0 ? (
          <Card>
            <Flex direction="column" align="center" justify="center" p="6" gap="3">
              <Text>{t("agents.noAgents")}</Text>
              <Button onClick={() => navigate("/agents/create")}>
                <PlusIcon />
                {t("agents.create")}
              </Button>
            </Flex>
          </Card>
        ) : viewMode === "table" ? renderTableView() : renderCardView()}
      </Box>

      <Dialog open={groupDialogOpen} onOpenChange={setGroupDialogOpen}>
        <DialogContent className="grid-cols-1">
          <DialogTitle>{t("agents.group.dialogTitle")}</DialogTitle>
          <DialogDescription>{t("agents.group.dialogDescription")}</DialogDescription>
          <Input
            value={groupName}
            maxLength={50}
            onChange={(event) => setGroupName(event.target.value)}
            onKeyDown={(event) => event.key === "Enter" && saveAgentGroup()}
            placeholder={t("agents.group.placeholder")}
            autoFocus
          />
          {existingGroupNames.length > 0 && (
            <Box>
              <Text size="2" color="gray">{t("agents.group.existing")}</Text>
              <div className="mt-2 flex flex-wrap gap-2">
                {existingGroupNames.map((name) => (
                  <Button key={name} className="h-auto max-w-full wrap-anywhere whitespace-normal py-2" size="sm" variant="outline" onClick={() => setGroupName(name)}>
                    {name}
                  </Button>
                ))}
              </div>
            </Box>
          )}
          <div className="mt-2 flex flex-wrap gap-3">
            <Button variant="ghost" onClick={() => setGroupName("")}>
              {t("agents.group.clear")}
            </Button>
            <div className="ml-auto flex flex-wrap justify-end gap-2">
              <DialogClose asChild>
                <Button variant="secondary">{t("common.cancel")}</Button>
              </DialogClose>
              <Button onClick={saveAgentGroup}>{t("agents.group.save")}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogTitle>{t("common.deleteConfirmation")}</DialogTitle>
          <DialogDescription>{t("common.deleteConfirmMessage")}</DialogDescription>
          <Flex gap="3" mt="4" justify="end">
            <DialogClose asChild>
              <Button variant="secondary">{t("common.cancel")}</Button>
            </DialogClose>
            <Button variant="destructive" onClick={() => void handleDeleteConfirm()}>
              {t("common.delete")}
            </Button>
          </Flex>
        </DialogContent>
      </Dialog>
    </Container>
  );
}

function formatIpAddresses(ipAddresses: string | undefined, fallback: string) {
  if (!ipAddresses) return fallback;
  try {
    const parsed = JSON.parse(ipAddresses);
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed.join(", ")
      : ipAddresses;
  } catch {
    return ipAddresses;
  }
}

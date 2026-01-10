import * as models from "../models";
import * as repositories from "../repositories";
import * as NotificationService from "./NotificationService";

export async function getMonitorsToCheck() {
  return await repositories.getMonitorsToCheck();
}

// 执行单次监控检查的辅助函数
async function performSingleCheck(monitor: models.Monitor) {
  const startTime = Date.now();
  let headers: Headers = new Headers();

  try {
    // 设置超时
    const controller = new AbortController();
    const timeoutId = setTimeout(
      () => controller.abort(),
      (monitor.timeout || 30) * 1000
    );

    // 如果headers是字符串，则转换为对象
    if (typeof monitor.headers === "string") {
      const parseHeaders = JSON.parse(monitor.headers);
      if (
        parseHeaders &&
        typeof parseHeaders === "object" &&
        !Array.isArray(parseHeaders)
      ) {
        const headerObj = Object.assign({}, parseHeaders);
        if (Object.keys(headerObj).length === 0) {
          headers = new Headers();
        } else {
          headers = new Headers(headerObj);
        }
      }
    }

    // 发送请求
    const response = await fetch(monitor.url, {
      method: monitor.method || "GET",
      headers: headers,
      body: monitor.method !== "GET" && monitor.method !== "HEAD" ? monitor.body || "" : undefined,
      signal: controller.signal,
    });

    // 清除超时
    clearTimeout(timeoutId);

    const responseTime = Date.now() - startTime;

    return {
      success: true,
      response,
      responseTime,
      error: null,
    };
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    const responseTime = Date.now() - startTime;

    return {
      success: false,
      response: null,
      responseTime,
      error,
    };
  }
}

export async function checkMonitor(monitor: models.Monitor, skipRetry: boolean = false) {
  try {
    // 检查是否正在检查中
    if (monitor.is_checking) {
      console.log(`监控 ${monitor.name} (${monitor.url}) 正在检查中，跳过本次检查`);
      return {
        success: false,
        status: "checking",
        previous_status: monitor.status,
        error: "Monitor is currently being checked",
        responseTime: 0,
        statusCode: null,
      };
    }

    console.log(`开始检查监控项: ${monitor.name} (${monitor.url})`);

    // 设置正在检查标记
    await repositories.setMonitorChecking(monitor.id, true);

    // 记录监控之前的状态
    const previousStatus = monitor.status;

    // 重试机制：最多重试3次（如果skipRetry为true则只执行1次）
    const maxRetries = skipRetry ? 1 : 3;
    let lastCheckResult = null;
    let allChecksFailed = true;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      console.log(`监控 ${monitor.name} - 尝试 ${attempt}/${maxRetries}`);

      if (attempt === 2 && !skipRetry) {
        // 设置重试标记
        await repositories.setMonitorRetrying(monitor.id, true);
      }

      lastCheckResult = await performSingleCheck(monitor);

      if (lastCheckResult.success && lastCheckResult.response) {
        // 检查状态码是否符合预期
        const expectedStatus = monitor.expected_status;
        let isExpectedStatus = false;

        // 处理范围状态码：如果预期状态码为个位数（1-5），则视为范围检查
        if (expectedStatus >= 1 && expectedStatus <= 5) {
          const statusCodeFirstDigit = Math.floor(lastCheckResult.response.status / 100);
          isExpectedStatus = statusCodeFirstDigit === expectedStatus;
        } else {
          // 精确匹配状态码
          isExpectedStatus = lastCheckResult.response.status === expectedStatus;
        }

        if (isExpectedStatus) {
          // 请求成功且状态码符合预期
          allChecksFailed = false;
          console.log(`监控 ${monitor.name} - 尝试 ${attempt} 成功`);
          break;
        } else {
          // 状态码不符合预期
          console.log(`监控 ${monitor.name} - 尝试 ${attempt} 状态码不符: ${lastCheckResult.response.status}, 预期: ${getExpectedStatusDisplay(expectedStatus)}`);
          if (attempt < maxRetries && !skipRetry) {
            // 等待30秒后重试
            await new Promise(resolve => setTimeout(resolve, 30000));
          }
        }
      } else {
        // 请求失败（网络错误、超时等）
        console.error(`监控 ${monitor.name} - 尝试 ${attempt} 失败: ${lastCheckResult.error}`);
        if (attempt < maxRetries && !skipRetry) {
          // 等待30秒后重试
          await new Promise(resolve => setTimeout(resolve, 30000));
        }
      }
    }

    // 处理最终结果
    let finalStatus: string;
    let finalError: string | null = null;
    let finalStatusCode: number | null = null;

    if (allChecksFailed) {
      // 所有尝试都失败
      finalStatus = "down";

      if (lastCheckResult?.response) {
        // 有响应但状态码不符
        finalStatusCode = lastCheckResult.response.status;
        finalError = skipRetry
          ? `状态码不符合预期: ${lastCheckResult.response.status}, 预期: ${getExpectedStatusDisplay(monitor.expected_status)}`
          : `状态码不符合预期: ${lastCheckResult.response.status}, 预期: ${getExpectedStatusDisplay(monitor.expected_status)} (重试${maxRetries}次后仍然失败)`;
      } else {
        // 网络错误或超时
        finalError = skipRetry
          ? `${lastCheckResult?.error || "未知错误"}`
          : `${lastCheckResult?.error || "未知错误"} (重试${maxRetries}次后仍然失败)`;
      }

      console.error(`监控 ${monitor.name} - 所有${maxRetries}次尝试均失败`);
    } else {
      // 至少有一次成功
      finalStatus = "up";
      finalStatusCode = lastCheckResult?.response?.status || null;
      console.log(`监控 ${monitor.name} - 检查成功`);
    }

    // 记录状态历史
    await repositories.insertMonitorStatusHistory(
      monitor.id,
      finalStatus,
      lastCheckResult?.responseTime || 0,
      finalStatusCode,
      finalError
    );

    console.log(`监控 ${monitor.name} (${monitor.url}) 检查完成.`);

    // 更新监控状态
    await repositories.updateMonitorStatus(
      monitor.id,
      finalStatus,
      lastCheckResult?.responseTime || 0,
      finalStatusCode,
      finalError
    );

    return {
      success: finalStatus === "up",
      status: finalStatus,
      previous_status: previousStatus,
      responseTime: lastCheckResult?.responseTime || 0,
      statusCode: finalStatusCode,
      error: finalError,
    };
  } catch (error) {
    console.error(`检查监控出错 (${monitor.name}):`, error);

    return {
      success: false,
      status: "error",
      previous_status: monitor.status,
      error: error instanceof Error ? error.message : String(error),
      responseTime: 0,
      statusCode: null,
    };
  } finally {
    // 无论成功还是失败，都要清除重试标记和检查标记
    try {
      await repositories.setMonitorRetrying(monitor.id, false);
      await repositories.setMonitorChecking(monitor.id, false);
      console.log(`已清除监控 ${monitor.name} 的重试和检查标记`);
    } catch (finallyError) {
      console.error(`清除标记失败 (${monitor.name}):`, finallyError);
    }
  }
}

export async function getAllMonitors(userId: number) {
  const result = await repositories.getAllMonitors(userId);

  return {
    success: true,
    monitors: result,
    status: 200,
  };
}

export async function getMonitorById(id: number, userId: number, userRole: string) {
  const monitor = await repositories.getMonitorById(id, userId, userRole);

  if (!monitor) {
    return { success: false, message: "监控不存在或无权访问", status: 404 };
  }

  // 获取历史状态数据
  const historyResult = await repositories.getMonitorStatusHistoryIn24h(id);

  return {
    success: true,
    monitor: {
      ...monitor,
      history: historyResult,
    },
    status: 200,
  };
}

export async function createMonitor(data: any, userId: number) {
  try {
    // 验证必填字段
    if (!data.name || !data.url || !data.method) {
      return { success: false, message: "缺少必填字段", status: 400 };
    }

    // 如果headers是对象，则转换为字符串
    if (typeof data.headers !== "string") {
      data.headers = JSON.stringify(data.headers);
    }

    // 创建新监控
    const newMonitor = await repositories.createMonitor(
      data.name,
      data.url,
      data.method,
      data.interval || 60,
      data.timeout || 30,
      data.expected_status || 200,
      data.headers || {},
      data.body || "",
      userId
    );

    return {
      success: true,
      monitor: newMonitor,
      status: 201,
    };
  } catch (error) {
    console.error("创建监控错误:", error);
    return {
      success: false,
      message: "创建监控失败",
      error: error instanceof Error ? error.message : String(error),
      status: 500,
    };
  }
}

export async function updateMonitor(id: number, data: any, userId: number, userRole: string, ctx?: any) {
  try {
    // 检查监控是否存在并验证权限
    const monitor = await repositories.getMonitorById(id, userId, userRole);

    if (!monitor) {
      return { success: false, message: "监控不存在或无权访问", status: 404 };
    }

    // 准备更新数据
    const updateData: Partial<models.Monitor> = {};

    // 检查是否是从暂停状态恢复
    const isResuming = (data.active === true || data.active === 1) && (monitor.active === 0 || monitor.active === false);

    if (data.name !== undefined) updateData.name = data.name;
    if (data.url !== undefined) updateData.url = data.url;
    if (data.method !== undefined) updateData.method = data.method;
    if (data.interval !== undefined) updateData.interval = data.interval;
    if (data.timeout !== undefined) updateData.timeout = data.timeout;
    if (data.expected_status !== undefined)
      updateData.expected_status = data.expected_status;
    if (data.headers !== undefined) updateData.headers = data.headers;
    if (data.body !== undefined) updateData.body = data.body;
    if (data.active !== undefined) updateData.active = data.active;
    if (data.status !== undefined) updateData.status = data.status;
    if (data.responseTime !== undefined)
      updateData.response_time = data.responseTime;
    if (data.lastChecked !== undefined)
      updateData.last_checked = data.lastChecked;
    if (data.remark !== undefined) updateData.remark = data.remark;
    updateData.is_retrying = 0; // 更新时重置重试标记

    // 执行更新
    const updatedMonitor = await repositories.updateMonitorConfig(
      id,
      updateData
    );

    // 如果是从暂停状态恢复，立即执行一次检查（同步阻塞，不带重试）
    if (isResuming) {
      console.log(`监控 ${monitor.name} (ID: ${id}) 从暂停状态恢复，同步执行检查...`);
      await checkMonitor(updatedMonitor as models.Monitor, true);
    }

    if (typeof updatedMonitor === "object" && "message" in updatedMonitor) {
      return {
        success: true,
        message: updatedMonitor.message,
        monitor: monitor,
        status: 200,
      };
    }

    return {
      success: true,
      monitor: updatedMonitor,
      status: 200,
    };
  } catch (error) {
    console.error("更新监控错误:", error);
    return {
      success: false,
      message: "更新监控失败",
      error: error instanceof Error ? error.message : String(error),
      status: 500,
    };
  }
}

export async function deleteMonitor(id: number, userId: number, userRole: string) {
  try {
    // 检查监控是否存在并验证权限
    const monitor = await repositories.getMonitorById(id, userId, userRole);

    if (!monitor) {
      return { success: false, message: "监控不存在或无权访问", status: 404 };
    }

    // 执行通知设置删除
    const notificationResult = await NotificationService.deleteNotificationSettings(
      "monitor",
      id,
      userId // 修复: 传入 userId
    );
    if (!notificationResult.success) {
      console.error("删除监控通知设置失败:", notificationResult.message);
      // 继续执行监控删除，不影响主流程
    }

    // 执行monitor删除
    await repositories.deleteMonitor(id);

    return {
      success: true,
      message: "监控已删除",
      status: 200,
    };
  } catch (error) {
    console.error("删除监控错误:", error);
    return {
      success: false,
      message: "删除监控失败",
      error: error instanceof Error ? error.message : String(error),
      status: 500,
    };
  }
}

export async function getMonitorStatusHistoryById(
  id: number,
  userId: number,
  userRole: string
) {
  try {
    // 检查监控是否存在并验证权限
    const monitor = await repositories.getMonitorById(id, userId, userRole);

    if (!monitor) {
      return { success: false, message: "监控不存在或无权访问", status: 404 };
    }

    // 获取历史状态
    const historyResult = await repositories.getMonitorStatusHistoryIn24h(id);

    return {
      success: true,
      history: historyResult,
      status: 200,
    };
  } catch (error) {
    console.error("获取监控历史错误:", error);
    return {
      success: false,
      message: "获取监控历史失败",
      error: error instanceof Error ? error.message : String(error),
      status: 500,
    };
  }
}

export async function getAllMonitorStatusHistory(userId: number) {
  const result = await repositories.getAllMonitorStatusHistoryIn24h(userId);
  return {
    success: true,
    history: result,
    status: 200,
  };
}

export async function manualCheckMonitor(id: number, userId: number, userRole: string, ctx?: any) {
  try {
    // 检查监控是否存在并验证权限
    const monitor = await repositories.getMonitorById(id, userId, userRole);

    if (!monitor) {
      return { success: false, message: "监控不存在或无权访问", status: 404 };
    }

    // 检查监控是否正在重试中
    if (monitor.is_retrying || monitor.is_checking) {
      return {
        success: false,
        message: "监控正在检查中，请稍后再试",
        status: 409,
      };
    }

    // 同步执行检查，不带重试
    await checkMonitor(monitor, true);

    return {
      success: true,
      message: "监控检查完成",
      status: 200,
    };
  } catch (error) {
    console.error("手动检查监控错误:", error);
    return {
      success: false,
      message: "手动检查监控失败",
      error: error instanceof Error ? error.message : String(error),
      status: 500,
    };
  }
}

// 异步检查监控并处理通知
async function checkMonitorAsync(monitor: models.Monitor, userId: number) {
  try {
    // 使用抽象出来的通用检查监控函数进行检查
    const result = await checkMonitor(monitor);

    // 处理通知逻辑
    try {
      // 判断是否需要发送通知
      if (result.previous_status !== result.status) {
        console.log(
          `状态已变化: ${result.previous_status} -> ${result.status}`
        );

        // 检查是否需要发送通知
        console.log(`检查通知设置...`);
        const notificationCheck =
          await NotificationService.shouldSendNotification(
            userId, // 修复: 传入 userId
            "monitor",
            monitor.id,
            result.previous_status,
            result.status
          );

        console.log(
          `通知判断结果: shouldSend=${notificationCheck.shouldSend
          }, channels=${JSON.stringify(notificationCheck.channels)}`
        );

        if (
          notificationCheck.shouldSend &&
          notificationCheck.channels.length > 0
        ) {
          console.log(
            `监控 ${monitor.name} (ID: ${monitor.id}) 状态变更，正在发送通知...`
          );

          // 准备通知变量
          const variables = {
            name: monitor.name,
            status: result.status,
            previous_status: result.previous_status || "未知",
            time: new Date().toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" }),
            response_time: `${result.responseTime}ms`,
            url: monitor.url,
            status_code: result.statusCode
              ? result.statusCode.toString()
              : "无",
            expected_status: monitor.expected_status.toString(),
            error: result.error || "无",
            details: `URL: ${monitor.url}\n响应时间: ${result.responseTime
              }ms\n状态码: ${result.statusCode || "无"}\n错误信息: ${result.error || "无"
              }`,
          };

          console.log(`通知变量: ${JSON.stringify(variables)}`);

          // 发送通知
          console.log(`开始发送通知...`);
          const notificationResult = await NotificationService.sendNotification(
            "monitor",
            monitor.id,
            variables,
            notificationCheck.channels,
            userId // 修复: 传入 userId
          );

          console.log(`通知发送结果: ${JSON.stringify(notificationResult)}`);

          if (notificationResult.success) {
            console.log(
              `监控 ${monitor.name} (ID: ${monitor.id}) 通知发送成功`
            );
          } else {
            console.error(
              `监控 ${monitor.name} (ID: ${monitor.id}) 通知发送失败`
            );
          }
        } else {
          console.log(
            `监控 ${monitor.name} (ID: ${monitor.id}) 状态变更，但不需要发送通知`
          );
        }
      } else {
        console.log(
          `监控 ${monitor.name} (ID: ${monitor.id}) 状态未变更，不发送通知`
        );
      }
    } catch (notificationError) {
      console.error("处理通知时出错:", notificationError);
      // 通知处理错误不影响主流程
    }
  } catch (error) {
    console.error("异步检查监控出错:", error);
  }
}

function getExpectedStatusDisplay(expectedStatus: number): string {
  if (expectedStatus >= 1 && expectedStatus <= 5) {
    return `${expectedStatus}xx`;
  }
  return String(expectedStatus);
}

export async function getMonitorDailyStats(id: number, userId: number, userRole: string) {
  // 权限检查
  const monitor = await repositories.getMonitorById(id, userId, userRole);
  if (!monitor) {
    return {
      success: false,
      message: "监控不存在或无权访问",
      status: 404,
      dailyStats: []
    };
  }

  const result = await repositories.getMonitorDailyStatsById(id);

  return {
    success: true,
    dailyStats: result,
    message: "获取监控每日统计数据成功",
    status: 200,
  };
}

export async function getAllMonitorDailyStats(userId: number) {
  // 获取所有监控
  const result = await repositories.getAllMonitorDailyStats(userId);
  return {
    success: true,
    dailyStats: result,
    message: "获取所有监控的每日统计数据成功",
    status: 200,
  };
}

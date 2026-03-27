export const FILE_ENTRY_CODE = "unlock-occupancy-files";
export const ENTER_EVENT_NAME = "unlock-occupancy-enter";

export function createBrowserFallbackApi() {
  return {
    getInitialAction() {
      return {
        code: "",
        type: "browser",
        paths: []
      };
    },
    getRuntimeInfo() {
      return {
        bridgeReady: false,
        mode: "browser",
        platform: typeof navigator !== "undefined" ? navigator.platform : "unknown",
        scriptPath: "",
        scriptExists: false
      };
    },
    async run() {
      throw new Error("preload 未注入，当前页面不在 uTools 插件运行环境中。");
    },
    async showItemInFolder() {
      return false;
    },
    async copyText(text) {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(String(text ?? ""));
        return true;
      }

      return false;
    },
    readDebugLog() {
      return "";
    }
  };
}

export const browserFallbackApi = createBrowserFallbackApi();

export function normalizePaths(paths) {
  return Array.from(
    new Set(
      (paths ?? [])
        .map((item) => (typeof item === "string" ? item.trim() : ""))
        .filter(Boolean)
    )
  );
}

export function parseManualInput(input) {
  return normalizePaths((input ?? "").split(/\r?\n/));
}

export function formatResultForCopy(result) {
  if (!result) {
    return "";
  }

  const lines = [
    `status: ${result.status}`,
    `message: ${result.message ?? ""}`,
    `targets: ${(result.targets ?? []).join(" | ")}`
  ];

  for (const entry of result.results ?? []) {
    lines.push(
      `${entry.success ? "OK" : "FAILED"} | ${entry.displayName} | PID=${entry.processId} | ${entry.action} | ${entry.message}`
    );
  }

  return lines.join("\n");
}

export function getResultMetrics(result) {
  const okCount = result?.results?.filter((item) => item.success).length ?? 0;
  const failedCount = result?.results?.filter((item) => !item.success).length ?? 0;
  const skippedCount = result?.skippedEntries?.length ?? 0;

  return {
    okCount,
    failedCount,
    skippedCount,
    lockerCount: result?.lockers?.length ?? 0
  };
}

export function getResultPresentation(result) {
  if (!result) {
    return {
      tone: "idle",
      title: "等待执行",
      description: "输入路径或从文件入口进入后，点击“开始解除占用”，这里会显示检测到的占用者和处理结果。"
    };
  }

  const { failedCount, okCount, skippedCount } = getResultMetrics(result);

  switch (result.status) {
    case "no_lock":
      return {
        tone: "info",
        title: "未发现占用",
        description: "这批目标当前没有检测到可处理的占用进程，可以直接重试原来的文件操作。"
      };
    case "skipped_only":
      return {
        tone: "warn",
        title: "仅发现受保护占用",
        description: "检测到了占用者，但都被安全规则跳过了。请查看详细信息后决定是否需要进一步处理。"
      };
    case "cancelled":
      return {
        tone: "warn",
        title: "已取消处理",
        description: "本次解除占用没有执行任何终止动作，原有占用状态保持不变。"
      };
    case "partial_failure":
      return {
        tone: "warn",
        title: "部分解除成功",
        description: failedCount > 0
          ? "一部分占用已经解除，但仍有失败项，建议查看详细结果后重试。"
          : "本次处理未完全成功，建议查看详细结果后重试。"
      };
    case "error":
      return {
        tone: "error",
        title: "执行失败",
        description: "本次解除占用没有完成，请先查看错误信息，再决定是否重试。"
      };
    case "ok":
    default:
      return {
        tone: okCount > 0 ? "ok" : skippedCount > 0 ? "warn" : "info",
        title: okCount > 0 ? "已解除占用" : "处理完成",
        description: okCount > 0
          ? "目标已恢复到未被占用状态，现在可以继续重命名、移动或删除。"
          : "处理流程已经结束，请结合详细结果确认当前目标状态。"
      };
  }
}

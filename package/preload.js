const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { clipboard, contextBridge, shell } = require("electron");

const logPath = path.join(os.tmpdir(), "UnlockOccupancy-uTools.log");
const enterEventName = "unlock-occupancy-enter";
const scriptPath = path.join(__dirname, "scripts", "Invoke-Unlock.ps1");
const state = {
  enterSequence: 0,
  lastAction: null
};

function getRuntimeMode() {
  const hasUtools = Boolean(getUtoolsApi());
  if (hasUtools) {
    return "utools";
  }

  if (typeof window !== "undefined" && window.location?.protocol?.startsWith("http")) {
    return "browser-dev";
  }

  return "browser-static";
}

function getRuntimeInfo() {
  return {
    bridgeReady: true,
    mode: getRuntimeMode(),
    platform: process.platform,
    scriptPath,
    scriptExists: fs.existsSync(scriptPath)
  };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isProcessAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error?.code !== "ESRCH";
  }
}

function parseLsofOutput(output) {
  const lockers = new Map();
  let currentPid = "";

  for (const line of output.split(/\r?\n/)) {
    if (!line) {
      continue;
    }

    const marker = line[0];
    const value = line.slice(1);

    if (marker === "p") {
      currentPid = value;
      if (!lockers.has(currentPid)) {
        lockers.set(currentPid, {
          processId: Number(value),
          processName: "",
          displayName: value,
          serviceShortName: "",
          applicationType: "PosixProcess",
          restartable: false,
          sessionId: 0,
          hasExited: false
        });
      }
      continue;
    }

    if (marker === "c" && currentPid && lockers.has(currentPid)) {
      const entry = lockers.get(currentPid);
      entry.processName = value;
      entry.displayName = value || entry.displayName;
    }
  }

  return Array.from(lockers.values()).filter((entry) => Number.isFinite(entry.processId));
}

async function runProcess(fileName, args, options = {}) {
  return await new Promise((resolve, reject) => {
    const child = spawn(fileName, args, {
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
      ...options
    });

    let stdout = "";
    let stderr = "";

    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString("utf8");
    });

    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString("utf8");
    });

    child.on("error", reject);
    child.on("close", (code) => {
      resolve({
        code: code ?? 1,
        stdout,
        stderr
      });
    });
  });
}

function log(message, error) {
  const lines = [`[${new Date().toISOString()}] ${message}`];
  if (error) {
    lines.push(String(error.stack || error));
  }

  fs.appendFileSync(logPath, `${lines.join("\n")}\n`, "utf8");
}

function getPwshPath() {
  const candidate = "C:\\Program Files\\PowerShell\\7\\pwsh.exe";
  return fs.existsSync(candidate) ? candidate : "pwsh.exe";
}

function getUtoolsApi() {
  if (typeof utools !== "undefined") {
    return utools;
  }

  if (typeof window !== "undefined" && window.utools) {
    return window.utools;
  }

  if (global.utools) {
    return global.utools;
  }

  return null;
}

function normalizeAction(action, activationId = "") {
  const payload = Array.isArray(action?.payload) ? action.payload : [];
  const paths = payload
    .map((item) => {
      if (typeof item === "string") {
        return item.trim();
      }

      if (typeof item?.path === "string") {
        return item.path.trim();
      }

      return "";
    })
    .filter(Boolean);

  return {
    activationId,
    code: action?.code ?? "",
    type: action?.type ?? "",
    paths: Array.from(new Set(paths))
  };
}

function dispatchEnter(action) {
  const activationId = `${Date.now()}-${++state.enterSequence}`;
  state.lastAction = normalizeAction(action, activationId);
  log(`onPluginEnter: code=${state.lastAction.code}; paths=${state.lastAction.paths.join(" | ")}`);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(enterEventName, { detail: state.lastAction }));
  }
}

async function run(paths) {
  const finalPaths = Array.from(new Set((paths ?? []).map((item) => String(item).trim()).filter(Boolean)));
  if (finalPaths.length === 0) {
    return {
      exitCode: 1,
      status: "error",
      message: "No target path was provided.",
      targets: [],
      summary: {
        selectedItems: 0,
        lockers: 0,
        results: 0,
        skipped: 0
      },
      lockers: [],
      results: [],
      skippedEntries: [],
      runtime: getRuntimeInfo()
    };
  }

  if (process.platform === "win32") {
    return await runWindows(finalPaths);
  }

  return await runPosix(finalPaths);
}

async function runWindows(finalPaths) {
  if (!fs.existsSync(scriptPath)) {
    throw new Error(`Script not found: ${scriptPath}`);
  }

  const pathListFile = path.join(os.tmpdir(), `unlock-occupancy-utools-${Date.now()}-${Math.random().toString(16).slice(2)}.json`);
  const resultFile = path.join(os.tmpdir(), `unlock-occupancy-utools-result-${Date.now()}-${Math.random().toString(16).slice(2)}.json`);
  fs.writeFileSync(pathListFile, JSON.stringify(finalPaths), "utf8");

  const args = [
    "-NoProfile",
    "-Sta",
    "-ExecutionPolicy",
    "Bypass",
    "-File",
    scriptPath,
    "-PathListFile",
    pathListFile,
    "-JsonOutputFile",
    resultFile,
    "-NoPrompt",
    "-Json"
  ];

  log(`run(win32): ${getPwshPath()} ${args.join(" ")}`);

  const result = await runProcess(getPwshPath(), args);
  try {
    fs.rmSync(pathListFile, { force: true });
  } catch {}

  let fileJson = "";
  try {
    if (fs.existsSync(resultFile)) {
      fileJson = fs.readFileSync(resultFile, "utf8").trim();
      fs.rmSync(resultFile, { force: true });
    }
  } catch (error) {
    log("read result file failed", error);
  }

  const trimmed = fileJson || result.stdout.trim();
  log(`run(win32) finished: exit=${result.code}; result=${trimmed}; stderr=${result.stderr.trim()}`);

  if (trimmed) {
    try {
      const parsed = JSON.parse(trimmed);
      parsed.stderr = result.stderr.trim();
      parsed.runtime = getRuntimeInfo();
      parsed.summary = parsed.summary ?? {
        selectedItems: parsed.targets?.length ?? finalPaths.length,
        lockers: parsed.lockers?.length ?? 0,
        results: parsed.results?.length ?? 0,
        skipped: parsed.skippedEntries?.length ?? 0
      };
      return parsed;
    } catch (error) {
      log("stdout JSON parse failed", error);
    }
  }

  return {
    exitCode: result.code ?? 1,
    status: result.code === 0 ? "ok" : "error",
    message: result.stderr.trim() || trimmed || "解除占用执行失败。",
    targets: finalPaths,
    lockers: [],
    results: [],
    skippedEntries: [],
    summary: {
      selectedItems: finalPaths.length,
      lockers: 0,
      results: 0,
      skipped: 0
    },
    runtime: getRuntimeInfo()
  };
}

async function collectPosixLockersForTarget(targetPath) {
  const args = fs.existsSync(targetPath) && fs.statSync(targetPath).isDirectory()
    ? ["+D", targetPath, "-Fpc"]
    : ["-Fpc", "--", targetPath];

  const result = await runProcess("lsof", args);
  if (result.code !== 0 && result.code !== 1) {
    throw new Error(result.stderr.trim() || `lsof failed with exit code ${result.code}`);
  }

  return parseLsofOutput(result.stdout);
}

async function terminatePosixLockers(lockers) {
  const results = [];
  const skippedEntries = [];

  for (const locker of lockers) {
    if (!locker.processId || locker.processId <= 1 || locker.processId === process.pid) {
      skippedEntries.push(locker);
      continue;
    }

    try {
      process.kill(locker.processId, "SIGTERM");
      await sleep(600);

      if (isProcessAlive(locker.processId)) {
        process.kill(locker.processId, "SIGKILL");
        await sleep(300);
      }

      const success = !isProcessAlive(locker.processId);
      results.push({
        Entry: locker,
        Action: success ? "KillProcess" : "KillProcess",
        Success: success,
        Message: success ? "已结束进程。" : "进程仍在运行。"
      });
    } catch (error) {
      results.push({
        Entry: locker,
        Action: "Error",
        Success: false,
        Message: error instanceof Error ? error.message : String(error)
      });
    }
  }

  return { results, skippedEntries };
}

async function runPosix(finalPaths) {
  try {
    const probe = await runProcess("lsof", ["-v"]);
    log(`run(posix) lsof probe exit=${probe.code}`);
  } catch (error) {
    return {
      exitCode: 1,
      status: "error",
      message: "当前系统缺少 lsof，无法检测占用进程。",
      targets: finalPaths,
      lockers: [],
      results: [],
      skippedEntries: [],
      summary: {
        selectedItems: finalPaths.length,
        lockers: 0,
        results: 0,
        skipped: 0
      },
      runtime: getRuntimeInfo()
    };
  }

  const lockerMap = new Map();

  for (const targetPath of finalPaths) {
    const lockers = await collectPosixLockersForTarget(targetPath);
    for (const locker of lockers) {
      lockerMap.set(`${locker.processId}:${locker.processName}`, locker);
    }
  }

  const allLockers = Array.from(lockerMap.values());
  if (allLockers.length === 0) {
    return {
      exitCode: 0,
      status: "no_lock",
      message: "未发现占用进程。",
      targets: finalPaths,
      summary: {
        selectedItems: finalPaths.length,
        lockers: 0,
        results: 0,
        skipped: 0
      },
      lockers: [],
      results: [],
      skippedEntries: [],
      runtime: getRuntimeInfo()
    };
  }

  const { results, skippedEntries } = await terminatePosixLockers(allLockers);
  const failedCount = results.filter((item) => !item.Success).length;

  return {
    exitCode: failedCount > 0 ? 4 : 0,
    status: failedCount > 0 ? "partial_failure" : "ok",
    message: failedCount > 0 ? "部分进程解除占用失败。" : "处理完成。",
    targets: finalPaths,
    summary: {
      selectedItems: finalPaths.length,
      lockers: allLockers.length,
      results: results.length,
      skipped: skippedEntries.length
    },
    lockers: allLockers,
    results: results.map((item) => ({
      processId: item.Entry.processId,
      displayName: item.Entry.displayName,
      action: item.Action,
      success: item.Success,
      message: item.Message
    })),
    skippedEntries,
    runtime: getRuntimeInfo()
  };
}

const api = {
  eventName: enterEventName,
  getRuntimeInfo,
  getInitialAction() {
    return state.lastAction;
  },
  run,
  showItemInFolder(targetPath) {
    if (!targetPath) {
      return false;
    }

    try {
      if (fs.existsSync(targetPath) && fs.statSync(targetPath).isDirectory()) {
        return shell.openPath(targetPath).then((message) => message === "");
      }

      shell.showItemInFolder(targetPath);
      return true;
    } catch (error) {
      log("showItemInFolder failed", error);
      return false;
    }
  },
  copyText(text) {
    clipboard.writeText(String(text ?? ""));
    return true;
  }
};

try {
  contextBridge.exposeInMainWorld("unlockOccupancy", api);
} catch {
  window.unlockOccupancy = api;
}

const utoolsApi = getUtoolsApi();
if (utoolsApi?.onPluginEnter) {
  utoolsApi.onPluginEnter((action) => {
    dispatchEnter(action);
  });
}

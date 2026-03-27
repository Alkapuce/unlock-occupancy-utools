import { useEffect, useMemo, useRef, useState } from "react";
import HeroSection from "./components/HeroSection.jsx";
import ResultPanel from "./components/ResultPanel.jsx";
import RuntimeWarningPanel from "./components/RuntimeWarningPanel.jsx";
import SummarySection from "./components/SummarySection.jsx";
import TargetPanel from "./components/TargetPanel.jsx";
import {
  browserFallbackApi,
  ENTER_EVENT_NAME,
  FILE_ENTRY_CODE,
  formatResultForCopy,
  getResultMetrics,
  normalizePaths,
  parseManualInput
} from "./lib/runtime.js";

export default function App() {
  const api = window.unlockOccupancy ?? browserFallbackApi;
  const [runtime] = useState(() => api.getRuntimeInfo?.() ?? browserFallbackApi.getRuntimeInfo());
  const [enterAction, setEnterAction] = useState(() => api.getInitialAction?.() ?? null);
  const [manualInput, setManualInput] = useState("");
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");
  const autoRunRef = useRef("");

  useEffect(() => {
    const handleEnter = (event) => {
      setEnterAction(event.detail ?? null);
      setResult(null);
      setCopied("");
      setError("");
    };

    window.addEventListener(ENTER_EVENT_NAME, handleEnter);
    return () => window.removeEventListener(ENTER_EVENT_NAME, handleEnter);
  }, []);

  const currentPaths = useMemo(() => {
    const actionPaths = normalizePaths(enterAction?.paths);
    if (actionPaths.length > 0) {
      return actionPaths;
    }

    return parseManualInput(manualInput);
  }, [enterAction, manualInput]);

  const hasActionPaths = normalizePaths(enterAction?.paths).length > 0;
  const bridgeReady = Boolean(runtime?.bridgeReady && api?.run);
  const currentSource = hasActionPaths ? "文件/文件夹入口" : "关键词入口";

  useEffect(() => {
    if (!enterAction || enterAction.code !== FILE_ENTRY_CODE || !bridgeReady) {
      return;
    }

    const paths = normalizePaths(enterAction.paths);
    if (paths.length === 0) {
      return;
    }

    const signature = enterAction.activationId ?? `${enterAction.code}:${paths.join("|")}`;
    if (autoRunRef.current === signature) {
      return;
    }

    autoRunRef.current = signature;
    void runUnlock(paths);
  }, [bridgeReady, enterAction]);

  async function runUnlock(paths) {
    const finalPaths = normalizePaths(paths);
    if (finalPaths.length === 0) {
      setResult(null);
      setError("请至少提供一个文件或文件夹路径。");
      return;
    }

    setRunning(true);
    setError("");
    setCopied("");

    try {
      const nextResult = await api.run(finalPaths);
      setResult(nextResult);
      if (!nextResult || nextResult.exitCode !== 0) {
        setError(nextResult?.message || "解除占用失败。");
      }
    } catch (cause) {
      setResult(null);
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setRunning(false);
    }
  }

  async function handleCopy() {
    const text = formatResultForCopy(result);
    if (!text) {
      return;
    }

    const copiedOk = await api.copyText(text);
    setCopied(copiedOk ? "结果已复制。" : "当前环境不支持复制。");
    setTimeout(() => setCopied(""), 2000);
  }

  async function handleOpenFolder(targetPath) {
    const opened = await api.showItemInFolder(targetPath);
    if (opened === false) {
      setError("当前环境无法打开目标位置。");
    }
  }

  function handleClearTargets() {
    setEnterAction(null);
    setManualInput("");
    setResult(null);
    setError("");
    setCopied("");
    autoRunRef.current = "";
  }

  const { okCount, failedCount, skippedCount } = getResultMetrics(result);
  const hasResults = Boolean(result) || okCount > 0 || failedCount > 0 || skippedCount > 0;

  return (
    <main className="page">
      <HeroSection
        bridgeReady={bridgeReady}
        currentPaths={currentPaths}
        currentSource={currentSource}
        runtime={runtime}
        running={running}
        onRun={() => void runUnlock(currentPaths)}
        onClear={handleClearTargets}
        canClear={Boolean(manualInput || hasActionPaths || hasResults)}
      />

      {!bridgeReady ? <RuntimeWarningPanel runtime={runtime} /> : null}

      <TargetPanel
        currentPaths={currentPaths}
        enterAction={enterAction}
        hasActionPaths={hasActionPaths}
        manualInput={manualInput}
        onManualInputChange={setManualInput}
        onOpenFolder={(path) => void handleOpenFolder(path)}
      />

      <SummarySection currentPaths={currentPaths} result={result} />

      <ResultPanel copied={copied} error={error} result={result} onCopy={() => void handleCopy()} />
    </main>
  );
}

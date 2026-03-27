import RuntimeBadge from "./RuntimeBadge.jsx";

export default function HeroSection({
  bridgeReady,
  currentPaths,
  currentSource,
  runtime,
  running,
  onRun,
  onClear,
  canClear
}) {
  return (
    <section className="hero">
      <div className="hero-copy">
        <div className="eyebrow">uTools Plugin</div>
        <h1>解除占用</h1>
        <p>结束占用目标的进程或服务，让文件与文件夹恢复到未被占用状态，随后可继续重命名、移动或删除。</p>
        <div className="runtime-grid">
          <RuntimeBadge label="桥接" value={bridgeReady ? "已连接" : "未连接"} tone={bridgeReady ? "ok" : "warn"} />
          <RuntimeBadge label="入口" value={currentSource} />
          <RuntimeBadge label="模式" value={runtime?.mode ?? "unknown"} />
          <RuntimeBadge label="平台" value={runtime?.platform ?? "unknown"} />
        </div>
      </div>
      <div className="hero-actions">
        <button className="primary" disabled={running || currentPaths.length === 0 || !bridgeReady} onClick={onRun}>
          {running ? "处理中..." : "开始解除占用"}
        </button>
        <button className="ghost" disabled={running || !canClear} onClick={onClear}>
          清空
        </button>
      </div>
    </section>
  );
}

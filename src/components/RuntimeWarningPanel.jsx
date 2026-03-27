export default function RuntimeWarningPanel({ runtime }) {
  return (
    <section className="panel">
      <div className="panel-header">
        <h2>运行环境异常</h2>
      </div>
      <div className="alert error">
        当前页面没有接入 uTools 的 preload 桥接，所以不能执行解除占用。请确认你是在 uTools 插件环境中打开本页。
      </div>
      <div className="diagnostics">
        <div>mode: {runtime?.mode ?? "unknown"}</div>
        <div>platform: {runtime?.platform ?? "unknown"}</div>
        <div>scriptPath: {runtime?.scriptPath || "[missing]"}</div>
        <div>scriptExists: {String(runtime?.scriptExists ?? false)}</div>
      </div>
    </section>
  );
}

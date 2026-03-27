import EmptyState from "./EmptyState.jsx";

export default function TargetPanel({
  currentPaths,
  enterAction,
  hasActionPaths,
  manualInput,
  onManualInputChange,
  onOpenFolder
}) {
  return (
    <section className="panel">
      <div className="panel-header">
        <h2>目标</h2>
        <span className="muted">{currentPaths.length > 0 ? `已识别 ${currentPaths.length} 个目标` : "等待输入或选择文件"}</span>
      </div>

      {hasActionPaths ? (
        <ul className="path-list">
          {(enterAction?.paths ?? []).map((item) => (
            <li key={item}>
              <code>{item}</code>
              <button className="ghost" onClick={() => onOpenFolder(item)}>
                打开位置
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <>
          <textarea
            className="path-input"
            placeholder={"每行一个完整路径。\n支持文件和文件夹。"}
            value={manualInput}
            onChange={(event) => onManualInputChange(event.target.value)}
          />
          {currentPaths.length === 0 ? (
            <EmptyState
              title="还没有目标"
              description="如果你是从关键词入口打开插件，请在上方粘贴一个或多个路径；如果你是从文件入口进入，uTools 会自动把选中的文件或文件夹传进来。"
            />
          ) : null}
        </>
      )}
    </section>
  );
}

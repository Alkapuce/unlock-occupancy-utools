import EmptyState from "./EmptyState.jsx";
import ResultList from "./ResultList.jsx";
import { getResultMetrics, getResultPresentation } from "../lib/runtime.js";

export default function ResultPanel({ copied, error, result, onCopy }) {
  const { okCount, failedCount, skippedCount, lockerCount } = getResultMetrics(result);
  const status = getResultPresentation(result);

  return (
    <section className="panel">
      <div className="panel-header">
        <h2>结果</h2>
        <div className="action-row">
          <button className="ghost" disabled={!result} onClick={onCopy}>
            复制结果
          </button>
          {copied ? <span className="success-text">{copied}</span> : null}
        </div>
      </div>

      {error ? <div className="alert error">{error}</div> : null}
      {result?.message ? <div className="alert info">{result.message}</div> : null}

      {!result ? (
        <EmptyState
          title={status.title}
          description={status.description}
        />
      ) : null}

      {result ? (
        <section className={`status-card status-card-${status.tone}`}>
          <div className="status-pill">{status.title}</div>
          <h3>{status.description}</h3>
          <div className="status-meta">
            <span>成功 {okCount}</span>
            <span>失败 {failedCount}</span>
            <span>跳过 {skippedCount}</span>
            <span>占用者 {lockerCount}</span>
          </div>
        </section>
      ) : null}

      {result ? (
        <details className="details-card">
          <summary>查看详细进程信息</summary>

          <ResultList
            title="检测到的占用进程"
            items={result?.lockers ?? []}
            renderKey={(item) => `${item.processId}-${item.displayName}`}
            renderItem={(item) => (
              <>
                <strong>{item.displayName}</strong>
                <span>PID={item.processId}</span>
                {item.processName ? <span>{item.processName}</span> : null}
                {item.serviceShortName ? <span>Service={item.serviceShortName}</span> : null}
                {item.applicationType ? <span>{item.applicationType}</span> : null}
              </>
            )}
          />

          <ResultList
            title="处理结果"
            items={result?.results ?? []}
            renderKey={(item) => `${item.processId}-${item.action}-${item.message}`}
            renderItem={(item) => (
              <>
                <strong className={item.success ? "text-ok" : "text-error"}>{item.success ? "成功" : "失败"}</strong>
                <span>{item.displayName}</span>
                <span>PID={item.processId}</span>
                <span>{item.action}</span>
                <span>{item.message}</span>
              </>
            )}
          />
        </details>
      ) : null}
    </section>
  );
}

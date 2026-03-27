import SummaryCard from "./SummaryCard.jsx";
import { getResultMetrics } from "../lib/runtime.js";

export default function SummarySection({ currentPaths, result }) {
  const { okCount, failedCount, skippedCount, lockerCount } = getResultMetrics(result);

  return (
    <section className="summary-grid">
      <SummaryCard label="目标数" value={currentPaths.length} />
      <SummaryCard label="占用者" value={lockerCount} />
      <SummaryCard label="成功处理" value={okCount} />
      <SummaryCard label="失败/跳过" value={failedCount + skippedCount} />
    </section>
  );
}

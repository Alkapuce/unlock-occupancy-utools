import test from "node:test";
import assert from "node:assert/strict";

import {
  formatResultForCopy,
  getResultMetrics,
  getResultPresentation,
  normalizePaths,
  parseManualInput
} from "../src/lib/runtime.js";

test("normalizePaths trims, filters, and deduplicates entries", () => {
  assert.deepEqual(normalizePaths([" C:\\Temp\\a.txt ", "", "C:\\Temp\\a.txt", null]), ["C:\\Temp\\a.txt"]);
});

test("parseManualInput splits multiple lines into distinct paths", () => {
  assert.deepEqual(
    parseManualInput("C:\\Temp\\a.txt\r\nC:\\Temp\\b.txt\nC:\\Temp\\a.txt"),
    ["C:\\Temp\\a.txt", "C:\\Temp\\b.txt"]
  );
});

test("formatResultForCopy serializes result items for clipboard output", () => {
  const text = formatResultForCopy({
    status: "ok",
    message: "done",
    targets: ["C:\\Temp\\a.txt"],
    results: [
      {
        success: true,
        displayName: "notepad.exe",
        processId: 1234,
        action: "Stop-Process",
        message: "已结束进程。"
      }
    ]
  });

  assert.match(text, /status: ok/);
  assert.match(text, /targets: C:\\Temp\\a.txt/);
  assert.match(text, /OK \| notepad\.exe \| PID=1234 \| Stop-Process \| 已结束进程。/);
});

test("getResultMetrics counts success, failure, skipped, and lockers", () => {
  assert.deepEqual(
    getResultMetrics({
      lockers: [{}, {}],
      results: [{ success: true }, { success: false }],
      skippedEntries: [{}]
    }),
    {
      okCount: 1,
      failedCount: 1,
      skippedCount: 1,
      lockerCount: 2
    }
  );
});

test("getResultPresentation distinguishes no-lock from successful unlock", () => {
  assert.deepEqual(getResultPresentation(null).title, "等待执行");
  assert.deepEqual(getResultPresentation({ status: "no_lock", results: [] }).title, "未发现占用");
  assert.deepEqual(
    getResultPresentation({
      status: "ok",
      results: [{ success: true }]
    }).title,
    "已解除占用"
  );
  assert.deepEqual(
    getResultPresentation({
      status: "partial_failure",
      results: [{ success: true }, { success: false }]
    }).title,
    "部分解除成功"
  );
});

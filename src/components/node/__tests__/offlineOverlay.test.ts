import { describe, expect, it } from "vitest";
import { resolveOfflineSince } from "../OfflineOverlay";

// Doraemon 定制：离线时间兜底链，从未上线节点也要有时间。
describe("resolveOfflineSince", () => {
  it("实时 updatedAt 优先，北京时间带秒", () => {
    expect(resolveOfflineSince(Date.parse("2026-12-22T05:27:56Z"), "2026-01-01T00:00:00Z")).toBe(
      "2026-12-22 13:27:56",
    );
  });

  it("从未上线（实时 0）用 meta updated_at 兜底", () => {
    expect(resolveOfflineSince(0, "2026-12-22T07:30:19Z", "2026-12-01T00:00:00Z")).toBe(
      "2026-12-22 15:30:19",
    );
  });

  it("updated_at 也没有时用 created_at，秒级时间戳也认", () => {
    expect(resolveOfflineSince(0, "", "2026-12-22T00:00:00Z")).toBe("2026-12-22 08:00:00");
    expect(resolveOfflineSince(0, 1766400000)).not.toBeNull();
  });

  it("全都没有返回 null", () => {
    expect(resolveOfflineSince(0, "", "")).toBeNull();
    expect(resolveOfflineSince(0, "bad", null)).toBeNull();
  });
});

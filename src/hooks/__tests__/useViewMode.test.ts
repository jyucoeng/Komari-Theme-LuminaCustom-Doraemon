import { describe, expect, it } from "vitest";
import {
  getNextViewMode,
  MOBILE_VIEW_MODE_QUERY,
  normalizeViewModeForDevice,
} from "@/hooks/useViewMode";

describe("view mode device contracts", () => {
  it("switches to the mobile cycle at the inclusive 720px media boundary", () => {
    expect(MOBILE_VIEW_MODE_QUERY).toBe("(max-width: 720px)");
    expect(normalizeViewModeForDevice("list", "mobile")).toBe("list");
    expect(normalizeViewModeForDevice("list", "desktop")).toBe("list");
  });

  it("cycles every desktop view in order", () => {
    expect(getNextViewMode("large", "desktop")).toBe("compact");
    expect(getNextViewMode("compact", "desktop")).toBe("mini");
    expect(getNextViewMode("mini", "desktop")).toBe("list");
    expect(getNextViewMode("list", "desktop")).toBe("large");
  });

  it("cycles all four mobile views including list", () => {
    // Doraemon 定制：手机大/小/mini/列表四档都能切。
    expect(getNextViewMode("large", "mobile")).toBe("compact");
    expect(getNextViewMode("compact", "mobile")).toBe("mini");
    expect(getNextViewMode("mini", "mobile")).toBe("list");
    expect(getNextViewMode("list", "mobile")).toBe("large");
  });
});

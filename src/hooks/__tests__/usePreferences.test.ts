import { describe, expect, it } from "vitest";
import { APPEARANCE_CYCLE, getNextAppearance } from "@/hooks/usePreferences";

describe("appearance cycle", () => {
  it("cycles system -> light -> dark -> system", () => {
    // Doraemon 定制：跟随系统时点一下必须切到浅色（原顺序会跳深色，像不好用）。
    expect(APPEARANCE_CYCLE).toEqual(["system", "light", "dark"]);
    expect(getNextAppearance("system")).toBe("light");
    expect(getNextAppearance("light")).toBe("dark");
    expect(getNextAppearance("dark")).toBe("system");
  });
});

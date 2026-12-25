import { describe, expect, it } from "vitest";
import { NODE_FIELD_ICONS, OVERVIEW_CARD_ICONS } from "@/components/node/metricIcons";
import { NODE_FIELD_DEFINITIONS } from "@/utils/nodeFields";
import { CircleDollarSign, Wallet } from "@/components/ui/icons";

describe("metric icons", () => {
  it("gives every optional indicator its own corresponding icon", () => {
    // Doraemon 定制：65 个可选指标每个都有对应图标，无精确图标的用类别图标。
    expect(NODE_FIELD_DEFINITIONS).toHaveLength(65);
    for (const field of NODE_FIELD_DEFINITIONS) {
      expect(NODE_FIELD_ICONS[field.id], field.id).toBeTruthy();
    }
    expect(Object.keys(NODE_FIELD_ICONS)).toHaveLength(65);
  });

  it("gives each overview card its own icon", () => {
    // Doraemon 定制：九宫格不是都同一个图标，每卡各自对应。
    const icons = Object.values(OVERVIEW_CARD_ICONS);
    expect(icons).toHaveLength(20);
    expect(new Set(icons).size).toBe(20);
  });

  it("swaps free and paid node icons", () => {
    // Doraemon 定制：免费节点钱包图标、付费节点美元圆圈图标。
    expect(OVERVIEW_CARD_ICONS.freeNodes).toBe(Wallet);
    expect(OVERVIEW_CARD_ICONS.paidNodes).toBe(CircleDollarSign);
  });
});

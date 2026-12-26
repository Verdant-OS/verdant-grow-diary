/**
 * Pure rules behind the Quick Log one-tap target buttons.
 * They list targets. They never choose one.
 */
import { describe, expect, it } from "vitest";
import {
  buildQuickLogTargetButtonRow,
  quickLogTargetButtonScrollTop,
} from "@/lib/quickLogTargetButtonRules";
import type { QuickLogV2TargetOption } from "@/lib/quickLogV2Rules";

const tent = (id: string, label: string): QuickLogV2TargetOption => ({
  type: "tent",
  id,
  label,
  tentId: id,
  growId: "grow-1",
});
const plant = (id: string, label: string, tentId: string | null): QuickLogV2TargetOption => ({
  type: "plant",
  id,
  label,
  tentId,
  growId: "grow-1",
});

const OPTIONS = [
  tent("a", "Flower"),
  tent("b", "Veg"),
  plant("1", "SG-1", "a"),
  plant("9", "Clone", "b"),
  plant("2", "SG-2", "a"),
  plant("5", "Loose", null),
];

describe("buildQuickLogTargetButtonRow", () => {
  it("lists Whole tent first, then that tent's plants in list order", () => {
    const row = buildQuickLogTargetButtonRow({
      options: OPTIONS,
      selectedKey: "tent:a",
      openTentId: "a",
    });
    expect(row).toEqual({
      tentId: "a",
      heading: "In Flower",
      buttons: [
        { key: "tent:a", label: "Whole tent", selected: true },
        { key: "plant:1", label: "SG-1", selected: false },
        { key: "plant:2", label: "SG-2", selected: false },
      ],
    });
  });

  it("marks only the selected plant and follows it into another tent", () => {
    const row = buildQuickLogTargetButtonRow({
      options: OPTIONS,
      selectedKey: "plant:9",
      openTentId: "a",
    });
    expect(row?.heading).toBe("In Veg");
    expect(row?.buttons).toEqual([
      { key: "tent:b", label: "Whole tent", selected: false },
      { key: "plant:9", label: "Clone", selected: true },
    ]);
  });

  it("marks nothing when no target is chosen", () => {
    for (const selectedKey of [null, undefined, "", "   ", "plant:gone", "nonsense"]) {
      const row = buildQuickLogTargetButtonRow({ options: OPTIONS, selectedKey, openTentId: "a" });
      expect(row?.tentId).toBe("a");
      expect(row?.buttons.some((button) => button.selected)).toBe(false);
    }
  });

  it("keeps the open tent's row when the chosen plant has no tent", () => {
    const row = buildQuickLogTargetButtonRow({
      options: OPTIONS,
      selectedKey: "plant:5",
      openTentId: "a",
    });
    expect(row?.tentId).toBe("a");
    expect(row?.buttons.some((button) => button.selected)).toBe(false);
  });

  it("has no row without a tent, or when there is nothing to switch between", () => {
    expect(
      buildQuickLogTargetButtonRow({ options: OPTIONS, selectedKey: null, openTentId: null }),
    ).toBeNull();
    expect(
      buildQuickLogTargetButtonRow({
        options: [tent("a", "Flower"), plant("9", "Clone", "b")],
        selectedKey: "tent:a",
        openTentId: "a",
      }),
    ).toBeNull();
    expect(
      buildQuickLogTargetButtonRow({ options: null, selectedKey: "tent:a", openTentId: "a" }),
    ).toBeNull();
    expect(
      buildQuickLogTargetButtonRow({ options: [], selectedKey: "tent:a", openTentId: "a" }),
    ).toBeNull();
  });

  it("offers one plant beside Whole tent", () => {
    const row = buildQuickLogTargetButtonRow({
      options: [tent("a", "Flower"), plant("1", "SG-1", "a")],
      selectedKey: "plant:1",
      openTentId: "a",
    });
    expect(row?.buttons.map((button) => button.label)).toEqual(["Whole tent", "SG-1"]);
  });

  it("leaves Whole tent out when the tent itself cannot take a log", () => {
    const row = buildQuickLogTargetButtonRow({
      options: [plant("1", "SG-1", "a"), plant("2", "SG-2", "a")],
      selectedKey: "plant:2",
      openTentId: null,
    });
    expect(row).toEqual({
      tentId: "a",
      heading: "In this tent",
      buttons: [
        { key: "plant:1", label: "SG-1", selected: false },
        { key: "plant:2", label: "SG-2", selected: true },
      ],
    });
  });

  it("keeps long names whole, names a blank plant and skips broken rows", () => {
    const long = "Strawberry Guava x Blue Dream backcross number twelve, left corner";
    const row = buildQuickLogTargetButtonRow({
      options: [
        null,
        undefined,
        tent("a", "  "),
        plant("1", long, "a"),
        plant("2", "   ", "a"),
        plant("", "No id", "a"),
      ] as unknown as QuickLogV2TargetOption[],
      selectedKey: null,
      openTentId: " a ",
    });
    expect(row?.heading).toBe("In this tent");
    expect(row?.buttons.map((button) => button.label)).toEqual([
      "Whole tent",
      long,
      "Unnamed plant",
    ]);
  });

  it("lists every plant of a full tent and does not change its input", () => {
    const options = [
      tent("a", "Flower"),
      ...Array.from({ length: 40 }, (_, i) => plant(String(i + 1), `SG-${i + 1}`, "a")),
    ];
    const before = JSON.stringify(options);
    const input = { options, selectedKey: "plant:40", openTentId: "a" };
    const row = buildQuickLogTargetButtonRow(input);
    expect(row?.buttons).toHaveLength(41);
    expect(row?.buttons.filter((button) => button.selected).map((b) => b.key)).toEqual([
      "plant:40",
    ]);
    expect(buildQuickLogTargetButtonRow(input)).toEqual(row);
    expect(JSON.stringify(options)).toBe(before);
  });
});

describe("quickLogTargetButtonScrollTop", () => {
  it("stays put when the selected button is already in view", () => {
    expect(
      quickLogTargetButtonScrollTop({ scrollTop: 0, viewHeight: 176, itemTop: 52, itemHeight: 44 }),
    ).toBe(0);
  });

  it("scrolls down or up just enough to show it", () => {
    expect(
      quickLogTargetButtonScrollTop({
        scrollTop: 0,
        viewHeight: 176,
        itemTop: 400,
        itemHeight: 44,
      }),
    ).toBe(268);
    expect(
      quickLogTargetButtonScrollTop({
        scrollTop: 300,
        viewHeight: 176,
        itemTop: 52,
        itemHeight: 44,
      }),
    ).toBe(52);
  });

  it("does nothing without a real layout", () => {
    expect(
      quickLogTargetButtonScrollTop({ scrollTop: 10, viewHeight: 0, itemTop: 0, itemHeight: 0 }),
    ).toBe(10);
    expect(
      quickLogTargetButtonScrollTop({
        scrollTop: Number.NaN,
        viewHeight: 176,
        itemTop: 400,
        itemHeight: 44,
      }),
    ).toBe(0);
  });
});

import { describe, expect, it } from "vitest";
import { classifyPressureTrend, scorePressure } from "./pressure";

describe("pressure scoring", () => {
  it("scores steady high pressure well", () => {
    expect(scorePressure("steady_high")).toBe(80);
  });

  it("scores stable low poorly", () => {
    expect(scorePressure("stable_low")).toBe(25);
  });

  it("detects rapidly falling pressure", () => {
    expect(classifyPressureTrend(1000, 1010, 3)).toBe("rapidly_falling");
  });
});

import { describe, expect, it } from "vitest";
import {
  UNREVIEWED_BREEDER_SENTENCE,
  isUnreviewedBreederSentence,
} from "@/lib/cultivarDatabaseSeedPayloadRules";

describe("isUnreviewedBreederSentence", () => {
  it("matches only the retired Sour Diesel placeholder sentence", () => {
    expect(isUnreviewedBreederSentence(UNREVIEWED_BREEDER_SENTENCE)).toBe(true);
  });

  it("keeps a real breeder whose name starts with Unknown", () => {
    expect(isUnreviewedBreederSentence("Unknown Genetics")).toBe(false);
    expect(isUnreviewedBreederSentence("Unknown")).toBe(false);
    expect(isUnreviewedBreederSentence(`${UNREVIEWED_BREEDER_SENTENCE} extra`)).toBe(false);
  });
});

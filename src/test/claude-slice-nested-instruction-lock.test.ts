import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const guard = require("../../scripts/claude-slice-path-guard.cjs") as {
  lockedPath: (raw: unknown) => boolean;
};

describe("claude slice nested instruction lock", () => {
  it("locks nested AGENTS.md and CLAUDE.md paths", () => {
    for (const path of ["src/AGENTS.md", "docs/agents/AGENTS.md", "src/test/CLAUDE.md"]) {
      expect(guard.lockedPath(path), path).toBe(true);
    }
  });
});

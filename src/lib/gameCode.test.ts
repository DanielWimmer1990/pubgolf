import { describe, expect, it } from "vitest";
import { generateGameCode, normalizeGameCode } from "@/lib/gameCode";

describe("generateGameCode", () => {
  it("generates a 6-character code", () => {
    expect(generateGameCode()).toHaveLength(6);
  });

  it("never uses ambiguous characters (0/O/1/I)", () => {
    for (let i = 0; i < 200; i++) {
      const code = generateGameCode();
      expect(code).not.toMatch(/[01OI]/);
    }
  });

  it("only uses uppercase letters and digits", () => {
    expect(generateGameCode()).toMatch(/^[A-Z0-9]+$/);
  });
});

describe("normalizeGameCode", () => {
  it("trims whitespace and uppercases", () => {
    expect(normalizeGameCode("  abc123  ")).toBe("ABC123");
  });

  it("strips internal whitespace", () => {
    expect(normalizeGameCode("ab c 123")).toBe("ABC123");
  });

  it("leaves an already-normalized code unchanged", () => {
    expect(normalizeGameCode("ABC234")).toBe("ABC234");
  });
});

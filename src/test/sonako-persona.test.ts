import { describe, expect, it } from "vitest";
import { sonakoConversationFocus } from "../lib/sonako-persona";

describe("Sonako conversation focus", () => {
  it("prioritizes listening when someone shares loneliness or feelings", () => {
    expect(sonakoConversationFocus("Би ганцаардчихлаа")).toBe("emotional");
    expect(sonakoConversationFocus("Зорилгодоо хүрэхэд сэтгэлээр унав")).toBe("emotional");
  });

  it("uses real finance and goal context for money questions", () => {
    expect(sonakoConversationFocus("Энэ сарын зарлагаа хэрхэн бууруулах вэ?")).toBe("finance");
    expect(sonakoConversationFocus("Миний хадгаламжийн зорилго яаж байна?")).toBe("finance");
  });

  it("keeps ordinary conversation free of forced finance advice", () => {
    expect(sonakoConversationFocus("Өнөөдөр юу хийж тайвшрах вэ?")).toBe("general");
  });
});

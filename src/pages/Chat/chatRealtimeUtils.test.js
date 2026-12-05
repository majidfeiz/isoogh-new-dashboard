import {
  getLastPersistedMessageId,
  isPersistedMessageId,
  isReceiptAtOrAfterMessage,
} from "./chatRealtimeUtils.js";

describe("chat realtime message ids", () => {
  test("accepts only positive safe integer server ids", () => {
    expect(isPersistedMessageId(12)).toBe(true);
    expect(isPersistedMessageId("12")).toBe(false);
    expect(isPersistedMessageId("ai-temp-12")).toBe(false);
    expect(isPersistedMessageId(0)).toBe(false);
    expect(isPersistedMessageId(1.5)).toBe(false);
  });

  test("ignores optimistic messages when selecting the last readable id", () => {
    expect(getLastPersistedMessageId([
      { id: 41 },
      { id: "ai-temp-1", pending: true },
    ])).toBe(41);
    expect(getLastPersistedMessageId([{ id: "ai-temp-1" }])).toBeNull();
  });

  test("seen comparison rejects optimistic and string ids", () => {
    expect(isReceiptAtOrAfterMessage(42, 41)).toBe(true);
    expect(isReceiptAtOrAfterMessage(42, "41")).toBe(false);
    expect(isReceiptAtOrAfterMessage("42", 41)).toBe(false);
  });
});

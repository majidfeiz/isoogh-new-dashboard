export const isPersistedMessageId = (value) =>
  typeof value === "number" && Number.isSafeInteger(value) && value > 0;

export const getLastPersistedMessageId = (messages = []) => {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    if (isPersistedMessageId(messages[index]?.id)) return messages[index].id;
  }
  return null;
};

export const isReceiptAtOrAfterMessage = (receiptMessageId, messageId) =>
  isPersistedMessageId(receiptMessageId) &&
  isPersistedMessageId(messageId) &&
  receiptMessageId >= messageId;

import { automationPayload, globalAutomationPayload, invoiceReminderPayload, rialAndToman } from "./smsAdminUtils.js";

test("automation threshold remains rial and is normalized numerically", () => {
  expect(automationPayload("12", { lowBalanceEnabled: true, lowBalanceThreshold: "50000", lowBalanceTemplateId: "4", invoiceTemplateId: "5", cooldownHours: "24" })).toEqual({ schoolId: 12, lowBalanceEnabled: true, lowBalanceThreshold: 50000, lowBalanceTemplateId: 4, invoiceTemplateId: 5, cooldownHours: 24 });
});
test("invoice reminder payload keeps one school and numeric ids", () => {
  expect(invoiceReminderPayload("12", ["1001", 1002], "5")).toEqual({ schoolId: 12, invoiceIds: [1001, 1002], systemTemplateId: 5 });
});
test("global automation payload never sends a school id", () => {
  expect(globalAutomationPayload({ lowBalanceEnabled: true, lowBalanceThreshold: "50000", lowBalanceTemplateId: "4", invoiceTemplateId: "5", invoiceReminderEnabled: true, cooldownHours: "24" })).toEqual({ lowBalanceEnabled: true, lowBalanceThreshold: 50000, lowBalanceTemplateId: 4, invoiceTemplateId: 5, invoiceReminderEnabled: true, cooldownHours: 24 });
});
test("money display clearly includes rial and toman without recalculating source cost", () => {
  expect(rialAndToman(50000)).toContain("ریال"); expect(rialAndToman(50000)).toContain("تومان");
});

import { previewSystemTemplate, validateSystemTemplate } from "./systemTemplateUtils.js";

test("requires one allowed binding for every used token and caps bindings at three", () => {
  const base = { title: "موجودی", event: "low_balance", providerTemplate: "low", body: "{{token1}} {{token2}}", tokenBindings: ["manager_name"] };
  expect(validateSystemTemplate(base)).toMatch(/binding/);
  expect(validateSystemTemplate({ ...base, tokenBindings: ["manager_name", "wallet_balance"] })).toBeNull();
  expect(validateSystemTemplate({ ...base, tokenBindings: ["manager_name", "student_name"] })).toMatch(/مجاز/);
});

test("preview substitutes only sample binding values", () => {
  expect(previewSystemTemplate("مدیر {{token1}}", ["manager_name"])).toContain("مدیر مجموعه");
});

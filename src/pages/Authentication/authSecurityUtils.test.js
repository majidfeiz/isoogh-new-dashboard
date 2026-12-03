import { asciiDigits, authSecurityError, captchaAnswerValue, captchaPayload } from "./authSecurityUtils.js";

test("normalizes Persian and Arabic digits without evaluating captcha question", () => {
  expect(asciiDigits("۱۲٣۴۵")).toBe("12345");
  expect(captchaAnswerValue(" ۱۲٣-۴۵۶۷ ")).toBe("123456");
});

test("builds an in-memory captcha payload and normalizes security errors", () => {
  expect(captchaPayload({ captchaToken: "once" }, "۱۲")).toEqual({ captchaToken: "once", captchaAnswer: "12" });
  expect(authSecurityError({ response: { status: 429, data: { code: "AUTH_IP_BLOCKED", message: "blocked", retryAfter: 30 } } })).toEqual(expect.objectContaining({ code: "AUTH_IP_BLOCKED", retryAfter: 30 }));
});

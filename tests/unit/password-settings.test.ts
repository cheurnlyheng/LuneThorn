import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import {
  PasswordFlow,
  PasswordSettings,
} from "../../src/features/PasswordForms";

vi.mock("../../src/stores/sync", () => ({ verifyAccount: vi.fn() }));
vi.mock("../../src/lib/client", () => ({ hosted: false, api: vi.fn() }));

test("password settings offer recovery only when email delivery is configured", () => {
  const email = "listener@example.com";
  const settings = (recovery: boolean) =>
    renderToStaticMarkup(
      createElement(PasswordSettings, { email, recovery, open: vi.fn() }),
    );
  expect(settings(true)).toContain("Change password");
  expect(settings(true)).toContain("Forgot password?");
  expect(settings(false)).not.toContain("Forgot password?");
  const form = renderToStaticMarkup(
    createElement(PasswordFlow, {
      flow: { kind: "forgot", email },
      close: vi.fn(),
      beforeResetRedirect: vi.fn(),
    }),
  );
  expect(form).toContain('value="listener@example.com"');
  expect(form).toContain("Email me a code");
  expect(form).not.toContain("Current password");
});

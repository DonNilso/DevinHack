import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { JSDOM } from "jsdom";
import { act } from "react";

mock.module(require.resolve("next/navigation"), {
  namedExports: {
    usePathname: () => "/",
    useRouter: () => ({}),
  },
});
mock.module(require.resolve("../app/(workspace)/assistant/actions"), {
  namedExports: { askAssistant: async () => ({}) },
});

test("the assistant returns focus to its launcher on every close path", async (t) => {
  const { window } = new JSDOM("<div id='root'></div>", {
    url: "http://localhost",
  });
  Object.assign(globalThis, {
    window,
    document: window.document,
    sessionStorage: window.sessionStorage,
    IS_REACT_ACT_ENVIRONMENT: true,
  });
  const { createRoot } = await import("react-dom/client");
  const { AssistantWidget } = await import("../components/assistant-widget");
  const root = createRoot(document.getElementById("root")!);
  t.after(async () => {
    await act(() => root.unmount());
    window.close();
  });

  await act(() => root.render(<AssistantWidget />));
  const launcher = document.querySelector<HTMLButtonElement>(
    'button[aria-label="Chat with the assistant"]',
  )!;
  const activeElement = () => document.activeElement;
  assert.equal(activeElement(), document.body);

  for (const path of ["Escape", "panel button", "launcher toggle"]) {
    await t.test(path, async () => {
      await act(() => launcher.click());
      const dialog = document.querySelector<HTMLElement>('[role="dialog"]')!;
      const input = dialog.querySelector("textarea")!;
      assert.equal(activeElement(), input);

      await act(() => {
        if (path === "Escape") {
          input.dispatchEvent(
            new window.KeyboardEvent("keydown", {
              key: "Escape",
              bubbles: true,
            }),
          );
        } else {
          const button =
            path === "panel button"
              ? dialog.querySelector<HTMLButtonElement>(
                  'button[aria-label="Close chat"]',
                )!
              : launcher;
          if (path === "panel button") button.focus();
          button.click();
        }
      });

      assert.equal(document.querySelector('[role="dialog"]'), null);
      assert.ok(activeElement() === launcher, "launcher should have focus");
    });
  }
});

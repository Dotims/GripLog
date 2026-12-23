import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import { LivePhone } from "./LivePhone";

function isolated(value: boolean) {
  Object.defineProperty(window, "crossOriginIsolated", { value, configurable: true });
}

afterEach(() => {
  Reflect.deleteProperty(window, "crossOriginIsolated");
});

describe("LivePhone", () => {
  it("loads the app only after the visitor asks for it", async () => {
    isolated(true);
    render(<LivePhone path="/app/" />);

    expect(document.querySelector("iframe")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Run the app here" }));

    const frame = screen.getByTitle("GripLog phone app, running live");
    expect(frame).toHaveAttribute("src", "/app/");
    expect(frame).toHaveAttribute("allow", "cross-origin-isolated");
    expect(frame).toHaveFocus();
    expect(screen.queryByRole("button", { name: "Run the app here" })).toBeNull();
  });

  it("keeps the still image and names the browsers when the page is not isolated", () => {
    isolated(false);
    render(<LivePhone path="/app/" />);

    expect(
      screen.getByText(/needs Chrome, Edge or Firefox on a computer or Android/),
    ).toBeVisible();
    expect(screen.queryByRole("button")).toBeNull();
    expect(document.querySelector("iframe")).toBeNull();
  });
});

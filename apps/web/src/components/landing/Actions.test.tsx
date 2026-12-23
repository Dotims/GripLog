import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LandingActions } from "./Actions";

const assign = vi.fn();
const fetchMock = vi.fn<typeof fetch>();

function answers(status: number) {
  fetchMock.mockResolvedValue({ ok: status >= 200 && status < 300, status } as Response);
}

const demoButton = () => screen.queryByRole("button", { name: "Open the dashboard demo" });

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("location", { assign });
});
afterEach(() => vi.unstubAllGlobals());

describe("LandingActions", () => {
  it("links to the phone app with a plain link", () => {
    render(<LandingActions />);

    expect(screen.getByRole("link", { name: "Open the phone app" })).toHaveAttribute(
      "href",
      "/app/",
    );
  });

  it("starts the demo with an empty JSON body and loads the dashboard", async () => {
    answers(200);
    render(<LandingActions />);

    await userEvent.click(demoButton()!);

    expect(fetchMock).toHaveBeenCalledWith("/api/auth/sign-in/demo", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    expect(assign).toHaveBeenCalledWith("/");
    expect(demoButton()).toBeDisabled();
  });

  it("takes the demo action away when the server has no demo account", async () => {
    answers(404);
    render(<LandingActions />);

    await userEvent.click(demoButton()!);

    expect(await screen.findByRole("alert")).toHaveTextContent("This server has no demo account.");
    expect(demoButton()).toBeNull();
    expect(screen.getByRole("link", { name: "Create an account" })).toHaveFocus();
    expect(assign).not.toHaveBeenCalled();
  });

  it.each([415, 500])("keeps the demo action when the API answers %d", async (status) => {
    answers(status);
    render(<LandingActions />);

    await userEvent.click(demoButton()!);

    expect(await screen.findByRole("alert")).toHaveTextContent("The demo did not start.");
    expect(demoButton()).toBeEnabled();
    expect(assign).not.toHaveBeenCalled();
  });

  it("says so when the server does not answer", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    render(<LandingActions />);

    await userEvent.click(demoButton()!);

    expect(await screen.findByRole("alert")).toHaveTextContent("The server did not answer.");
    expect(demoButton()).toBeEnabled();
  });
});

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { SettingsState } from "@/lib/settings";

import { SettingsForm } from "./SettingsForm";

type Action = (state: SettingsState, formData: FormData) => Promise<SettingsState>;

function setup(
  initial: { handle: string | null; isPublic: boolean } = { handle: null, isPublic: false },
  result: SettingsState = { status: "saved", handle: "ola", isPublic: true },
) {
  const action = vi.fn<Action>(() => Promise.resolve(result));
  render(<SettingsForm initial={initial} action={action} />);
  return {
    action,
    user: userEvent.setup(),
    handle: screen.getByRole("textbox", { name: "Handle" }),
    isPublic: screen.getByRole("checkbox", { name: "Make my profile public" }),
    save: screen.getByRole("button", { name: "Save" }),
  };
}

describe("SettingsForm", () => {
  it("refuses to go public without a handle and does not call the server", async () => {
    const { action, user, handle, isPublic, save } = setup();

    await user.click(isPublic);
    await user.click(save);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Choose a handle before making the profile public.",
    );
    expect(handle).toHaveAttribute("aria-invalid", "true");
    expect(handle).toHaveAccessibleDescription(/Choose a handle/);
    expect(action).not.toHaveBeenCalled();
  });

  it.each([
    ["ab", "Use at least 3 characters."],
    ["a".repeat(25), "Use at most 24 characters."],
    ["ola nowak", "Use letters, digits, hyphens and underscores."],
    ["-ola", "Start and end with a letter or digit."],
  ])("rejects the handle %j before sending", async (value, message) => {
    const { action, user, handle, save } = setup();

    await user.type(handle, value);
    await user.click(save);

    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(action).not.toHaveBeenCalled();
    // A refused submit must leave what was typed in place.
    expect(handle).toHaveValue(value);
  });

  it("sends a valid form and confirms the save", async () => {
    const { action, user, handle, isPublic, save } = setup();

    await user.type(handle, "Ola");
    await user.click(isPublic);
    await user.click(save);

    expect(await screen.findByText("Saved.")).toBeInTheDocument();
    expect(action).toHaveBeenCalledTimes(1);
    const sent = action.mock.calls[0]![1];
    expect(sent.get("handle")).toBe("Ola");
    expect(sent.get("isPublic")).toBe("on");
    // The server stores it in lowercase and the form shows what was stored.
    expect(handle).toHaveValue("ola");
    expect(screen.getByRole("link", { name: "/u/ola" })).toHaveAttribute("href", "/u/ola");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("clears an earlier error once the form is valid", async () => {
    const { action, user, handle, save } = setup();

    await user.type(handle, "ab");
    await user.click(save);
    expect(await screen.findByRole("alert")).toBeInTheDocument();

    await user.type(handle, "c");
    await user.click(save);

    expect(await screen.findByText("Saved.")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(action).toHaveBeenCalledTimes(1);
  });

  it("shows what the server refused and keeps the typed handle", async () => {
    const { user, handle, save } = setup(
      { handle: null, isPublic: false },
      {
        status: "error",
        message: "That handle is taken.",
        field: "handle",
        values: { handle: "kuba", isPublic: false },
      },
    );

    await user.type(handle, "kuba");
    await user.click(save);

    expect(await screen.findByRole("alert")).toHaveTextContent("That handle is taken.");
    expect(handle).toHaveValue("kuba");
    expect(handle).toHaveAttribute("aria-invalid", "true");
    expect(screen.queryByText("Saved.")).toBeNull();
  });

  it("starts from the saved settings and links to the public page", () => {
    const { handle, isPublic } = setup({ handle: "marta", isPublic: true });

    expect(handle).toHaveValue("marta");
    expect(isPublic).toBeChecked();
    expect(screen.getByRole("link", { name: "/u/marta" })).toBeInTheDocument();
  });

  it("lets a private profile give its handle up", async () => {
    const { action, user, handle, save } = setup(
      { handle: "marta", isPublic: false },
      { status: "saved", handle: null, isPublic: false },
    );

    await user.clear(handle);
    await user.click(save);

    expect(await screen.findByText("Saved.")).toBeInTheDocument();
    expect(action.mock.calls[0]![1].get("handle")).toBe("");
    expect(screen.getByText(/Your profile is private/)).toBeInTheDocument();
  });
});

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/lib/auth";

import { LoginForm } from "./LoginForm";

vi.mock("@/lib/auth", () => ({
  authClient: { signIn: { email: vi.fn() }, signUp: { email: vi.fn() } },
}));

const signIn = vi.mocked(authClient.signIn.email);
const signUp = vi.mocked(authClient.signUp.email);
const assign = vi.fn();
const fetchMock = vi.fn<typeof fetch>();

function at(search: string) {
  vi.stubGlobal("location", { search, assign });
}

function answers(status: number) {
  fetchMock.mockResolvedValue({ ok: status >= 200 && status < 300, status } as Response);
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("fetch", fetchMock);
  at("");
});
afterEach(() => vi.unstubAllGlobals());

describe("LoginForm", () => {
  it("starts the demo with an empty JSON body and goes to the page that was asked for", async () => {
    at("?next=%2Fprogress%3Fexercise%3DBarbell_Squat");
    answers(200);
    render(<LoginForm />);

    await userEvent.click(screen.getByRole("button", { name: "Try the demo" }));

    expect(fetchMock).toHaveBeenCalledWith("/api/auth/sign-in/demo", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    expect(signIn).not.toHaveBeenCalled();
    expect(assign).toHaveBeenCalledWith("/progress?exercise=Barbell_Squat");
  });

  it("takes the demo button away when the server has no demo account", async () => {
    answers(404);
    render(<LoginForm />);

    await userEvent.click(screen.getByRole("button", { name: "Try the demo" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("This server has no demo account.");
    expect(screen.queryByRole("button", { name: "Try the demo" })).toBeNull();
    expect(screen.getByRole("button", { name: "Create an account" })).toHaveFocus();
    expect(assign).not.toHaveBeenCalled();
  });

  it.each([415, 500])("keeps the demo button when the API answers %d", async (status) => {
    answers(status);
    render(<LoginForm />);

    await userEvent.click(screen.getByRole("button", { name: "Try the demo" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("The demo did not start.");
    expect(screen.getByRole("button", { name: "Try the demo" })).toBeEnabled();
    expect(assign).not.toHaveBeenCalled();
  });

  it.each(["https://evil.example", "//evil.example", "/.//evil.example"])(
    "does not follow next=%s off the site",
    async (next) => {
      at(`?next=${encodeURIComponent(next)}`);
      answers(200);
      render(<LoginForm />);

      await userEvent.click(screen.getByRole("button", { name: "Try the demo" }));

      expect(assign).toHaveBeenCalledWith("/");
    },
  );

  it("shows why sign-in failed and keeps what was typed", async () => {
    signIn.mockResolvedValue({ error: { message: "Invalid email or password" } } as never);
    render(<LoginForm />);

    await userEvent.type(screen.getByLabelText("Email"), "ola@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "wrong-password");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password");
    expect(signIn).toHaveBeenCalledWith({ email: "ola@example.com", password: "wrong-password" });
    expect(assign).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Email")).toHaveValue("ola@example.com");
    expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled();
  });

  it("says so when the server does not answer", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    render(<LoginForm />);

    await userEvent.click(screen.getByRole("button", { name: "Try the demo" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("The server did not answer.");
    expect(screen.getByRole("button", { name: "Try the demo" })).toBeEnabled();
  });

  it("creates an account with the name asked for in sign-up mode", async () => {
    signUp.mockResolvedValue({ error: null } as never);
    render(<LoginForm />);

    await userEvent.click(screen.getByRole("button", { name: "Create an account" }));
    await userEvent.type(screen.getByLabelText("Name"), "Ola");
    await userEvent.type(screen.getByLabelText("Email"), "ola@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "correct-horse");
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(signUp).toHaveBeenCalledWith({
      email: "ola@example.com",
      password: "correct-horse",
      name: "Ola",
    });
    expect(assign).toHaveBeenCalledWith("/");
  });
});

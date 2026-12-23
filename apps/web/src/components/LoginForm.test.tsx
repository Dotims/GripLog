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
const DEMO = { email: "demo@example.com", password: "demo-password" };
const assign = vi.fn();

function at(search: string) {
  vi.stubGlobal("location", { search, assign });
}

beforeEach(() => {
  vi.clearAllMocks();
  at("");
});
afterEach(() => vi.unstubAllGlobals());

describe("LoginForm", () => {
  it("offers the demo only when one is configured", () => {
    const { unmount } = render(<LoginForm demo={null} />);
    expect(screen.queryByRole("button", { name: "Try the demo" })).toBeNull();
    unmount();

    render(<LoginForm demo={DEMO} />);
    expect(screen.getByRole("button", { name: "Try the demo" })).toBeInTheDocument();
  });

  it("signs in with the demo account and goes back to the page that was asked for", async () => {
    at("?next=%2Fprogress%3Fexercise%3DBarbell_Squat");
    signIn.mockResolvedValue({ error: null } as never);
    render(<LoginForm demo={DEMO} />);

    await userEvent.click(screen.getByRole("button", { name: "Try the demo" }));

    expect(signIn).toHaveBeenCalledWith(DEMO);
    expect(assign).toHaveBeenCalledWith("/progress?exercise=Barbell_Squat");
  });

  it("does not follow a next address that leaves the site", async () => {
    at("?next=https%3A%2F%2Fevil.example");
    signIn.mockResolvedValue({ error: null } as never);
    render(<LoginForm demo={DEMO} />);

    await userEvent.click(screen.getByRole("button", { name: "Try the demo" }));

    expect(assign).toHaveBeenCalledWith("/");
  });

  it("shows why sign-in failed and keeps what was typed", async () => {
    signIn.mockResolvedValue({ error: { message: "Invalid email or password" } } as never);
    render(<LoginForm demo={null} />);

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
    signIn.mockRejectedValue(new Error("fetch failed"));
    render(<LoginForm demo={DEMO} />);

    await userEvent.click(screen.getByRole("button", { name: "Try the demo" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("The server did not answer.");
  });

  it("creates an account with the name asked for in sign-up mode", async () => {
    signUp.mockResolvedValue({ error: null } as never);
    render(<LoginForm demo={null} />);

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

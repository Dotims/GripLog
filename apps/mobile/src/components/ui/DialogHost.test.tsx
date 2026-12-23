import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { confirm, notify, useDialogs } from "@/lib/dialog";

import { DialogHost } from "./DialogHost";

// The name starts with "mock" so the factory below may read it.
let mockFocused = true;
jest.mock("expo-router", () => ({ useIsFocused: () => mockFocused }));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

describe("DialogHost", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockFocused = true;
    useDialogs.setState({ queue: [], closing: false, holds: 0 });
  });
  afterEach(() => jest.useRealTimers());

  it("shows the question with a titled dialog and both buttons", async () => {
    await render(<DialogHost />);
    expect(screen.queryByTestId("dialog")).toBeNull();

    await act(async () =>
      confirm({
        title: "Discard workout?",
        message: "Everything logged in this session will be lost.",
        confirmLabel: "Discard",
        destructive: true,
        onConfirm: jest.fn(),
      }),
    );

    expect(screen.getByRole("header", { name: "Discard workout?" })).toBeTruthy();
    expect(screen.getByText("Everything logged in this session will be lost.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Discard" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeTruthy();
  });

  it("confirms from the button and cancels from the scrim", async () => {
    const onConfirm = jest.fn();
    await render(<DialogHost />);

    await act(async () => confirm({ title: "Delete routine?", confirmLabel: "Delete", onConfirm }));
    // The scrim is hidden from screen readers: the dialog beside it is modal.
    await fireEvent.press(screen.getByTestId("dialog-scrim", { includeHiddenElements: true }));
    await act(async () => jest.runAllTimers());
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.queryByTestId("dialog")).toBeNull();

    await act(async () => confirm({ title: "Delete routine?", confirmLabel: "Delete", onConfirm }));
    await fireEvent.press(screen.getByRole("button", { name: "Delete" }));
    await act(async () => jest.runAllTimers());
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("gives a notice a single button", async () => {
    await render(<DialogHost />);
    await act(async () => notify("Routine saved"));
    expect(screen.getByRole("button", { name: "OK" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
  });

  it("stays out of the way on a screen that is not on top, and while a sheet is up", async () => {
    mockFocused = false;
    const { rerender } = await render(<DialogHost />);
    await act(async () => notify("Routine saved"));
    expect(screen.queryByTestId("dialog")).toBeNull();

    mockFocused = true;
    await rerender(<DialogHost />);
    expect(screen.getByTestId("dialog")).toBeTruthy();

    await act(async () => useDialogs.setState({ holds: 1 }));
    expect(screen.queryByTestId("dialog")).toBeNull();
  });
});

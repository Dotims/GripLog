import { closeDialog, confirm, DIALOG_CLOSE_MS, holdDialogs, notify, useDialogs } from "./dialog";

const front = () => useDialogs.getState().queue[0];

describe("dialog", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    useDialogs.setState({ queue: [], closing: false, holds: 0 });
  });
  afterEach(() => jest.useRealTimers());

  it("asks with a way out and runs the action only after the dialog has left", () => {
    const onConfirm = jest.fn();
    confirm({ title: "Discard workout?", confirmLabel: "Discard", destructive: true, onConfirm });
    expect(front()).toMatchObject({
      title: "Discard workout?",
      confirmLabel: "Discard",
      cancelLabel: "Cancel",
      destructive: true,
    });

    closeDialog(true);
    expect(onConfirm).not.toHaveBeenCalled();
    jest.advanceTimersByTime(DIALOG_CLOSE_MS);
    expect(front()).toBeUndefined();
    expect(onConfirm).not.toHaveBeenCalled();
    jest.runAllTimers();
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("does nothing when cancelled", () => {
    const onConfirm = jest.fn();
    confirm({ title: "Delete routine?", onConfirm });
    closeDialog(false);
    jest.runAllTimers();
    expect(onConfirm).not.toHaveBeenCalled();
    expect(front()).toBeUndefined();
  });

  it("runs the action once when the button is pressed twice", () => {
    const onConfirm = jest.fn();
    confirm({ title: "Finish workout?", onConfirm });
    closeDialog(true);
    closeDialog(true);
    jest.runAllTimers();
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("shows a notice with one button", () => {
    notify("Routine saved", "It is in your routines.");
    expect(front()).toMatchObject({
      title: "Routine saved",
      message: "It is in your routines.",
      confirmLabel: "OK",
      cancelLabel: null,
      destructive: false,
    });
  });

  it("shows one dialog at a time, in the order they were asked for", () => {
    notify("First");
    notify("Second");
    expect(front()?.title).toBe("First");
    closeDialog(true);
    jest.advanceTimersByTime(DIALOG_CLOSE_MS);
    expect(front()?.title).toBe("Second");
  });

  it("waits for a sheet to leave before letting dialogs through", () => {
    const release = holdDialogs();
    expect(useDialogs.getState().holds).toBe(1);
    release();
    release();
    expect(useDialogs.getState().holds).toBe(1);
    jest.runAllTimers();
    expect(useDialogs.getState().holds).toBe(0);
  });
});

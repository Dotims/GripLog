import { create } from "zustand";

/** How long the dialog takes to leave the screen. */
export const DIALOG_CLOSE_MS = 200;
// iOS shows one modal per screen, so whatever comes next waits until the last one is gone.
const SETTLE_MS = 60;

export type DialogRequest = {
  id: number;
  title: string;
  message?: string;
  confirmLabel: string;
  /** Null for a notice: there is nothing to cancel. */
  cancelLabel: string | null;
  destructive: boolean;
  onConfirm?: () => void;
};

type DialogState = {
  /** The first one is on screen, the rest wait their turn. */
  queue: DialogRequest[];
  /** The dialog on screen is on its way out. */
  closing: boolean;
  /** Sheets that are still up; a dialog waits for them. */
  holds: number;
};

export const useDialogs = create<DialogState>(() => ({ queue: [], closing: false, holds: 0 }));

let nextId = 1;

function open(request: Omit<DialogRequest, "id">): void {
  const id = nextId++;
  useDialogs.setState((state) => ({ queue: [...state.queue, { ...request, id }] }));
}

/** Asks before doing something. Drawn by DialogHost, in the style of the rest of the app. */
export function confirm(options: {
  title: string;
  message?: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
}): void {
  const { title, message, confirmLabel = "OK", destructive = false, onConfirm } = options;
  open({ title, message, confirmLabel, cancelLabel: "Cancel", destructive, onConfirm });
}

/** Tells the user something, with one button to close it. */
export function notify(title: string, message?: string): void {
  open({ title, message, confirmLabel: "OK", cancelLabel: null, destructive: false });
}

/** Closes the dialog on screen. The confirm action runs once the dialog has left. */
export function closeDialog(confirmed: boolean): void {
  const { queue, closing } = useDialogs.getState();
  const current = queue[0];
  if (!current || closing) return;
  useDialogs.setState({ closing: true });
  setTimeout(() => {
    useDialogs.setState((state) => ({ queue: state.queue.slice(1), closing: false }));
    if (confirmed && current.onConfirm) setTimeout(current.onConfirm, SETTLE_MS);
  }, DIALOG_CLOSE_MS);
}

/** Keeps dialogs back while a sheet is up. Returns the function that lets them through again. */
export function holdDialogs(): () => void {
  useDialogs.setState((state) => ({ holds: state.holds + 1 }));
  let released = false;
  return () => {
    if (released) return;
    released = true;
    setTimeout(() => useDialogs.setState((state) => ({ holds: state.holds - 1 })), SETTLE_MS);
  };
}

import { Platform } from "react-native";

/**
 * A filter that is switched on. React Native calls it selected; on the web a button has no such
 * state, a toggle that is on is pressed.
 */
export function toggled(on: boolean): Record<string, boolean> {
  return Platform.OS === "web" ? { "aria-pressed": on } : { "aria-selected": on };
}

/**
 * Set for a browser build that a plain file host serves, such as GitHub Pages: there is no
 * GripLog server behind it, and the host sends no headers of the app's choosing.
 */
export const IS_STATIC_HOST = process.env.EXPO_PUBLIC_STATIC_HOST === "1";

// expo-crypto is native; Node's implementation gives the same v4 UUIDs.
jest.mock("expo-crypto", () => ({
  randomUUID: () => jest.requireActual("node:crypto").randomUUID(),
}));

// Reanimated runs on worklets, which need the native runtime; the package ships a stand-in.
jest.mock("react-native-worklets", () =>
  jest.requireActual("react-native-worklets/lib/module/mock"),
);

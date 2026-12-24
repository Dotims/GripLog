const taken = new Error("NoModificationAllowedError: Failed to execute 'createSyncAccessHandle'");

describe("openDatabase", () => {
  let db: typeof import("./open-database");

  beforeEach(() => {
    jest.resetModules();
    db = require("./open-database");
  });

  it("waits for a file that the page before a reload still holds", async () => {
    const file = jest.fn().mockRejectedValueOnce(taken).mockResolvedValue("file");
    const memory = jest.fn();

    await expect(db.openDatabase({ file, memory, attempts: 3, waitMs: 0 })).resolves.toBe("file");
    expect(memory).not.toHaveBeenCalled();
    expect(db.isDatabaseInMemory()).toBe(false);
  });

  it("goes on in memory when another tab keeps the file", async () => {
    const file = jest.fn().mockRejectedValue(taken);
    const memory = async () => "memory";

    await expect(db.openDatabase({ file, memory, attempts: 3, waitMs: 0 })).resolves.toBe("memory");
    expect(file).toHaveBeenCalledTimes(3);
    expect(db.isDatabaseInMemory()).toBe(true);
  });

  it("never swaps a real log for an empty one", async () => {
    const file = jest.fn().mockRejectedValue(taken);

    await expect(db.openDatabase({ file, attempts: 2, waitMs: 0 })).rejects.toBe(taken);
    expect(db.isDatabaseInMemory()).toBe(false);
  });
});

describe("isOpenInAnotherTab", () => {
  const { isOpenInAnotherTab } = require("./open-database") as typeof import("./open-database");

  it("tells a file held by another tab from any other failure", () => {
    expect(isOpenInAnotherTab(taken)).toBe(true);
    expect(isOpenInAnotherTab(new Error("no such table: workouts"))).toBe(false);
  });
});

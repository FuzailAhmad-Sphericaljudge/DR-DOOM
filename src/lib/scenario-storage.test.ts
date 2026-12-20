import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ScenarioStorageUnavailableError,
  withScenarioStorageRetry,
} from "./scenario-storage";

afterEach(() => {
  vi.useRealTimers();
});

describe("scenario storage retry", () => {
  it("retries once after a storage failure", async () => {
    vi.useFakeTimers();
    let attempts = 0;
    const result = withScenarioStorageRetry(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("Cold start");
      }
      return "ready";
    });

    await vi.runAllTimersAsync();

    await expect(result).resolves.toBe("ready");
    expect(attempts).toBe(2);
  });

  it("surfaces an error after the retry also fails", async () => {
    vi.useFakeTimers();
    let attempts = 0;
    const result = withScenarioStorageRetry(async () => {
      attempts += 1;
      throw new Error("Unavailable");
    });
    const assertion = expect(result).rejects.toBeInstanceOf(
      ScenarioStorageUnavailableError,
    );

    await vi.runAllTimersAsync();

    await assertion;
    expect(attempts).toBe(2);
  });
});

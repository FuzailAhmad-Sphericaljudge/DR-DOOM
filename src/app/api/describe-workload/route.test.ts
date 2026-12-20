import { describe, expect, it } from "vitest";
import { POST } from "./route";

function createRequest(body: string): Request {
  return new Request("http://localhost/api/describe-workload", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  });
}

describe("POST /api/describe-workload", () => {
  it("returns a validated keyword-generated workload", async () => {
    const response = await POST(
      createRequest(
        JSON.stringify({
          description: "College ERP for 500 users with 80 RPS and 400 GB storage.",
        }),
      ),
    );
    const result = await response.json();

    expect(response.status).toBe(200);
    expect(result).toMatchObject({
      method: "keyword",
      matchedPresetId: "college-erp",
      workload: {
        users: 500,
        peakRps: 80,
        storageGB: 400,
      },
    });
  });

  it("returns a clear validation error for too-short descriptions", async () => {
    const response = await POST(
      createRequest(JSON.stringify({ description: "Hi" })),
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      error: "Description is invalid.",
    });
  });
});

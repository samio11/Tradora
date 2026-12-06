import { describe, expect, it } from "vitest";
import { getFrontendOrigins } from "../../src/app/config/origins";

describe("getFrontendOrigins", () => {
  it("includes configured aliases once and ignores empty entries", () => {
    expect(
      getFrontendOrigins(
        "https://tradora-client.vercel.app",
        " https://tradora-client-samios-projects.vercel.app, ,https://tradora-client.vercel.app "
      )
    ).toEqual([
      "https://tradora-client.vercel.app",
      "https://tradora-client-samios-projects.vercel.app",
    ]);
  });
});

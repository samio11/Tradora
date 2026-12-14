import { describe, expect, it } from "vitest";
import { getFrontendOrigins, isOriginAllowed } from "../../src/app/config/origins";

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

describe("isOriginAllowed", () => {
  const allowed = ["http://localhost:3000", "https://*.vercel.app"];

  it("allows requests without an Origin header", () => {
    expect(isOriginAllowed(undefined, allowed)).toBe(true);
  });

  it("allows exact and wildcard matches", () => {
    expect(isOriginAllowed("http://localhost:3000", allowed)).toBe(true);
    expect(isOriginAllowed("https://tradora-8ypc.vercel.app", allowed)).toBe(true);
  });

  it("rejects unknown origins", () => {
    expect(isOriginAllowed("https://evil.example.com", allowed)).toBe(false);
    expect(isOriginAllowed("https://vercel.app.evil.com", allowed)).toBe(false);
  });
});


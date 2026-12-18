import { describe, expect, it } from "vitest";
import { config } from "@/proxy";

describe("where the login check runs", () => {
  it("covers only the pages where a login matters, never the landing page or the call token", () => {
    expect(config.matcher).toEqual(["/login", "/onboard", "/staff/:path*", "/patients/:path*"]);
    expect(config.matcher.some((pattern) => pattern === "/" || pattern.startsWith("/api"))).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { allowedApi } from "../shared/allowed";

describe("allowedApi", () => {
  it.each([
    ["GET", "/auth/me"], ["POST", "/auth/login"], ["POST", "/auth/reset/check"], ["GET", "/setup"], ["PUT", "/setup"],
    ["POST", "/setup/test-key"], ["POST", "/games"], ["GET", "/games/current"], ["POST", "/games/abc123/ask"],
    ["GET", "/games/abc123/report"], ["POST", "/warden/models"], ["DELETE", "/warden"], ["GET", "/leaderboard?x=1"],
  ])("lets %s %s through", (method, path) => {
    expect(allowedApi(method, path)).toBe(true);
  });

  it.each([
    ["DELETE", "/games/abc123"], ["GET", "/setup/test-key"], ["POST", "/games/abc123/delete"], ["GET", "/admin"],
    ["GET", "/games/../setup"], ["POST", "/auth/me"], ["GET", "/games/a/b/c"],
  ])("refuses %s %s", (method, path) => {
    expect(allowedApi(method, path)).toBe(false);
  });
});

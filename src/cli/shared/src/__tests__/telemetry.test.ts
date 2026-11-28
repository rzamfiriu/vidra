import { afterEach, describe, expect, it, vi } from "vitest";
import {
  TELEMETRY_ENDPOINT,
  sendTelemetry,
  telemetryMode,
  telemetryPayload,
  type TelemetryEvent,
} from "../telemetry.js";

const created: TelemetryEvent = {
  event: "app_created",
  outcome: "created",
  durationMs: 1234.6,
  npmInstallOk: true,
  mauiWorkloadReady: false,
};

describe("telemetryMode", () => {
  it("sends by default", () => {
    expect(telemetryMode({ env: {} })).toBe("send");
  });

  it.each([
    [{ DO_NOT_TRACK: "1" }],
    [{ DO_NOT_TRACK: "true" }],
    [{ VIDRA_TELEMETRY: "0" }],
    [{ VIDRA_TELEMETRY: "false" }],
    [{ VIDRA_TELEMETRY: "OFF" }],
    [{ CI: "true" }],
    [{ CI: "1" }],
  ])("is off for %o", (env) => {
    expect(telemetryMode({ env })).toBe("off");
  });

  it.each([
    [{ DO_NOT_TRACK: "0" }],
    [{ DO_NOT_TRACK: "" }],
    [{ VIDRA_TELEMETRY: "1" }],
    [{ CI: "false" }],
  ])("still sends for %o", (env) => {
    expect(telemetryMode({ env })).toBe("send");
  });

  it("is off in a Vidra dev checkout", () => {
    expect(telemetryMode({ env: {}, devCheckout: true })).toBe("off");
  });

  it("debug wins over every opt-out, since it never sends", () => {
    expect(
      telemetryMode({
        env: { VIDRA_TELEMETRY_DEBUG: "1", DO_NOT_TRACK: "1", CI: "true" },
        devCheckout: true,
      }),
    ).toBe("debug");
  });
});

describe("telemetryPayload", () => {
  it("adds the schema version and environment, and rounds the duration", () => {
    expect(telemetryPayload(created, "0.6.2")).toEqual({
      schema: 1,
      event: "app_created",
      outcome: "created",
      durationMs: 1235,
      npmInstallOk: true,
      mauiWorkloadReady: false,
      cliVersion: "0.6.2",
      os: process.platform,
      arch: process.arch,
      nodeVersion: process.versions.node,
    });
  });
});

describe("sendTelemetry", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("posts the payload as JSON", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);

    await sendTelemetry("send", created, "0.6.2");

    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(TELEMETRY_ENDPOINT);
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual(telemetryPayload(created, "0.6.2"));
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it("swallows network errors", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));
    await expect(sendTelemetry("send", created, "0.6.2")).resolves.toBeUndefined();
  });

  it("prints instead of sending in debug mode", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const stderr = vi.spyOn(console, "error").mockImplementation(() => {});

    await sendTelemetry("debug", created, "0.6.2");

    expect(fetchMock).not.toHaveBeenCalled();
    expect(stderr).toHaveBeenCalledWith(expect.stringMatching(/^\[telemetry\] \{/));
  });

  it("does nothing when off", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await sendTelemetry("off", created, "0.6.2");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

// Anonymous usage events. The endpoint is ours rather than an analytics
// vendor's because every published CLI version keeps calling it forever; the
// relay behind it validates the payload and forwards it. Never add names,
// paths, app IDs, error messages or anything that identifies a machine.

export const TELEMETRY_ENDPOINT = "https://vidra.build/api/telemetry";
const SEND_TIMEOUT_MS = 1500;

/** "send" posts events, "debug" prints them to stderr instead, "off" does nothing. */
export type TelemetryMode = "send" | "debug" | "off";

type Env = Record<string, string | undefined>;

const FALSY_VALUES = new Set(["0", "false", "no", "off"]);
const isFalsy = (v: string | undefined): boolean =>
  v !== undefined && FALSY_VALUES.has(v.toLowerCase());
const isSet = (v: string | undefined): boolean =>
  v !== undefined && v !== "" && !isFalsy(v);

/**
 * `devCheckout` is true when running from the Vidra repo itself, where
 * events would only measure our own testing.
 */
export const telemetryMode = (
  opts: { env?: Env; devCheckout?: boolean } = {},
): TelemetryMode => {
  const env = opts.env ?? process.env;
  if (isSet(env.VIDRA_TELEMETRY_DEBUG)) return "debug";
  if (
    opts.devCheckout ||
    isSet(env.DO_NOT_TRACK) ||
    isFalsy(env.VIDRA_TELEMETRY) ||
    isSet(env.CI)
  ) {
    return "off";
  }
  return "send";
};

/** The step a failed scaffold was on. */
export type ScaffoldStage = "templates" | "solution";

export type TelemetryEvent =
  | {
      event: "app_created";
      outcome: "created";
      durationMs: number;
      npmInstallOk: boolean;
      mauiWorkloadReady: boolean;
    }
  | {
      event: "app_created";
      outcome: "failed";
      durationMs: number;
      stage: ScaffoldStage;
    };

export const telemetryPayload = (event: TelemetryEvent, cliVersion: string) => ({
  schema: 1,
  ...event,
  durationMs: Math.round(event.durationMs),
  cliVersion,
  os: process.platform,
  arch: process.arch,
  nodeVersion: process.versions.node,
});

/** Never throws and never waits longer than SEND_TIMEOUT_MS. */
export const sendTelemetry = async (
  mode: TelemetryMode,
  event: TelemetryEvent,
  cliVersion: string,
): Promise<void> => {
  if (mode === "off") return;
  const body = JSON.stringify(telemetryPayload(event, cliVersion));
  if (mode === "debug") {
    console.error(`[telemetry] ${body}`);
    return;
  }
  try {
    await fetch(TELEMETRY_ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });
  } catch {
    // Offline, blocked or slow: telemetry must never affect the command.
  }
};

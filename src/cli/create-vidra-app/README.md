# create-vidra-app

Scaffold a [Vidra](https://vidra.build) desktop app with a web UI and a
C#/.NET native host.

> **Beta:** APIs and templates may still change between releases.

## Create an app

```bash
npm create vidra-app@latest
# or
npx create-vidra-app my-app

cd my-app
npm run dev
```

The generated project depends on [`vidra-cli`](https://www.npmjs.com/package/vidra-cli),
which provides the `vidra` command. This package is only needed to create the
app; nothing depends on it afterwards. Use the provided npm scripts or run
`vidra` through `npx`; no global install is required.

## Requirements

- .NET 10 SDK
- .NET MAUI workload: `dotnet workload install maui`
- Node.js 22 or newer
- Xcode for macOS builds

Windows targets must be built on Windows.

## Common commands

```bash
npm run dev
npm run build
npm run doctor
npx vidra --help
```

See the [getting started guide](https://vidra.build/docs/getting-started/) for
project structure, development, and build options.

## Telemetry

When it finishes or fails, `create-vidra-app` sends one anonymous event to
`https://vidra.build/api/telemetry` so we can see how many apps get created and
where setup breaks. The event contains:

- whether the app was created, and if not, which step failed
- how long scaffolding took, including `npm install` but not the .NET MAUI
  workload check or install
- whether `npm install` succeeded and the .NET MAUI workload was ready
- the Vidra version, Node.js version, operating system, and CPU architecture

It never includes your project name, app ID, file paths, error messages, or any
identifier for you or your machine. Nothing else in Vidra sends telemetry.

Opt out by setting either variable before running the scaffolder:

```bash
VIDRA_TELEMETRY=0 npm create vidra-app@latest
DO_NOT_TRACK=1 npm create vidra-app@latest
```

Nothing is sent in CI (when `CI` is set). To see exactly what would be sent
without sending it, set `VIDRA_TELEMETRY_DEBUG=1`.

## License

MIT

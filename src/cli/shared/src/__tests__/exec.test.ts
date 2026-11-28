import { describe, it, expect } from "vitest";
import { formatBuildError } from "../exec.js";

describe("formatBuildError", () => {
  // `dotnet build` output for an app whose contracts vidra-codegen rejects.
  // The codegen line is what tells the user what to fix; MSB3073 alone only
  // says that the command failed.
  it("keeps the vidra-codegen error line of a failed codegen step", () => {
    const codegenError =
      "vidra-codegen : error VIDRA100: TypeScript type 'Status' would be generated for both C# type 'MyApp.Backup.Status' and C# type 'MyApp.Jobs.Status'. Rename one of them. [/app/src/App/App.csproj]";
    const commandFailed =
      '/pkgs/vidra.bridge/build/Vidra.CodeGen.targets(95,5): error MSB3073: The command "dotnet exec Vidra.CodeGen.dll generate" exited with code 1. [/app/src/App/App.csproj]';
    const stdout = [
      "  App -> /app/src/App/bin/Debug/net10.0/App.dll",
      "  [Vidra] Generating TypeScript proxies from App...",
      "  Found 2 contract(s):",
      "    backup (0 native, 1 events, 0 JS)",
      "    jobs (0 native, 1 events, 0 JS)",
      codegenError,
      commandFailed,
      "",
      "Build FAILED.",
      "",
      "    0 Warning(s)",
      "    1 Error(s)",
    ].join("\n");

    expect(formatBuildError({ stdout }).split("\n")).toEqual([
      codegenError,
      commandFailed,
      "Build FAILED.",
    ]);
  });
});

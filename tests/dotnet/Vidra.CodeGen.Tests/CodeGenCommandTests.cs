using System.Diagnostics;
using Vidra.Bridge;

namespace Vidra.CodeGen.Tests;

/// <summary>
/// Runs the vidra-codegen executable. A failure has to reach the user as one
/// line in MSBuild's canonical error format: the Exec task that runs codegen
/// re-logs only such lines as build errors, and the vidra CLI shows only
/// build-error lines unless --verbose is passed.
/// </summary>
public sealed class CodeGenCommandTests : IDisposable
{
    private readonly string _directory =
        Path.Combine(Path.GetTempPath(), $"vidra-codegen-{Guid.NewGuid():N}");

    public CodeGenCommandTests()
    {
        Directory.CreateDirectory(_directory);
        File.Copy(
            typeof(BridgeModuleAttribute).Assembly.Location,
            Path.Combine(_directory, "Vidra.Bridge.dll"));
    }

    public void Dispose() => Directory.Delete(_directory, recursive: true);

    [Fact]
    public void Colliding_Type_Names_Are_Reported_As_One_Build_Error_Line()
    {
        var app = EmitApp(
            """
            using Vidra.Bridge;

            namespace Backup { public record Status(int Total); }
            namespace Jobs { public record Status(int Total); }

            [BridgeEventContract("backup")]
            public interface IBackupEvents
            {
                [BridgeEvent("changed")]
                void Changed(Backup.Status payload);
            }

            [BridgeEventContract("jobs")]
            public interface IJobEvents
            {
                [BridgeEvent("changed")]
                void Changed(Jobs.Status payload);
            }
            """);

        var result = Generate(app);

        result.ExitCode.Should().Be(1);
        result.ErrorLines.Should().Equal(
            "vidra-codegen : error VIDRA100: TypeScript type 'Status' would be generated for both C# type 'Backup.Status' and C# type 'Jobs.Status'. Rename one of them.");
    }

    [Fact]
    public void Reserved_Contract_Name_Is_Reported_As_One_Build_Error_Line()
    {
        var app = EmitApp(
            """
            using Vidra.Bridge;

            [JsContract("types")]
            public interface ITypesJs
            {
                [JsMethod("count")]
                System.Threading.Tasks.Task<int> CountAsync();
            }
            """);

        var result = Generate(app);

        result.ExitCode.Should().Be(1);
        result.ErrorLines.Should().Equal(
            "vidra-codegen : error VIDRA100: Contract name 'types' is reserved because codegen writes its own types.ts. Rename the contract.");
    }

    [Fact]
    public void Unexpected_Failure_Is_Reported_As_A_Build_Error_Line_Followed_By_The_Trace()
    {
        var result = Generate(Path.Combine(_directory, "Missing.dll"));

        result.ExitCode.Should().Be(1);
        result.ErrorLines[0].Should().StartWith("vidra-codegen : error VIDRA101: FileNotFoundException: ");
        result.ErrorLines.Skip(1).Should().Contain(line => line.TrimStart().StartsWith("at "));
    }

    private string EmitApp(string source)
    {
        var path = Path.Combine(_directory, "App.dll");
        AssemblyScannerTests.EmitAssembly(path, source, typeof(BridgeModuleAttribute).Assembly.Location);
        return path;
    }

    private (int ExitCode, string[] ErrorLines) Generate(string assembly)
    {
        var startInfo = new ProcessStartInfo("dotnet")
        {
            RedirectStandardOutput = true,
            RedirectStandardError = true,
        };
        string[] arguments =
        [
            "exec", typeof(TypeScriptEmitter).Assembly.Location,
            "generate", "--assembly", assembly, "--output", Path.Combine(_directory, "generated"),
        ];
        foreach (var argument in arguments)
            startInfo.ArgumentList.Add(argument);

        using var process = Process.Start(startInfo)!;
        var stdout = process.StandardOutput.ReadToEndAsync();
        var stderr = process.StandardError.ReadToEnd();
        stdout.Wait();
        process.WaitForExit();

        return (process.ExitCode, stderr.Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries));
    }
}

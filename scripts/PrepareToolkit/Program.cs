using System.IO;
using System.Reflection;
using LSLib.LS;
using LSLib.LS.Enums;

internal static class Program
{
    [STAThread]
    private static int Main(string[] args)
    {
        const string usage = "Usage: PrepareToolkit <Multitool DLL> <rendered mod directory> <output directory>";
        if (args is ["--help"] or ["-h"])
        {
            Console.WriteLine(usage);
            return 0;
        }
        if (args.Length != 3)
        {
            Console.Error.WriteLine(usage);
            return 2;
        }

        try
        {
            var dll = Path.GetFullPath(args[0]);
            var source = Path.TrimEndingDirectorySeparator(Path.GetFullPath(args[1]));
            var output = Path.TrimEndingDirectorySeparator(Path.GetFullPath(args[2]));
            Prepare(dll, source, output);
            Console.WriteLine($"Prepared Toolkit files in {output}");
            return 0;
        }
        catch (Exception error)
        {
            while (error is TargetInvocationException { InnerException: { } cause })
                error = cause;
            Console.Error.WriteLine($"Toolkit preparation failed. {error.Message}");
            return 1;
        }
    }

    private static void Prepare(string dll, string source, string output)
    {
        var mod = Path.GetFileName(source);
        var parent = Path.GetDirectoryName(output);
        if (parent is null || Contains(source, output) || Contains(output, source))
            throw new ArgumentException("The source and output must be separate directories.");
        if (!File.Exists(Path.Combine(source, "Mods", mod, "meta.lsx")))
            throw new FileNotFoundException($"Expected Mods/{mod}/meta.lsx in {source}.");

        Directory.CreateDirectory(parent);
        var outputName = Path.GetFileName(output);
        using var outputLock = new FileStream(Path.Combine(parent, $".{outputName}.prepare.lock"), FileMode.OpenOrCreate,
            FileAccess.ReadWrite, FileShare.None, 1, FileOptions.DeleteOnClose);
        if (Directory.Exists(output) && File.GetAttributes(output).HasFlag(FileAttributes.ReparsePoint))
            throw new IOException($"The output directory is a junction or symbolic link. {output}");

        var workspace = Path.Combine(parent, $".{outputName}.prepare-{Guid.NewGuid():N}");
        var staging = Path.Combine(workspace, "prepared");
        var previous = Path.Combine(workspace, "previous");
        Directory.CreateDirectory(staging);
        var keepWorkspace = false;
        try
        {
            MultitoolPreparation.Run(dll, source, staging, workspace);
            if (!File.Exists(Path.Combine(staging, "Mods", mod, "meta.lsx")))
                throw new InvalidDataException($"The prepared tree is missing Mods/{mod}/meta.lsx.");
            foreach (var root in new[] { "Mods", "Public", "Projects" })
            {
                if (!Directory.Exists(Path.Combine(staging, root, mod)))
                    throw new InvalidDataException($"The prepared tree is missing {root}/{mod}.");
            }
            FinishToolkitFiles(staging, mod);

            if (Directory.Exists(output))
                MoveDirectory(output, previous);
            try
            {
                MoveDirectory(staging, output);
            }
            catch
            {
                if (Directory.Exists(previous))
                {
                    keepWorkspace = true;
                    Console.Error.WriteLine($"Recovering the previous output from {previous}");
                    MoveDirectory(previous, output);
                    keepWorkspace = false;
                }
                throw;
            }
        }
        finally
        {
            if (!keepWorkspace && Directory.Exists(workspace))
            {
                try
                {
                    Directory.Delete(workspace, recursive: true);
                }
                catch (Exception error) when (error is IOException or UnauthorizedAccessException)
                {
                    Console.Error.WriteLine($"Could not clean {workspace}. {error.Message}");
                }
            }
        }
    }

    private static bool Contains(string directory, string candidate) =>
        candidate.Equals(directory, StringComparison.OrdinalIgnoreCase) ||
        candidate.StartsWith(directory.EndsWith(Path.DirectorySeparatorChar) ? directory : directory + Path.DirectorySeparatorChar,
            StringComparison.OrdinalIgnoreCase);

    private static void MoveDirectory(string source, string destination)
    {
        // A scanner can briefly hold a file in the tree open without delete sharing.
        for (var attempt = 0; ; attempt++)
        {
            try
            {
                Directory.Move(source, destination);
                return;
            }
            catch (Exception error) when (attempt < 3 && (error.HResult & 0xffff) is 5 or 32 or 33)
            {
                Thread.Sleep(50 << attempt);
            }
        }
    }

    private static void FinishToolkitFiles(string staging, string mod)
    {
        var english = Path.Combine(staging, "Localization", "English");
        if (Directory.Exists(english))
        {
            var files = Directory.GetFiles(english, "*.loca.xml", SearchOption.AllDirectories);
            if (files.Length != 1)
                throw new InvalidDataException($"Expected one merged English localization file, found {files.Length}.");
            var canonical = Path.Combine(english, mod + ".loca.xml");
            if (!files[0].Equals(canonical, StringComparison.OrdinalIgnoreCase))
                File.Move(files[0], canonical);
        }

        var load = ResourceLoadParameters.FromGameVersion(Game.BaldursGate3);
        var save = ResourceConversionParameters.FromGameVersion(Game.BaldursGate3);
        foreach (var input in Directory.GetFiles(staging, "*.lsf.lsx", SearchOption.AllDirectories))
        {
            var binary = Path.ChangeExtension(input, null);
            var plainLsx = Path.ChangeExtension(binary, ".lsx");
            if (!File.Exists(plainLsx))
                ResourceUtils.SaveResource(ResourceUtils.LoadResource(input, load), binary, save);
            File.Delete(input);
        }
    }
}

using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Runtime.Loader;
using System.Windows;

internal static class MultitoolPreparation
{
    public static void Run(string dll, string source, string staging, string workspace)
    {
        var version = FileVersionInfo.GetVersionInfo(dll).ProductVersion;
        if (version != "0.13.4")
            throw new InvalidOperationException($"Multitool {version} has not been verified. Expected 0.13.4.");

        var context = new AssemblyLoadContext("Multitool");
        var assembly = context.LoadFromAssemblyPath(dll);
        var packer = assembly.GetType("bg3_modders_multitool.Services.DragAndDropHelper", throwOnError: true)!;
        const BindingFlags methodFlags = BindingFlags.Static | BindingFlags.NonPublic;
        const BindingFlags fieldFlags = BindingFlags.Static | BindingFlags.Public;
        MethodInfo Require(string name, Type result, params Type[] parameters)
        {
            var method = packer.GetMethod(name, methodFlags, binder: null, types: parameters, modifiers: null);
            if (method?.ReturnType != result)
                throw new InvalidOperationException($"Multitool's {name} signature has changed.");
            return method;
        }

        var copy = Require("CopyWorkingFilesToTempDir", typeof(void), typeof(string), typeof(string));
        var lint = Require("LintLsxFiles", typeof(bool), typeof(string));
        var merges = new[]
        {
            Require("ConsolidateSubfolders", typeof(void), typeof(string)),
            Require("ProcessLocalizationMerge", typeof(void), typeof(string)),
            Require("ProcessLsxMerges", typeof(void), typeof(string)),
            Require("ProcessStatsGeneratedDataSubfiles", typeof(void), typeof(string)),
        };
        var temp = packer.GetField("TempFolder", fieldFlags);
        if (temp?.FieldType != typeof(string) || temp.IsInitOnly)
            throw new InvalidOperationException("Multitool's TempFolder field has changed.");

        var application = new Application();
        application.Properties["console_app"] = true;
        // Multitool can clean TempFolder if its staging copy runs out of disk space.
        temp.SetValue(null, workspace);
        copy.Invoke(null, [source, staging]);
        if (lint.Invoke(null, [staging]) is not true)
            throw new InvalidDataException("Multitool rejected the input files. See its diagnostics above.");
        foreach (var merge in merges)
            merge.Invoke(null, [staging]);
    }
}

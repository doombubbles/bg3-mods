import * as vscode from "vscode";
import { registerBuildResultFeature } from "./features/buildResult";
import { registerGameDataFeatures } from "./features/gameData";
import { registerTemplateValueFeatures } from "./features/templateValues";

export function activate(context: vscode.ExtensionContext): void {
  registerBuildResultFeature(vscode, context);
  registerGameDataFeatures(vscode, context);
  registerTemplateValueFeatures(vscode, context);
}

export function deactivate(): void {}

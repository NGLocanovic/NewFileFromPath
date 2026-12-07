import { strict as assert } from 'node:assert';
import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';

export async function run(): Promise<void> {
  const ws = process.env.NFFP_WS!;
  const daten = path.join(ws, 'Projekte', 'Alpha', 'Daten');

  await vscode.commands.executeCommand('newFileFromPath.create', vscode.Uri.file(daten));
  await vscode.commands.executeCommand('newFileFromPath.create', vscode.Uri.file(daten));
  const first = path.join(daten, 'Alpha-Daten_01.csv');
  const second = path.join(daten, 'Alpha-Daten_02.csv');
  assert.ok(fs.existsSync(first), 'first file created');
  assert.ok(fs.existsSync(second), 'counter incremented for second file');
  assert.equal(fs.readFileSync(first, 'utf8'), 'erstellt in Projekte/Alpha/Daten');
  assert.equal(path.basename(vscode.window.activeTextEditor!.document.uri.fsPath), 'Alpha-Daten_02.csv');

  // No matching rule -> default template; invoked on a file -> uses its folder
  const alpha = path.join(ws, 'Projekte', 'Alpha');
  fs.writeFileSync(path.join(alpha, 'x.txt'), '');
  await vscode.commands.executeCommand('newFileFromPath.create', vscode.Uri.file(path.join(alpha, 'x.txt')));
  assert.ok(fs.existsSync(path.join(alpha, 'default_Alpha.txt')), 'default template used');
  console.log('integration tests passed');
}

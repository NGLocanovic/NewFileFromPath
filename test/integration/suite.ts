import { strict as assert } from 'node:assert';
import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';

export async function run(): Promise<void> {
  const ws = process.env.NFFP_WS!;
  const data = path.join(ws, 'Projects', 'Alpha', 'Data');

  await vscode.commands.executeCommand('newFileFromPath.create', vscode.Uri.file(data));
  await vscode.commands.executeCommand('newFileFromPath.create', vscode.Uri.file(data));
  const first = path.join(data, 'Alpha-Data_01.csv');
  const second = path.join(data, 'Alpha-Data_02.csv');
  assert.ok(fs.existsSync(first), 'first file created');
  assert.ok(fs.existsSync(second), 'counter incremented for second file');
  assert.equal(fs.readFileSync(first, 'utf8'), 'created in Projects/Alpha/Data');
  assert.equal(path.basename(vscode.window.activeTextEditor!.document.uri.fsPath), 'Alpha-Data_02.csv');

  // No matching rule -> default template; invoked on a file -> uses its folder
  const alpha = path.join(ws, 'Projects', 'Alpha');
  fs.writeFileSync(path.join(alpha, 'x.txt'), '');
  await vscode.commands.executeCommand('newFileFromPath.create', vscode.Uri.file(path.join(alpha, 'x.txt')));
  assert.ok(fs.existsSync(path.join(alpha, 'default_Alpha.txt')), 'default template used');
  console.log('integration tests passed');
}

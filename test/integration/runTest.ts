import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { runTests } from '@vscode/test-electron';

async function main(): Promise<void> {
  const root = path.resolve(__dirname, '../../..');
  const ws = fs.mkdtempSync(path.join(os.tmpdir(), 'nffp-ws-'));
  fs.mkdirSync(path.join(ws, 'Projekte', 'Alpha', 'Daten'), { recursive: true });
  fs.mkdirSync(path.join(ws, '.vscode'));
  fs.writeFileSync(
    path.join(ws, '.vscode', 'settings.json'),
    JSON.stringify({
      'newFileFromPath.askForName': false,
      'newFileFromPath.defaultTemplate': 'default_{folder}.txt',
      'newFileFromPath.rules': [
        {
          folder: 'Daten',
          template: '{path:1..0:-}_{counter:2}.csv',
          content: 'erstellt in {relpath:/}',
        },
      ],
    }),
  );
  await runTests({
    extensionDevelopmentPath: root,
    extensionTestsPath: path.resolve(__dirname, 'suite.js'),
    launchArgs: [ws, '--disable-extensions'],
    extensionTestsEnv: { NFFP_WS: ws },
  });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

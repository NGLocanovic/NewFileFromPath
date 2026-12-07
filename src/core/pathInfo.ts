/**
 * Information about the target folder, independent of the VS Code API.
 */
export interface PathInfo {
  /**
   * Folder names from the clicked folder upwards to the topmost folder.
   * Index 0 = clicked folder, 1 = parent, 2 = grandparent, ...
   * The last entry is the workspace folder (or the top folder below the
   * drive/file system root, if the folder is not inside a workspace).
   */
  segments: string[];
  /** Path below the workspace folder, separated by `/` (empty for the workspace folder itself). */
  relativePath: string;
  /** Name of the workspace folder, or empty when outside of a workspace. */
  workspaceName: string;
}

function splitPath(p: string): string[] {
  return p.split(/[\\/]+/).filter((s) => s.length > 0);
}

/**
 * Builds the PathInfo for a folder.
 * @param folderPath   absolute path of the target folder
 * @param workspacePath absolute path of the workspace folder containing it (optional)
 */
export function buildPathInfo(folderPath: string, workspacePath?: string): PathInfo {
  const folderParts = splitPath(folderPath);
  if (workspacePath) {
    const wsParts = splitPath(workspacePath);
    const isInside =
      wsParts.length <= folderParts.length &&
      wsParts.every((p, i) => p.toLowerCase() === folderParts[i].toLowerCase());
    if (isInside && wsParts.length > 0) {
      const below = folderParts.slice(wsParts.length);
      const workspaceName = wsParts[wsParts.length - 1];
      return {
        segments: [workspaceName, ...below].reverse(),
        relativePath: below.join('/'),
        workspaceName,
      };
    }
  }
  // Outside of a workspace: drop a Windows drive letter like "C:".
  const parts = folderParts.filter((p, i) => !(i === 0 && /^[a-zA-Z]:$/.test(p)));
  return {
    segments: [...parts].reverse(),
    relativePath: parts.join('/'),
    workspaceName: '',
  };
}

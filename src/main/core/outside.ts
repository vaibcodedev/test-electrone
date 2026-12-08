/**
 * Everything Vault does outside its own windows: the browser, Explorer, an editor, Chrome. The container builds one
 * implementation (system/outside.ts) and hands it to whoever needs it; nothing else in main calls electron's shell
 * (tests/unit/outside.test.ts keeps it so).
 */
export interface Outside {
  openExternal(url: string): Promise<void>
  /** Like shell.openPath: '' when it opened, otherwise the reason. */
  openPath(path: string): Promise<string>
  showItemInFolder(path: string): void
  /** chrome://extensions in Chrome; false when Chrome was not found or did not start. */
  openChromeExtensions(): Promise<boolean>
  /** A detached shell command line (an editor, a terminal); `onFail` when it did not start or failed. */
  runDetached(command: string, onFail?: () => void): void
}

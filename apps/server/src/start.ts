export interface StartOptions {
  /** Where everything the student makes is kept. */
  data: string;
  /** The built screens. */
  web: string;
  /** 0 picks a free one. */
  port: number;
  /** Adds the Claude Code already signed in on this computer. It is off by default: see docs/adr/001. */
  claudeCode?: boolean;
}

/** Starts Slate on this computer only. The desktop app and `npm start` both use this. */
export async function startServer(_options: StartOptions): Promise<{ url: string; close(): Promise<void> }> { throw new Error("The server section writes this"); }

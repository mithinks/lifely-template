// The last problem noticed in this browser tab (a failed save, a page
// error), kept so "Report an issue" can include it. Browser only, never saved.

let last: string | undefined;

export function noteProblem(message: string): void {
  last = `${message.slice(0, 300)} (at ${new Date().toLocaleTimeString()})`;
}

export function lastProblem(): string | undefined {
  return last;
}

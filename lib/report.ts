// Tells our server about something that went wrong in the browser (app/api/report). For Admin → Problems.

export type Report =
  /** A page showed "Something went wrong" */
  | { what: "page"; path: string; message: string }
  /** An error in our code, while the page stayed open */
  | { what: "script"; path: string; message: string }
  /** The player didn't come */
  | { what: "video"; lessonId: string }
  | { what: "upload"; lessonId: string; message: string };

export function report(r: Report) {
  void fetch("/api/report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(r), keepalive: true }).catch(() => undefined);
}

export const messageOf = (e: unknown) => (e instanceof Error ? `${e.name}: ${e.message}` : String(e)).slice(0, 300);

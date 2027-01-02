// The relocation pilot's flag. Off unless explicitly switched on, and off means the route
// does not exist at all — no page, no data written, nothing shared with the Israeli product.
export function relocationPilotEnabled(): boolean {
  return process.env.RELOCATION_PILOT === '1';
}

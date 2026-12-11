// Health-only probe endpoint for the dev scheduling trigger test (G0a-trigger).
// Proves a scheduled HTTP call can reach this deployment with an Authorization header and
// get a logged 200 back. No database, no secrets, no subscriber data, no side effects.
// The fixed build ID anchors the deployed code to the reviewed source.
const BUILD_ID = 'radar-health-probe-2026-12-11T19:30Z-v1';
const headers = {'Cache-Control': 'no-store'};

export async function GET(request: Request) {
  const auth = request.headers.get('authorization') || '';
  const hasBearer = auth.startsWith('Bearer ') && auth.length >= 31;
  return Response.json({probe: 'health-only', build: BUILD_ID, authHeaderPresent: hasBearer}, {status: 200, headers});
}

import { createFileRoute } from "@tanstack/react-router";

async function handle({ request }: { request: Request }) {
  const { configured } = await import("@/lib/social/db.server");
  if (!configured()) return Response.json({ message: "Accounts aren't on yet." }, { status: 503 });
  const { getAuth } = await import("@/lib/social/auth.server");
  return (await getAuth()).handler(request);
}

export const Route = createFileRoute("/api/auth/$")({
  server: { handlers: { GET: handle, POST: handle } },
});

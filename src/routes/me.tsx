import { createFileRoute, redirect } from "@tanstack/react-router";
import { viewer } from "@/lib/social/social.functions";

// The You tab is on pages that don't know who's looking, so this finds out.
export const Route = createFileRoute("/me")({
  loader: async () => {
    const { me } = await viewer();
    throw me
      ? redirect({ to: "/u/$handle", params: { handle: me.handle } })
      : redirect({ to: "/join" });
  },
});

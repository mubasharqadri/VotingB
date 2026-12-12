import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { voterMedia } from "@/db/schema";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string; kind: string }> }) {
  const { id, kind } = await ctx.params;
  const voterId = Number(id);
  if (!Number.isInteger(voterId) || (kind !== "face" && kind !== "thumb")) return new Response("Not found", { status: 404 });
  const [m] = await db
    .select({ mime: voterMedia.mime, data: voterMedia.data })
    .from(voterMedia)
    .where(and(eq(voterMedia.voterId, voterId), eq(voterMedia.kind, kind)));
  if (!m) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(m.data), {
    headers: {
      "Content-Type": m.mime,
      // The URL is versioned with ?v=<updatedAt>, so it is safe to cache privately.
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

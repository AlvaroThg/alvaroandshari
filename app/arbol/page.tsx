import { redirect } from "next/navigation";
import TreeBuilder from "@/components/TreeBuilder";
import { requireUser } from "@/server/auth";
import { isUnlocked, listDaysFor } from "@/server/days";
import { getTree } from "@/server/settings";
import { DEFAULT_TREE } from "@/lib/tree";

export const dynamic = "force-dynamic";

// Configurador del árbol (regalo del día 4).
export default async function TreePage() {
  const user = await requireUser();
  if (user.role !== "admin" && !isUnlocked(4)) redirect("/");
  const tree = await getTree();
  const days = await listDaysFor(user);
  const photos = days
    .filter((d) => (user.role === "admin" ? d.photo : d.openedAt && d.photo))
    .map((d) => `/api/days/${d.day}/photo?size=thumb&v=${d.photo!.v}`);
  return <TreeBuilder initial={tree?.config ?? DEFAULT_TREE} photos={photos} isAdmin={user.role === "admin"} />;
}

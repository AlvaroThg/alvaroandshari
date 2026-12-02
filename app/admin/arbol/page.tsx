import Link from "next/link";
import TreeLab from "@/components/TreeLab";
import { requireAdmin } from "@/server/auth";
import { listDaysFor } from "@/server/days";

export const dynamic = "force-dynamic";

export default async function TreeLabPage() {
  const user = await requireAdmin();
  const days = await listDaysFor(user);
  const photos = days.filter((d) => d.photo).map((d) => `/api/days/${d.day}/photo?size=thumb&v=${d.photo!.v}`);
  return (
    <main className="admin">
      <div className="actions" style={{ justifyContent: "space-between" }}>
        <h1>Laboratorio del árbol</h1>
        <Link className="ghost" href="/admin">Volver al panel</Link>
      </div>
      <p className="lead">Prueba combinaciones. Arrastra para girar el árbol y pellizca o usa la rueda para acercarte.</p>
      <TreeLab photos={photos} />
    </main>
  );
}

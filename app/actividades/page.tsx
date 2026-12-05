import Link from "next/link";
import { ActivitiesView } from "@/components/Activities";
import { Holly } from "@/components/Decor";
import { requireUser } from "@/server/auth";

export const dynamic = "force-dynamic";

// Vista «Actividades»: el frasco con los vales que ya salieron y sus fechas.
export default async function ActivitiesPage() {
  await requireUser();
  return (
    <main className="page activities-page">
      <Holly className="holly-corner l" />
      <Holly className="holly-corner r" flip />
      <div className="topbar"><Link className="ghost" href="/">Volver al calendario</Link></div>
      <header className="activities-head">
        <h1 className="script">Nuestro frasco de citas</h1>
        <p className="sub">Los vales que ya salieron, con su fecha. Toca «Agendar» para elegir el día.</p>
      </header>
      <ActivitiesView />
    </main>
  );
}

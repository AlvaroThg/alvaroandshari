import Link from "next/link";
import Calendar from "@/components/Calendar";
import Snow from "@/components/Snow";
import LogoutButton from "@/components/LogoutButton";
import { Holly, Mistletoe, Tree } from "@/components/Decor";
import { requireUser } from "@/server/auth";
import { listDaysFor } from "@/server/days";
import { now } from "@/server/clock";
import { env } from "@/server/env";
import { daysUntil, unlockAt } from "@/lib/calendar";

export const dynamic = "force-dynamic";

export default async function Home() {
  const user = await requireUser();
  const days = await listDaysFor(user);
  const left = daysUntil(unlockAt(25, env.calendarYear), now());

  return (
    <main className="page">
      <Snow />
      <Mistletoe className="mistletoe" />
      <Holly className="holly-corner l" />
      <Holly className="holly-corner r" flip />
      <div className="topbar">
        {user.role === "admin" && <Link className="ghost" href="/admin">Panel</Link>}
        <LogoutButton />
      </div>

      <header className="hero">
        <div>
          <h1>Calendario de Adviento</h1>
          <p className="sub">
            Para Shari · Tarija, diciembre {env.calendarYear} ·{" "}
            {left > 0 ? <>faltan <b>{left}</b> {left === 1 ? "día" : "días"} para Navidad</> : <b>¡Feliz Navidad!</b>}
          </p>
        </div>
        <div className="hero-art">
          <Holly className="holly" />
          <Tree className="tree" />
        </div>
      </header>

      <Calendar days={days} year={env.calendarYear} isAdmin={user.role === "admin"} />

      <p className="foot">
        Un bloque nuevo cada medianoche.<br />
        <span className="script">Con amor, Alvaro</span>
      </p>
    </main>
  );
}

import Link from "next/link";
import Calendar from "@/components/Calendar";
import Snow from "@/components/Snow";
import SimulatedDateBanner from "@/components/SimulatedDateBanner";
import LogoutButton from "@/components/LogoutButton";
import { Holly, Mistletoe, Tree } from "@/components/Decor";
import { requireUser } from "@/server/auth";
import { listDaysFor } from "@/server/days";
import { now } from "@/server/clock";
import { getHand } from "@/server/settings";
import { env } from "@/server/env";
import { unlockAt } from "@/lib/calendar";
import { ChristmasCountdown } from "@/components/Countdown";

export const dynamic = "force-dynamic";

export default async function Home() {
  const user = await requireUser();
  const days = await listDaysFor(user);
  const hand = await getHand();
  const serverNow = now().toISOString();
  const christmas = unlockAt(25, env.calendarYear).toISOString();

  return (
    <main className="page">
      <SimulatedDateBanner />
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
          <p className="sub">Para Shari · Tarija, diciembre {env.calendarYear}</p>
        </div>
        <div className="hero-art">
          <Holly className="holly" />
          <Tree className="tree" />
        </div>
      </header>

      <ChristmasCountdown targetIso={christmas} serverNowIso={serverNow} />

      <Calendar days={days} year={env.calendarYear} isAdmin={user.role === "admin"} serverNowIso={serverNow} hand={hand} />

      <p className="foot">
        Un bloque nuevo cada medianoche.<br />
        <span className="script">Con amor, Alvaro</span>
      </p>
    </main>
  );
}

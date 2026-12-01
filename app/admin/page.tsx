import Link from "next/link";
import AdminDays from "@/components/AdminDays";
import LogoutButton from "@/components/LogoutButton";
import { requireAdmin } from "@/server/auth";
import { listDaysFor } from "@/server/days";
import { env } from "@/server/env";
import { now } from "@/server/clock";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await requireAdmin();
  const days = await listDaysFor(user);
  const opened = days.filter((d) => d.openedAt).length;
  const unlocked = days.filter((d) => d.unlocked).length;
  return (
    <main className="admin">
      <div className="actions" style={{ justifyContent: "space-between" }}>
        <h1>Panel de Alvaro</h1>
        <div className="actions">
          <Link className="ghost" href="/">Ver calendario</Link>
          <LogoutButton />
        </div>
      </div>
      <p className="lead">
        Shari abrió {opened} de {unlocked} días desbloqueados. Hora del servidor (La Paz):{" "}
        {new Intl.DateTimeFormat("es-BO", { dateStyle: "medium", timeStyle: "short", timeZone: "America/La_Paz" }).format(now())}.
      </p>
      <AdminDays days={days} year={env.calendarYear} />
    </main>
  );
}

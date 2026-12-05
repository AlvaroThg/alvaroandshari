import Link from "next/link";
import AdminDays from "@/components/AdminDays";
import HandEditor from "@/components/HandEditor";
import { getHand, getTree } from "@/server/settings";
import TreeAdminCard from "@/components/TreeAdminCard";
import ActivitiesAdmin from "@/components/ActivitiesAdmin";
import LogoutButton from "@/components/LogoutButton";
import SimulatedDateBanner from "@/components/SimulatedDateBanner";
import { requireAdmin } from "@/server/auth";
import { listDaysFor } from "@/server/days";
import { env } from "@/server/env";
import { now } from "@/server/clock";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await requireAdmin();
  const days = await listDaysFor(user);
  const hand = await getHand();
  const opened = days.filter((d) => d.openedAt).length;
  const unlocked = days.filter((d) => d.unlocked).length;
  return (
    <main className="admin">
      <SimulatedDateBanner />
      <div className="actions" style={{ justifyContent: "space-between" }}>
        <h1>Panel de Alvaro</h1>
        <div className="actions">
          <Link className="ghost" href="/">Ver calendario</Link>
          <Link className="ghost" href="/admin/arbol">Laboratorio del árbol</Link>
          <Link className="ghost" href="/admin/escena">Escena de regalos (prueba)</Link>
          <LogoutButton />
        </div>
      </div>
      <p className="lead">
        Shari abrió {opened} de {unlocked} días desbloqueados. Hora del servidor (La Paz):{" "}
        {new Intl.DateTimeFormat("es-BO", { dateStyle: "medium", timeStyle: "short", timeZone: "America/La_Paz" }).format(now())}.
      </p>
      <ActivitiesAdmin />
      <TreeAdminCard tree={await getTree()} />
      <HandEditor initial={hand} sample={days[0]} year={env.calendarYear} />
      <AdminDays days={days} year={env.calendarYear} hand={hand} />
    </main>
  );
}

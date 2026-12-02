import { simulatedNow } from "@/server/clock";

// Aviso visible solo en desarrollo cuando la fecha está simulada (nunca aparece en producción).
export default function SimulatedDateBanner() {
  const sim = simulatedNow();
  if (!sim) return null;
  const txt = new Intl.DateTimeFormat("es-BO", { dateStyle: "full", timeStyle: "short", timeZone: "America/La_Paz" }).format(sim);
  return (
    <div className="sim-banner" role="note">
      Solo en desarrollo: fecha simulada <b>{txt}</b>. Quita NOW_OVERRIDE de .env.development.local para usar la hora real.
    </div>
  );
}

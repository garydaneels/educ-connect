"use client";
import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";

interface Day {
  day: string;
  logins: number;
  uniqueUsers: number;
  signups: number;
  signupsByRole: Record<string, number>;
}

interface Stats {
  days: number;
  series: Day[];
  totals: {
    usersByRole: Record<string, number>;
    usersAll: number;
    loginsInPeriod: number;
    uniqueUsersInPeriod: number;
    signupsInPeriod: number;
  };
  trackingSince: string | null;
}

const ROLE_LABEL: Record<string, string> = {
  STUDENT: "Étudiants",
  PROFESSIONAL: "Chercheurs d'emploi",
  INSTITUTION: "Institutions",
};
const ROLE_COLOR: Record<string, string> = {
  STUDENT: "#fe8160",
  PROFESSIONAL: "#fdcba4",
  INSTITUTION: "#374c9c",
};
const ROLE_ORDER = ["STUDENT", "PROFESSIONAL", "INSTITUTION"];

const PERIODS = [7, 30, 90, 365];

function shortDay(day: string) {
  const [, m, d] = day.split("-");
  return `${d}/${m}`;
}

function longDay(day: string) {
  const [y, m, d] = day.split("-");
  return `${d}/${m}/${y}`;
}

/* Graphique en barres SVG (sans dépendance). Barres empilées si `stack` est fourni. */
function BarChart({
  data,
  height = 260,
  stack,
  color = "#374c9c",
  unit,
}: {
  data: Day[];
  height?: number;
  stack?: { keys: string[]; colors: Record<string, string>; labels: Record<string, string>; get: (d: Day) => Record<string, number> };
  color?: string;
  unit: string;
}) {
  const W = 800;
  const H = height;
  const pad = { top: 16, right: 12, bottom: 34, left: 40 };
  const innerW = W - pad.left - pad.right;
  const innerH = H - pad.top - pad.bottom;

  const totalOf = (d: Day) => (stack ? stack.keys.reduce((a, k) => a + (stack.get(d)[k] ?? 0), 0) : (d.logins ?? d.signups));
  const rawMax = Math.max(1, ...data.map(totalOf));
  const niceStep = Math.max(1, Math.ceil(rawMax / 4));
  const max = niceStep * 4;

  const slot = innerW / Math.max(1, data.length);
  const barW = Math.max(2, slot * 0.7);
  const labelEvery = Math.ceil(data.length / 10);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label={unit}>
      {[0, 1, 2, 3, 4].map(i => {
        const v = niceStep * i;
        const y = pad.top + innerH - (v / max) * innerH;
        return (
          <g key={i}>
            <line x1={pad.left} x2={W - pad.right} y1={y} y2={y} stroke="#e7e5e4" strokeWidth={1} />
            <text x={pad.left - 6} y={y + 4} textAnchor="end" fontSize={11} fill="#1c1917">{v}</text>
          </g>
        );
      })}

      {data.map((d, i) => {
        const x = pad.left + i * slot + (slot - barW) / 2;
        let yCursor = pad.top + innerH;
        const segments = stack
          ? stack.keys.map(k => ({ key: k, value: stack.get(d)[k] ?? 0 }))
          : [{ key: "single", value: d.logins ?? d.signups }];
        const tip = stack
          ? `${longDay(d.day)} — ${stack.keys.map(k => `${stack.labels[k]} : ${stack.get(d)[k] ?? 0}`).join(" · ")}`
          : `${longDay(d.day)} — ${segments[0].value} ${unit}`;
        return (
          <g key={d.day}>
            {segments.map(seg => {
              if (seg.value === 0) return null;
              const h = (seg.value / max) * innerH;
              yCursor -= h;
              return (
                <rect key={seg.key} x={x} y={yCursor} width={barW} height={h} rx={2}
                  fill={stack ? stack.colors[seg.key] : color}>
                  <title>{tip}</title>
                </rect>
              );
            })}
            {segments.every(s => s.value === 0) && <rect x={x} y={pad.top + innerH - 1} width={barW} height={1} fill="#d6d3d1"><title>{tip}</title></rect>}
            {i % labelEvery === 0 && (
              <text x={x + barW / 2} y={H - 10} textAnchor="middle" fontSize={11} fill="#1c1917">{shortDay(d.day)}</text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

export default function StatistiquesPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const role = (session?.user as { role?: string } | undefined)?.role;

  const [days, setDays] = useState(30);
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
    if (status === "authenticated" && role !== "ADMIN") router.push("/");
  }, [status, role, router]);

  useEffect(() => {
    if (status !== "authenticated" || role !== "ADMIN") return;
    fetch(`/api/admin/stats?days=${days}`)
      .then(async r => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || "Erreur de chargement");
        setStats(data);
      })
      .catch(e => setError(e.message));
  }, [status, role, days]);

  if (status === "loading" || (status === "authenticated" && role !== "ADMIN")) return null;

  const t = stats?.totals;
  const avgLogins = stats && stats.series.length ? (t!.loginsInPeriod / stats.series.length) : 0;

  return (
    <>
      <Navbar />
      <main className="max-w-6xl mx-auto p-4 md:p-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <Link href="/admin" className="text-sm text-stone-900 hover:underline">← Retour à l&apos;administration</Link>
            <h1 className="text-2xl font-medium text-stone-900 mt-2">Statistiques</h1>
            <p className="text-sm text-stone-900 mt-0.5">Connexions et inscriptions par jour (heure de Bruxelles).</p>
          </div>
          <div className="flex gap-1 bg-white rounded-xl border border-stone-200 p-1">
            {PERIODS.map(p => (
              <button key={p} onClick={() => setDays(p)}
                className={`h-9 px-3 rounded-lg text-sm font-medium ${days === p ? "bg-stone-900 text-white" : "text-stone-900 hover:bg-stone-100"}`}>
                {p === 365 ? "1 an" : `${p} j`}
              </button>
            ))}
          </div>
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}
        {!stats && !error && <p className="text-sm text-stone-900">Chargement…</p>}

        {stats && t && (
          <>
            {/* Indicateurs */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <Kpi label="Connexions (période)" value={t.loginsInPeriod} hint={`≈ ${avgLogins.toFixed(1)} par jour`} />
              <Kpi label="Personnes connectées" value={t.uniqueUsersInPeriod} hint="comptes distincts" />
              <Kpi label="Inscriptions (période)" value={t.signupsInPeriod} />
              <Kpi label="Comptes au total" value={t.usersAll} hint={ROLE_ORDER.map(r => `${ROLE_LABEL[r]} : ${t.usersByRole[r] ?? 0}`).join(" · ")} />
            </div>

            {/* Connexions */}
            <section className="bg-white rounded-2xl border border-stone-100 shadow-sm p-5">
              <h2 className="font-medium text-stone-900">Nombre de connexions par jour</h2>
              <p className="text-xs text-stone-900 mb-3">Une connexion = une ouverture de session réussie sur le site.</p>
              <BarChart data={stats.series} unit="connexion(s)" color="#374c9c"
                />
              {stats.trackingSince === null && (
                <p className="text-xs text-stone-900 mt-2">Aucune connexion enregistrée pour l&apos;instant.</p>
              )}
              {stats.trackingSince && (
                <p className="text-xs text-stone-900 mt-2">Suivi des connexions depuis le {longDay(stats.trackingSince.slice(0, 10))}. Les jours antérieurs ne peuvent pas être reconstitués.</p>
              )}
            </section>

            {/* Inscriptions */}
            <section className="bg-white rounded-2xl border border-stone-100 shadow-sm p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <h2 className="font-medium text-stone-900">Inscriptions par jour</h2>
                  <p className="text-xs text-stone-900">Répartition par type de compte.</p>
                </div>
                <div className="flex flex-wrap gap-3 text-xs text-stone-900">
                  {ROLE_ORDER.map(r => (
                    <span key={r} className="inline-flex items-center gap-1.5">
                      <span className="inline-block w-3 h-3 rounded-sm" style={{ background: ROLE_COLOR[r] }} />
                      {ROLE_LABEL[r]}
                    </span>
                  ))}
                </div>
              </div>
              <BarChart
                data={stats.series}
                unit="inscription(s)"
                stack={{
                  keys: ROLE_ORDER,
                  colors: ROLE_COLOR,
                  labels: ROLE_LABEL,
                  get: d => d.signupsByRole,
                }}
              />
            </section>

            {/* Tableau détaillé */}
            <section className="bg-white rounded-2xl border border-stone-100 shadow-sm overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-stone-50 text-left text-xs uppercase tracking-wide text-stone-900">
                  <tr>
                    <th className="px-4 py-3 font-medium">Jour</th>
                    <th className="px-4 py-3 font-medium text-right">Connexions</th>
                    <th className="px-4 py-3 font-medium text-right">Personnes connectées</th>
                    <th className="px-4 py-3 font-medium text-right">Inscriptions</th>
                  </tr>
                </thead>
                <tbody>
                  {[...stats.series].reverse().map(d => (
                    <tr key={d.day} className="border-t border-stone-100">
                      <td className="px-4 py-2 text-stone-900">{longDay(d.day)}</td>
                      <td className="px-4 py-2 text-right text-stone-900">{d.logins}</td>
                      <td className="px-4 py-2 text-right text-stone-900">{d.uniqueUsers}</td>
                      <td className="px-4 py-2 text-right text-stone-900">{d.signups}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </>
        )}
      </main>
    </>
  );
}

function Kpi({ label, value, hint }: { label: string; value: number; hint?: string }) {
  return (
    <div className="bg-white rounded-2xl border border-stone-100 shadow-sm p-4">
      <p className="text-xs text-stone-900">{label}</p>
      <p className="text-2xl font-medium text-stone-900 mt-1">{value}</p>
      {hint && <p className="text-xs text-stone-900 mt-1">{hint}</p>}
    </div>
  );
}

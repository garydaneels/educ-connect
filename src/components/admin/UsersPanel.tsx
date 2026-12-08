"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

export interface AdminUserRow {
  id: string;
  name: string | null;
  email: string;
  createdAt: string;
  lastLogin: string | null;
  applicationsCount: number;
  completeness: { percent: number; missing: string[] };
}

const fmtDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("fr-BE", { day: "2-digit", month: "2-digit", year: "numeric" }) : "—";

export function UsersPanel({ role }: { role: "STUDENT" | "PROFESSIONAL" }) {
  const router = useRouter();
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"ALL" | "INCOMPLETE" | "COMPLETE">("ALL");

  const isStudent = role === "STUDENT";
  const title = isStudent ? "Étudiants" : "Chercheurs d'emploi";
  const applicationLabel = isStudent ? "Candidatures" : "Candidatures emploi";

  useEffect(() => {
    fetch(`/api/admin/users?role=${role}`)
      .then(async r => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || "Erreur de chargement");
        setUsers(data);
      })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, [role]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter(u => {
      if (filter === "COMPLETE" && u.completeness.percent < 100) return false;
      if (filter === "INCOMPLETE" && u.completeness.percent === 100) return false;
      if (!q) return true;
      return (u.name ?? "").toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
    });
  }, [users, search, filter]);

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-medium text-stone-900">{title}</h1>
          <p className="text-stone-900 text-sm mt-0.5">
            {users.length} inscrit{users.length > 1 ? "s" : ""} — cliquez sur une ligne pour voir et gérer le profil.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 mb-4">
        <input
          type="search"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Rechercher par nom ou email"
          className="flex-1 min-w-[220px] h-10 px-3 rounded-xl border border-stone-200 bg-white text-sm text-stone-900 focus:outline-none focus:border-brand-indigo"
        />
        <select
          value={filter}
          onChange={e => setFilter(e.target.value as typeof filter)}
          className="h-10 px-3 rounded-xl border border-stone-200 bg-white text-sm text-stone-900"
        >
          <option value="ALL">Tous les profils</option>
          <option value="INCOMPLETE">Profil incomplet</option>
          <option value="COMPLETE">Profil complet</option>
        </select>
      </div>

      {loading && <p className="text-sm text-stone-900">Chargement…</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}

      {!loading && !error && (
        <div className="bg-white rounded-2xl border border-stone-100 shadow-sm overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-stone-50 text-left text-xs uppercase tracking-wide text-stone-900">
              <tr>
                <th className="px-4 py-3 font-medium">Nom</th>
                <th className="px-4 py-3 font-medium">Email</th>
                <th className="px-4 py-3 font-medium">Inscrit le</th>
                <th className="px-4 py-3 font-medium">Dernière connexion</th>
                <th className="px-4 py-3 font-medium">{applicationLabel}</th>
                <th className="px-4 py-3 font-medium">Profil</th>
              </tr>
            </thead>
            <tbody>
              {visible.map(u => (
                <tr
                  key={u.id}
                  onClick={() => router.push(`/admin/utilisateurs/${u.id}`)}
                  className="border-t border-stone-100 cursor-pointer hover:bg-stone-50"
                >
                  <td className="px-4 py-3 font-medium text-stone-900">{u.name || "—"}</td>
                  <td className="px-4 py-3 text-stone-900">{u.email}</td>
                  <td className="px-4 py-3 text-stone-900">{fmtDate(u.createdAt)}</td>
                  <td className="px-4 py-3 text-stone-900">{fmtDate(u.lastLogin)}</td>
                  <td className="px-4 py-3 text-stone-900">{u.applicationsCount}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2 min-w-[140px]">
                      <div className="h-1.5 flex-1 rounded-full bg-stone-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${u.completeness.percent === 100 ? "bg-green-500" : "bg-brand-coral"}`}
                          style={{ width: `${u.completeness.percent}%` }}
                        />
                      </div>
                      <span className="text-xs text-stone-900 w-10 text-right">{u.completeness.percent}%</span>
                    </div>
                  </td>
                </tr>
              ))}
              {visible.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-stone-900">Aucun résultat.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

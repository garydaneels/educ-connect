"use client";
import { useCallback, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";

interface Profile {
  id: string;
  name: string | null;
  email: string;
  role: "STUDENT" | "PROFESSIONAL";
  createdAt: string;
  emailVerified: boolean;
  studentProfile: {
    presentation: string | null;
    schoolName: string | null;
    studyYear: string | null;
    sectorPreference: string | null;
    applicationSlots: number;
    cvPath: string | null;
    letterPath: string | null;
    experiences: string;
    previousStages: string;
  } | null;
  professionalProfile: {
    presentation: string | null;
    sectorPreference: string | null;
    contractType: string | null;
    cvPath: string | null;
    experiences: string;
    qualifications: string;
  } | null;
  applications: { id: string; status: string; createdAt: string; institution: { name: string }; slot: { description: string | null } | null }[];
  jobApplications: { id: string; status: string; createdAt: string; jobOffer: { title: string; institution: { name: string } } }[];
  recentLogins: string[];
  totalLogins: number;
  completeness: { percent: number; missing: string[] };
}

type Form = {
  name: string;
  email: string;
  presentation: string;
  schoolName: string;
  studyYear: string;
  sectorPreference: string;
  contractType: string;
  applicationSlots: string;
};

const fmt = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("fr-BE", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";

const CONTRACT_LABEL: Record<string, string> = {
  ETUDIANT: "Étudiant", CDI: "CDI", CDD: "CDD", INTERIM: "Intérim", AUTRE: "Autre",
};

function parseList(raw: string | undefined | null): string[] {
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr.map(item => {
      if (typeof item === "string") return item;
      if (item && typeof item === "object") {
        return Object.values(item).filter(v => typeof v === "string" && v.trim() !== "").join(" — ");
      }
      return "";
    }).filter(Boolean);
  } catch {
    return [];
  }
}

export default function AdminUserPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const userId = params.id;
  const role = (session?.user as { role?: string } | undefined)?.role;

  const [profile, setProfile] = useState<Profile | null>(null);
  const [loadError, setLoadError] = useState("");
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<Form | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [toast, setToast] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    const r = await fetch(`/api/admin/users/${userId}`);
    const data = await r.json();
    if (!r.ok) {
      setLoadError(data.error || "Erreur de chargement");
      return;
    }
    setProfile(data);
  }, [userId]);

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
    if (status === "authenticated" && role !== "ADMIN") router.push("/");
  }, [status, role, router]);

  useEffect(() => {
    if (status === "authenticated" && role === "ADMIN") load();
  }, [status, role, load]);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  }

  function startEdit() {
    if (!profile) return;
    const p = profile.studentProfile ?? profile.professionalProfile;
    setForm({
      name: profile.name ?? "",
      email: profile.email,
      presentation: p?.presentation ?? "",
      schoolName: profile.studentProfile?.schoolName ?? "",
      studyYear: profile.studentProfile?.studyYear ?? "",
      sectorPreference: p?.sectorPreference ?? "",
      contractType: profile.professionalProfile?.contractType ?? "",
      applicationSlots: String(profile.studentProfile?.applicationSlots ?? ""),
    });
    setFormError("");
    setEditing(true);
  }

  async function save() {
    if (!form || !profile) return;
    setSaving(true);
    setFormError("");
    const body: Record<string, unknown> = {
      name: form.name,
      email: form.email,
      presentation: form.presentation,
      sectorPreference: form.sectorPreference,
    };
    if (profile.role === "STUDENT") {
      body.schoolName = form.schoolName;
      body.studyYear = form.studyYear;
      body.applicationSlots = form.applicationSlots === "" ? undefined : Number(form.applicationSlots);
    } else {
      body.contractType = form.contractType;
    }
    const r = await fetch(`/api/admin/users/${profile.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await r.json();
    setSaving(false);
    if (!r.ok) {
      setFormError(data.error || "Erreur lors de l'enregistrement");
      return;
    }
    setEditing(false);
    await load();
    notify("✓ Profil mis à jour");
  }

  async function removeUser() {
    if (!profile) return;
    setDeleting(true);
    const r = await fetch(`/api/admin/users/${profile.id}`, { method: "DELETE" });
    setDeleting(false);
    if (!r.ok) {
      const data = await r.json().catch(() => ({}));
      notify(`Erreur : ${data.error || "suppression impossible"}`);
      setConfirmDelete(false);
      return;
    }
    router.push(`/admin?tab=${profile.role === "STUDENT" ? "students" : "professionals"}`);
  }

  if (status === "loading" || (status === "authenticated" && role !== "ADMIN")) return null;

  const backHref = profile?.role === "PROFESSIONAL" ? "/admin?tab=professionals" : "/admin?tab=students";
  const isStudent = profile?.role === "STUDENT";
  const cvPath = profile ? (isStudent ? profile.studentProfile?.cvPath : profile.professionalProfile?.cvPath) : null;
  const letterPath = profile?.studentProfile?.letterPath ?? null;
  const experiences = parseList(profile ? (isStudent ? profile.studentProfile?.experiences : profile.professionalProfile?.experiences) : null);
  const previousStages = parseList(profile?.studentProfile?.previousStages);
  const qualifications = parseList(profile?.professionalProfile?.qualifications);

  const inputCls = "w-full h-11 px-3 rounded-xl border border-stone-200 bg-white text-sm text-stone-900 focus:outline-none focus:border-brand-indigo";
  const labelCls = "block text-xs font-medium text-stone-900 mb-1";

  return (
    <>
      <Navbar />

      {toast && (
        <div className="fixed top-5 right-5 z-[200] bg-stone-900 text-white px-5 py-3 rounded-2xl shadow-lg text-sm font-medium">
          {toast}
        </div>
      )}

      <main className="max-w-4xl mx-auto p-4 md:p-6">
        <Link href={backHref} className="inline-flex text-sm text-stone-900 hover:underline mb-4">← Retour à la liste</Link>

        {loadError && <p className="text-red-600 text-sm">{loadError}</p>}
        {!profile && !loadError && <p className="text-sm text-stone-900">Chargement…</p>}

        {profile && (
          <div className="space-y-5">
            {/* En-tête */}
            <div className="bg-white rounded-2xl border border-stone-100 shadow-sm p-5 flex flex-wrap items-start justify-between gap-4">
              <div>
                <span className="inline-block text-xs font-medium px-2 py-0.5 rounded-md bg-brand-lavender text-stone-900 mb-2">
                  {isStudent ? "Étudiant" : "Chercheur d'emploi"}
                </span>
                <h1 className="text-2xl font-medium text-stone-900">{profile.name || "Sans nom"}</h1>
                <p className="text-sm text-stone-900">{profile.email}</p>
                <p className="text-xs text-stone-900 mt-2">
                  Inscrit le {fmt(profile.createdAt)} · Dernière connexion : {fmt(profile.recentLogins[0] ?? null)} · {profile.totalLogins} connexion{profile.totalLogins > 1 ? "s" : ""}
                  {!profile.emailVerified && " · Email non vérifié"}
                </p>
              </div>
              <div className="flex gap-2">
                {!editing && (
                  <button onClick={startEdit} className="h-10 px-4 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-sm font-medium">
                    ✏️ Modifier
                  </button>
                )}
                <button onClick={() => setConfirmDelete(true)} className="h-10 px-4 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 text-sm font-medium">
                  🗑️ Supprimer
                </button>
              </div>
            </div>

            {/* Complétude */}
            <div className="bg-white rounded-2xl border border-stone-100 shadow-sm p-5">
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm font-medium text-stone-900">Profil rempli à {profile.completeness.percent}%</p>
              </div>
              <div className="h-2 rounded-full bg-stone-100 overflow-hidden">
                <div className={`h-full rounded-full ${profile.completeness.percent === 100 ? "bg-green-500" : "bg-brand-coral"}`} style={{ width: `${profile.completeness.percent}%` }} />
              </div>
              {profile.completeness.missing.length > 0 && (
                <p className="text-xs text-stone-900 mt-2">À compléter : {profile.completeness.missing.join(", ")}</p>
              )}
            </div>

            {/* Formulaire d'édition ou fiche */}
            {editing && form ? (
              <div className="bg-white rounded-2xl border border-stone-100 shadow-sm p-5 space-y-4">
                <h2 className="font-medium text-stone-900">Modifier le profil</h2>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className={labelCls}>Nom</label>
                    <input className={inputCls} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
                  </div>
                  <div>
                    <label className={labelCls}>Email (identifiant de connexion)</label>
                    <input type="email" className={inputCls} value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
                  </div>
                  {isStudent && (
                    <>
                      <div>
                        <label className={labelCls}>École</label>
                        <input className={inputCls} value={form.schoolName} onChange={e => setForm({ ...form, schoolName: e.target.value })} />
                      </div>
                      <div>
                        <label className={labelCls}>Année d&apos;études</label>
                        <input className={inputCls} value={form.studyYear} onChange={e => setForm({ ...form, studyYear: e.target.value })} />
                      </div>
                      <div>
                        <label className={labelCls}>Candidatures restantes</label>
                        <input type="number" min={0} max={50} className={inputCls} value={form.applicationSlots} onChange={e => setForm({ ...form, applicationSlots: e.target.value })} />
                      </div>
                    </>
                  )}
                  <div>
                    <label className={labelCls}>Secteur souhaité</label>
                    <input className={inputCls} value={form.sectorPreference} onChange={e => setForm({ ...form, sectorPreference: e.target.value })} />
                  </div>
                  {!isStudent && (
                    <div>
                      <label className={labelCls}>Type de contrat</label>
                      <select className={inputCls} value={form.contractType} onChange={e => setForm({ ...form, contractType: e.target.value })}>
                        <option value="">—</option>
                        {Object.entries(CONTRACT_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                      </select>
                    </div>
                  )}
                </div>
                <div>
                  <label className={labelCls}>Présentation</label>
                  <textarea rows={4} className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white text-sm text-stone-900 focus:outline-none focus:border-brand-indigo" value={form.presentation} onChange={e => setForm({ ...form, presentation: e.target.value })} />
                </div>
                {form.email.trim().toLowerCase() !== profile.email && (
                  <p className="text-xs text-stone-900 bg-amber-50 border border-amber-200 rounded-xl p-3">
                    Vous modifiez l&apos;adresse de connexion. L&apos;utilisateur devra se connecter avec la nouvelle adresse.
                  </p>
                )}
                {formError && <p className="text-sm text-red-600">{formError}</p>}
                <div className="flex gap-2 justify-end">
                  <button onClick={() => { setEditing(false); setFormError(""); }} className="h-10 px-4 rounded-xl border border-stone-200 text-sm text-stone-900 hover:bg-stone-50">Annuler</button>
                  <button onClick={save} disabled={saving} className="h-10 px-4 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-sm font-medium disabled:opacity-50">
                    {saving ? "Enregistrement…" : "Enregistrer"}
                  </button>
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-stone-100 shadow-sm p-5 grid sm:grid-cols-2 gap-4 text-sm">
                {isStudent ? (
                  <>
                    <Field label="École" value={profile.studentProfile?.schoolName} />
                    <Field label="Année d'études" value={profile.studentProfile?.studyYear} />
                    <Field label="Secteur souhaité" value={profile.studentProfile?.sectorPreference} />
                    <Field label="Candidatures restantes" value={String(profile.studentProfile?.applicationSlots ?? 0)} />
                  </>
                ) : (
                  <>
                    <Field label="Secteur souhaité" value={profile.professionalProfile?.sectorPreference} />
                    <Field label="Type de contrat" value={profile.professionalProfile?.contractType ? CONTRACT_LABEL[profile.professionalProfile.contractType] ?? profile.professionalProfile.contractType : null} />
                  </>
                )}
                <div className="sm:col-span-2">
                  <p className="text-xs font-medium text-stone-900 mb-1">Présentation</p>
                  <p className="text-stone-900 whitespace-pre-line">{(isStudent ? profile.studentProfile?.presentation : profile.professionalProfile?.presentation) || "—"}</p>
                </div>
              </div>
            )}

            {/* Documents */}
            <div className="bg-white rounded-2xl border border-stone-100 shadow-sm p-5">
              <h2 className="font-medium text-stone-900 mb-3">Documents</h2>
              <div className="flex flex-wrap gap-2 text-sm">
                {cvPath ? <a href={cvPath} target="_blank" rel="noopener noreferrer" className="px-3 py-2 rounded-xl border border-stone-200 hover:bg-stone-50 text-stone-900">📄 Voir le CV</a> : <span className="text-stone-900">Aucun CV</span>}
                {isStudent && (letterPath
                  ? <a href={letterPath} target="_blank" rel="noopener noreferrer" className="px-3 py-2 rounded-xl border border-stone-200 hover:bg-stone-50 text-stone-900">✉️ Voir la lettre de motivation</a>
                  : <span className="text-stone-900">Aucune lettre de motivation</span>)}
              </div>
            </div>

            {/* Expériences et formations */}
            <div className="grid md:grid-cols-2 gap-5">
              <ListCard title="Expériences" items={experiences} empty="Aucune expérience renseignée" />
              {isStudent
                ? <ListCard title="Stages précédents" items={previousStages} empty="Aucun stage renseigné" />
                : <ListCard title="Qualifications" items={qualifications} empty="Aucune qualification renseignée" />}
            </div>

            {/* Candidatures */}
            <div className="bg-white rounded-2xl border border-stone-100 shadow-sm p-5">
              <h2 className="font-medium text-stone-900 mb-3">{isStudent ? "Candidatures de stage" : "Candidatures emploi"}</h2>
              {isStudent ? (
                profile.applications.length === 0 ? <p className="text-sm text-stone-900">Aucune candidature.</p> : (
                  <ul className="divide-y divide-stone-100 text-sm">
                    {profile.applications.map(a => (
                      <li key={a.id} className="py-2 flex flex-wrap justify-between gap-2">
                        <span className="text-stone-900">{a.institution.name}{a.slot?.description ? ` — ${a.slot.description}` : ""}</span>
                        <span className="text-stone-900">{a.status} · {fmt(a.createdAt)}</span>
                      </li>
                    ))}
                  </ul>
                )
              ) : (
                profile.jobApplications.length === 0 ? <p className="text-sm text-stone-900">Aucune candidature.</p> : (
                  <ul className="divide-y divide-stone-100 text-sm">
                    {profile.jobApplications.map(a => (
                      <li key={a.id} className="py-2 flex flex-wrap justify-between gap-2">
                        <span className="text-stone-900">{a.jobOffer.title} — {a.jobOffer.institution.name}</span>
                        <span className="text-stone-900">{a.status} · {fmt(a.createdAt)}</span>
                      </li>
                    ))}
                  </ul>
                )
              )}
            </div>

            {/* Connexions récentes */}
            <div className="bg-white rounded-2xl border border-stone-100 shadow-sm p-5">
              <h2 className="font-medium text-stone-900 mb-3">Dernières connexions</h2>
              {profile.recentLogins.length === 0 ? (
                <p className="text-sm text-stone-900">Aucune connexion enregistrée depuis la mise en place du suivi.</p>
              ) : (
                <ul className="text-sm text-stone-900 space-y-1">
                  {profile.recentLogins.map((d, i) => <li key={i}>{fmt(d)}</li>)}
                </ul>
              )}
            </div>
          </div>
        )}
      </main>

      {confirmDelete && profile && (
        <div className="fixed inset-0 z-[210] bg-stone-900/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 space-y-4">
            <h2 className="text-lg font-medium text-stone-900">Supprimer ce compte ?</h2>
            <p className="text-sm text-stone-900">
              Le compte de <strong>{profile.name || profile.email}</strong> sera supprimé définitivement, avec son profil,
              ses {profile.applications.length + profile.jobApplications.length} candidature(s), ses messages, ses notifications et ses fichiers (CV, lettre).
              Cette action est irréversible.
            </p>
            <div className="flex gap-2 justify-end">
              <button onClick={() => setConfirmDelete(false)} disabled={deleting} className="h-10 px-4 rounded-xl border border-stone-200 text-sm text-stone-900 hover:bg-stone-50">Annuler</button>
              <button onClick={removeUser} disabled={deleting} className="h-10 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-medium disabled:opacity-50">
                {deleting ? "Suppression…" : "Supprimer définitivement"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function Field({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div>
      <p className="text-xs font-medium text-stone-900 mb-0.5">{label}</p>
      <p className="text-stone-900">{value || "—"}</p>
    </div>
  );
}

function ListCard({ title, items, empty }: { title: string; items: string[]; empty: string }) {
  return (
    <div className="bg-white rounded-2xl border border-stone-100 shadow-sm p-5">
      <h2 className="font-medium text-stone-900 mb-3">{title} <span className="text-xs text-stone-900">({items.length})</span></h2>
      {items.length === 0 ? <p className="text-sm text-stone-900">{empty}</p> : (
        <ul className="list-disc pl-5 text-sm text-stone-900 space-y-1">
          {items.map((it, i) => <li key={i}>{it}</li>)}
        </ul>
      )}
    </div>
  );
}

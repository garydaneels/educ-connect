"use client";
import { useState } from "react";

type Audience = "STUDENT" | "PROFESSIONAL" | "INSTITUTION";

const AUDIENCE_LABEL: Record<Audience, string> = {
  STUDENT: "Étudiants",
  PROFESSIONAL: "Chercheurs d'emploi",
  INSTITUTION: "Institutions",
};

const TEMPLATES: { id: string; label: string; subject: string; body: string; ctaLabel: string; ctaUrl: string; audiences: Audience[]; incompleteOnly: boolean }[] = [
  {
    id: "profil",
    label: "Compléter mon profil (étudiants / chercheurs)",
    subject: "Complétez votre profil Educ-Connect",
    body: "Votre profil n'est pas encore complet. Un profil rempli (présentation, CV, lettre de motivation, expériences) permet aux institutions de mieux vous connaître.\n\nPrenez quelques minutes pour le compléter, cela prend moins de cinq minutes.",
    ctaLabel: "Compléter mon profil",
    ctaUrl: "/student/profile",
    audiences: ["STUDENT", "PROFESSIONAL"],
    incompleteOnly: true,
  },
  {
    id: "nouvelle-institution",
    label: "Nouvelle institution sur la plateforme",
    subject: "Une nouvelle institution vient de rejoindre Educ-Connect",
    body: "Une nouvelle institution vient de rejoindre Educ-Connect et propose des stages dans le secteur social.\n\nDécouvrez-la et voyez si elle correspond à votre parcours.",
    ctaLabel: "Découvrir les institutions",
    ctaUrl: "/student",
    audiences: ["STUDENT", "PROFESSIONAL"],
    incompleteOnly: false,
  },
  {
    id: "visibilite",
    label: "Visibilité pour les institutions",
    subject: "Renforcez la visibilité de votre institution",
    body: "Les étudiants et chercheurs d'emploi du secteur social consultent Educ-Connect chaque semaine.\n\nComplétez le profil de votre institution pour apparaître en meilleure position et recevoir davantage de candidatures pertinentes.",
    ctaLabel: "Compléter mon institution",
    ctaUrl: "/institution",
    audiences: ["INSTITUTION"],
    incompleteOnly: false,
  },
  { id: "vide", label: "Message vide", subject: "", body: "", ctaLabel: "", ctaUrl: "", audiences: [], incompleteOnly: false },
];

const CTA_PRESETS = [
  { value: "", label: "Aucun bouton" },
  { value: "/student/profile", label: "Profil étudiant" },
  { value: "/professional/profile", label: "Profil chercheur d'emploi" },
  { value: "/institution", label: "Espace institution" },
  { value: "/student", label: "Liste des stages (institutions)" },
  { value: "/emploi", label: "Offres d'emploi" },
  { value: "/institutions-accueil", label: "Présentation pour les institutions" },
  { value: "/", label: "Accueil" },
];

const inputCls = "w-full h-11 px-3 rounded-xl border border-stone-200 bg-white text-sm text-stone-900 focus:outline-none focus:border-brand-indigo";
const labelCls = "block text-xs font-medium text-stone-900 mb-1";

export function AnnouncementsPanel() {
  const [audiences, setAudiences] = useState<Audience[]>(["STUDENT", "PROFESSIONAL"]);
  const [incompleteOnly, setIncompleteOnly] = useState(false);
  const [templateId, setTemplateId] = useState("profil");
  const [subject, setSubject] = useState(TEMPLATES[0].subject);
  const [body, setBody] = useState(TEMPLATES[0].body);
  const [ctaLabel, setCtaLabel] = useState(TEMPLATES[0].ctaLabel);
  const [ctaUrl, setCtaUrl] = useState(TEMPLATES[0].ctaUrl);
  const [count, setCount] = useState<{ count: number; byAudience: Record<string, number> } | null>(null);
  const [busy, setBusy] = useState<"" | "count" | "test" | "send">("");
  const [message, setMessage] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  function changed<T>(setter: (v: T) => void) {
    return (v: T) => {
      setter(v);
      setCount(null);
    };
  }

  function applyTemplate(id: string) {
    const t = TEMPLATES.find(x => x.id === id);
    if (!t) return;
    setTemplateId(id);
    setSubject(t.subject);
    setBody(t.body);
    setCtaLabel(t.ctaLabel);
    setCtaUrl(t.ctaUrl);
    if (t.audiences.length) setAudiences(t.audiences);
    setIncompleteOnly(t.incompleteOnly);
    setCount(null);
  }

  function toggleAudience(a: Audience) {
    setCount(null);
    setAudiences(prev => (prev.includes(a) ? prev.filter(x => x !== a) : [...prev, a]));
  }

  function payload(extra: Record<string, unknown>) {
    return { audiences, incompleteOnly, subject, body, ctaLabel, ctaUrl, ...extra };
  }

  async function call(action: "count" | "test" | "send", extra: Record<string, unknown> = {}) {
    setBusy(action);
    setMessage(null);
    const r = await fetch("/api/admin/emails", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload({ action, ...extra })),
    });
    const data = await r.json().catch(() => ({}));
    setBusy("");
    return { ok: r.ok, status: r.status, data };
  }

  async function countRecipients() {
    const res = await call("count");
    if (!res.ok) return setMessage({ type: "error", text: res.data.error || "Erreur" });
    setCount({ count: res.data.count, byAudience: res.data.byAudience });
  }

  async function sendTest() {
    const res = await call("test");
    if (!res.ok) return setMessage({ type: "error", text: res.data.error || "Erreur lors du test" });
    setMessage({ type: res.data.failed ? "error" : "ok", text: res.data.failed ? "Le test n'a pas pu être envoyé. Vérifiez la configuration Resend." : `Test envoyé à ${res.data.to}` });
  }

  async function sendReal() {
    if (!count) return;
    setConfirmOpen(false);
    const res = await call("send", { expectedCount: count.count });
    if (res.status === 409) {
      setCount(null);
      return setMessage({ type: "error", text: res.data.error });
    }
    if (!res.ok) return setMessage({ type: "error", text: res.data.error || "Erreur lors de l'envoi" });
    setCount(null);
    setMessage({
      type: res.data.failed ? "error" : "ok",
      text: `${res.data.sent} email(s) envoyé(s)${res.data.failed ? `, ${res.data.failed} en échec` : ""}.`,
    });
  }

  const previewBody = body.trim() || "(message vide)";
  const canAct = audiences.length > 0 && subject.trim() !== "" && body.trim() !== "";

  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-medium text-stone-900">Envoyer un email</h1>
        <p className="text-sm text-stone-900 mt-0.5">
          Message envoyé aux membres qui n&apos;ont pas désactivé les annonces. Chaque email contient un lien de désabonnement.
        </p>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        {/* Formulaire */}
        <div className="bg-white rounded-2xl border border-stone-100 shadow-sm p-5 space-y-4">
          <div>
            <label className={labelCls}>Modèle</label>
            <select className={inputCls} value={templateId} onChange={e => applyTemplate(e.target.value)}>
              {TEMPLATES.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
          </div>

          <div>
            <p className={labelCls}>Destinataires</p>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(AUDIENCE_LABEL) as Audience[]).map(a => (
                <label key={a} className={`inline-flex items-center gap-2 h-10 px-3 rounded-xl border text-sm cursor-pointer ${audiences.includes(a) ? "border-brand-indigo bg-brand-lavender text-stone-900" : "border-stone-200 text-stone-900"}`}>
                  <input type="checkbox" className="accent-[#374c9c]" checked={audiences.includes(a)} onChange={() => toggleAudience(a)} />
                  {AUDIENCE_LABEL[a]}
                </label>
              ))}
            </div>
            <label className="mt-3 inline-flex items-center gap-2 text-sm text-stone-900">
              <input type="checkbox" className="accent-[#374c9c]" checked={incompleteOnly} onChange={e => changed(setIncompleteOnly)(e.target.checked)} />
              Seulement les profils incomplets (étudiants et chercheurs)
            </label>
          </div>

          <div>
            <label className={labelCls}>Objet</label>
            <input className={inputCls} value={subject} maxLength={150} onChange={e => changed(setSubject)(e.target.value)} />
          </div>

          <div>
            <label className={labelCls}>Message</label>
            <textarea rows={8} maxLength={5000} className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white text-sm text-stone-900 focus:outline-none focus:border-brand-indigo"
              value={body} onChange={e => changed(setBody)(e.target.value)} />
            <p className="text-xs text-stone-900 mt-1">Une ligne vide sépare deux paragraphes. Le prénom du destinataire est ajouté automatiquement.</p>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Bouton (texte)</label>
              <input className={inputCls} value={ctaLabel} maxLength={40} onChange={e => changed(setCtaLabel)(e.target.value)} placeholder="Ex. Compléter mon profil" />
            </div>
            <div>
              <label className={labelCls}>Page du bouton</label>
              <select className={inputCls} value={ctaUrl} onChange={e => changed(setCtaUrl)(e.target.value)}>
                {CTA_PRESETS.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
              </select>
            </div>
          </div>
        </div>

        {/* Aperçu et envoi */}
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-stone-100 shadow-sm p-5">
            <p className="text-xs font-medium text-stone-900 mb-2">Aperçu</p>
            <p className="text-sm font-medium text-stone-900">{subject || "(sans objet)"}</p>
            <p className="text-sm text-stone-900 mt-3 whitespace-pre-line">Bonjour [prénom],{"\n\n"}{previewBody}</p>
            {ctaLabel && ctaUrl && (
              <span className="inline-block mt-4 bg-brand-indigo text-white text-sm px-4 py-2 rounded-xl">{ctaLabel} →</span>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-stone-100 shadow-sm p-5 space-y-3">
            <p className="text-xs font-medium text-stone-900">Envoi</p>
            <div className="flex flex-wrap gap-2">
              <button onClick={countRecipients} disabled={!canAct || !!busy}
                className="h-10 px-4 rounded-xl border border-stone-200 text-sm text-stone-900 hover:bg-stone-50 disabled:opacity-50">
                {busy === "count" ? "Calcul…" : "Calculer les destinataires"}
              </button>
              <button onClick={sendTest} disabled={!canAct || !!busy}
                className="h-10 px-4 rounded-xl border border-stone-200 text-sm text-stone-900 hover:bg-stone-50 disabled:opacity-50">
                {busy === "test" ? "Envoi du test…" : "M'envoyer un test"}
              </button>
            </div>

            {count && (
              <div className="rounded-xl bg-stone-50 border border-stone-200 p-3 text-sm text-stone-900">
                <p className="font-medium">{count.count} destinataire{count.count > 1 ? "s" : ""}</p>
                <p className="text-xs mt-1">
                  {Object.entries(count.byAudience).map(([a, n]) => `${AUDIENCE_LABEL[a as Audience]} : ${n}`).join(" · ")}
                </p>
              </div>
            )}

            <button onClick={() => setConfirmOpen(true)} disabled={!count || count.count === 0 || !!busy}
              className="w-full h-11 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-sm font-medium disabled:opacity-50">
              Envoyer à {count ? count.count : "…"} personne{count && count.count > 1 ? "s" : ""}
            </button>
            {!count && <p className="text-xs text-stone-900">Calculez d&apos;abord les destinataires avant d&apos;envoyer.</p>}

            {message && (
              <p className={`text-sm ${message.type === "ok" ? "text-green-700" : "text-red-600"}`}>{message.text}</p>
            )}
          </div>
        </div>
      </div>

      {confirmOpen && count && (
        <div className="fixed inset-0 z-[210] bg-stone-900/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 space-y-4">
            <h2 className="text-lg font-medium text-stone-900">Envoyer cet email ?</h2>
            <p className="text-sm text-stone-900">
              Il sera envoyé à <strong>{count.count}</strong> personne{count.count > 1 ? "s" : ""} et ne pourra pas être rappelé.
            </p>
            <div className="flex gap-2 justify-end">
              <button onClick={() => setConfirmOpen(false)} className="h-10 px-4 rounded-xl border border-stone-200 text-sm text-stone-900 hover:bg-stone-50">Annuler</button>
              <button onClick={sendReal} className="h-10 px-4 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-sm font-medium">Envoyer maintenant</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

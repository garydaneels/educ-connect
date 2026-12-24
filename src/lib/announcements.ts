import { createHmac, timingSafeEqual } from "crypto";
import { Resend } from "resend";
import { prisma } from "@/lib/prisma";
import { brandedEmail } from "@/lib/email";
import { studentCompleteness, professionalCompleteness } from "@/lib/profile-completeness";

const resend = new Resend(process.env.RESEND_API_KEY);
const FROM = process.env.EMAIL_FROM || "noreply@educ-connect.be";
const BASE = process.env.NEXTAUTH_URL || "http://localhost:3000";

export type Audience = "STUDENT" | "PROFESSIONAL" | "INSTITUTION";
export const AUDIENCES: Audience[] = ["STUDENT", "PROFESSIONAL", "INSTITUTION"];

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

/* ── Désabonnement signé (HMAC) ─────────────────────────────────────── */
function unsubscribeToken(userId: string): string {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error("NEXTAUTH_SECRET manquant");
  return createHmac("sha256", secret).update(`unsub:${userId}`).digest("hex");
}

export function unsubscribeUrl(userId: string): string {
  return `${BASE}/api/emails/unsubscribe?u=${encodeURIComponent(userId)}&t=${unsubscribeToken(userId)}`;
}

export function isValidUnsubscribe(userId: string, token: string): boolean {
  const expected = Buffer.from(unsubscribeToken(userId));
  const given = Buffer.from(token);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

/* ── Destinataires ──────────────────────────────────────────────────── */
export async function findRecipients(audiences: Audience[], incompleteOnly: boolean) {
  const users = await prisma.user.findMany({
    where: { role: { in: audiences }, emailAnnouncements: true },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      studentProfile: true,
      professionalProfile: true,
    },
  });

  return users
    .filter(u => {
      if (!incompleteOnly || u.role === "INSTITUTION") return true;
      const c = u.role === "STUDENT" ? studentCompleteness(u) : professionalCompleteness(u);
      return c.percent < 100;
    })
    .map(u => ({ id: u.id, name: u.name, email: u.email, role: u.role as Audience }));
}

/* ── Rendu ──────────────────────────────────────────────────────────── */
export interface AnnouncementContent {
  subject: string;
  body: string;
  ctaLabel?: string;
  ctaUrl?: string;
}

export function renderAnnouncement(content: AnnouncementContent, recipient: { name: string | null }, unsubUrl: string): string {
  const firstName = recipient.name?.trim().split(/\s+/)[0];
  const greeting = firstName ? `Bonjour ${escapeHtml(firstName)},` : "Bonjour,";
  const paragraphs = content.body
    .split(/\n\s*\n/)
    .map(p => p.trim())
    .filter(Boolean)
    .map(p => `<p style="margin:0 0 14px;color:#1c1917;font-size:15px;line-height:1.6;">${escapeHtml(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
  const cta = content.ctaLabel && content.ctaUrl
    ? `<p style="margin:24px 0 0;"><a href="${escapeHtml(content.ctaUrl)}" style="display:inline-block;background:#374c9c;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:12px;font-weight:600;font-size:14px;">${escapeHtml(content.ctaLabel)} →</a></p>`
    : "";
  const footer = `<p style="margin:28px 0 0;font-size:12px;color:#1c1917;">Vous recevez cet email parce que vous êtes inscrit(e) sur Educ-Connect. <a href="${unsubUrl}" style="color:#374c9c;">Ne plus recevoir ces annonces</a></p>`;
  return brandedEmail(`<p style="margin:0 0 14px;color:#1c1917;font-size:15px;">${greeting}</p>${paragraphs}${cta}${footer}`, content.subject);
}

/* ── Envoi (par lots de 100, un seul appel Resend par lot) ──────────── */
export async function sendAnnouncement(
  recipients: { id: string; name: string | null; email: string }[],
  content: AnnouncementContent,
): Promise<{ sent: number; failed: number }> {
  let sent = 0;
  let failed = 0;

  for (let i = 0; i < recipients.length; i += 100) {
    const chunk = recipients.slice(i, i + 100);
    const payload = chunk.map(r => {
      const unsub = unsubscribeUrl(r.id);
      return {
        from: FROM,
        to: r.email,
        subject: content.subject,
        html: renderAnnouncement(content, r, unsub),
        headers: {
          "List-Unsubscribe": `<${unsub}>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
      };
    });

    const { error } = await resend.batch.send(payload);
    if (error) {
      failed += chunk.length;
      console.error("[announcement] échec de l'envoi par lot", error);
    } else {
      sent += chunk.length;
    }
  }

  return { sent, failed };
}

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { isAdminSession } from "@/lib/admin-guard";
import { rateLimit } from "@/lib/rate-limit";
import { prisma } from "@/lib/prisma";
import { AUDIENCES, Audience, findRecipients, sendAnnouncement, AnnouncementContent } from "@/lib/announcements";

export const maxDuration = 60;

const BASE = process.env.NEXTAUTH_URL || "http://localhost:3000";

function parseContent(data: Record<string, unknown>): AnnouncementContent | string {
  const subject = typeof data.subject === "string" ? data.subject.trim() : "";
  const body = typeof data.body === "string" ? data.body.trim() : "";
  if (!subject || subject.length > 150) return "Objet requis (150 caractères maximum)";
  if (!body || body.length > 5000) return "Message requis (5000 caractères maximum)";

  const ctaLabel = typeof data.ctaLabel === "string" ? data.ctaLabel.trim().slice(0, 40) : "";
  const ctaPath = typeof data.ctaUrl === "string" ? data.ctaUrl.trim() : "";
  let ctaUrl: string | undefined;
  if (ctaLabel && ctaPath) {
    // Uniquement des chemins internes du site
    if (!/^\/[A-Za-z0-9/_-]*$/.test(ctaPath)) return "Lien de bouton invalide";
    ctaUrl = `${BASE}${ctaPath}`;
  }
  return { subject, body, ctaLabel: ctaLabel || undefined, ctaUrl };
}

export async function POST(req: NextRequest) {
  if (!(await isAdminSession())) return NextResponse.json({ error: "Non autorisé" }, { status: 403 });
  const session = await getServerSession(authOptions);
  const adminId = (session?.user as { id?: string } | undefined)?.id;
  if (!adminId) return NextResponse.json({ error: "Non autorisé" }, { status: 403 });

  const data = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!data) return NextResponse.json({ error: "Requête invalide" }, { status: 400 });

  const action = data.action;
  if (action !== "count" && action !== "test" && action !== "send") {
    return NextResponse.json({ error: "Action invalide" }, { status: 400 });
  }

  const audiences = Array.isArray(data.audiences)
    ? (data.audiences as unknown[]).filter((a): a is Audience => AUDIENCES.includes(a as Audience))
    : [];
  if (audiences.length === 0) return NextResponse.json({ error: "Choisissez au moins un destinataire" }, { status: 400 });
  const incompleteOnly = data.incompleteOnly === true;

  const content = parseContent(data);
  if (typeof content === "string") return NextResponse.json({ error: content }, { status: 400 });

  if (action === "count") {
    const recipients = await findRecipients(audiences, incompleteOnly);
    const byAudience = Object.fromEntries(audiences.map(a => [a, recipients.filter(r => r.role === a).length]));
    return NextResponse.json({ count: recipients.length, byAudience });
  }

  if (action === "test") {
    if (!(await rateLimit(`admin-email-test:${adminId}`, 20, 3600))) {
      return NextResponse.json({ error: "Trop de tests, réessayez plus tard" }, { status: 429 });
    }
    const admin = await prisma.user.findUnique({ where: { id: adminId }, select: { id: true, name: true, email: true } });
    if (!admin) return NextResponse.json({ error: "Compte admin introuvable" }, { status: 400 });
    const result = await sendAnnouncement([admin], content);
    return NextResponse.json({ ...result, to: admin.email });
  }

  // action === "send" : envoi réel, seulement si le nombre de destinataires correspond au comptage affiché
  if (!(await rateLimit(`admin-email-send:${adminId}`, 5, 3600))) {
    return NextResponse.json({ error: "Trop d'envois récents, réessayez plus tard" }, { status: 429 });
  }
  const recipients = await findRecipients(audiences, incompleteOnly);
  if (typeof data.expectedCount !== "number" || data.expectedCount !== recipients.length) {
    return NextResponse.json(
      { error: `Le nombre de destinataires a changé (${recipients.length}). Recalculez avant d'envoyer.`, count: recipients.length },
      { status: 409 },
    );
  }
  const result = await sendAnnouncement(recipients, content);
  return NextResponse.json({ ...result, total: recipients.length });
}

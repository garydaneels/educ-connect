import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isValidUnsubscribe } from "@/lib/announcements";

function page(title: string, message: string, status: number) {
  const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head>
<body style="margin:0;padding:48px 16px;background:#f9fafb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;text-align:center;">
<div style="max-width:480px;margin:0 auto;background:#fff;border-radius:16px;padding:32px;box-shadow:0 1px 3px rgba(0,0,0,.08);">
<p style="margin:0 0 12px;font-size:20px;font-weight:600;color:#1c1917;">${title}</p>
<p style="margin:0;font-size:15px;color:#1c1917;line-height:1.6;">${message}</p>
</div></body></html>`;
  return new NextResponse(html, { status, headers: { "Content-Type": "text/html; charset=utf-8" } });
}

async function unsubscribe(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get("u") ?? "";
  const token = req.nextUrl.searchParams.get("t") ?? "";
  if (!userId || !token || !isValidUnsubscribe(userId, token)) {
    return page("Lien invalide", "Ce lien de désabonnement n'est pas valide. Contactez-nous à edu-connect@outlook.be.", 400);
  }
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
  if (user) {
    await prisma.user.update({ where: { id: userId }, data: { emailAnnouncements: false } });
  }
  return page("Désabonnement confirmé", "Vous ne recevrez plus les annonces d'Educ-Connect. Vous continuerez à recevoir les emails liés à votre compte (candidatures, messages, etc.).", 200);
}

// GET : clic dans l'email. POST : désabonnement en un clic (en-tête List-Unsubscribe-Post).
export async function GET(req: NextRequest) {
  return unsubscribe(req);
}

export async function POST(req: NextRequest) {
  return unsubscribe(req);
}

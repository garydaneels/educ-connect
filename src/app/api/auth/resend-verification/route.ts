import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { sendEmailVerification } from "@/lib/email";
import { rateLimit, getIp } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  // Limite par IP et par adresse : évite l'envoi d'emails en boucle
  if (!(await rateLimit(getIp(req), 10, 15 * 60))) {
    return NextResponse.json({ error: "Trop de tentatives. Réessayez plus tard." }, { status: 429 });
  }
  const { email } = await req.json();
  if (!email) return NextResponse.json({ error: "Email requis" }, { status: 400 });
  if (!(await rateLimit("resend-verif:" + String(email).toLowerCase(), 3, 60 * 60))) {
    return NextResponse.json({ ok: true });
  }

  const user = await prisma.user.findUnique({ where: { email } });
  // Toujours répondre OK pour ne pas révéler si l'email existe
  if (!user || user.emailVerified) return NextResponse.json({ ok: true });

  const token = crypto.randomBytes(32).toString("hex");
  await prisma.user.update({ where: { id: user.id }, data: { emailVerificationToken: token } });
  sendEmailVerification(email, user.name || email, token).catch(() => {});

  return NextResponse.json({ ok: true });
}

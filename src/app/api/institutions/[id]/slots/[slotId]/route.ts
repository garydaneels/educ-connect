import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string; slotId: string }> }) {
  const { id, slotId } = await params;
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });

  const user = session.user as { id: string; role: string };
  const institution = await prisma.institution.findFirst({ where: { id, userId: user.id } });
  if (!institution) return NextResponse.json({ error: "Non autorisé" }, { status: 403 });

  const slot = await prisma.internshipSlot.findUnique({ where: { id: slotId } });
  if (!slot || slot.institutionId !== id) return NextResponse.json({ error: "Introuvable" }, { status: 404 });

  // Les stages en cours sont dissociés du slot (pas supprimés)
  await prisma.application.updateMany({
    where: { slotId, stageStatus: "ONGOING" },
    data: { slotId: null },
  });

  // Supprimer les sous-enregistrements des candidatures restantes avant de les supprimer
  const toDelete = await prisma.application.findMany({
    where: { slotId },
    select: { id: true },
  });
  const appIds = toDelete.map(a => a.id);

  if (appIds.length > 0) {
    await prisma.stageEvaluation.deleteMany({ where: { applicationId: { in: appIds } } });
    await prisma.stageDocument.deleteMany({ where: { applicationId: { in: appIds } } });
    await prisma.unavailability.deleteMany({ where: { applicationId: { in: appIds } } });
    await prisma.scheduleRequest.deleteMany({ where: { applicationId: { in: appIds } } });
    await prisma.message.deleteMany({ where: { applicationId: { in: appIds } } });
    await prisma.application.deleteMany({ where: { id: { in: appIds } } });
  }

  await prisma.internshipSlot.delete({ where: { id: slotId } });
  return NextResponse.json({ ok: true });
}

// Mise à jour du nombre de places (utile surtout pour les places permanentes)
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string; slotId: string }> }) {
  const { id, slotId } = await params;
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });

  const user = session.user as { id: string; role: string };
  const institution = await prisma.institution.findFirst({ where: { id, userId: user.id } });
  if (!institution) return NextResponse.json({ error: "Non autorisé" }, { status: 403 });

  const slot = await prisma.internshipSlot.findUnique({ where: { id: slotId } });
  if (!slot || slot.institutionId !== id) return NextResponse.json({ error: "Introuvable" }, { status: 404 });

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Requête invalide" }, { status: 400 });

  const isInt = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v);
  let totalPlaces = slot.totalPlaces;
  let availablePlaces = slot.availablePlaces;

  if (body.totalPlaces !== undefined) {
    if (!isInt(body.totalPlaces) || body.totalPlaces < 1 || body.totalPlaces > 1000) {
      return NextResponse.json({ error: "Nombre de places invalide (1-1000)" }, { status: 400 });
    }
    // Les places déjà prises restent prises : on ajuste les places disponibles de la différence
    const taken = slot.totalPlaces - slot.availablePlaces;
    totalPlaces = body.totalPlaces;
    availablePlaces = Math.max(0, Math.min(totalPlaces, totalPlaces - taken));
  }

  if (body.availablePlaces !== undefined) {
    if (!isInt(body.availablePlaces) || body.availablePlaces < 0 || body.availablePlaces > totalPlaces) {
      return NextResponse.json({ error: `Places disponibles invalides (0 à ${totalPlaces})` }, { status: 400 });
    }
    availablePlaces = body.availablePlaces;
  }

  const updated = await prisma.internshipSlot.update({
    where: { id: slotId },
    data: { totalPlaces, availablePlaces },
  });
  return NextResponse.json(updated);
}

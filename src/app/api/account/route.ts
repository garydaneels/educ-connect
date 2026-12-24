import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deleteFromStorage } from "@/lib/storage";
import { rateLimit, getIp } from "@/lib/rate-limit";

// Rôles pouvant supprimer leur compte eux-mêmes. Les institutions passent par une demande
// (abonnements, offres et paiements à régulariser).
const SELF_DELETE_ROLES = ["STUDENT", "PROFESSIONAL"];

async function currentUser() {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id) return null;
  return { id: user.id, role: user.role ?? "" };
}

// Export des données personnelles (droit d'accès et de portabilité)
export async function GET() {
  const me = await currentUser();
  if (!me) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });

  const user = await prisma.user.findUnique({
    where: { id: me.id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      createdAt: true,
      emailAnnouncements: true,
      studentProfile: {
        select: {
          presentation: true,
          experiences: true,
          previousStages: true,
          stageStartDate: true,
          stageEndDate: true,
          stageMaxHours: true,
          studyYear: true,
          schoolName: true,
          sectorPreference: true,
          createdAt: true,
        },
      },
      professionalProfile: {
        select: {
          presentation: true,
          experiences: true,
          qualifications: true,
          sectorPreference: true,
          contractType: true,
          createdAt: true,
        },
      },
      applications: {
        select: {
          status: true,
          message: true,
          createdAt: true,
          institution: { select: { name: true } },
        },
      },
      jobApplications: {
        select: {
          status: true,
          message: true,
          createdAt: true,
          jobOffer: { select: { title: true } },
        },
      },
      loginEvents: { select: { createdAt: true }, orderBy: { createdAt: "desc" } },
    },
  });
  if (!user) return NextResponse.json({ error: "Utilisateur introuvable" }, { status: 404 });

  const payload = {
    exportedAt: new Date().toISOString(),
    compte: {
      nom: user.name,
      email: user.email,
      role: user.role,
      inscrit_le: user.createdAt,
      emails_annonces: user.emailAnnouncements,
    },
    profil_etudiant: user.studentProfile,
    profil_professionnel: user.professionalProfile,
    candidatures_stage: user.applications.map(a => ({
      institution: a.institution.name,
      statut: a.status,
      message: a.message,
      date: a.createdAt,
    })),
    candidatures_emploi: user.jobApplications.map(a => ({
      offre: a.jobOffer.title,
      statut: a.status,
      message: a.message,
      date: a.createdAt,
    })),
    connexions: user.loginEvents.map(e => e.createdAt),
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="mes-donnees-educ-connect.json"',
      "Cache-Control": "no-store",
    },
  });
}

// Suppression définitive du compte, après confirmation du mot de passe
export async function DELETE(req: NextRequest) {
  const me = await currentUser();
  if (!me) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  if (!SELF_DELETE_ROLES.includes(me.role)) {
    return NextResponse.json(
      { error: "Pour supprimer un compte institution, contactez-nous par email." },
      { status: 403 }
    );
  }
  if (!(await rateLimit(`account-delete:${getIp(req)}`, 5, 60 * 60))) {
    return NextResponse.json({ error: "Trop de tentatives, réessayez plus tard." }, { status: 429 });
  }

  const body = await req.json().catch(() => ({}));
  const password = typeof body.password === "string" ? body.password : "";
  if (!password) return NextResponse.json({ error: "Mot de passe requis" }, { status: 400 });

  const user = await prisma.user.findUnique({
    where: { id: me.id },
    select: {
      id: true,
      password: true,
      applications: { select: { id: true, status: true, slotId: true } },
      studentProfile: { select: { cvPath: true, letterPath: true, conventionPath: true } },
      professionalProfile: { select: { cvPath: true } },
    },
  });
  if (!user) return NextResponse.json({ error: "Utilisateur introuvable" }, { status: 404 });

  const valid = await bcrypt.compare(password, user.password);
  if (!valid) return NextResponse.json({ error: "Mot de passe incorrect" }, { status: 403 });

  await prisma.$transaction(async (tx) => {
    // Rendre leur place aux créneaux pour les candidatures encore en attente
    for (const app of user.applications) {
      if (app.slotId && app.status === "PENDING") {
        await tx.internshipSlot.update({
          where: { id: app.slotId },
          data: { availablePlaces: { increment: 1 } },
        }).catch(() => {});
      }
    }
    await tx.application.deleteMany({ where: { studentId: user.id } });
    await tx.studentProfile.deleteMany({ where: { userId: user.id } });
    await tx.professionalProfile.deleteMany({ where: { userId: user.id } });
    // Notifications, candidatures emploi et journal de connexion sont supprimés en cascade
    await tx.user.delete({ where: { id: user.id } });
  });

  // Fichiers stockés : suppression best-effort après le commit
  const files = [
    user.studentProfile?.cvPath,
    user.studentProfile?.letterPath,
    user.studentProfile?.conventionPath,
    user.professionalProfile?.cvPath,
  ].filter((p): p is string => !!p);
  await Promise.all(files.map(f => deleteFromStorage(f).catch(() => {})));

  return NextResponse.json({ ok: true });
}

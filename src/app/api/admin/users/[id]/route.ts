import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isAdminSession } from "@/lib/admin-guard";
import { deleteFromStorage } from "@/lib/storage";
import { studentCompleteness, professionalCompleteness } from "@/lib/profile-completeness";

const MANAGED_ROLES = ["STUDENT", "PROFESSIONAL"];

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  if (!(await isAdminSession())) return NextResponse.json({ error: "Non autorisé" }, { status: 403 });
  const { id } = await params;

  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      createdAt: true,
      emailVerified: true,
      studentProfile: true,
      professionalProfile: true,
      applications: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          status: true,
          createdAt: true,
          institution: { select: { name: true } },
          slot: { select: { description: true } },
        },
      },
      jobApplications: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          status: true,
          createdAt: true,
          jobOffer: { select: { title: true, institution: { select: { name: true } } } },
        },
      },
      loginEvents: { orderBy: { createdAt: "desc" }, take: 10, select: { createdAt: true } },
      _count: { select: { loginEvents: true } },
    },
  });

  if (!user || !MANAGED_ROLES.includes(user.role)) {
    return NextResponse.json({ error: "Utilisateur introuvable" }, { status: 404 });
  }

  const completeness = user.role === "STUDENT"
    ? studentCompleteness(user)
    : professionalCompleteness(user);

  return NextResponse.json({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
    emailVerified: user.emailVerified,
    studentProfile: user.studentProfile,
    professionalProfile: user.professionalProfile,
    applications: user.applications,
    jobApplications: user.jobApplications,
    recentLogins: user.loginEvents.map(e => e.createdAt),
    totalLogins: user._count.loginEvents,
    completeness,
  });
}

// Champs modifiables par l'admin (les valeurs absentes du corps ne sont pas touchées)
function clean(value: unknown, max: number): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== "string") throw new Error("Valeur invalide");
  const trimmed = value.trim();
  if (trimmed.length > max) throw new Error(`Texte trop long (max ${max} caractères)`);
  return trimmed === "" ? null : trimmed;
}

export async function PATCH(req: NextRequest, { params }: Params) {
  if (!(await isAdminSession())) return NextResponse.json({ error: "Non autorisé" }, { status: 403 });
  const { id } = await params;

  const existing = await prisma.user.findUnique({ where: { id }, select: { id: true, role: true, email: true } });
  if (!existing || !MANAGED_ROLES.includes(existing.role)) {
    return NextResponse.json({ error: "Utilisateur introuvable" }, { status: 404 });
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Requête invalide" }, { status: 400 });

  try {
    const userData: { name?: string | null; email?: string } = {};
    const profileData: Record<string, string | null> = {};

    const name = clean(body.name, 120);
    if (name !== undefined) userData.name = name;

    if (body.email !== undefined) {
      const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return NextResponse.json({ error: "Adresse email invalide" }, { status: 400 });
      }
      if (email !== existing.email) {
        const taken = await prisma.user.findUnique({ where: { email }, select: { id: true } });
        if (taken) return NextResponse.json({ error: "Cette adresse email est déjà utilisée" }, { status: 409 });
        userData.email = email;
      }
    }

    for (const key of ["presentation", "schoolName", "studyYear", "sectorPreference", "contractType"] as const) {
      const max = key === "presentation" ? 2000 : 200;
      const value = clean(body[key], max);
      if (value !== undefined) profileData[key] = value;
    }

    let applicationSlots: number | undefined;
    if (body.applicationSlots !== undefined) {
      const n = Number(body.applicationSlots);
      if (!Number.isInteger(n) || n < 0 || n > 50) {
        return NextResponse.json({ error: "Nombre de candidatures invalide (0-50)" }, { status: 400 });
      }
      applicationSlots = n;
    }

    const isStudent = existing.role === "STUDENT";
    // Les champs spécifiques à un profil ne doivent pas être écrits dans le profil de l'autre rôle
    if (isStudent) delete profileData.contractType;
    else { delete profileData.schoolName; delete profileData.studyYear; }

    await prisma.user.update({
      where: { id },
      data: {
        ...userData,
        ...(Object.keys(profileData).length || applicationSlots !== undefined
          ? isStudent
            ? {
                studentProfile: {
                  upsert: {
                    create: { ...profileData, ...(applicationSlots !== undefined ? { applicationSlots } : {}) },
                    update: { ...profileData, ...(applicationSlots !== undefined ? { applicationSlots } : {}) },
                  },
                },
              }
            : {
                professionalProfile: {
                  upsert: {
                    create: profileData,
                    update: profileData,
                  },
                },
              }
          : {}),
      },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erreur";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  if (!(await isAdminSession())) return NextResponse.json({ error: "Non autorisé" }, { status: 403 });
  const { id } = await params;

  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      role: true,
      applications: { select: { id: true, status: true, slotId: true } },
      studentProfile: { select: { cvPath: true, letterPath: true, conventionPath: true } },
      professionalProfile: { select: { cvPath: true } },
    },
  });
  if (!user || !MANAGED_ROLES.includes(user.role)) {
    return NextResponse.json({ error: "Utilisateur introuvable" }, { status: 404 });
  }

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
    // Les candidatures suppriment en cascade messages, documents, évaluations et disponibilités
    await tx.application.deleteMany({ where: { studentId: id } });
    await tx.studentProfile.deleteMany({ where: { userId: id } });
    await tx.professionalProfile.deleteMany({ where: { userId: id } });
    // Notifications, intérêts, candidatures emploi et journal de connexion sont supprimés en cascade
    await tx.user.delete({ where: { id } });
  });

  // Fichiers stockés (CV, lettre, convention) : suppression best-effort après le commit
  const files = [
    user.studentProfile?.cvPath,
    user.studentProfile?.letterPath,
    user.studentProfile?.conventionPath,
    user.professionalProfile?.cvPath,
  ].filter((p): p is string => !!p);
  await Promise.all(files.map(f => deleteFromStorage(f).catch(() => {})));

  return NextResponse.json({ ok: true });
}

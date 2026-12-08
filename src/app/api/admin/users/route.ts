import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isAdminSession } from "@/lib/admin-guard";
import { studentCompleteness, professionalCompleteness } from "@/lib/profile-completeness";

const ROLES = ["STUDENT", "PROFESSIONAL"] as const;

export async function GET(req: NextRequest) {
  if (!(await isAdminSession())) return NextResponse.json({ error: "Non autorisé" }, { status: 403 });

  const role = req.nextUrl.searchParams.get("role");
  if (!role || !(ROLES as readonly string[]).includes(role)) {
    return NextResponse.json({ error: "Rôle invalide" }, { status: 400 });
  }

  const users = await prisma.user.findMany({
    where: { role },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      email: true,
      createdAt: true,
      studentProfile: true,
      professionalProfile: true,
      _count: { select: { applications: true, jobApplications: true } },
      loginEvents: { orderBy: { createdAt: "desc" }, take: 1, select: { createdAt: true } },
    },
  });

  return NextResponse.json(
    users.map(u => ({
      id: u.id,
      name: u.name,
      email: u.email,
      createdAt: u.createdAt,
      lastLogin: u.loginEvents[0]?.createdAt ?? null,
      applicationsCount: role === "STUDENT" ? u._count.applications : u._count.jobApplications,
      completeness: role === "STUDENT"
        ? studentCompleteness(u)
        : professionalCompleteness(u),
    }))
  );
}

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isAdminSession } from "@/lib/admin-guard";

const TZ = "Europe/Brussels";
const SIGNUP_ROLES = ["STUDENT", "PROFESSIONAL", "INSTITUTION"];

// Date locale (Bruxelles) au format YYYY-MM-DD
function brusselsDay(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

export async function GET(req: NextRequest) {
  if (!(await isAdminSession())) return NextResponse.json({ error: "Non autorisé" }, { status: 403 });

  const requested = parseInt(req.nextUrl.searchParams.get("days") ?? "30", 10);
  const days = Number.isInteger(requested) ? Math.min(Math.max(requested, 1), 365) : 30;

  // Liste des jours affichés (du plus ancien au plus récent)
  const dayList: string[] = [];
  for (let i = days - 1; i >= 0; i--) {
    dayList.push(brusselsDay(new Date(Date.now() - i * 86400000)));
  }
  // Marge de 2 h pour couvrir le début du premier jour selon le fuseau
  const since = new Date(Date.now() - days * 86400000 - 2 * 3600000);

  const [loginRows, signupRows, roleCounts, trackingStart, periodTotals] = await Promise.all([
    prisma.$queryRaw<{ day: string; logins: number; uniqueUsers: number }[]>`
      SELECT to_char((("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE ${TZ})::date, 'YYYY-MM-DD') AS day,
             COUNT(*)::int AS logins,
             COUNT(DISTINCT "userId")::int AS "uniqueUsers"
      FROM "LoginEvent"
      WHERE "createdAt" >= ${since}
      GROUP BY 1
    `,
    prisma.$queryRaw<{ day: string; role: string; count: number }[]>`
      SELECT to_char((("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE ${TZ})::date, 'YYYY-MM-DD') AS day,
             role,
             COUNT(*)::int AS count
      FROM "User"
      WHERE "createdAt" >= ${since}
      GROUP BY 1, 2
    `,
    prisma.user.groupBy({ by: ["role"], _count: { _all: true } }),
    prisma.loginEvent.findFirst({ orderBy: { createdAt: "asc" }, select: { createdAt: true } }),
    prisma.$queryRaw<{ logins: number; uniqueUsers: number }[]>`
      SELECT COUNT(*)::int AS logins, COUNT(DISTINCT "userId")::int AS "uniqueUsers"
      FROM "LoginEvent"
      WHERE "createdAt" >= ${since}
    `,
  ]);

  const loginMap = new Map(loginRows.map(r => [r.day, r]));
  const signupMap = new Map<string, Record<string, number>>();
  for (const r of signupRows) {
    const entry = signupMap.get(r.day) ?? {};
    entry[r.role] = r.count;
    signupMap.set(r.day, entry);
  }

  const series = dayList.map(day => {
    const l = loginMap.get(day);
    const s = signupMap.get(day) ?? {};
    return {
      day,
      logins: l?.logins ?? 0,
      uniqueUsers: l?.uniqueUsers ?? 0,
      signups: SIGNUP_ROLES.reduce((acc, role) => acc + (s[role] ?? 0), 0),
      signupsByRole: Object.fromEntries(SIGNUP_ROLES.map(role => [role, s[role] ?? 0])),
    };
  });

  const usersByRole = Object.fromEntries(roleCounts.map(r => [r.role, r._count._all]));
  const signupsInPeriod = series.reduce((acc, d) => acc + d.signups, 0);

  return NextResponse.json({
    days,
    series,
    totals: {
      usersByRole,
      usersAll: roleCounts.reduce((acc, r) => acc + r._count._all, 0),
      loginsInPeriod: periodTotals[0]?.logins ?? 0,
      uniqueUsersInPeriod: periodTotals[0]?.uniqueUsers ?? 0,
      signupsInPeriod,
    },
    trackingSince: trackingStart?.createdAt ?? null,
  });
}

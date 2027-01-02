import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Administration",
  robots: { index: false, follow: false },
};

// Contrôle côté serveur pour toutes les pages /admin/* : le code des pages n'est
// jamais envoyé à un visiteur qui n'est pas administrateur.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  const role = (session.user as { role?: string } | undefined)?.role;
  if (role !== "ADMIN") redirect("/");
  return <>{children}</>;
}

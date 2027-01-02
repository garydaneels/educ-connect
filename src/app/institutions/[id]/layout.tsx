import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";

// Titre et description propres à chaque fiche d'institution, uniquement pour les institutions visibles.
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const institution = await prisma.institution.findFirst({
    where: { id, status: "ACTIVE" },
    select: { name: true, commune: true, description: true },
  });
  if (!institution) return { title: "Institution introuvable" };
  const description = institution.description?.trim()
    ? institution.description.trim().slice(0, 155)
    : `${institution.name} à ${institution.commune} : stages et offres d'emploi en éducation spécialisée.`;
  return { title: `${institution.name} à ${institution.commune}`, description };
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

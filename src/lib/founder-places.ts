import { prisma } from "@/lib/prisma";
import { FOUNDER_PLACES } from "@/lib/founder-constants";

// Une place est prise dès que l'abonnement annuel au tarif fondateur a été payé (activé).
// Un abonnement expiré reste compté : la place reste attribuée à l'institution.
export async function getFounderPlaces() {
  const taken = await prisma.subscription.count({
    where: { founderPrice: true, status: { in: ["ACTIVE", "EXPIRED"] } },
  });
  return { total: FOUNDER_PLACES, taken, remaining: Math.max(0, FOUNDER_PLACES - taken) };
}

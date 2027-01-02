import { NextResponse } from "next/server";
import { getFounderPlaces } from "@/lib/founder-places";

export const dynamic = "force-dynamic";

// Compteur public des places au tarif fondateur : uniquement des nombres, aucune donnée personnelle.
export async function GET() {
  const places = await getFounderPlaces();
  return NextResponse.json(places, { headers: { "Cache-Control": "no-store" } });
}

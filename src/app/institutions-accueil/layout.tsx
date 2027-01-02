import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Répertoire des institutions",
  description: "Trouvez une institution sociale en Belgique francophone : secteur, commune, places de stage et offres d'emploi.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

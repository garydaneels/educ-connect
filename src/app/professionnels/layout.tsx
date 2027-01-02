import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Emplois pour éducateur.rices",
  description: "Trouvez un CDI, un CDD ou une mission en éducation spécialisée en Belgique francophone.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

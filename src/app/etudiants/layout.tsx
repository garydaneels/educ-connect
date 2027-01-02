import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Stages et jobs étudiants",
  description: "Trouvez un stage ou un job étudiant en éducation spécialisée en Belgique francophone.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Connexion",
  description: "Connectez-vous à votre espace Educ-Connect : étudiant.es, éducateur.rices et institutions.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Créer un compte",
  description: "Créez votre compte Educ-Connect pour trouver un stage, un emploi ou des candidats en éducation spécialisée.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

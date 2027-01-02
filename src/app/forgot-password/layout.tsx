import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Mot de passe oublié",
  description: "Recevez un lien pour réinitialiser votre mot de passe Educ-Connect.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

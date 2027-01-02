import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Candidatures aux offres d'emploi",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Étudiant.es candidat.es",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

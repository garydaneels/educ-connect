import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Mon espace professionnel.le",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Profil de l'institution",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

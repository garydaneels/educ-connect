import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Tableau de bord institution",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

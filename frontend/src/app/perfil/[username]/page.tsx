import type { Metadata } from "next";
import { UserProfileClient } from "@/components/profile/UserProfileClient";

interface ProfilePageProps {
  params: Promise<{ username: string }>;
}

export async function generateMetadata({
  params,
}: ProfilePageProps): Promise<Metadata> {
  const { username } = await params;
  const clean = decodeURIComponent(username).replace(/^@+/, "");
  return {
    title: `@${clean}`,
    description: `Progresso em Leonida, outfits, garagem, fotos e vídeos aprovados de @${clean} no VC Guide.`,
    alternates: {
      canonical: `/perfil/${encodeURIComponent(clean)}`,
    },
    robots: {
      index: false,
      follow: true,
    },
  };
}

export default async function UserProfilePage({ params }: ProfilePageProps) {
  const { username } = await params;
  const clean = decodeURIComponent(username).replace(/^@+/, "");
  return <UserProfileClient username={clean} />;
}

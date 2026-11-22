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
    title: `@${clean} — Perfil GTA6Maps Brasil`,
    description: `Veja o progresso em Leonida, fotos aprovadas e guias em vídeo de @${clean} no GTA6Maps Brasil.`,
  };
}

export default async function UserProfilePage({ params }: ProfilePageProps) {
  const { username } = await params;
  const clean = decodeURIComponent(username).replace(/^@+/, "");
  return <UserProfileClient username={clean} />;
}

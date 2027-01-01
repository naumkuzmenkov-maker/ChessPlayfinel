import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ code: string }> };

/** Ссылка-приглашение: /play/ABC123 → главная с автоматическим входом в партию. */
export default async function PlayPage({ params }: Props) {
  const { code } = await params;
  const clean = code.trim().toUpperCase().slice(0, 6);
  redirect(`/?join=${encodeURIComponent(clean)}`);
}

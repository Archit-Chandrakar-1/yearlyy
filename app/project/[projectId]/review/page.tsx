// Responsibility: the owner's review story is not built yet, so this opens the insights instead.
import { redirect } from "next/navigation";

export default async function MyReviewPage({ params }: { params: Promise<{ projectId: string }> }) {
  redirect(`/project/${(await params).projectId}/insights`);
}

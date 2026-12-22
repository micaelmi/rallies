import { PageFrame } from "@/components/shared/page-frame";
import { UmpireAssignments } from "@/components/tournaments/umpire-assignments";

export default async function UmpireAssignmentsPage({ searchParams }: {
  searchParams: Promise<{ tournamentId?: string }>;
}) {
  const { tournamentId } = await searchParams;
  return <PageFrame className="py-10"><UmpireAssignments tournamentId={tournamentId} /></PageFrame>;
}

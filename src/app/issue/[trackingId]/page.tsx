import { IssueDetailClient } from '@/components/IssueDetailClient';

export default async function IssueDetailPage({
  params,
}: {
  params: Promise<{ trackingId: string }>;
}) {
  const { trackingId } = await params;
  return <IssueDetailClient trackingId={trackingId} />;
}

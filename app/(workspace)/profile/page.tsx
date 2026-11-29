import { redirect } from "next/navigation";
import { ProfileView } from "@/components/profile-view";
import { getProfileData } from "@/lib/cache";
import { requireRole } from "@/lib/db";

export default async function Profile({
  searchParams,
}: {
  searchParams: Promise<{ setup?: string }>;
}) {
  await requireRole("exporter");
  const data = await getProfileData();
  if (!data) redirect("/onboard");
  const { setup } = await searchParams;
  return (
    <ProfileView
      exporter={data.exporter}
      sources={data.sources}
      initialStartFresh={setup === "1"}
    />
  );
}

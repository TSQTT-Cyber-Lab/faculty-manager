import { redirect } from "next/navigation";
import { getCurrentUser } from "./auth";
import { getSnapshot } from "./data";

/** Shared loader for pages: the signed-in user plus the data they may see for the chosen semester. */
export async function loadPage(searchParams: Promise<{ hk?: string }>) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { hk } = await searchParams;
  return { user, snap: await getSnapshot(user, hk) };
}

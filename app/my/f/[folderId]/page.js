import { requireUser } from "@/lib/auth";
import MyShelf from "@/components/MyShelf";

export const dynamic = "force-dynamic";
export const metadata = { title: "My files · StudyKaro" };

export default async function MyFolder({ params }) {
  const { folderId } = await params;
  return <MyShelf user={await requireUser(`/my/f/${folderId}`)} folderId={folderId} />;
}

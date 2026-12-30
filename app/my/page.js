import { requireUser } from "@/lib/auth";
import MyShelf from "@/components/MyShelf";

export const dynamic = "force-dynamic";
export const metadata = { title: "My files · StudyKaro" };

export default async function MyFiles() {
  return <MyShelf user={await requireUser("/my")} />;
}

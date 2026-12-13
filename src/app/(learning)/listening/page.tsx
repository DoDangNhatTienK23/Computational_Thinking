import { redirect } from "next/navigation";
import { ListeningHome } from "@/components/listening-home";
import { requestLanguage } from "@/server/language";

export async function generateMetadata() {
  return { title: (await requestLanguage()).t("Tổng quan Listening", "Listening overview") };
}

export default async function ListeningRoute({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // Liên kết cũ mở bài ngay tại /listening được chuyển sang màn làm bài.
  const params = await searchParams;
  if (params.test || params.exercise) {
    const query = new URLSearchParams(
      Object.entries(params).filter((entry): entry is [string, string] => typeof entry[1] === "string"),
    );
    redirect(`/listening/test?${query.toString()}`);
  }
  return <ListeningHome />;
}

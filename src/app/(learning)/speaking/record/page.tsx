import { Suspense } from "react";
import { SpeakingRoom } from "@/components/speaking-room";
import { speakingPrompts } from "@/data/speaking-prompts";
import { requestLanguage } from "@/server/language";

export async function generateMetadata() {
  return { title: (await requestLanguage()).t("Phòng nói Part 2", "Speaking room: Part 2") };
}
export default function SpeakingRecordPage() {
  return (
    <Suspense>
      <SpeakingRoom prompts={speakingPrompts} />
    </Suspense>
  );
}

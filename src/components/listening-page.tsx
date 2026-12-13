"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  getListeningExercise,
  getListeningFullTest,
  listeningFullTests,
  resolveFullTestParts,
} from "@/data/listening";
import {
  latestListeningDraft,
  listeningResumeHref,
  type ListeningLayout,
  type ListeningMode,
  type ListeningPart,
} from "@/domain/listening";
import { ListeningFullTestSession } from "./listening-full-test";
import { useLocale } from "./locale";
import { EmptyState } from "./ui";
import { useListeningData, useListeningUser } from "./use-listening-data";

function parsePartsParam(raw: string | null): ListeningPart[] {
  if (!raw) return [1, 2, 3, 4];
  const valid = raw
    .split(",")
    .map((v) => Number(v.trim()))
    .filter((n): n is ListeningPart => n === 1 || n === 2 || n === 3 || n === 4);
  const unique = [...new Set(valid)].sort((a, b) => a - b);
  return unique.length ? unique : [1, 2, 3, 4];
}

function parseTimeParam(raw: string | null, fallback: number | null): number | null {
  if (!raw) return fallback;
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 && n <= 120 ? n : fallback;
}

export function ListeningPage() {
  const params = useSearchParams();
  const testId = params.get("test");
  const exerciseId = params.get("exercise");
  const userId = useListeningUser() ?? "learner";

  // Hỗ trợ cả link cũ ?exercise=<partId> bằng cách mở đúng Part đó trong Test tương ứng.
  if (exerciseId && !testId) {
    const exercise = getListeningExercise(exerciseId);
    const parentTest = exercise
      ? listeningFullTests.find((ft) => ft.partIds.includes(exercise.id))
      : undefined;
    if (!exercise || !parentTest) {
      return <MissingExercise />;
    }
    const allParts = resolveFullTestParts(parentTest);
    return (
      <ListeningFullTestSession
        key={`${userId}-${parentTest.id}-single-${exercise.id}`}
        userId={userId}
        test={parentTest}
        allParts={allParts}
        initialMode="practice"
        initialSelectedParts={[exercise.part]}
        initialTimeLimitMinutes={null}
        initialLayout="v2"
        startFresh
      />
    );
  }

  if (testId) {
    const fullTest = getListeningFullTest(testId);
    const allParts = fullTest ? resolveFullTestParts(fullTest) : [];
    if (!fullTest || allParts.length !== 4) {
      return <MissingExercise />;
    }
    const mode: ListeningMode = params.get("mode") === "practice" ? "practice" : "exam";
    const selectedParts = parsePartsParam(params.get("parts"));
    const timeLimit = parseTimeParam(params.get("time"), mode === "exam" ? 40 : null);
    const layout: ListeningLayout = params.get("layout") === "classic" ? "classic" : "v2";
    const fresh = params.get("fresh") === "1";

    return (
      <ListeningFullTestSession
        key={`${userId}-${fullTest.id}-${mode}-${selectedParts.join(",")}-${fresh ? "fresh" : "resume"}`}
        userId={userId}
        test={fullTest}
        allParts={allParts}
        initialMode={mode}
        initialSelectedParts={selectedParts}
        initialTimeLimitMinutes={timeLimit}
        initialLayout={layout}
        startFresh={fresh}
      />
    );
  }

  return <ResumeLatest />;
}

/** Mục "Nghe" không kèm đề: mở lại bài đang làm dở gần nhất, không có thì mời chọn đề. */
function ResumeLatest() {
  const { t } = useLocale();
  const router = useRouter();
  const { drafts, loaded } = useListeningData(useListeningUser());
  const latest = loaded ? latestListeningDraft(drafts) : null;
  const href = latest && getListeningFullTest(latest[0]) ? listeningResumeHref(latest[0], latest[1]) : null;
  useEffect(() => {
    if (href) router.replace(href);
  }, [href, router]);

  return (
    <div className="container page-body">
      <div className="panel">
        {!loaded || href ? (
          <p className="muted p-6">{t("Đang mở bài nghe…", "Opening your session…")}</p>
        ) : (
          <EmptyState
            title={t("Chưa có bài nghe đang làm", "No listening session in progress")}
            description={t("Chọn một đề để bắt đầu.", "Choose a test to begin.")}
            href="/listening/prompts"
            label={t("Chọn đề", "Choose a test")}
          />
        )}
      </div>
    </div>
  );
}

function MissingExercise() {
  const { t } = useLocale();
  return (
    <div className="container page-body">
      <div className="panel">
        <EmptyState
          title={t("Không tìm thấy bài nghe", "Listening test not found")}
          description={t(
            "Bài nghe này không có trong thư viện. Hãy quay lại trang luyện nghe để chọn đề khác.",
            "This listening test could not be found. Return to the listening hub to pick another test.",
          )}
          href="/listening/prompts"
          label={t("Chọn đề khác", "Choose another test")}
        />
      </div>
    </div>
  );
}

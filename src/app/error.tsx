"use client";
import { CookieLanguage } from "@/components/guest-language";
import { useLocale } from "@/components/locale";
import { Button } from "@/components/ui";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <CookieLanguage><ErrorContent reset={reset} /></CookieLanguage>;
}

function ErrorContent({ reset }: { reset: () => void }) {
  const { t } = useLocale();
  return (
    <div className="container page-body">
      <div className="panel empty-state">
        <h1>{t("Trang này chưa mở được.", "This page could not be opened.")}</h1>
        <p>{t("Thử tải lại nội dung. Dữ liệu đã lưu trong tài khoản vẫn được giữ.", "Try loading it again. Data saved to your account is kept.")}</p>
        <Button onClick={reset}>{t("Thử lại", "Retry")}</Button>
      </div>
    </div>
  );
}

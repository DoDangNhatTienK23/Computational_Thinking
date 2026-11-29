"use client";

import Link from "next/link";
import { ArrowLeft, Feather } from "lucide-react";
import { CookieLanguage } from "./guest-language";
import { useLocale } from "./locale";

export function NotFoundContent() {
  return <CookieLanguage><Content /></CookieLanguage>;
}

function Content() {
  const { t } = useLocale();
  return (
    <div className="container page-body">
      <div className="panel empty-state">
        <span className="empty-icon">
          <Feather size={28} />
        </span>
        <p className="eyebrow">{t("404 · TRANG CHƯA CÓ", "404 · PAGE NOT FOUND")}</p>
        <h1>{t("Mình quay lại trang viết nhé?", "Shall we head back?")}</h1>
        <p>{t("Đường dẫn này không dẫn tới một trang trong BandCraft.", "This address does not lead to a page in BandCraft.")}</p>
        <Link href="/" className="btn btn-primary">
          <ArrowLeft size={16} />
          {t("Về trang đầu", "Back to the start")}
        </Link>
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { useLocale } from "@/components/locale";
import { PageIntro } from "@/components/ui";
import { ContentBank, Moderation } from "./content";
import { findAdminPanel, type AdminSlug } from "./panels";
import { Reports, Rubrics, Users } from "./system";
import styles from "./admin.module.css";

export function AdminWorkspace({ slug, selfId }: { slug: AdminSlug; selfId: string }) {
  const { t } = useLocale();
  const [notice, notify] = useState("");
  const panel = findAdminPanel(slug)!;
  return (
    <div className={`container page-body ${styles.root}`}>
      <PageIntro eyebrow={panel.uc} title={t(...panel.title)} description={t(...panel.description)} />
      <div className={styles.banner}><ShieldCheck size={24} /><div><strong>{t("Thao tác trên dữ liệu thật", "You are changing real data")}</strong><p>{t("Mọi thay đổi được lưu ngay vào database và ghi vào nhật ký quản trị.", "Changes are saved to the database immediately and recorded in the audit log.")}</p></div></div>
      <section className={`panel ${styles.panel}`} aria-label={t(...panel.title)}>
        <p role="status" aria-live="polite" className={notice ? styles.notice : styles.status}>{notice}</p>
        {slug === "" && <ContentBank kind="prompt" notify={notify} />}
        {slug === "review" && <Moderation notify={notify} />}
        {slug === "exercises" && <ContentBank kind="item" notify={notify} />}
        {slug === "rubrics" && <Rubrics notify={notify} />}
        {slug === "users" && <Users selfId={selfId} notify={notify} />}
        {slug === "reports" && <Reports notify={notify} />}
      </section>
    </div>
  );
}

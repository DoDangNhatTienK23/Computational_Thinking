"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { useLocale } from "@/components/locale";
import { Button, PageIntro } from "@/components/ui";
import { ContentBank, Moderation } from "./content";
import { Reports, Rubrics, Users } from "./system";
import styles from "./admin.module.css";

export function AdminWorkspace({ selfId }: { selfId: string }) {
  const { t } = useLocale();
  const [panel, setPanel] = useState(0);
  const [notice, notify] = useState("");
  const tabs = [t("Ngân hàng đề", "Prompt bank"), t("Duyệt nội dung", "Content review"), t("Ngân hàng bài luyện", "Exercise bank"), t("Phiên bản rubric", "Rubric versions"), t("Người dùng", "Users"), t("Báo lỗi chấm", "Assessment issues")];
  return (
    <div className={`container page-body ${styles.root}`}>
      <Link href="/" className="back-link"><ArrowLeft size={15} />{t("Về không gian tự học", "Back to learning")}</Link>
      <PageIntro eyebrow="UC-ADM-01 — UC-ADM-06" title={t("Quản trị BandCraft", "BandCraft administration")} description={t("Quản lý đề, bài luyện, rubric, tài khoản và báo lỗi chấm.", "Manage prompts, exercises, rubrics, accounts and assessment reports.")} />
      <div className={styles.banner}><ShieldCheck size={24} /><div><strong>{t("Thao tác trên dữ liệu thật", "You are changing real data")}</strong><p>{t("Mọi thay đổi được lưu ngay vào database và ghi vào nhật ký quản trị.", "Changes are saved to the database immediately and recorded in the audit log.")}</p></div></div>
      <nav className={styles.nav} aria-label={t("Các màn hình quản trị", "Admin panels")}>
        {tabs.map((title, index) => <Button key={index} variant={panel === index ? "primary" : "secondary"} aria-pressed={panel === index} onClick={() => { setPanel(index); notify(""); }}><span className={styles.tabNumber}>0{index + 1}</span>{title}</Button>)}
      </nav>
      <section className={`panel ${styles.panel}`} aria-labelledby="admin-panel-heading">
        <div className={styles.panelHeading}><div><p className="eyebrow">UC-ADM-0{panel + 1}</p><h2 id="admin-panel-heading">{tabs[panel]}</h2></div></div>
        <p role="status" aria-live="polite" className={notice ? styles.notice : styles.status}>{notice}</p>
        {panel === 0 && <ContentBank key="prompt" kind="prompt" notify={notify} />}
        {panel === 1 && <Moderation notify={notify} />}
        {panel === 2 && <ContentBank key="item" kind="item" notify={notify} />}
        {panel === 3 && <Rubrics notify={notify} />}
        {panel === 4 && <Users selfId={selfId} notify={notify} />}
        {panel === 5 && <Reports notify={notify} />}
      </section>
    </div>
  );
}

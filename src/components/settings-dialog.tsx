"use client";

import { useEffect, useState } from "react";
import { Download, Check, AlertCircle, HardDrive } from "lucide-react";
import { useLearning } from "./learning-provider";
import { useLocale } from "./locale";
import { PasswordSection } from "./password-section";
import { Modal, Button, Badge } from "./ui";
import { authClient } from "@/auth/client";
import { profileSchema } from "@/domain/models";
import { useSubmissions } from "./submissions-provider";
import { DeleteAccount } from "./delete-account";
import type { AccountUser } from "./account-session";

export function SettingsDialog({ open, onClose, account, googleEnabled, googleNotice }: {
  open: boolean;
  onClose: () => void;
  account: AccountUser;
  googleEnabled: boolean;
  googleNotice?: string;
}) {
  const { profile: current, bookmarks, attempts, saveProfile } = useLearning();
  const { records } = useSubmissions();
  const { t } = useLocale();
  const [message, setMessage] = useState("");
  const [linking, setLinking] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [googleLinked, setGoogleLinked] = useState(false);
  useEffect(() => {
    if (!open || !googleEnabled) return;
    let cancelled = false;
    void authClient.listAccounts().then((result) => {
      if (!cancelled && result.data) setGoogleLinked(result.data.some((item) => item.providerId === "google"));
    }).catch(() => { /* Linking remains available when account status cannot be loaded. */ });
    return () => { cancelled = true; };
  }, [open, googleEnabled]);

  async function linkGoogle() {
    setLinking(true);
    setMessage("");
    try {
      const result = await authClient.linkSocial({ provider: "google", callbackURL: "/?google=linked", errorCallbackURL: "/?google=link-error" });
      if (result.error) throw new Error("Google linking failed");
    } catch {
      setMessage(t("Chưa liên kết được Google. Hãy dùng Google có cùng email và thử lại.", "Could not link Google. Use a Google account with the same email and try again."));
      setLinking(false);
    }
  }

  function exportData() {
    const url = URL.createObjectURL(new Blob([JSON.stringify({ profile: current, bookmarks, submissions: records, practice: attempts }, null, 2)], { type: "application/json" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `bandcraft-data-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    setMessage(t("Đã tải xuống bản sao dữ liệu học tập của bạn.", "Downloaded a copy of your learning data."));
  }

  return (
    <Modal open={open} onClose={onClose} title={t("Hồ sơ & cài đặt", "Profile & settings")}>
      <div className="settings-section">
        <Badge tone="green"><HardDrive size={12} /> {t("Dữ liệu lưu trong tài khoản", "Data stored in your account")}</Badge>
        <p className="muted mt-3">{t(
          "Hồ sơ, đề đã lưu, bài viết, báo cáo, bài luyện và lộ trình đều nằm trong tài khoản, mở được trên thiết bị khác.",
          "Your profile, saved prompts, essays, reports, practice and weekly plans are stored in your account and available on any device.",
        )}</p>
        {googleEnabled && <Button variant="secondary" className="mt-3" disabled={linking || googleLinked} onClick={linkGoogle}>
          {googleLinked ? t("Google đã liên kết", "Google linked") : linking ? t("Đang liên kết…", "Linking…") : t("Liên kết tài khoản Google", "Link Google account")}
        </Button>}
        {googleNotice && <p className="notice mt-3" role="status">{googleNotice}</p>}
      </div>
      <form key={JSON.stringify(current)} onSubmit={async (event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const name = String(data.get("name")).trim();
        if (!name) {
          setMessage(t("Tên hiển thị không được để trống.", "Display name cannot be blank."));
          return;
        }
        const profile = profileSchema.safeParse({
          ...current,
          name,
          targetBand: Number(data.get("target")),
          examDate: String(data.get("examDate")),
          language: data.get("language") === "en" ? "en" : "vi",
          privateProfile: data.get("privateProfile") === "on",
        });
        if (!profile.success) {
          setMessage(t("Hồ sơ không hợp lệ. Tên tối đa 60 ký tự, band từ 4.0 đến 9.0 với bước 0.5.", "Invalid profile. Use a name up to 60 characters and a target band from 4.0 to 9.0 in 0.5 steps."));
          return;
        }
        const english = data.get("language") === "en";
        setSavingProfile(true);
        const saved = await saveProfile(profile.data);
        setSavingProfile(false);
        setMessage(saved
          ? english ? "Profile saved to your account." : "Đã lưu hồ sơ vào tài khoản."
          : english ? "The profile was not saved. Check your connection and try again." : "Chưa lưu được hồ sơ. Hãy kiểm tra kết nối và thử lại.");
      }}>
        <label className="field-label" htmlFor="profile-email">Email</label>
        <input id="profile-email" className="input" type="email" value={account.email} readOnly />
        <label className="field-label mt-4" htmlFor="profile-name">{t("Tên hiển thị", "Display name")}</label>
        <input id="profile-name" className="input" name="name" defaultValue={current.name} maxLength={60} required />
        <div className="grid grid-cols-2 gap-4 mt-4">
          <div>
            <label className="field-label" htmlFor="target-band">{t("Band mục tiêu", "Target band")}</label>
            <select id="target-band" name="target" className="input" defaultValue={current.targetBand}>
              {[4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9].map((band) => <option key={band} value={band}>{band.toFixed(1)}</option>)}
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="exam-date">{t("Ngày thi (tùy chọn)", "Exam date (optional)")}</label>
            <input id="exam-date" name="examDate" type="date" className="input" defaultValue={current.examDate} />
          </div>
        </div>
        <label className="field-label mt-4" htmlFor="profile-language">{t("Ngôn ngữ giao diện", "Interface language")}</label>
        <select id="profile-language" name="language" className="input" defaultValue={current.language}>
          <option value="vi">Tiếng Việt</option><option value="en">English</option>
        </select>
        <label className="flex items-start gap-2 mt-4">
          <input type="checkbox" name="privateProfile" defaultChecked={current.privateProfile} aria-describedby="profile-privacy" />
          <span>{t("Ẩn danh tính trên thanh điều hướng", "Hide identity in navigation")}</span>
        </label>
        <p id="profile-privacy" className="muted text-sm mt-2">{t("Bật mặc định: ẩn tên và chữ viết tắt trên thanh điều hướng khi dùng chung màn hình. Cài đặt này không tạo hồ sơ công khai hay chia sẻ bài viết.", "On by default: hides your name and initials in navigation when sharing your screen. This setting does not publish a profile or share essays.")}</p>
        <Button type="submit" className="mt-5" disabled={savingProfile}><Check size={16} /> {t("Lưu hồ sơ", "Save profile")}</Button>
      </form>
      <PasswordSection open={open} />
      <div className="settings-section">
        <h3>{t("Dữ liệu học tập", "Learning data")}</h3>
        <p className="muted mt-2 mb-4">{t("Tải về một file chứa hồ sơ, bài viết, báo cáo và bài luyện của bạn.", "Download a file with your profile, essays, reports and practice.")}</p>
        <Button variant="secondary" onClick={exportData}><Download size={16} /> {t("Xuất dữ liệu", "Export data")}</Button>
      </div>
      <DeleteAccount isAdmin={account.isAdmin} userId={account.id} />
      {message && <div role="status" className="notice mt-4"><AlertCircle size={17} /><p>{message}</p></div>}
    </Modal>
  );
}

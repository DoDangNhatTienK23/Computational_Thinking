"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Upload, Check, AlertCircle, Trash2, HardDrive } from "lucide-react";
import { useLearning } from "./learning-provider";
import { useLocale } from "./locale";
import { PasswordSection } from "./password-section";
import { Modal, Button, Badge } from "./ui";
import { authClient } from "@/auth/client";
import { stateSchema } from "@/domain/models";
import type { AccountUser } from "./account-session";

export function SettingsDialog({ open, onClose, account, googleEnabled, googleNotice }: {
  open: boolean;
  onClose: () => void;
  account: AccountUser;
  googleEnabled: boolean;
  googleNotice?: string;
}) {
  const { state, saveProfile, reset, importData, legacyAvailable, importLegacy } = useLearning();
  const { t } = useLocale();
  const [message, setMessage] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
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
    const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: "application/json" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `bandcraft-backup-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    setMessage(t("Đã xuất bản sao dữ liệu của trình duyệt này.", "Exported a backup of this browser's learning data."));
  }

  return (
    <Modal open={open} onClose={onClose} title={t("Hồ sơ & cài đặt", "Profile & settings")}>
      <div className="settings-section">
        <Badge tone="green"><HardDrive size={12} /> {t("Bài viết lưu trên thiết bị này", "Essays stored on this device")}</Badge>
        <p className="muted mt-3">{t(
          "Hồ sơ và đề đã lưu nằm trong tài khoản. Bài viết, báo cáo và bài luyện còn lưu trên trình duyệt này, chưa đồng bộ giữa thiết bị. Hãy xuất bản sao trước khi đổi trình duyệt hoặc xóa dữ liệu web.",
          "Your profile and saved prompts are stored in your account. Essays, reports and practice are still stored in this browser, without device sync. Export a backup before switching browsers or clearing website data.",
        )}</p>
        {googleEnabled && <Button variant="secondary" className="mt-3" disabled={linking || googleLinked} onClick={linkGoogle}>
          {googleLinked ? t("Google đã liên kết", "Google linked") : linking ? t("Đang liên kết…", "Linking…") : t("Liên kết tài khoản Google", "Link Google account")}
        </Button>}
        {googleNotice && <p className="notice mt-3" role="status">{googleNotice}</p>}
        {legacyAvailable && <div className="notice mt-4"><div>
          <p>{t("Tìm thấy dữ liệu trước khi có tài khoản. Chỉ nhập nếu đây là dữ liệu của bạn. Thao tác sẽ thay thế dữ liệu học tập hiện tại trên thiết bị này.", "Found learning data from before sign-in was introduced. Import only if it belongs to you. This replaces your current learning data on this device.")}</p>
          <Button variant="secondary" className="mt-3" onClick={() => {
            if (!window.confirm(t("Bạn xác nhận dữ liệu cũ là của mình và muốn thay thế dữ liệu học tập hiện tại?", "Do you own the old data and want to replace your current learning data?"))) return;
            try {
              importLegacy();
              setMessage(t("Đã chuyển dữ liệu cũ vào tài khoản trên thiết bị này.", "Imported the old data into your account on this device."));
            } catch {
              setMessage(t("Chưa chuyển được dữ liệu. Hãy xuất bản sao và thử lại.", "Could not import the data. Export a backup and try again."));
            }
          }}>{t("Nhập dữ liệu cũ của tôi", "Import my old data")}</Button>
        </div></div>}
      </div>
      <form key={JSON.stringify(state.profile)} onSubmit={async (event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const name = String(data.get("name")).trim();
        if (!name) {
          setMessage(t("Tên hiển thị không được để trống.", "Display name cannot be blank."));
          return;
        }
        const profile = stateSchema.shape.profile.safeParse({
          ...state.profile,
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
        <input id="profile-name" className="input" name="name" defaultValue={state.profile.name} maxLength={60} required />
        <div className="grid grid-cols-2 gap-4 mt-4">
          <div>
            <label className="field-label" htmlFor="target-band">{t("Band mục tiêu", "Target band")}</label>
            <select id="target-band" name="target" className="input" defaultValue={state.profile.targetBand}>
              {[4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9].map((band) => <option key={band} value={band}>{band.toFixed(1)}</option>)}
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="exam-date">{t("Ngày thi (tùy chọn)", "Exam date (optional)")}</label>
            <input id="exam-date" name="examDate" type="date" className="input" defaultValue={state.profile.examDate} />
          </div>
        </div>
        <label className="field-label mt-4" htmlFor="profile-language">{t("Ngôn ngữ giao diện", "Interface language")}</label>
        <select id="profile-language" name="language" className="input" defaultValue={state.profile.language}>
          <option value="vi">Tiếng Việt</option><option value="en">English</option>
        </select>
        <label className="flex items-start gap-2 mt-4">
          <input type="checkbox" name="privateProfile" defaultChecked={state.profile.privateProfile} aria-describedby="profile-privacy" />
          <span>{t("Ẩn danh tính trên thanh điều hướng", "Hide identity in navigation")}</span>
        </label>
        <p id="profile-privacy" className="muted text-sm mt-2">{t("Bật mặc định: ẩn tên và chữ viết tắt trên thanh điều hướng khi dùng chung màn hình. Cài đặt này không tạo hồ sơ công khai hay chia sẻ bài viết.", "On by default: hides your name and initials in navigation when sharing your screen. This setting does not publish a profile or share essays.")}</p>
        <Button type="submit" className="mt-5" disabled={savingProfile}><Check size={16} /> {t("Lưu hồ sơ", "Save profile")}</Button>
      </form>
      <PasswordSection open={open} />
      <div className="settings-section">
        <h3>{t("Dữ liệu học tập", "Learning data")}</h3>
        <p className="muted mt-2 mb-4">{t("Bản sao gồm nháp, bài nộp và bài luyện. Nhập bản sao sẽ thay thế các dữ liệu này; hồ sơ và đề đã lưu trong tài khoản giữ nguyên.", "Backups include drafts, submissions and practice. Importing replaces them; the profile and saved prompts in your account stay unchanged.")}</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={exportData}><Download size={16} /> {t("Xuất bản sao", "Export backup")}</Button>
          <Button variant="secondary" onClick={() => fileRef.current?.click()}><Upload size={16} /> {t("Nhập bản sao", "Import backup")}</Button>
        </div>
        <input ref={fileRef} className="sr-only" aria-label={t("Nhập dữ liệu JSON", "Import JSON data")} type="file" accept=".json,application/json" onChange={async (event) => {
          const file = event.target.files?.[0];
          if (!file) return;
          if (file.size > 10000000) {
            setMessage(t("Tệp vượt giới hạn 10 MB.", "File exceeds the 10 MB limit."));
            event.target.value = "";
            return;
          }
          if (!window.confirm(t("Nhập bản sao sẽ thay thế dữ liệu học tập hiện tại. Tiếp tục?", "Importing this backup will replace your current learning data. Continue?"))) {
            event.target.value = "";
            return;
          }
          try {
            importData(await file.text());
            setMessage(t("Đã khôi phục dữ liệu từ bản sao.", "Restored learning data from the backup."));
          } catch {
            setMessage(t("Không thể nhập: định dạng hoặc phiên bản không hợp lệ. Dữ liệu hiện tại vẫn được giữ.", "Import failed: invalid format or version. Your current data has been kept."));
          }
          event.target.value = "";
        }} />
      </div>
      <div className="danger-zone">
        <div className="flex items-center gap-2"><Trash2 size={16} /><h3>{t("Đặt lại dữ liệu cục bộ", "Reset local learning data")}</h3></div>
        <p className="muted mt-2">{t("Xóa dữ liệu học tập trên trình duyệt này và đưa về dữ liệu mẫu. Tài khoản, hồ sơ và đề đã lưu vẫn được giữ.", "Replaces learning data in this browser with sample data. Your account, profile and saved prompts are kept.")}</p>
        {confirmReset ? <div className="mt-4">
          <p className="text-sm mb-3 font-semibold">{t("Dữ liệu cá nhân sẽ bị xóa. Bạn đã xuất bản sao cần giữ?", "Your personal learning data will be removed. Have you exported anything you want to keep?")}</p>
          <div className="flex gap-2">
            <Button variant="danger" onClick={() => {
              const success = reset();
              setConfirmReset(false);
              setMessage(success ? t("Đã đặt lại dữ liệu cục bộ.", "Local learning data reset.") : t("Chưa thể đặt lại. Kiểm tra thông báo lưu trữ.", "Could not reset data. Check the storage warning."));
            }}>{t("Xóa và đặt lại", "Delete and reset")}</Button>
            <Button variant="ghost" onClick={() => setConfirmReset(false)}>{t("Hủy", "Cancel")}</Button>
          </div>
        </div> : <Button variant="ghost" className="mt-3 danger-text" onClick={() => setConfirmReset(true)}>{t("Đặt lại dữ liệu cục bộ", "Reset local data")}</Button>}
      </div>
      <div className="settings-section">
        <h3>{t("Xóa tài khoản", "Delete account")}</h3>
        <p id="delete-account-status" className="muted mt-2">{t("Chưa khả dụng: máy chủ chưa hỗ trợ quy trình xóa tài khoản an toàn. Đặt lại dữ liệu cục bộ không xóa tài khoản đăng nhập.", "Unavailable: the server does not yet support safe account deletion. Resetting local data does not delete your sign-in account.")}</p>
        <Button variant="danger" className="mt-3" disabled aria-describedby="delete-account-status">{t("Xóa tài khoản — chưa khả dụng", "Delete account — unavailable")}</Button>
      </div>
      {message && <div role="status" className="notice mt-4"><AlertCircle size={17} /><p>{message}</p></div>}
    </Modal>
  );
}

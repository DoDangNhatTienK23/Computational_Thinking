"use client";

import { useRef, useState } from "react";
import {
  Download,
  Upload,
  Check,
  AlertCircle,
  Trash2,
  HardDrive,
} from "lucide-react";
import { useLearning } from "./learning-provider";
import { Modal, Button, Badge } from "./ui";

export function SettingsDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { state, dispatch, reset, importData } = useLearning();
  const [message, setMessage] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  function exportData() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(state, null, 2)], { type: "application/json" }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `bandcraft-backup-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    setMessage("Đã xuất bản sao dữ liệu của phiên trình duyệt này.");
  }
  return (
    <Modal open={open} onClose={onClose} title="Góc học tập của bạn">
      <div className="settings-section">
        <Badge tone="green">
          <HardDrive size={12} /> Lưu trên thiết bị này
        </Badge>
        <p className="muted mt-3">
          Bản POC chưa có tài khoản hoặc đồng bộ đám mây. Hãy xuất bản sao trước
          khi đổi trình duyệt hoặc xóa dữ liệu web.
        </p>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const saved = dispatch({
            type: "profile/update",
            profile: {
              name: String(data.get("name")).trim() || "Bạn",
              targetBand: Number(data.get("target")),
              examDate: String(data.get("examDate")),
            },
          });
          setMessage(
            saved
              ? "Đã lưu mục tiêu học tập."
              : "Mục tiêu đang giữ trong tab này. Hãy xuất bản sao vì thiết bị chưa lưu được.",
          );
        }}
        key={
          state.profile.name + state.profile.targetBand + state.profile.examDate
        }
      >
        <label className="field-label" htmlFor="profile-name">
          Tên hiển thị
        </label>
        <input
          id="profile-name"
          className="input"
          name="name"
          defaultValue={state.profile.name}
          maxLength={60}
          required
        />
        <div className="grid grid-cols-2 gap-4 mt-4">
          <div>
            <label className="field-label" htmlFor="target-band">
              Band mục tiêu
            </label>
            <select
              id="target-band"
              name="target"
              className="input"
              defaultValue={state.profile.targetBand}
            >
              {[5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9].map((b) => (
                <option key={b} value={b}>
                  {b.toFixed(1)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="exam-date">
              Ngày thi (tùy chọn)
            </label>
            <input
              id="exam-date"
              name="examDate"
              type="date"
              className="input"
              defaultValue={state.profile.examDate}
            />
          </div>
        </div>
        <Button type="submit" className="mt-5">
          <Check size={16} /> Lưu mục tiêu
        </Button>
      </form>
      <div className="settings-section">
        <h3>Dữ liệu học tập</h3>
        <p className="muted mt-2 mb-4">
          Bản sao gồm nháp, bài nộp, bài luyện và mục tiêu. Nhập bản sao sẽ thay
          thế dữ liệu hiện tại.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={exportData}>
            <Download size={16} /> Xuất bản sao
          </Button>
          <Button variant="secondary" onClick={() => fileRef.current?.click()}>
            <Upload size={16} /> Nhập bản sao
          </Button>
        </div>
        <input
          ref={fileRef}
          className="sr-only"
          aria-label="Nhập dữ liệu JSON"
          type="file"
          accept=".json,application/json"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            if (f.size > 10000000) {
              setMessage("Tệp vượt giới hạn 10 MB.");
              return;
            }
            try {
              importData(await f.text());
              setMessage("Đã khôi phục dữ liệu từ bản sao.");
            } catch {
              setMessage(
                "Không thể nhập: định dạng hoặc phiên bản dữ liệu không hợp lệ. Dữ liệu hiện tại vẫn được giữ.",
              );
            }
            e.target.value = "";
          }}
        />
      </div>
      <div className="danger-zone">
        <div className="flex items-center gap-2">
          <Trash2 size={16} />
          <h3>Đặt lại bản demo</h3>
        </div>
        <p className="muted mt-2">
          Xóa bài viết, bài luyện và cài đặt trên trình duyệt này; đưa về dữ
          liệu mẫu ban đầu.
        </p>
        {confirmReset ? (
          <div className="mt-4">
            <p className="text-sm mb-3 font-semibold">
              Dữ liệu cá nhân sẽ bị xóa. Bạn đã xuất bản sao cần giữ?
            </p>
            <div className="flex gap-2">
              <Button
                variant="danger"
                onClick={() => {
                  const success = reset();
                  setConfirmReset(false);
                  setMessage(
                    success
                      ? "Đã đặt lại dữ liệu demo."
                      : "Chưa thể đặt lại dữ liệu. Kiểm tra thông báo lưu trữ.",
                  );
                }}
              >
                Xóa và đặt lại
              </Button>
              <Button variant="ghost" onClick={() => setConfirmReset(false)}>
                Hủy
              </Button>
            </div>
          </div>
        ) : (
          <Button
            variant="ghost"
            className="mt-3 danger-text"
            onClick={() => setConfirmReset(true)}
          >
            Đặt lại dữ liệu
          </Button>
        )}
      </div>
      {message && (
        <div role="status" className="notice mt-4">
          <AlertCircle size={17} />
          <p>{message}</p>
        </div>
      )}
    </Modal>
  );
}

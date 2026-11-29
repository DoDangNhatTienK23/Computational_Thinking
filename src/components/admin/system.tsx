"use client";

import { useState, type FormEvent } from "react";
import { Plus } from "lucide-react";
import { useLocale } from "@/components/locale";
import { Badge, Button, Modal } from "@/components/ui";
import {
  USERS_PER_PAGE, reportStatuses,
  type AdminRubric, type AdminUser, type AdminUserPage, type ErrorReport, type ErrorReports,
} from "@/domain/admin";
import { criteria, criterionIds } from "@/domain/models";
import { adminRequest } from "@/services/admin-api";
import { Field, Loading, useFormatTime, useAction, useAdminData } from "./shared";
import styles from "./admin.module.css";

export function Rubrics({ notify }: { notify: (message: string) => void }) {
  const { t } = useLocale(); const formatTime = useFormatTime();
  const { data, failed, reload } = useAdminData<{ rubrics: AdminRubric[] }>("rubrics");
  const { busy, error, run, clear } = useAction();
  const [creating, setCreating] = useState(false);
  const [selected, setSelected] = useState<AdminRubric | null>(null);
  const [activating, setActivating] = useState<AdminRubric | null>(null);
  if (!data) return <Loading failed={failed} loaded={false} onRetry={() => void reload()} />;
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (name: string) => String(form.get(name) ?? "").trim();
    const perCriterion = <T,>(read: (id: string) => T) => Object.fromEntries(criterionIds.map((id) => [id, read(id)]));
    const body = {
      name: value("name"), sourceNote: value("sourceNote"),
      config: {
        criteria: criterionIds, band_step: 0.5,
        weights: perCriterion((id) => Number(value(`weight-${id}`))),
        descriptions: perCriterion((id) => value(`description-${id}`)),
      },
    };
    if (await run(() => adminRequest("rubrics", "POST", body))) {
      setCreating(false);
      notify(t("Đã tạo phiên bản mới, chưa kích hoạt.", "Created an inactive version."));
      void reload();
    }
  }
  return <>
    <div className={styles.toolbar}>
      <p className="muted">{t("Lượt chấm mới ghi phiên bản đang kích hoạt; lượt cũ giữ phiên bản của nó. Muốn đổi nội dung thì tạo phiên bản mới. Mô hình AI hiện tại chưa đọc cấu hình này, nên đổi rubric chưa làm đổi cách chấm.", "New assessments record the active version. Create a new version to change content. The current AI model does not read this configuration yet, so changing it does not change grading.")}</p>
      <Button onClick={() => { setCreating(true); clear(); }}><Plus size={16} />{t("Tạo phiên bản mới", "Create version")}</Button>
    </div>
    <div className={styles.cards}>{data.rubrics.map((rubric) => <article key={rubric.id} className={`panel ${styles.card}`}>
      <div className={styles.actions}><Badge tone={rubric.active ? "green" : "neutral"}>{rubric.active ? t("Đang kích hoạt", "Active") : t("Chưa kích hoạt", "Inactive")}</Badge>{rubric.runs > 0 && <Badge>{t("Đã dùng", "Used")} · {rubric.runs}</Badge>}</div>
      <h3>{rubric.name}</h3><p>{rubric.sourceNote}</p><small>{formatTime(rubric.createdAt)}{rubric.creator ? ` · ${rubric.creator}` : ""}</small>
      <div className={styles.actions}>
        <Button variant="secondary" onClick={() => setSelected(rubric)}>{t("Xem cấu hình", "View configuration")}</Button>
        <Button disabled={rubric.active} onClick={() => { setActivating(rubric); clear(); }}>{t("Kích hoạt", "Activate")}</Button>
      </div>
    </article>)}</div>
    <Modal open={creating} onClose={() => setCreating(false)} title={t("Phiên bản rubric mới", "New rubric version")} wide>
      <form className={styles.stack} onSubmit={create}>
        <Field label={t("Tên phiên bản *", "Version name *")}><input name="name" required maxLength={120} /></Field>
        <Field label={t("Ghi chú nguồn *", "Source notes *")}><input name="sourceNote" required maxLength={500} /></Field>
        {criterionIds.map((id) => <div key={id} className={styles.stack}>
          <Field label={`${id} · ${criteria[id].name} *`}><textarea name={`description-${id}`} required rows={2} maxLength={2000} defaultValue={t(criteria[id].description, criteria[id].descriptionEn)} /></Field>
          <Field label={t(`Trọng số ${id} (tổng bốn tiêu chí = 1)`, `${id} weight (the four add up to 1)`)}><input name={`weight-${id}`} type="number" required min={0} max={1} step={0.01} defaultValue={0.25} /></Field>
        </div>)}
        {error && <p role="alert" className={styles.error}>{error.message}</p>}
        <div><Button type="submit" disabled={busy}>{t("Tạo bản chưa kích hoạt", "Create inactive version")}</Button></div>
      </form>
    </Modal>
    <Modal open={!!selected} onClose={() => setSelected(null)} title={selected?.name ?? ""} wide>{selected && <div className={styles.stack}><p>{selected.sourceNote}</p><pre className={styles.excerpt} style={{ whiteSpace: "pre-wrap" }}>{JSON.stringify(selected.config, null, 2)}</pre></div>}</Modal>
    <Modal open={!!activating} onClose={() => setActivating(null)} title={t("Kích hoạt phiên bản", "Activate version")}><div className={styles.stack}>
      <p>{t("Dùng phiên bản này cho các lượt chấm tạo từ bây giờ?", "Use this version for assessments created from now on?")} <strong>{activating?.name}</strong></p>
      {error && <p role="alert" className={styles.error}>{error.message}</p>}
      <div className={styles.actions}><Button disabled={busy} onClick={async () => {
        if (await run(() => adminRequest(`rubrics/${activating!.id}/activate`, "POST"))) {
          setActivating(null);
          notify(t("Đã kích hoạt.", "Activated."));
          void reload();
        }
      }}>{t("Xác nhận", "Confirm")}</Button><Button variant="secondary" onClick={() => setActivating(null)}>{t("Hủy", "Cancel")}</Button></div>
    </div></Modal>
  </>;
}

export function Users({ selfId, notify }: { selfId: string; notify: (message: string) => void }) {
  const { t } = useLocale(); const formatTime = useFormatTime();
  const [query, setQuery] = useState({ search: "", page: 1 });
  const { data, failed, reload } = useAdminData<AdminUserPage>(`users?${new URLSearchParams({ search: query.search, page: String(query.page) })}`);
  const { busy, error, run, clear } = useAction();
  const [selected, setSelected] = useState<AdminUser | null>(null);
  const [reason, setReason] = useState("");
  const statusNames = { active: t("Hoạt động", "Active"), disabled: t("Đã khóa", "Locked"), deleted: t("Đã xóa", "Deleted") };
  const locking = selected?.status === "active";
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    if (await run(() => adminRequest(`users/${selected.id}/status`, "PUT", { status: locking ? "disabled" : "active", reason }))) {
      setSelected(null);
      notify(locking ? t("Đã khóa tài khoản và đăng xuất mọi thiết bị.", "Account locked and signed out everywhere.") : t("Đã mở khóa.", "Unlocked."));
      void reload();
    }
  }
  const pages = data ? Math.max(1, Math.ceil(data.total / USERS_PER_PAGE)) : 1;
  return <div className={styles.stack}>
    <p className="muted">{t("Chỉ thông tin tài khoản và số bài đã nộp. Quản trị viên không xem bài viết, bản nháp hay báo cáo.", "Account details and submission counts only. Essays, drafts and reports are not visible.")}</p>
    <form className={styles.actions} onSubmit={(event) => { event.preventDefault(); setQuery({ search: String(new FormData(event.currentTarget).get("search") ?? ""), page: 1 }); }}>
      <Field label={t("Tìm theo email hoặc tên", "Search by email or name")}><input type="search" name="search" defaultValue={query.search} /></Field>
      <Button type="submit" variant="secondary">{t("Tìm", "Search")}</Button>
    </form>
    <Loading failed={failed} loaded={!!data} onRetry={() => void reload()} />
    {data && <>
      <div className={styles.tableWrap} tabIndex={0} role="region" aria-label={t("Bảng người dùng", "Users table")}><table className={styles.table}>
        <caption>{data.total} {t("tài khoản", "accounts")}</caption>
        <thead><tr><th>{t("Người dùng", "User")}</th><th>{t("Vai trò", "Role")}</th><th>{t("Ngày tạo · Số bài", "Created · Essays")}</th><th>{t("Trạng thái", "Status")}</th><th>{t("Thao tác", "Actions")}</th></tr></thead>
        <tbody>{data.users.map((user) => <tr key={user.id}>
          <td><strong>{user.name}</strong><small>{user.email}</small></td><td>{user.role}</td>
          <td>{formatTime(user.createdAt)}<small>{user.submissions} {t("bài đã nộp", "submissions")}</small></td>
          <td><Badge tone={user.status === "active" ? "green" : "amber"}>{statusNames[user.status]}</Badge>{user.lockReason && <small>{user.lockReason}</small>}</td>
          <td>{user.id === selfId ? <small>{t("Tài khoản của bạn", "Your account")}</small>
            : <Button variant="secondary" disabled={user.status === "deleted"} onClick={() => { setSelected(user); setReason(""); clear(); }}>{user.status === "disabled" ? t("Mở khóa", "Unlock") : t("Khóa", "Lock")}</Button>}</td>
        </tr>)}</tbody>
      </table>{!data.users.length && <p className={styles.empty}>{t("Không có người dùng phù hợp.", "No matching users.")}</p>}</div>
      {pages > 1 && <nav className={styles.actions} aria-label={t("Phân trang", "Pagination")}>
        <Button variant="secondary" disabled={data.page <= 1} onClick={() => setQuery({ ...query, page: data.page - 1 })}>{t("Trước", "Previous")}</Button>
        <span>{t("Trang", "Page")} {data.page} / {pages}</span>
        <Button variant="secondary" disabled={data.page >= pages} onClick={() => setQuery({ ...query, page: data.page + 1 })}>{t("Tiếp", "Next")}</Button>
      </nav>}
      {data.deleted.length > 0 && <details><summary>{t("Tài khoản đã tự xóa", "Self-deleted accounts")} ({data.deleted.length})</summary><ul className={styles.history}>{data.deleted.map((user) => <li key={user.id}>{user.id} · {formatTime(user.at)} · {t("đã xóa, không mở lại được", "deleted, cannot be restored")}</li>)}</ul></details>}
    </>}
    <Modal open={!!selected} onClose={() => setSelected(null)} title={locking ? t("Khóa tài khoản", "Lock account") : t("Mở khóa tài khoản", "Unlock account")}>
      <form className={styles.stack} onSubmit={save}>
        <p><strong>{selected?.name}</strong> · {selected?.email}</p>
        <Field label={locking ? t("Lý do *", "Reason *") : t("Ghi chú (không bắt buộc)", "Note (optional)")}><textarea required={locking} value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={500} /></Field>
        {error && <p className={styles.error} role="alert">{error.message}</p>}
        <div className={styles.actions}><Button type="submit" variant={locking ? "danger" : "primary"} disabled={busy}>{t("Xác nhận", "Confirm")}</Button><Button variant="secondary" type="button" onClick={() => setSelected(null)}>{t("Hủy", "Cancel")}</Button></div>
      </form>
    </Modal>
  </div>;
}

export function Reports({ notify }: { notify: (message: string) => void }) {
  const { t } = useLocale(); const formatTime = useFormatTime();
  const { data, failed, reload } = useAdminData<ErrorReports>("error-reports");
  const { busy, error, run, clear } = useAction();
  const [filter, setFilter] = useState({ criterion: "", status: "", from: "", until: "" });
  const [selected, setSelected] = useState<ErrorReport | null>(null);
  if (!data) return <Loading failed={failed} loaded={false} onRetry={() => void reload()} />;
  const statusNames = { new: t("Mới", "New"), seen: t("Đã xem", "Seen"), acknowledged: t("Đã ghi nhận", "Acknowledged") };
  const filtered = data.reports.filter((report) => {
    const day = report.reportedAt.slice(0, 10);
    return (!filter.criterion || report.criterion === filter.criterion) && (!filter.status || report.status === filter.status)
      && (!filter.from || day >= filter.from) && (!filter.until || day <= filter.until);
  });
  const version = (entry: { rubric: string; provider: string; model: string | null; promptVersion: string | null }) =>
    [entry.rubric, entry.model ?? entry.provider, entry.promptVersion].filter(Boolean).join(" · ");
  const groups = new Map<string, number>();
  for (const entry of [...data.reports, ...data.removed]) groups.set(version(entry), (groups.get(version(entry)) ?? 0) + 1);
  const select = (key: "criterion" | "status", label: string, options: [string, string][]) =>
    <Field label={label}><select value={filter[key]} onChange={(e) => setFilter({ ...filter, [key]: e.target.value })}><option value="">{t("Tất cả", "All")}</option>{options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></Field>;
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    const form = new FormData(event.currentTarget);
    if (await run(() => adminRequest(`error-reports/${selected.id}`, "PATCH", { status: form.get("status"), note: form.get("note") }))) {
      setSelected(null);
      notify(t("Đã lưu trạng thái xử lý.", "Status saved."));
      void reload();
    }
  }
  return <div className={styles.stack}>
    <p className="muted">{t("Chỉ hiện nhận xét bị báo và đoạn trích liên quan; người học hiện bằng mã ẩn danh.", "Only the reported comment and its excerpt are shown; learners appear as anonymous codes.")}</p>
    <div className={styles.filters}>
      {select("criterion", t("Tiêu chí", "Criterion"), criterionIds.map((id) => [id, id]))}
      {select("status", t("Trạng thái", "Status"), reportStatuses.map((id) => [id, statusNames[id]]))}
      <Field label={t("Từ ngày", "From")}><input type="date" value={filter.from} onChange={(e) => setFilter({ ...filter, from: e.target.value })} /></Field>
      <Field label={t("Đến ngày", "Until")}><input type="date" value={filter.until} onChange={(e) => setFilter({ ...filter, until: e.target.value })} /></Field>
    </div>
    {groups.size > 0 && <div className={styles.actions} aria-label={t("Số báo lỗi theo phiên bản", "Reports per version")}>{[...groups].map(([name, count]) => <Badge key={name}>{name}: {count}</Badge>)}</div>}
    <div className={styles.tableWrap} tabIndex={0} role="region" aria-label={t("Bảng báo lỗi", "Reports table")}><table className={styles.table}>
      <caption>{filtered.length} {t("báo lỗi", "reports")}</caption>
      <thead><tr><th>{t("Người học · Ngày", "Learner · Date")}</th><th>{t("Tiêu chí · Nhận xét", "Criterion · Comment")}</th><th>{t("Phiên bản", "Version")}</th><th>{t("Trạng thái", "Status")}</th><th>{t("Thao tác", "Actions")}</th></tr></thead>
      <tbody>{filtered.map((report) => <tr key={report.id}>
        <td><strong>{report.learner}</strong><small>{formatTime(report.reportedAt)}</small></td><td>{report.criterion}<small>{report.title}</small></td>
        <td>{version(report)}</td><td><Badge tone={report.status === "new" ? "amber" : "green"}>{statusNames[report.status]}</Badge></td>
        <td><Button variant="secondary" onClick={() => { setSelected(report); clear(); }}>{t("Xem chi tiết", "Details")}</Button></td>
      </tr>)}</tbody>
    </table>{!filtered.length && <p className={styles.empty}>{t("Không có báo lỗi phù hợp.", "No matching reports.")}</p>}</div>
    {data.removed.length > 0 && <details><summary>{t("Báo lỗi của bài đã xóa", "Reports on deleted essays")} ({data.removed.length})</summary><ul className={styles.history}>{data.removed.map((entry) => <li key={entry.id}>{formatTime(entry.at)} · {entry.criterion} · {version(entry)} · {t("đoạn trích đã được bỏ", "excerpt removed")}</li>)}</ul></details>}
    <h3>{t("Lượt chấm lỗi", "Failed assessments")}</h3>
    {data.failed.length ? <div className={styles.tableWrap} tabIndex={0} role="region" aria-label={t("Bảng lượt chấm lỗi", "Failed assessments table")}><table className={styles.table}>
      <thead><tr><th>{t("Thời điểm", "Time")}</th><th>error_code</th><th>retry_count</th><th>latency_ms</th><th>{t("Phiên bản", "Version")}</th></tr></thead>
      <tbody>{data.failed.map((run) => <tr key={run.id}><td>{formatTime(run.at)}</td><td>{run.errorCode ?? "—"}</td><td>{run.retries}</td><td>{run.latencyMs ?? "—"}</td><td>{run.rubric} · {run.model ?? run.provider}</td></tr>)}</tbody>
    </table></div> : <p className="muted">{t("Không có lượt chấm lỗi.", "No failed assessments.")}</p>}
    <Modal open={!!selected} onClose={() => setSelected(null)} title={t("Chi tiết báo lỗi", "Report details")} wide>{selected && <form className={styles.stack} onSubmit={save}>
      <dl className={styles.metadata}>
        <div><dt>{t("Người học · Ngày", "Learner · Date")}</dt><dd>{selected.learner} · {formatTime(selected.reportedAt)}</dd></div>
        <div><dt>Rubric · Model · Prompt</dt><dd>{version(selected)}</dd></div>
        <div><dt>{t("Tiêu chí", "Criterion")}</dt><dd>{selected.criterion}</dd></div>
      </dl>
      <div><h3>{t("Nhận xét bị báo", "Reported comment")}</h3><p><strong>{selected.title}</strong></p><p>{selected.comment}</p></div>
      {selected.excerpt ? <blockquote className={styles.excerpt} lang="en">{selected.excerpt}</blockquote> : <p className={styles.notice}>{t("Nhận xét này không có đoạn trích.", "This comment has no excerpt.")}</p>}
      {selected.learnerNote && <div><h3>{t("Ghi chú của người học", "Learner note")}</h3><p>{selected.learnerNote}</p></div>}
      <Field label={t("Trạng thái xử lý", "Status")}><select name="status" defaultValue={selected.status}>{reportStatuses.map((id) => <option key={id} value={id}>{statusNames[id]}</option>)}</select></Field>
      <Field label={t("Ghi chú nội bộ", "Internal note")}><textarea name="note" rows={3} maxLength={1500} defaultValue={selected.adminNote} /></Field>
      {error && <p role="alert" className={styles.error}>{error.message}</p>}
      <div><Button type="submit" disabled={busy}>{t("Lưu", "Save")}</Button></div>
    </form>}</Modal>
  </div>;
}

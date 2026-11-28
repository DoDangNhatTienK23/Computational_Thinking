"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { ArrowLeft, FlaskConical, Plus, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useLocale } from "@/components/locale";
import { Badge, Button, Modal, PageIntro } from "@/components/ui";
import { accountActionError, activateRubric, reviewError, type ReviewDecision } from "@/domain/admin-preview";
import { previewContent, previewIssues, previewRubrics, previewUsers, type PreviewContent, type PreviewIssue, type PreviewRubric, type PreviewUser } from "@/data/admin-preview";
import styles from "./admin-prototype.module.css";

type Translate = (vi: string, en: string) => string;
type Setter<T> = (value: T[]) => void;
const skills = ["TR", "CC", "LR", "GRA"] as const;
const difficulties = ["Easy", "Medium", "Hard"];
const promptTypes = ["Opinion", "Discussion", "Advantages / disadvantages", "Problem / solution", "Two-part question"];
const exerciseTypes = ["Rewrite", "Short answer"];
const reviewNames: Record<PreviewContent["review"], [string, string]> = { draft: ["Nháp", "Draft"], pending: ["Chờ duyệt", "Pending"], approved: ["Đã duyệt", "Approved"], rejected: ["Từ chối", "Rejected"] };
const licenseNames = { owned: "Tự soạn / Original", permitted: "Được phép / Permission granted", unknown: "Chưa rõ / Unknown" };
const userNames = { active: ["Hoạt động", "Active"], locked: ["Đã khóa", "Locked"], deleted: ["Đã xóa", "Deleted"] } as const;
const issueNames = { new: ["Mới", "New"], reviewed: ["Đã xem", "Reviewed"], noted: ["Đã ghi nhận", "Noted"] } as const;

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className={styles.field}><span>{label}</span>{children}</label>;
}

function Status({ item, t }: { item: PreviewContent; t: Translate }) {
  return <Badge tone={item.review === "approved" ? "green" : "amber"}>{t(...reviewNames[item.review])}{item.hidden && ` · ${t("Đã ẩn", "Hidden")}`}</Badge>;
}

function ContentDetails({ item, t }: { item: PreviewContent; t: Translate }) {
  return <div className={styles.stack}>
    <div className={styles.actions}><Status item={item} t={t} /><Badge>{item.id} · v{item.version}</Badge><Badge>{item.kind === "prompt" ? "Task 2" : item.skill}</Badge></div>
    <p lang="en" className={styles.excerpt}>{item.content}</p>
    <dl className={styles.metadata}>
      <div><dt>{t("Người tạo", "Creator")}</dt><dd>{item.creator}</dd></div>
      <div><dt>{t("Nguồn", "Source")}</dt><dd>{item.source || t("Chưa bổ sung", "Missing")}</dd></div>
      <div><dt>{t("Giấy phép", "License")}</dt><dd>{licenseNames[item.license]}</dd></div>
      <div><dt>{t("Loại · Độ khó", "Type · Difficulty")}</dt><dd>{item.type} · {item.difficulty}</dd></div>
      {item.kind === "exercise" && <div><dt>{t("Đáp án / Rubric", "Answer key / Rubric")}</dt><dd>{item.answerKey || t("Chưa có", "Missing")}</dd></div>}
    </dl>
    <details><summary>{t("Lịch sử phiên bản & quyết định minh họa", "Demo version & decision history")}</summary><ul className={styles.history}>{item.history.map((entry, index) => <li key={index}>{entry}</li>)}</ul></details>
  </div>;
}

function ContentEditor({ item, kind, items, onSave, onClose, t }: { item?: PreviewContent; kind: PreviewContent["kind"]; items: PreviewContent[]; onSave: (item: PreviewContent) => void; onClose: () => void; t: Translate }) {
  const [error, setError] = useState("");
  const [duplicate, setDuplicate] = useState(false);
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (key: string) => String(form.get(key) ?? "").trim();
    if (!text("title") || !text("content") || !text("topic") || (kind === "exercise" && !text("answerKey"))) { setError(t("Điền đủ nội dung bắt buộc.", "Complete the required fields.")); return; }
    const normalized = text("content").toLowerCase().replace(/\s+/g, " ");
    if (items.some((entry) => entry.id !== item?.id && entry.content.toLowerCase().replace(/\s+/g, " ") === normalized) && !form.get("allowDuplicate")) {
      setDuplicate(true); setError(t("Nội dung trùng. Xác nhận bên dưới để vẫn lưu bản minh họa.", "Duplicate content. Confirm below to save this demo copy.")); return;
    }
    const source = text("source");
    const license = text("license") as PreviewContent["license"];
    const version = (item?.version ?? 0) + 1;
    onSave({ id: item?.id ?? `${kind === "prompt" ? "P" : "E"}-${crypto.randomUUID().slice(0, 8)}`, kind, title: text("title"), content: text("content"), topic: text("topic"), type: text("type"), difficulty: text("difficulty"), skill: kind === "exercise" ? text("skill") : "", answerKey: text("answerKey"), minutes: Number(form.get("minutes")), weight: Number(form.get("weight")), source, license, version, hidden: item?.hidden ?? false, review: source && license !== "unknown" ? "pending" : "draft", creator: item?.creator ?? "DEMO-EDITOR", history: [...(item?.history ?? []), ...(item ? [`v${item.version}: ${item.content}`] : []), `v${version} · DEMO-EDITOR · ${new Date().toLocaleString()} · ${t("Lưu bản minh họa", "Demo saved")}`] });
  }
  return <form className={styles.stack} onSubmit={save}>
    <p className="muted">{t("Lưu chỉ thay đổi bản minh họa. Nội dung đủ nguồn và giấy phép sẽ chờ duyệt; thiếu thông tin sẽ là bản nháp.", "Saving changes this demo only. Content with a source and license enters review; otherwise it remains a draft.")}</p>
    {kind === "prompt" && <Badge>IELTS Writing · Task 2</Badge>}
    <Field label={t("Tên nội dung *", "Title *")}><input name="title" required maxLength={160} defaultValue={item?.title} /></Field>
    <Field label={t("Nội dung / Hướng dẫn *", "Content / Instructions *")}><textarea name="content" required rows={4} maxLength={5000} defaultValue={item?.content} /></Field>
    <div className={styles.grid}>
      <Field label={t("Chủ đề *", "Topic *")}><input name="topic" required maxLength={80} defaultValue={item?.topic ?? "Education"} /></Field>
      <Field label={t("Dạng bài *", "Type *")}><select name="type" defaultValue={item?.type}>{(kind === "prompt" ? promptTypes : exerciseTypes).map((type) => <option key={type}>{type}</option>)}</select></Field>
      <Field label={t("Độ khó *", "Difficulty *")}><select name="difficulty" defaultValue={item?.difficulty ?? "Medium"}>{difficulties.map((value) => <option key={value}>{value}</option>)}</select></Field>
      <Field label={t("Thời gian gợi ý (phút) *", "Suggested time (minutes) *")}><input name="minutes" type="number" required min={1} max={120} defaultValue={item?.minutes ?? (kind === "prompt" ? 40 : 5)} /></Field>
      <Field label={t("Trọng số *", "Weight *")}><input name="weight" type="number" required min={0.1} max={10} step={0.1} defaultValue={item?.weight ?? 1} /></Field>
      {kind === "exercise" && <Field label={t("Kỹ năng *", "Skill *")}><select name="skill" defaultValue={item?.skill || "TR"}>{skills.map((skill) => <option key={skill}>{skill}</option>)}</select></Field>}
    </div>
    {kind === "exercise" && <Field label={t("Đáp án / Rubric *", "Answer key / Rubric *")}><textarea name="answerKey" required rows={3} maxLength={3000} defaultValue={item?.answerKey} /></Field>}
    <Field label={t("Nguồn / ghi chú quyền sử dụng", "Source / permission notes")}><input name="source" maxLength={500} defaultValue={item?.source} /></Field>
    <Field label={t("Trạng thái giấy phép", "License status")}><select name="license" defaultValue={item?.license ?? "unknown"}>{Object.entries(licenseNames).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></Field>
    {duplicate && <label className={styles.check}><input type="checkbox" name="allowDuplicate" />{t("Tôi xác nhận lưu nội dung trùng trong demo.", "I confirm saving duplicate content in this demo.")}</label>}
    {error && <p role="alert" className={styles.error}>{error}</p>}
    <div className={styles.actions}><Button type="submit">{t("Lưu bản minh họa", "Save demo")}</Button><Button type="button" variant="secondary" onClick={onClose}>{t("Hủy", "Cancel")}</Button></div>
  </form>;
}

function ContentBank({ kind, items, setItems, t, notify }: { kind: PreviewContent["kind"]; items: PreviewContent[]; setItems: Setter<PreviewContent>; t: Translate; notify: (message: string) => void }) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [type, setType] = useState("");
  const [topic, setTopic] = useState("");
  const [skill, setSkill] = useState("");
  const [editor, setEditor] = useState<PreviewContent | "new" | null>(null);
  const [detail, setDetail] = useState<PreviewContent | null>(null);
  const bank = items.filter((item) => item.kind === kind);
  const filtered = bank.filter((item) => `${item.title} ${item.content}`.toLowerCase().includes(search.toLowerCase()) && (!status || item.review === status) && (!difficulty || item.difficulty === difficulty) && (!type || item.type === type) && (!topic || item.topic === topic) && (!skill || item.skill === skill));
  return <>
    <div className={styles.toolbar}><p className="muted">{t("Bản mới và bản sửa đều cần duyệt. Ẩn chỉ áp dụng trong danh sách demo.", "New and edited content requires review. Hiding affects this demo list only.")}</p><Button onClick={() => setEditor("new")}><Plus size={16} />{kind === "prompt" ? t("Thêm đề", "Add prompt") : t("Thêm bài luyện", "Add exercise")}</Button></div>
    <div className={styles.filters}>
      <Field label={t("Tìm nội dung", "Search content")}><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} /></Field>
      <Field label={t("Trạng thái duyệt", "Review status")}><select value={status} onChange={(event) => setStatus(event.target.value)}><option value="">{t("Tất cả", "All")}</option>{Object.entries(reviewNames).map(([value, names]) => <option key={value} value={value}>{t(names[0], names[1])}</option>)}</select></Field>
      <Field label={t("Chủ đề", "Topic")}><select value={topic} onChange={(event) => setTopic(event.target.value)}><option value="">{t("Tất cả", "All")}</option>{[...new Set(bank.map((item) => item.topic))].map((value) => <option key={value}>{value}</option>)}</select></Field>
      <Field label={t("Dạng bài", "Type")}><select value={type} onChange={(event) => setType(event.target.value)}><option value="">{t("Tất cả", "All")}</option>{(kind === "prompt" ? promptTypes : exerciseTypes).map((value) => <option key={value}>{value}</option>)}</select></Field>
      <Field label={t("Độ khó", "Difficulty")}><select value={difficulty} onChange={(event) => setDifficulty(event.target.value)}><option value="">{t("Tất cả", "All")}</option>{difficulties.map((value) => <option key={value}>{value}</option>)}</select></Field>
      {kind === "exercise" && <Field label={t("Kỹ năng", "Skill")}><select value={skill} onChange={(event) => setSkill(event.target.value)}><option value="">{t("Tất cả", "All")}</option>{skills.map((value) => <option key={value}>{value}</option>)}</select></Field>}
    </div>
    <div className={styles.tableWrap} tabIndex={0} role="region" aria-label={t("Bảng nội dung minh họa", "Demo content table")}><table className={styles.table}><caption>{filtered.length} {t("nội dung minh họa", "demo items")}</caption><thead><tr><th>{t("Nội dung", "Content")}</th><th>{t("Phân loại", "Classification")}</th><th>{t("Nguồn & phiên bản", "Source & version")}</th><th>{t("Trạng thái", "Status")}</th><th>{t("Thao tác", "Actions")}</th></tr></thead><tbody>{filtered.map((item) => <tr key={item.id}>
      <td><strong>{item.title}</strong><small>{item.id}</small></td><td>{item.topic}<small>{item.type} · {item.difficulty}{item.skill && ` · ${item.skill}`}</small></td><td>v{item.version}<small>{item.source || t("Thiếu nguồn", "Missing source")} · {licenseNames[item.license]}</small></td><td><Status item={item} t={t} /></td><td><div className={styles.actions}><Button variant="ghost" onClick={() => setDetail(item)}>{t("Chi tiết", "Details")}</Button><Button variant="ghost" onClick={() => setEditor(item)}>{t("Sửa", "Edit")}</Button><Button variant="ghost" onClick={() => { setItems(items.map((entry) => entry.id === item.id ? { ...entry, hidden: !entry.hidden, history: [...entry.history, t("Đổi trạng thái ẩn trong demo", "Demo visibility changed")] } : entry)); notify(t("Đã đổi hiển thị trong demo.", "Demo visibility changed.")); }}>{item.hidden ? t("Hiện", "Show") : t("Ẩn", "Hide")}</Button></div></td>
    </tr>)}</tbody></table>{!filtered.length && <p className={styles.empty}>{t("Không có nội dung phù hợp.", "No matching content.")}</p>}</div>
    <Modal open={editor !== null} onClose={() => setEditor(null)} title={editor === "new" ? t("Tạo nội dung minh họa", "Create demo content") : t("Sửa · Tạo phiên bản mới", "Edit · Create a new version")} wide>{editor !== null && <ContentEditor key={editor === "new" ? "new" : editor.id} item={editor === "new" ? undefined : editor} kind={kind} items={items} t={t} onClose={() => setEditor(null)} onSave={(item) => { setItems(editor === "new" ? [...items, item] : items.map((entry) => entry.id === item.id ? item : entry)); setEditor(null); notify(t("Đã lưu phiên bản minh họa.", "Demo version saved.")); }} />}</Modal>
    <Modal open={!!detail} onClose={() => setDetail(null)} title={detail?.title ?? ""}>{detail && <ContentDetails item={detail} t={t} />}</Modal>
  </>;
}

function Moderation({ items, setItems, t, notify }: { items: PreviewContent[]; setItems: Setter<PreviewContent>; t: Translate; notify: (message: string) => void }) {
  const [selected, setSelected] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState("");
  const item = items.find((entry) => entry.id === selected);
  const queue = items.filter((entry) => entry.review === "pending");
  function review(decision: ReviewDecision) {
    if (!item) return;
    const validation = reviewError(item, decision, reason) || (decision === "approved" && !checked ? t("Xác nhận đã kiểm tra nguồn, giấy phép và chất lượng.", "Confirm the source, license and quality checks.") : "");
    if (validation) { setError(validation); return; }
    setItems(items.map((entry) => entry.id === item.id ? { ...entry, review: decision === "changes" ? "pending" : decision, history: [...entry.history, `${decision} · DEMO-REVIEWER · ${new Date().toLocaleString()} · ${reason.trim()}`] } : entry));
    setSelected(null); notify(t("Đã ghi quyết định trong demo; thư viện học viên không thay đổi.", "Decision recorded in this demo; the learner library is unchanged."));
  }
  return <><p className="muted">{t("Cùng một quy trình cho đề và bài luyện. Duyệt cần nguồn, giấy phép và đáp án / kỹ năng hợp lệ.", "One review flow for prompts and exercises. Approval requires a source, license and valid answers / skill.")}</p><div className={styles.cards}>{queue.map((entry) => <article className={`panel ${styles.card}`} key={entry.id}><div className={styles.actions}><Badge>{entry.kind === "prompt" ? t("Đề Task 2", "Task 2 prompt") : t("Bài luyện", "Exercise")}</Badge><Badge>v{entry.version}</Badge></div><h3>{entry.title}</h3><p>{entry.source || t("Chưa có nguồn", "Source missing")}</p><small>{licenseNames[entry.license]}</small><Button variant="secondary" onClick={() => { setSelected(entry.id); setReason(""); setChecked(false); setError(""); }}>{t("Xem và duyệt", "Review item")}</Button></article>)}</div>{!queue.length && <p className={styles.empty}>{t("Không còn nội dung chờ duyệt.", "The review queue is empty.")}</p>}
      <Modal open={!!item} onClose={() => setSelected(null)} title={t("Duyệt nội dung minh họa", "Review demo content")} wide>{item && <div className={styles.stack}><ContentDetails item={item} t={t} /><label className={styles.check}><input type="checkbox" checked={checked} onChange={(event) => setChecked(event.target.checked)} />{t("Đã kiểm tra nguồn, quyền sử dụng, nội dung và đáp án (nếu có).", "I checked the source, permissions, content and answer key (where relevant).")}</label><Field label={t("Lý do / ghi chú (bắt buộc khi từ chối hoặc yêu cầu sửa)", "Reason / note (required to reject or request changes)")}><textarea value={reason} onChange={(event) => setReason(event.target.value)} rows={3} maxLength={1000} /></Field>{error && <p role="alert" className={styles.error}>{error}</p>}<div className={styles.actions}><Button onClick={() => review("approved")}>{t("Duyệt", "Approve")}</Button><Button variant="secondary" onClick={() => review("changes")}>{t("Yêu cầu sửa", "Request changes")}</Button><Button variant="danger" onClick={() => review("rejected")}>{t("Từ chối", "Reject")}</Button></div></div>}</Modal>
  </>;
}

function Rubrics({ versions, setVersions, t, notify }: { versions: PreviewRubric[]; setVersions: Setter<PreviewRubric>; t: Translate; notify: (message: string) => void }) {
  const [create, setCreate] = useState(false);
  const [selected, setSelected] = useState<PreviewRubric | null>(null);
  const [activate, setActivate] = useState<PreviewRubric | null>(null);
  const [error, setError] = useState("");
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();
    if (!["name", "source", ...skills].every((key) => text(key))) { setError(t("Cần tên, nguồn và đủ bốn tiêu chí.", "Provide a name, source and all four criteria.")); return; }
    setVersions([...versions, { id: `R-${crypto.randomUUID().slice(0, 8)}`, name: text("name"), source: text("source"), active: false, used: false, criteria: { TR: text("TR"), CC: text("CC"), LR: text("LR"), GRA: text("GRA") } }]); setCreate(false); notify(t("Đã tạo rubric minh họa chưa kích hoạt.", "Created an inactive demo rubric."));
  }
  return <><div className={styles.toolbar}><p className="muted">{t("Phiên bản đã dùng là bất biến. Kích hoạt chỉ đổi bản đang chọn trong demo; lượt chấm cũ giữ phiên bản cũ. Rubric tự soạn, không phải tiêu chí IELTS chính thức.", "Used versions are immutable. Activation changes the demo selection; past assessments retain their version. These sample rubrics are not official IELTS criteria.")}</p><Button onClick={() => { setCreate(true); setError(""); }}><Plus size={16} />{t("Tạo phiên bản mới", "Create version")}</Button></div><div className={styles.cards}>{versions.map((version) => <article key={version.id} className={`panel ${styles.card}`}><div className={styles.actions}><Badge tone={version.active ? "green" : "neutral"}>{version.active ? t("Đang kích hoạt", "Active") : t("Chưa kích hoạt", "Inactive")}</Badge>{version.used && <Badge>{t("Đã dùng · Bất biến", "Used · Immutable")}</Badge>}</div><h3>{version.name}</h3><p>{version.id} · {version.source}</p><small>TR · CC · LR · GRA</small><div className={styles.actions}><Button variant="secondary" onClick={() => setSelected(version)}>{t("Xem cấu hình", "View configuration")}</Button><Button disabled={version.active} onClick={() => setActivate(version)}>{t("Kích hoạt", "Activate")}</Button></div></article>)}</div>
    <Modal open={create} onClose={() => setCreate(false)} title={t("Tạo rubric minh họa", "Create demo rubric")}><form className={styles.stack} onSubmit={save}><Field label={t("Tên phiên bản *", "Version name *")}><input name="name" required maxLength={120} /></Field><Field label={t("Ghi chú nguồn *", "Source notes *")}><input name="source" required maxLength={500} /></Field>{skills.map((skill) => <Field key={skill} label={`${skill} *`}><textarea name={skill} required rows={2} maxLength={2000} /></Field>)}{error && <p role="alert" className={styles.error}>{error}</p>}<Button type="submit">{t("Tạo bản chưa kích hoạt", "Create inactive version")}</Button></form></Modal>
    <Modal open={!!selected} onClose={() => setSelected(null)} title={selected?.name ?? ""}>{selected && <div className={styles.stack}><p>{selected.source}</p>{skills.map((skill) => <div key={skill}><h3>{skill}</h3><p>{selected.criteria[skill]}</p></div>)}<p className="muted">{t("Để thay đổi, tạo phiên bản mới. Không sửa nội dung phiên bản đã dùng.", "Create a new version to make changes. Used versions remain unchanged.")}</p></div>}</Modal>
    <Modal open={!!activate} onClose={() => setActivate(null)} title={t("Xác nhận kích hoạt demo", "Confirm demo activation")}><div className={styles.stack}><p>{t("Đặt phiên bản này làm bản duy nhất đang kích hoạt trong demo?", "Make this the only active version in the demo?")} <strong>{activate?.name}</strong></p><div className={styles.actions}><Button onClick={() => { if (activate) setVersions(activateRubric(versions, activate.id)); setActivate(null); notify(t("Demo hiện có đúng một rubric kích hoạt.", "The demo now has one active rubric.")); }}>{t("Xác nhận", "Confirm")}</Button><Button variant="secondary" onClick={() => setActivate(null)}>{t("Hủy", "Cancel")}</Button></div></div></Modal>
  </>;
}

function Users({ users, setUsers, t, notify }: { users: PreviewUser[]; setUsers: Setter<PreviewUser>; t: Translate; notify: (message: string) => void }) {
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<PreviewUser | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!selected) return;
    const validation = accountActionError(users, selected.id, "DEMO-SELF", reason);
    if (validation) { setError(validation); return; }
    setUsers(users.map((user) => user.id === selected.id ? { ...user, status: user.status === "active" ? "locked" : "active", reason: reason.trim() } : user)); setSelected(null); notify(t("Đã đổi trạng thái tài khoản giả lập. Không có phiên đăng nhập thật bị tác động.", "Synthetic account status changed. No real login session was affected."));
  }
  const filtered = users.filter((user) => user.id.toLowerCase().includes(search.toLowerCase()));
  return <div className={styles.stack}><p className="muted">{t("Chỉ mã người dùng giả lập, ngày tạo và số lượng bài. Không có email, bài viết, bản nháp hay báo cáo thật. DEMO-SELF là vai quản trị giả lập của màn hình này.", "Synthetic IDs, creation dates and submission counts only. No real emails, essays, drafts or reports. DEMO-SELF represents this screen’s simulated admin.")}</p><Field label={t("Tìm mã giả lập", "Search synthetic ID")}><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} /></Field><div className={styles.tableWrap} tabIndex={0} role="region" aria-label={t("Bảng người dùng giả lập", "Synthetic users table")}><table className={styles.table}><thead><tr><th>{t("Mã ẩn danh", "Anonymous ID")}</th><th>{t("Vai trò", "Role")}</th><th>{t("Ngày tạo · Số bài", "Created · Count")}</th><th>{t("Trạng thái", "Status")}</th><th>{t("Thao tác", "Actions")}</th></tr></thead><tbody>{filtered.map((user) => <tr key={user.id}><td><strong>{user.id}</strong><small>{user.reason}</small></td><td>{user.role}</td><td>{user.created}<small>{user.submissions} {t("bài minh họa", "demo submissions")}</small></td><td><Badge>{t(userNames[user.status][0], userNames[user.status][1])}</Badge></td><td>{user.id === "DEMO-SELF" ? <small>{t("Bảo vệ: bản thân / admin cuối", "Protected: self / last admin")}</small> : <Button variant="secondary" disabled={user.status === "deleted"} onClick={() => { setSelected(user); setReason(""); setError(""); }}>{user.status === "locked" ? t("Mở khóa", "Unlock") : t("Khóa", "Lock")}</Button>}</td></tr>)}</tbody></table>{!filtered.length && <p className={styles.empty}>{t("Không có người dùng phù hợp.", "No matching users.")}</p>}</div><Modal open={!!selected} onClose={() => setSelected(null)} title={t("Xác nhận đổi trạng thái demo", "Confirm demo status change")}><form className={styles.stack} onSubmit={save}><p>{selected?.id} · {selected?.status === "active" ? t("Khóa tài khoản giả lập?", "Lock this synthetic account?") : t("Mở khóa tài khoản giả lập?", "Unlock this synthetic account?")}</p><Field label={t("Lý do *", "Reason *")}><textarea required value={reason} onChange={(event) => setReason(event.target.value)} rows={3} maxLength={1000} /></Field>{error && <p className={styles.error} role="alert">{error}</p>}<div className={styles.actions}><Button type="submit" variant={selected?.status === "active" ? "danger" : "primary"}>{t("Xác nhận trong demo", "Confirm in demo")}</Button><Button variant="secondary" type="button" onClick={() => setSelected(null)}>{t("Hủy", "Cancel")}</Button></div></form></Modal></div>;
}

function Issues({ issues, setIssues, t, notify }: { issues: PreviewIssue[]; setIssues: Setter<PreviewIssue>; t: Translate; notify: (message: string) => void }) {
  const [criterion, setCriterion] = useState("");
  const [type, setType] = useState("");
  const [from, setFrom] = useState("");
  const [until, setUntil] = useState("");
  const [selected, setSelected] = useState<PreviewIssue | null>(null);
  const filtered = issues.filter((issue) => (!criterion || issue.criterion === criterion) && (!type || issue.type === type) && (!from || issue.date >= from) && (!until || issue.date <= until));
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!selected) return; const form = new FormData(event.currentTarget);
    setIssues(issues.map((issue) => issue.id === selected.id ? { ...issue, status: String(form.get("status")) as PreviewIssue["status"], note: String(form.get("note") ?? "").trim() } : issue)); setSelected(null); notify(t("Đã lưu ghi chú và trạng thái trong demo.", "Demo note and status saved."));
  }
  return <div className={styles.stack}><p className="muted">{t("Chỉ đoạn trích liên quan và siêu dữ liệu giả lập. Lượt chấm lỗi hoặc bài đã xóa không có đoạn trích.", "Only a relevant synthetic excerpt and metadata. Failed assessments and deleted essays have no excerpt.")}</p><div className={styles.filters}><Field label={t("Tiêu chí", "Criterion")}><select value={criterion} onChange={(event) => setCriterion(event.target.value)}><option value="">{t("Tất cả", "All")}</option>{skills.map((skill) => <option key={skill}>{skill}</option>)}</select></Field><Field label={t("Loại lỗi", "Issue type")}><select value={type} onChange={(event) => setType(event.target.value)}><option value="">{t("Tất cả", "All")}</option><option value="feedback">{t("Phản hồi bị báo", "Reported feedback")}</option><option value="failed">{t("Chấm thất bại", "Assessment failed")}</option><option value="deleted">{t("Bài đã xóa", "Essay deleted")}</option></select></Field><Field label={t("Từ ngày", "From date")}><input type="date" value={from} max={until || undefined} onChange={(event) => setFrom(event.target.value)} /></Field><Field label={t("Đến ngày", "Until date")}><input type="date" value={until} min={from || undefined} onChange={(event) => setUntil(event.target.value)} /></Field></div><div className={styles.actions}>{[...new Set(issues.map((issue) => `${issue.rubric} · ${issue.prompt} · ${issue.model}`))].map((group) => <Badge key={group}>{group}: {issues.filter((issue) => `${issue.rubric} · ${issue.prompt} · ${issue.model}` === group).length}</Badge>)}</div><div className={styles.tableWrap} tabIndex={0} role="region" aria-label={t("Bảng báo lỗi minh họa", "Demo assessment issues table")}><table className={styles.table}><thead><tr><th>{t("Báo lỗi", "Issue")}</th><th>{t("Loại · Tiêu chí", "Type · Criterion")}</th><th>{t("Phiên bản", "Versions")}</th><th>{t("Trạng thái", "Status")}</th><th>{t("Thao tác", "Actions")}</th></tr></thead><tbody>{filtered.map((issue) => <tr key={issue.id}><td><strong>{issue.id}</strong><small>{issue.anonymousId} · {issue.date}</small></td><td>{issue.type} · {issue.criterion}</td><td>{issue.rubric}<small>{issue.prompt} · {issue.model}</small></td><td><Badge>{t(issueNames[issue.status][0], issueNames[issue.status][1])}</Badge></td><td><Button variant="secondary" onClick={() => setSelected(issue)}>{t("Xem chi tiết", "View details")}</Button></td></tr>)}</tbody></table>{!filtered.length && <p className={styles.empty}>{t("Không có báo lỗi phù hợp.", "No matching issues.")}</p>}</div>
    <Modal open={!!selected} onClose={() => setSelected(null)} title={selected?.id ?? ""} wide>{selected && <form className={styles.stack} onSubmit={save}><dl className={styles.metadata}><div><dt>{t("Mã ẩn danh · Ngày", "Anonymous ID · Date")}</dt><dd>{selected.anonymousId} · {selected.date}</dd></div><div><dt>Rubric · Prompt · Model</dt><dd>{selected.rubric} · {selected.prompt} · {selected.model}</dd></div><div><dt>{t("Tiêu chí", "Criterion")}</dt><dd>{selected.criterion}</dd></div>{selected.errorCode && <div><dt>error_code · retry_count · latency_ms</dt><dd>{selected.errorCode} · {selected.retries} · {selected.latency}</dd></div>}</dl>{selected.comment && <div><h3>{t("Nhận xét bị báo", "Reported feedback")}</h3><p>{selected.comment}</p></div>}{selected.excerpt ? <blockquote className={styles.excerpt} lang="en">{selected.excerpt}</blockquote> : <p className={styles.notice}>{selected.type === "deleted" ? t("Bài đã xóa: đoạn trích đã được bỏ.", "Essay deleted: excerpt removed.") : t("Chấm thất bại: không có nội dung bài viết.", "Assessment failed: no essay content.")}</p>}{selected.learnerNote && <div><h3>{t("Ghi chú người học minh họa", "Synthetic learner note")}</h3><p>{selected.learnerNote}</p></div>}<Field label={t("Trạng thái xử lý", "Handling status")}><select name="status" defaultValue={selected.status}>{Object.entries(issueNames).map(([value, names]) => <option key={value} value={value}>{t(names[0], names[1])}</option>)}</select></Field><Field label={t("Ghi chú nội bộ minh họa", "Demo internal note")}><textarea name="note" rows={3} maxLength={1500} defaultValue={selected.note} /></Field><Button type="submit">{t("Lưu trong demo", "Save in demo")}</Button></form>}</Modal>
  </div>;
}

export function AdminPrototype() {
  const { t } = useLocale();
  const [panel, setPanel] = useState(0);
  const [items, setItems] = useState(previewContent);
  const [versions, setVersions] = useState(previewRubrics);
  const [users, setUsers] = useState(previewUsers);
  const [issues, setIssues] = useState(previewIssues);
  const [notice, notify] = useState("");
  const tabs = [t("Ngân hàng đề", "Prompt bank"), t("Duyệt nội dung", "Content review"), t("Ngân hàng bài luyện", "Exercise bank"), t("Phiên bản rubric", "Rubric versions"), t("Người dùng", "Users"), t("Báo lỗi chấm", "Assessment issues")];
  return <div className={`container page-body ${styles.root}`}><Link href="/" className="back-link"><ArrowLeft size={15} />{t("Về không gian tự học", "Back to learning")}</Link><PageIntro eyebrow="UC-ADM-01 — UC-ADM-06" title={t("Không gian quản trị minh họa", "Admin prototype workspace")} description={t("Khám phá sáu luồng quản trị bằng dữ liệu giả lập độc lập với tài khoản và bài học của bạn.", "Explore six admin flows with synthetic data separate from your account and learning records.")}><Badge tone="amber"><FlaskConical size={14} />Prototype</Badge></PageIntro><div className={styles.banner}><ShieldCheck size={24} /><div><strong>{t("Prototype quản trị · Dữ liệu minh họa", "Admin prototype · Synthetic demo data")}</strong><p>{t("Mọi thao tác chỉ ở bộ nhớ trang và mất khi tải lại. Chỉ quản trị viên mở được trang này, nhưng chưa có dịch vụ quản trị thật; không truy cập tài khoản hoặc bài viết thật.", "All actions stay in page memory and reset on reload. Only administrators can open this page, but admin services are not connected; no real accounts or essays are accessed.")}</p></div></div><nav className={styles.nav} aria-label={t("Các màn hình quản trị minh họa", "Admin prototype panels")}>{tabs.map((title, index) => <Button key={index} variant={panel === index ? "primary" : "secondary"} aria-pressed={panel === index} onClick={() => { setPanel(index); notify(""); }}><span className={styles.tabNumber}>0{index + 1}</span>{title}</Button>)}</nav><section className={`panel ${styles.panel}`} aria-labelledby="admin-panel-heading"><div className={styles.panelHeading}><div><p className="eyebrow">UC-ADM-0{panel + 1}</p><h2 id="admin-panel-heading">{tabs[panel]}</h2></div><Badge>{t("Chỉ minh họa cục bộ", "Local demo only")}</Badge></div><p role="status" aria-live="polite" className={notice ? styles.notice : styles.status}>{notice}</p>{panel === 0 && <ContentBank key="prompt" kind="prompt" items={items} setItems={setItems} t={t} notify={notify} />}{panel === 1 && <Moderation items={items} setItems={setItems} t={t} notify={notify} />}{panel === 2 && <ContentBank key="exercise" kind="exercise" items={items} setItems={setItems} t={t} notify={notify} />}{panel === 3 && <Rubrics versions={versions} setVersions={setVersions} t={t} notify={notify} />}{panel === 4 && <Users users={users} setUsers={setUsers} t={t} notify={notify} />}{panel === 5 && <Issues issues={issues} setIssues={setIssues} t={t} notify={notify} />}</section></div>;
}

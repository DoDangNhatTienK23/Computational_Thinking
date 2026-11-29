"use client";

import { useState, type FormEvent } from "react";
import { Plus } from "lucide-react";
import { useLocale } from "@/components/locale";
import { Badge, Button, Modal } from "@/components/ui";
import { licenses, reviewStatuses, type AdminContent, type AdminItem, type AdminPrompt, type ReviewInput } from "@/domain/admin";
import { criterionIds, levelIds, levels, questionTypes } from "@/domain/models";
import { adminRequest } from "@/services/admin-api";
import { Field, History, Loading, StatusBadge, difficultyNames, licenseNames, reviewNames, useAction, useAdminData } from "./shared";
import styles from "./admin.module.css";

type Entry = ({ kind: "prompt" } & AdminPrompt) | ({ kind: "item" } & AdminItem);
const endpoint = { prompt: "prompts", item: "practice-items" } as const;
const lines = (value: string) => value.split("\n").map((line) => line.trim()).filter(Boolean);
const contentOf = (item?: AdminItem) => (item?.content ?? {}) as {
  steps?: string[]; starter?: string; checklist?: string[]; example?: string; transferPrompt?: string; focus?: string[];
  references?: { label: string; url: string }[];
};

function Details({ entry }: { entry: Entry }) {
  const { t } = useLocale();
  const content = entry.kind === "item" ? contentOf(entry) : null;
  const row = (label: string, value: React.ReactNode) => <div><dt>{label}</dt><dd>{value || t("Chưa có", "Missing")}</dd></div>;
  return <div className={styles.stack}>
    <div className={styles.actions}><StatusBadge status={entry.status} hidden={entry.hidden} />
      {entry.kind === "prompt" ? <><Badge>{entry.code} · v{entry.version}</Badge>{entry.inUse && <Badge tone="green">{t("Bản đang dùng", "In use")}</Badge>}</> : <Badge>{entry.skillName} · {entry.attempts} {t("lượt làm", "attempts")}</Badge>}
    </div>
    <p lang="en" className={styles.excerpt}>{entry.kind === "prompt" ? <>{entry.text}<br /><strong>{entry.instruction}</strong></> : entry.instruction}</p>
    <dl className={styles.metadata}>
      {row(t("Người tạo", "Creator"), entry.creator ?? t("Dữ liệu nạp sẵn", "Seed data"))}
      {row(t("Người duyệt", "Reviewer"), entry.reviewer)}
      {row(t("Nguồn", "Source"), entry.source)}
      {row(t("Giấy phép", "License"), t(...licenseNames[entry.license]))}
      {row(t("Độ khó", "Difficulty"), entry.difficulty ? t(...difficultyNames[entry.difficulty - 1]) : "")}
      {entry.kind === "prompt"
        ? row(t("Chủ đề · Dạng câu hỏi", "Topic · Type"), `${entry.topic} · ${entry.questionType} · ${entry.focus ?? "—"}`)
        : row(t("Kỹ năng · Mức", "Skill · Level"), `${entry.criterion} · ${entry.skillName} · ${entry.level ? t(levels[entry.level as keyof typeof levels].name, levels[entry.level as keyof typeof levels].nameEn) : "—"}`)}
    </dl>
    {entry.kind === "item" && content && <>
      {!entry.contentValid && <p role="alert" className={styles.error}>{t("Nội dung thiếu hoặc sai cấu trúc, học viên không mở được bài này.", "Incomplete content; learners cannot open this exercise.")}</p>}
      <dl className={styles.metadata}>
        {row(t("Các bước", "Steps"), content.steps?.join(" / "))}
        {row(t("Trọng tâm", "Focus"), content.focus?.join(" / "))}
        {row(t("Ba mục tự rà soát", "Checklist"), content.checklist?.join(" / "))}
        {row(t("Câu gợi mở", "Starter"), content.starter)}
        {row(t("Ví dụ", "Example"), content.example)}
        {row(t("Bài áp dụng", "Transfer prompt"), content.transferPrompt)}
        {row(t("Đáp án / Tiêu chí đối chiếu", "Answer key"), entry.answerKey)}
      </dl>
    </>}
    {entry.reviewNote && <p className={styles.notice}>{t("Ghi chú duyệt", "Review note")}: {entry.reviewNote}</p>}
    <History entries={entry.history} />
  </div>;
}

function Editor({ kind, entry, skills, onDone, onClose }: {
  kind: Entry["kind"]; entry?: Entry; skills: AdminContent["skills"]; onDone: () => void; onClose: () => void;
}) {
  const { t } = useLocale();
  const { busy, error, run } = useAction();
  const prompt = entry?.kind === "prompt" ? entry : undefined;
  const item = entry?.kind === "item" ? entry : undefined;
  const content = contentOf(item);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (name: string) => String(form.get(name) ?? "").trim();
    const common = {
      title: value("title"), instruction: value("instruction"), difficulty: Number(value("difficulty")),
      minutes: Number(value("minutes")), source: value("source"), license: value("license"),
    };
    const body = kind === "prompt"
      ? { ...common, text: value("text"), topic: value("topic"), questionType: value("questionType"), focus: value("focus"), weight: Number(value("weight")), allowDuplicate: form.get("allowDuplicate") === "on" }
      : {
        ...common, skillId: value("skillId"), level: value("level"), answerKey: value("answerKey"),
        content: {
          steps: lines(value("steps")), focus: lines(value("focus")), checklist: lines(value("checklist")),
          starter: value("starter"), example: value("example"), transferPrompt: value("transferPrompt"), references: content.references,
        },
      };
    if (await run(() => adminRequest(entry ? `${endpoint[kind]}/${entry.id}` : endpoint[kind], entry ? "PUT" : "POST", body))) onDone();
  }
  const area = (name: string, label: string, defaultValue: string | undefined, rows = 3, required = true) =>
    <Field label={label}><textarea name={name} rows={rows} required={required} defaultValue={defaultValue} /></Field>;
  return <form className={styles.stack} onSubmit={submit}>
    <p className="muted">{entry?.status === "approved"
      ? t("Bản đang dùng được giữ nguyên; nội dung mới được lưu thành bản chờ duyệt.", "The approved version stays; your changes are saved as a new version for review.")
      : t("Đủ nguồn và giấy phép thì vào hàng chờ duyệt; thiếu thì lưu nháp.", "With a source and license it enters review; otherwise it stays a draft.")}</p>
    <Field label={t("Tên *", "Title *")}><input name="title" required maxLength={160} defaultValue={entry?.title} /></Field>
    {kind === "prompt" && area("text", t("Đề bài (tiếng Anh) *", "Prompt text *"), prompt?.text, 4)}
    {area("instruction", kind === "prompt" ? t("Yêu cầu (tiếng Anh) *", "Instruction *") : t("Giới thiệu bài luyện *", "Introduction *"), entry?.instruction, 2)}
    <div className={styles.grid}>
      {kind === "prompt" ? <>
        <Field label={t("Chủ đề *", "Topic *")}><input name="topic" required maxLength={80} defaultValue={prompt?.topic} /></Field>
        <Field label={t("Dạng câu hỏi *", "Question type *")}><select name="questionType" defaultValue={prompt?.questionType}>{questionTypes.map((type) => <option key={type}>{type}</option>)}</select></Field>
        <Field label={t("Tiêu chí trọng tâm *", "Focus criterion *")}><select name="focus" defaultValue={prompt?.focus ?? "TR"}>{criterionIds.map((id) => <option key={id}>{id}</option>)}</select></Field>
        <Field label={t("Trọng số chọn ngẫu nhiên *", "Random weight *")}><input name="weight" type="number" required min={0.1} max={100} step={0.1} defaultValue={prompt?.weight ?? 1} /></Field>
      </> : <>
        <Field label={t("Kỹ năng *", "Skill *")}><select name="skillId" defaultValue={item?.skillId}>{skills.map((skill) => <option key={skill.id} value={skill.id}>{skill.criterion} · {skill.name}</option>)}</select></Field>
        <Field label={t("Mức *", "Level *")}><select name="level" defaultValue={item?.level ?? "developing"}>{levelIds.map((id) => <option key={id} value={id}>{t(levels[id].name, levels[id].nameEn)}</option>)}</select></Field>
      </>}
      <Field label={t("Độ khó *", "Difficulty *")}><select name="difficulty" defaultValue={entry?.difficulty ?? 2}>{difficultyNames.map((name, index) => <option key={index} value={index + 1}>{t(...name)}</option>)}</select></Field>
      <Field label={t("Thời gian gợi ý (phút) *", "Suggested minutes *")}><input name="minutes" type="number" required min={kind === "prompt" ? 5 : 1} max={120} defaultValue={entry?.minutes ?? (kind === "prompt" ? 40 : 5)} /></Field>
    </div>
    {kind === "item" && <>
      {area("steps", t("Các bước, mỗi dòng một bước *", "Steps, one per line *"), content.steps?.join("\n"))}
      {area("focus", t("Trọng tâm, mỗi dòng một ý *", "Focus points, one per line *"), content.focus?.join("\n"))}
      {area("checklist", t("Đúng 3 mục tự rà soát, mỗi dòng một mục *", "Exactly 3 checklist lines *"), content.checklist?.join("\n"))}
      {area("starter", t("Câu gợi mở trong ô trả lời *", "Answer placeholder *"), content.starter, 2)}
      {area("example", t("Ví dụ minh họa (tiếng Anh) *", "Example *"), content.example)}
      {area("transferPrompt", t("Bài áp dụng vào tình huống mới *", "Transfer prompt *"), content.transferPrompt, 2)}
      {area("answerKey", t("Đáp án hoặc tiêu chí đối chiếu (bắt buộc khi duyệt)", "Answer key (required for approval)"), item?.answerKey, 3, false)}
    </>}
    <Field label={t("Nguồn / ghi chú quyền sử dụng", "Source / permission notes")}><input name="source" maxLength={500} defaultValue={entry?.source} /></Field>
    <Field label={t("Giấy phép", "License")}><select name="license" defaultValue={entry?.license ?? "unknown"}>{licenses.map((id) => <option key={id} value={id}>{t(...licenseNames[id])}</option>)}</select></Field>
    {error && <p role="alert" className={styles.error}>{error.message}</p>}
    {error?.code === "duplicate" && <label className={styles.check}><input type="checkbox" name="allowDuplicate" />{t("Tôi đã xem và vẫn muốn lưu.", "I checked and still want to save it.")}</label>}
    <div className={styles.actions}><Button type="submit" disabled={busy}>{t("Lưu", "Save")}</Button><Button type="button" variant="secondary" onClick={onClose}>{t("Hủy", "Cancel")}</Button></div>
  </form>;
}

export function ContentBank({ kind, notify }: { kind: Entry["kind"]; notify: (message: string) => void }) {
  const { t } = useLocale();
  const { data, failed, reload } = useAdminData<AdminContent>("content");
  const { busy, error, run } = useAction();
  const [filter, setFilter] = useState({ search: "", status: "", difficulty: "", topic: "", type: "", skill: "" });
  const [editor, setEditor] = useState<Entry | "new" | null>(null);
  const [detail, setDetail] = useState<Entry | null>(null);
  if (!data) return <Loading failed={failed} loaded={false} onRetry={() => void reload()} />;
  const bank: Entry[] = kind === "prompt" ? data.prompts.map((p) => ({ kind: "prompt", ...p })) : data.items.map((i) => ({ kind: "item", ...i }));
  const topicOf = (entry: Entry) => entry.kind === "prompt" ? entry.topic : entry.criterion;
  const typeOf = (entry: Entry) => entry.kind === "prompt" ? entry.questionType : entry.type;
  const filtered = bank.filter((entry) =>
    `${entry.title} ${entry.kind === "prompt" ? entry.text : entry.instruction}`.toLocaleLowerCase().includes(filter.search.toLocaleLowerCase())
    && (!filter.status || entry.status === filter.status)
    && (!filter.difficulty || String(entry.difficulty) === filter.difficulty)
    && (!filter.topic || topicOf(entry) === filter.topic)
    && (!filter.type || typeOf(entry) === filter.type)
    && (!filter.skill || (entry.kind === "item" && entry.skillId === filter.skill)));
  const select = (key: keyof typeof filter, label: string, options: [string, string][]) =>
    <Field label={label}><select value={filter[key]} onChange={(e) => setFilter({ ...filter, [key]: e.target.value })}><option value="">{t("Tất cả", "All")}</option>{options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></Field>;
  const distinct = (values: string[]) => [...new Set(values)].sort().map((value): [string, string] => [value, value]);
  const done = (message: string) => { setEditor(null); notify(message); void reload(); };

  return <>
    <div className={styles.toolbar}>
      <p className="muted">{t("Học viên chỉ thấy bản đã duyệt và đang hiện. Bản mới hoặc bản sửa cần duyệt ở mục Duyệt nội dung.", "Learners only see approved, visible content. New and edited content needs review.")}</p>
      <Button onClick={() => setEditor("new")}><Plus size={16} />{kind === "prompt" ? t("Thêm đề", "Add prompt") : t("Thêm bài luyện", "Add exercise")}</Button>
    </div>
    <div className={styles.filters}>
      <Field label={t("Tìm nội dung", "Search")}><input type="search" value={filter.search} onChange={(e) => setFilter({ ...filter, search: e.target.value })} /></Field>
      {select("status", t("Trạng thái duyệt", "Review status"), reviewStatuses.map((id) => [id, t(...reviewNames[id])]))}
      {select("topic", kind === "prompt" ? t("Chủ đề", "Topic") : t("Tiêu chí", "Criterion"), distinct(bank.map(topicOf)))}
      {select("type", t("Loại", "Type"), distinct(bank.map(typeOf)))}
      {select("difficulty", t("Độ khó", "Difficulty"), difficultyNames.map((name, index) => [String(index + 1), t(...name)]))}
      {kind === "item" && select("skill", t("Kỹ năng", "Skill"), data.skills.map((skill) => [skill.id, skill.name]))}
    </div>
    {error && <p role="alert" className={styles.error}>{error.message}</p>}
    <div className={styles.tableWrap} tabIndex={0} role="region" aria-label={t("Bảng nội dung", "Content table")}><table className={styles.table}>
      <caption>{filtered.length} / {bank.length} {t("mục", "entries")}</caption>
      <thead><tr><th>{t("Nội dung", "Content")}</th><th>{t("Phân loại", "Classification")}</th><th>{t("Nguồn", "Source")}</th><th>{t("Trạng thái", "Status")}</th><th>{t("Thao tác", "Actions")}</th></tr></thead>
      <tbody>{filtered.map((entry) => <tr key={entry.id}>
        <td><strong>{entry.title}</strong><small>{entry.kind === "prompt" ? `v${entry.version}${entry.inUse ? ` · ${t("đang dùng", "in use")}` : ""}` : `${entry.attempts} ${t("lượt làm", "attempts")}`}</small></td>
        <td>{topicOf(entry)}<small>{entry.kind === "prompt" ? entry.questionType : `${entry.skillName} · ${entry.level ?? "—"}`}{entry.difficulty ? ` · ${t(...difficultyNames[entry.difficulty - 1])}` : ""}</small></td>
        <td>{entry.source || t("Thiếu nguồn", "Missing source")}<small>{t(...licenseNames[entry.license])}</small></td>
        <td><StatusBadge status={entry.status} hidden={entry.hidden} /></td>
        <td><div className={styles.actions}>
          <Button variant="ghost" onClick={() => setDetail(entry)}>{t("Chi tiết", "Details")}</Button>
          <Button variant="ghost" onClick={() => setEditor(entry)}>{t("Sửa", "Edit")}</Button>
          <Button variant="ghost" disabled={busy} onClick={async () => {
            if (await run(() => adminRequest(`${endpoint[kind]}/${entry.id}`, "PATCH", { hidden: !entry.hidden })))
              done(entry.hidden ? t("Đã hiện lại.", "Shown again.") : t("Đã ẩn. Lượt đã làm được giữ nguyên.", "Hidden. Past work is kept."));
          }}>{entry.hidden ? t("Hiện", "Show") : t("Ẩn", "Hide")}</Button>
        </div></td>
      </tr>)}</tbody>
    </table>{!filtered.length && <p className={styles.empty}>{t("Không có nội dung phù hợp.", "No matching content.")}</p>}</div>
    <Modal open={editor !== null} onClose={() => setEditor(null)} title={editor === "new" ? t("Thêm nội dung", "New content") : t("Sửa nội dung", "Edit content")} wide>
      {editor !== null && <Editor key={editor === "new" ? "new" : editor.id} kind={kind} entry={editor === "new" ? undefined : editor} skills={data.skills} onClose={() => setEditor(null)} onDone={() => done(t("Đã lưu.", "Saved."))} />}
    </Modal>
    <Modal open={!!detail} onClose={() => setDetail(null)} title={detail?.title ?? ""} wide>{detail && <Details entry={detail} />}</Modal>
  </>;
}

export function Moderation({ notify }: { notify: (message: string) => void }) {
  const { t } = useLocale();
  const { data, failed, reload } = useAdminData<AdminContent>("content");
  const { busy, error, run, clear } = useAction();
  const [selected, setSelected] = useState<Entry | null>(null);
  const [note, setNote] = useState("");
  const [checked, setChecked] = useState(false);
  if (!data) return <Loading failed={failed} loaded={false} onRetry={() => void reload()} />;
  const queue: Entry[] = [
    ...data.prompts.filter((p) => p.status === "pending").map((p): Entry => ({ kind: "prompt", ...p })),
    ...data.items.filter((i) => i.status === "pending").map((i): Entry => ({ kind: "item", ...i })),
  ];
  async function review(decision: ReviewInput["decision"]) {
    if (!selected) return;
    const ok = await run(() => adminRequest(`${endpoint[selected.kind]}/${selected.id}/review`, "POST", { decision, note, fingerprint: selected.fingerprint }));
    // Người khác đã đổi nội dung: tải lại danh sách để xem bản mới.
    void reload();
    if (ok) {
      setSelected(null);
      notify(decision === "approve" ? t("Đã duyệt. Học viên dùng được từ lần tải trang tiếp theo.", "Approved.") : decision === "reject" ? t("Đã từ chối.", "Rejected.") : t("Đã ghi yêu cầu sửa; mục vẫn chờ duyệt.", "Change request recorded."));
    }
  }
  return <>
    <p className="muted">{t("Duyệt cần nguồn và giấy phép rõ ràng; bài luyện cần thêm đáp án và nội dung đúng cấu trúc.", "Approval requires a source and license; exercises also need an answer key and complete content.")}</p>
    <div className={styles.cards}>{queue.map((entry) => <article className={`panel ${styles.card}`} key={entry.id}>
      <div className={styles.actions}><Badge>{entry.kind === "prompt" ? t("Đề Task 2", "Task 2 prompt") : t("Bài luyện", "Exercise")}</Badge>{entry.kind === "prompt" && <Badge>v{entry.version}</Badge>}</div>
      <h3>{entry.title}</h3><p>{entry.source || t("Chưa có nguồn", "Source missing")}</p><small>{t(...licenseNames[entry.license])}</small>
      <Button variant="secondary" onClick={() => { setSelected(entry); setNote(""); setChecked(false); clear(); }}>{t("Xem và duyệt", "Review")}</Button>
    </article>)}</div>
    {!queue.length && <p className={styles.empty}>{t("Không còn nội dung chờ duyệt.", "The review queue is empty.")}</p>}
    <Modal open={!!selected} onClose={() => setSelected(null)} title={t("Duyệt nội dung", "Review content")} wide>{selected && <div className={styles.stack}>
      <Details entry={selected} />
      <label className={styles.check}><input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />{t("Đã kiểm tra nguồn, quyền sử dụng, nội dung và đáp án (nếu có).", "I checked the source, permissions, content and answer key.")}</label>
      <Field label={t("Lý do / ghi chú (bắt buộc khi từ chối hoặc yêu cầu sửa)", "Reason (required to reject or request changes)")}><textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={1000} /></Field>
      {error && <p role="alert" className={styles.error}>{error.message}</p>}
      <div className={styles.actions}>
        <Button disabled={busy || !checked} onClick={() => void review("approve")}>{t("Duyệt", "Approve")}</Button>
        <Button variant="secondary" disabled={busy} onClick={() => void review("changes")}>{t("Yêu cầu sửa", "Request changes")}</Button>
        <Button variant="danger" disabled={busy} onClick={() => void review("reject")}>{t("Từ chối", "Reject")}</Button>
      </div>
    </div>}</Modal>
  </>;
}

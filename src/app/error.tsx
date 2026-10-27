"use client";
import { Button } from "@/components/ui";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="container page-body">
      <div className="panel empty-state">
        <h1>Trang này chưa mở được.</h1>
        <p>
          Thử tải lại nội dung. Dữ liệu đã lưu trong trình duyệt vẫn được giữ.
        </p>
        <Button onClick={reset}>Thử lại</Button>
      </div>
    </div>
  );
}

import Link from "next/link";
import { ArrowLeft, Feather } from "lucide-react";
export default function NotFound() {
  return (
    <div className="container page-body">
      <div className="panel empty-state">
        <span className="empty-icon">
          <Feather size={28} />
        </span>
        <p className="eyebrow">404 · TRANG CHƯA CÓ</p>
        <h1>Mình quay lại trang viết nhé?</h1>
        <p>Đường dẫn này không dẫn tới một trang trong BandCraft.</p>
        <Link href="/" className="btn btn-primary">
          <ArrowLeft size={16} />
          Về tổng quan
        </Link>
      </div>
    </div>
  );
}

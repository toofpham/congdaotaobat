import React, { useEffect, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import { db } from "../../firebase/config";

function dinhDangNgayVN(isoStr) {
  const match = String(isoStr || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : isoStr;
}

function dinhDangThoiGian(isoStr) {
  if (!isoStr) return "";
  const date = new Date(isoStr);
  if (Number.isNaN(date.getTime())) return "";
  const ngay = date.toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
  const gio = date.toLocaleTimeString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  });
  return `Đặt lúc: ${ngay} ${gio}`;
}

export default function GlvMayChieuPage() {
  const [danhSach, setDanhSach] = useState([]);
  const [dangTai, setDangTai] = useState(true);
  const [loi, setLoi] = useState("");

  useEffect(() => {
    getDocs(collection(db, "lich_dat_may_chieu"))
      .then((snapshot) => {
        const lichMayChieu = snapshot.docs
          .map((item) => ({ id: item.id, ...item.data() }))
          .filter((item) => /^\d{4}-\d{2}-\d{2}$/.test(item.ngay) && item.ten_lop)
          .sort((a, b) => a.ngay.localeCompare(b.ngay) || a.ten_lop.localeCompare(b.ten_lop));
        setDanhSach(lichMayChieu);
      })
      .catch((err) => {
        console.error("Lỗi tải lịch máy chiếu:", err);
        setLoi("Không tải được lịch máy chiếu. Vui lòng thử tải lại trang.");
      })
      .finally(() => setDangTai(false));
  }, []);

  return (
    <div className="maychieu-page">
      <header className="maychieu-hero">
        <div className="maychieu-eyebrow">
          <i className="fa-solid fa-video" aria-hidden="true"></i>
          THEO DÕI LỊCH
        </div>
        <h1>Lịch máy chiếu</h1>
        <p>Ngày và lớp đã được Ban Giáo Lý xác nhận.</p>
      </header>

      <div className="maychieu-layout glv-maychieu-layout">
        <section className="maychieu-list-section" aria-labelledby="maychieu-list-title">
          <div className="maychieu-list-heading">
            <h2 id="maychieu-list-title">
              <i className="fa-regular fa-calendar" aria-hidden="true"></i>
              Các buổi đã xếp
            </h2>
            {!dangTai && !loi && <span className="maychieu-count">{danhSach.length}</span>}
          </div>
          {loi ? (
            <div className="maychieu-empty error" role="alert">{loi}</div>
          ) : dangTai ? (
            <div className="maychieu-empty">Đang tải lịch máy chiếu...</div>
          ) : danhSach.length > 0 ? (
            <div className="maychieu-booking-grid">
              {danhSach.map((lich) => (
                <article className="maychieu-booking-card" key={lich.id}>
                  <div className="maychieu-date-badge">
                    <i className="fa-regular fa-calendar-check" aria-hidden="true"></i>
                    CHÚA NHẬT, {dinhDangNgayVN(lich.ngay)}
                  </div>
                  <div className="maychieu-class-label">Lớp đăng ký</div>
                  <strong className="maychieu-class-name">
                    <span></span>
                    {lich.ten_lop}
                  </strong>
                  {dinhDangThoiGian(lich.ngay_tao) && (
                    <div className="maychieu-card-footer">
                      <span>{dinhDangThoiGian(lich.ngay_tao)}</span>
                    </div>
                  )}
                </article>
              ))}
            </div>
          ) : (
            <div className="maychieu-empty">
              <i className="fa-regular fa-calendar-xmark" aria-hidden="true"></i>
              <strong>Chưa có lịch đăng ký</strong>
              <span>Lịch sau khi Admin xác nhận sẽ hiển thị tại đây.</span>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

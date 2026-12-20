import React, { useEffect, useState } from "react";
import Swal from "sweetalert2";
import { addDoc, collection, deleteDoc, doc, getDocs } from "firebase/firestore";
import { db } from "../../firebase/config";

function sapXepLich(ds) {
  return [...ds].sort((a, b) => a.ngay.localeCompare(b.ngay) || a.ten_lop.localeCompare(b.ten_lop));
}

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

export default function AdminMayChieuPage() {
  const [ngay, setNgay] = useState("");
  const [tenLop, setTenLop] = useState("");
  const [danhSach, setDanhSach] = useState([]);
  const [dangTai, setDangTai] = useState(true);

  useEffect(() => {
    getDocs(collection(db, "lich_dat_may_chieu"))
      .then((snapshot) => {
        setDanhSach(sapXepLich(snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))));
      })
      .catch((err) => {
        console.error("Lỗi tải lịch máy chiếu:", err);
        Swal.fire("Lỗi tải lịch máy chiếu", err.message, "error");
      })
      .finally(() => setDangTai(false));
  }, []);

  const themLich = async (e) => {
    e.preventDefault();
    const lop = tenLop.trim();
    if (!ngay || !lop) return;
    if (new Date(`${ngay}T12:00:00`).getDay() !== 0) {
      Swal.fire("Chọn ngày Chúa Nhật", "Lịch sử dụng máy chiếu chỉ đăng ký cho buổi Chúa Nhật.", "warning");
      return;
    }
    if (danhSach.some((lich) => lich.ngay === ngay)) {
      Swal.fire("Ngày đã có lớp đăng ký", "Mỗi buổi Chúa Nhật chỉ có một lớp sử dụng máy chiếu.", "warning");
      return;
    }

    try {
      const lich = { ngay, ten_lop: lop, ngay_tao: new Date().toISOString() };
      const lichMoi = await addDoc(collection(db, "lich_dat_may_chieu"), lich);
      setDanhSach((current) => sapXepLich([...current, { id: lichMoi.id, ...lich }]));
      setNgay("");
      setTenLop("");
      Swal.fire("Đã đăng ký", `Đã thêm lịch máy chiếu cho lớp ${lop}.`, "success");
    } catch (err) {
      Swal.fire("Không thể đăng ký", err.message, "error");
    }
  };

  const xoaLich = async (lich) => {
    const confirm = await Swal.fire({
      title: "Xóa lịch đăng ký máy chiếu?",
      text: `${lich.ngay} · ${lich.ten_lop}`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Xóa lịch",
      cancelButtonText: "Hủy"
    });
    if (!confirm.isConfirmed) return;

    try {
      await deleteDoc(doc(db, "lich_dat_may_chieu", lich.id));
      setDanhSach((current) => current.filter((item) => item.id !== lich.id));
      Swal.fire("Đã xóa", "Lịch máy chiếu đã được xóa.", "success");
    } catch (err) {
      Swal.fire("Không thể xóa lịch", err.message, "error");
    }
  };

  return (
    <div className="maychieu-page">
      <header className="maychieu-hero">
        <div className="maychieu-eyebrow">
          <i className="fa-solid fa-video" aria-hidden="true"></i>
          ĐĂNG KÝ SỬ DỤNG
        </div>
        <h1>Lịch máy chiếu</h1>
        <p>Chọn ngày Chúa Nhật và lớp. Mỗi ngày chỉ nhận đăng ký cho một lớp.</p>
      </header>

      <div className="maychieu-layout">
        <aside className="maychieu-side-card">
          <h2 className="maychieu-panel-title">
            <i className="fa-solid fa-plus" aria-hidden="true"></i>
            Đăng Ký Máy Chiếu
          </h2>
          <form onSubmit={themLich} className="maychieu-form">
            <div>
              <label className="form-label" htmlFor="ngay-dat-may-chieu">Ngày Chúa Nhật</label>
              <input
                id="ngay-dat-may-chieu"
                type="date"
                className="form-input"
                value={ngay}
                onChange={(e) => setNgay(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="form-label" htmlFor="lop-dat-may-chieu">Lớp đăng ký</label>
              <input
                id="lop-dat-may-chieu"
                type="text"
                className="form-input"
                placeholder="VD: THIẾU 1"
                value={tenLop}
                onChange={(e) => setTenLop(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn-submit maychieu-submit" disabled={dangTai}>
              <i className="fa-solid fa-calendar-plus" aria-hidden="true"></i>
              Thêm lịch đăng ký
            </button>
          </form>
          <div className="maychieu-info-card">
            <i className="fa-solid fa-shield-halved" aria-hidden="true"></i>
            <div>
              <strong>Quy trình đăng ký</strong>
              <p>GLV nhắn ngày đăng ký cho Admin. Admin nhập lịch lên đây để mọi người cùng theo dõi.</p>
              <p>Mỗi buổi Chúa Nhật chỉ một lớp được sử dụng máy chiếu.</p>
            </div>
          </div>
        </aside>

        <section className="maychieu-list-section" aria-labelledby="maychieu-list-title">
          <div className="maychieu-list-heading">
            <h2 id="maychieu-list-title">
              <i className="fa-regular fa-calendar" aria-hidden="true"></i>
              Các buổi đã xếp
            </h2>
            {!dangTai && <span className="maychieu-count">{danhSach.length}</span>}
          </div>
          {dangTai ? (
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
                  <div className="maychieu-card-footer">
                    <span>{dinhDangThoiGian(lich.ngay_tao)}</span>
                    <button type="button" onClick={() => xoaLich(lich)} aria-label={`Xóa lịch ${lich.ngay} lớp ${lich.ten_lop}`}>
                      <i className="fa-solid fa-trash-can" aria-hidden="true"></i>
                      Xóa
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="maychieu-empty">
              <i className="fa-regular fa-calendar-xmark" aria-hidden="true"></i>
              <strong>Chưa có lịch đăng ký</strong>
              <span>Lịch mới sẽ hiển thị ở đây sau khi Admin nhập.</span>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

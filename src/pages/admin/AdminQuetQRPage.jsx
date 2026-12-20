import React, { useState, useEffect, useRef } from "react";
import Swal from "sweetalert2";
import { Html5Qrcode } from "html5-qrcode";
import { diemDanhBangMa } from "../../firebase/dbService";

export default function AdminQuetQRPage() {
  const session = JSON.parse(localStorage.getItem("cdt_session") || "null");
  const homNay = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" });
  const [ngayDiemDanh, setNgayDiemDanh] = useState(homNay);
  const [maNhapTay, setMaNhapTay] = useState("");
  const [lichSuQuet, setLichSuQuet] = useState([]);
  const [dangBatCamera, setDangBatCamera] = useState(false);

  const html5QrRef = useRef(null);
  const ngayRef = useRef(ngayDiemDanh);
  ngayRef.current = ngayDiemDanh;

  const xuLyDiemDanh = async (ma) => {
    const maClean = String(ma || "").trim().toUpperCase();
    if (!maClean) return;
    try {
      const tv = await diemDanhBangMa(
        maClean,
        ngayRef.current,
        session?.ma || "ADMIN"
      );
      setLichSuQuet((prev) => [
        {
          ma: tv.ma_so,
          ten: `${tv.ten_thanh || ""} ${tv.ho_ten}`.trim(),
          lop: tv.ten_lop || (tv.vai_tro === "GLV" ? "Giáo Lý Viên" : ""),
          loai: tv.thongBaoLoai,
          ghiChu: `${tv.gioQuet || new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", hour12: false })} - ${tv.thongBaoLoai}`,
          gio: new Date().toLocaleTimeString("vi-VN")
        },
        ...prev
      ]);
      Swal.fire({
        toast: true,
        position: "top-end",
        icon: "success",
        title: `${tv.thongBaoLoai}: ${tv.ten_thanh || ""} ${tv.ho_ten} (${tv.ma_so})`,
        showConfirmButton: false,
        timer: 1800
      });
    } catch (err) {
      Swal.fire({
        toast: true,
        position: "top-end",
        icon: "error",
        title: err.message,
        showConfirmButton: false,
        timer: 2500
      });
    }
  };

  const batCamera = async () => {
    if (dangBatCamera) return;
    try {
      // Đảm bảo dọn sạch instance cũ trước khi bật mới
      if (html5QrRef.current) {
        await html5QrRef.current.stop().catch(() => {});
        html5QrRef.current.clear();
      }

      const qrInstance = new Html5Qrcode("qr-reader-box");
      html5QrRef.current = qrInstance;

      let dangKhoaQuet = false;
      await qrInstance.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 230, height: 230 } },
        (decodedText) => {
          if (dangKhoaQuet) return;
          dangKhoaQuet = true;
          xuLyDiemDanh(decodedText);
          setTimeout(() => {
            dangKhoaQuet = false;
          }, 1600);
        },
        () => {}
      );
      setDangBatCamera(true);
    } catch (err) {
      Swal.fire("Không mở được camera", "Vui lòng cấp quyền Camera cho trình duyệt hoặc kiểm tra thiết bị.", "error");
    }
  };

  const tatCamera = async () => {
    if (html5QrRef.current && dangBatCamera) {
      await html5QrRef.current.stop().catch(() => {});
      html5QrRef.current.clear();
      html5QrRef.current = null;
    }
    setDangBatCamera(false);
  };

  // Tự động tắt camera khi rời khỏi trang
  useEffect(() => {
    return () => {
      if (html5QrRef.current) {
        html5QrRef.current.stop().catch(() => {});
      }
    };
  }, []);

  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: "20px" }}>
      {/* KHUNG CAMERA QUÉT MÃ */}
      <div className="content-card">
        <h3 className="section-title">
          <i className="fa-solid fa-camera" style={{ color: "var(--primary-color)" }}></i>
          Quét Thẻ QR Điểm Danh
        </h3>

        <div className="form-group">
          <label className="form-label">Ngày Chúa Nhật điểm danh</label>
          <input
            type="date"
            className="form-input"
            value={ngayDiemDanh}
            onChange={(e) => setNgayDiemDanh(e.target.value)}
          />
        </div>

        <div className="qr-attendance-time-note" role="note">
          <div className="qr-attendance-time-note-title">
            <i className="fa-solid fa-circle-info" aria-hidden="true"></i>
            Hệ thống tự nhận loại điểm danh theo giờ quét
          </div>
          <div className="qr-attendance-time-note-rules">
            <span><strong>06:30–06:50</strong> · Đi lễ</span>
            <span><strong>09:15–09:30</strong> · Học giáo lý</span>
          </div>
        </div>

        {/* NÚT BẬT / TẮT CAMERA CHỦ ĐỘNG */}
        <div style={{ display: "flex", gap: "10px", marginBottom: "14px" }}>
          {!dangBatCamera ? (
            <button type="button" className="btn-submit" onClick={batCamera}>
              <i className="fa-solid fa-video" style={{ marginRight: "8px" }}></i>
              Bật Camera Quét Mã
            </button>
          ) : (
            <button
              type="button"
              className="btn-submit"
              style={{ backgroundColor: "#475569" }}
              onClick={tatCamera}
            >
              <i className="fa-solid fa-video-slash" style={{ marginRight: "8px" }}></i>
              Tắt Camera
            </button>
          )}
        </div>

        {/* KHUNG HIỂN THỊ VIDEO DUY NHẤT */}
        <div
          style={{
            width: "100%",
            minHeight: dangBatCamera ? "260px" : "140px",
            backgroundColor: "#0F172A",
            borderRadius: "12px",
            overflow: "hidden",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: "16px",
            border: "2px solid var(--border-color)"
          }}
        >
          <div id="qr-reader-box" style={{ width: "100%" }}></div>
          {!dangBatCamera && (
            <div style={{ color: "#94A3B8", fontSize: "13px", textAlign: "center", padding: "20px" }}>
              <i className="fa-solid fa-qrcode" style={{ fontSize: "28px", marginBottom: "8px", display: "block" }}></i>
              Camera đang tắt. Bấm nút phía trên để bắt đầu quét.
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            xuLyDiemDanh(maNhapTay);
            setMaNhapTay("");
          }}
          style={{ display: "flex", gap: "8px" }}
        >
          <input
            type="text"
            className="form-input"
            placeholder="Hoặc nhập nhanh mã 6 số..."
            value={maNhapTay}
            onChange={(e) => setMaNhapTay(e.target.value)}
          />
          <button
            type="submit"
            className="btn-submit"
            style={{ width: "auto", whiteSpace: "nowrap", flexShrink: 0 }}
          >
            <i className="fa-solid fa-check" style={{ marginRight: "6px" }}></i>
            Điểm Danh
          </button>
        </form>
      </div>

      {/* BẢNG DANH SÁCH VỪA QUÉT */}
      <div className="content-card">
        <h3 className="section-title">
          <i className="fa-solid fa-clipboard-check" style={{ color: "var(--success-color)" }}></i>
          Danh Sách Vừa Điểm Danh ({lichSuQuet.length})
        </h3>
        <div style={{ overflowX: "auto" }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Mã Số</th>
                <th>Họ Tên</th>
                <th>Lớp</th>
                <th>Loại điểm danh</th>
                <th>Ghi chú</th>
                <th>Giờ Quét</th>
              </tr>
            </thead>
            <tbody>
              {lichSuQuet.map((item, idx) => (
                <tr key={idx}>
                  <td><strong style={{ color: "var(--primary-color)" }}>{item.ma}</strong></td>
                  <td style={{ textAlign: "left", fontWeight: 600 }}>{item.ten}</td>
                  <td>{item.lop}</td>
                  <td>{item.loai}</td>
                  <td style={{ maxWidth: "180px", textAlign: "left" }}>{item.ghiChu || "-"}</td>
                  <td>{item.gio}</td>
                </tr>
              ))}
              {lichSuQuet.length === 0 && (
                <tr>
                  <td colSpan="6" className="text-secondary" style={{ padding: "28px" }}>
                    Chưa có lượt điểm danh nào trong phiên này.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
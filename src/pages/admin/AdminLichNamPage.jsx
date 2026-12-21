import React, { useState, useEffect } from "react";
import Swal from "sweetalert2";
import { doc, setDoc } from "firebase/firestore";
import { db } from "../../firebase/config";
import { layKhungNamHoc } from "../../firebase/dbService";

export default function AdminLichNamPage() {
  const [namHocId, setNamHocId] = useState("2026-2027");
  const [ngayBatDau, setNgayBatDau] = useState("");
  const [ngayKetThuc, setNgayKetThuc] = useState("");
  const [ngayNghiLe, setNgayNghiLe] = useState({});
  const [ngayLeMoi, setNgayLeMoi] = useState("");
  const [tenLeMoi, setTenLeMoi] = useState("");

  useEffect(() => {
    layKhungNamHoc(namHocId).then((data) => {
      if (data) {
        setNgayBatDau(data.ngay_bat_dau || "");
        setNgayKetThuc(data.ngay_ket_thuc || "");
        setNgayNghiLe(data.ngay_nghi_le || {});
      } else {
        setNgayBatDau("");
        setNgayKetThuc("");
        setNgayNghiLe({});
      }
    });
  }, [namHocId]);

  const themNgayLe = (e) => {
    e.preventDefault();
    if (!ngayLeMoi || !tenLeMoi.trim()) return;
    setNgayNghiLe((prev) => ({ ...prev, [ngayLeMoi]: tenLeMoi.trim().toUpperCase() }));
    setNgayLeMoi("");
    setTenLeMoi("");
  };

  const xoaNgayLe = (ngay) => {
    const capNhat = { ...ngayNghiLe };
    delete capNhat[ngay];
    setNgayNghiLe(capNhat);
  };

  const luuLichNamHoc = async () => {
    if (!ngayBatDau || !ngayKetThuc) {
      Swal.fire("Thiếu thông tin", "Vui lòng chọn ngày bắt đầu và ngày kết thúc năm học!", "warning");
      return;
    }
    try {
      await setDoc(doc(db, "nam_hoc", namHocId), {
        ngay_bat_dau: ngayBatDau,
        ngay_ket_thuc: ngayKetThuc,
        ngay_nghi_le: ngayNghiLe
      }, { merge: true });
      Swal.fire("Đã lưu!", `Cập nhật lịch năm học ${namHocId} thành công!`, "success");
    } catch (err) {
      Swal.fire("Lỗi", err.message, "error");
    }
  };

  return (
    <div>
      {/* KHUNG CẤU HÌNH THỜI GIAN & THÊM NGÀY LỄ TRÀN FULL CHIỀU NGANG */}
      <div className="content-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", marginBottom: "18px", flexWrap: "wrap" }}>
          <h3 className="section-title" style={{ marginBottom: 0 }}>
            <i className="fa-solid fa-calendar-days" style={{ color: "var(--primary-color)" }}></i>
            Cấu Hình Lịch Năm Học
          </h3>

          <button
            type="button"
            className="btn-submit"
            style={{ width: "auto", padding: "10px 22px" }}
            onClick={luuLichNamHoc}
          >
            <i className="fa-solid fa-floppy-disk" style={{ marginRight: "6px" }}></i>
            Lưu Lịch Năm Học
          </button>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "16px", marginBottom: "20px" }}>
          <div>
            <label className="form-label">Niên khóa</label>
            <input type="text" className="form-input" value={namHocId} onChange={(e) => setNamHocId(e.target.value)} />
          </div>
          <div>
            <label className="form-label">Chúa Nhật bắt đầu</label>
            <input type="date" className="form-input" value={ngayBatDau} onChange={(e) => setNgayBatDau(e.target.value)} />
          </div>
          <div>
            <label className="form-label">Chúa Nhật kết thúc</label>
            <input type="date" className="form-input" value={ngayKetThuc} onChange={(e) => setNgayKetThuc(e.target.value)} />
          </div>
        </div>

        <label className="form-label">Thêm ngày nghỉ lễ / sự kiện xứ đoàn</label>
        <form onSubmit={themNgayLe} style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          <input
            type="date"
            className="form-input"
            style={{ maxWidth: "200px" }}
            value={ngayLeMoi}
            onChange={(e) => setNgayLeMoi(e.target.value)}
            required
          />
          <input
            type="text"
            className="form-input"
            style={{ flex: 1, minWidth: "220px" }}
            placeholder="Tên ngày lễ (VD: NGHỈ TẾT, BỔN MẠNG...)"
            value={tenLeMoi}
            onChange={(e) => setTenLeMoi(e.target.value)}
            required
          />
          <button type="submit" className="btn-submit" style={{ width: "auto", padding: "10px 22px", whiteSpace: "nowrap" }}>
            <i className="fa-solid fa-plus" style={{ marginRight: "6px" }}></i>
            Thêm Ngày Lễ
          </button>
        </form>
      </div>

      {/* BẢNG DANH SÁCH NGÀY NGHỈ LỄ TRÀN FULL CHIỀU NGANG */}
      <div className="content-card">
        <h3 className="section-title">
          <i className="fa-solid fa-list-check" style={{ color: "var(--primary-color)" }}></i>
          Danh Sách Ngày Nghỉ Lễ / Sự Kiện ({Object.keys(ngayNghiLe).length})
        </h3>

        <div style={{ overflowX: "auto" }}>
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ width: "220px" }}>Ngày Chúa Nhật</th>
                <th>Nội Dung / Ghi Chú</th>
                <th style={{ width: "140px" }}>Thao Tác</th>
              </tr>
            </thead>
            <tbody>
              {Object.keys(ngayNghiLe).sort().map((ngay) => (
                <tr key={ngay}>
                  <td><strong style={{ color: "var(--primary-color)" }}>{ngay}</strong></td>
                  <td style={{ fontWeight: 600 }}>{ngayNghiLe[ngay]}</td>
                  <td>
                    <button
                      type="button"
                      onClick={() => xoaNgayLe(ngay)}
                      style={{ color: "var(--primary-color)", background: "none", border: "none", fontWeight: 700, cursor: "pointer" }}
                    >
                      <i className="fa-solid fa-trash-can" style={{ marginRight: "4px" }}></i>
                      Xóa
                    </button>
                  </td>
                </tr>
              ))}
              {Object.keys(ngayNghiLe).length === 0 && (
                <tr>
                  <td colSpan="3" className="text-secondary" style={{ padding: "24px" }}>
                    Chưa có ngày nghỉ lễ nào.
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
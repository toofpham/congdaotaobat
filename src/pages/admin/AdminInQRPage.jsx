import React, { useState, useEffect } from "react";
import { QRCodeCanvas } from "qrcode.react";
import { layDanhSachInQR } from "../../firebase/excelService";

export default function AdminInQRPage() {
  const [dsThanhVien, setDsThanhVien] = useState([]);
  const [lopLoc, setLopLoc] = useState("ALL");
  const [tuKhoaTim, setTuKhoaTim] = useState("");

  useEffect(() => {
    layDanhSachInQR().then(setDsThanhVien);
  }, []);

  const danhSachLop = [...new Set(dsThanhVien.map((d) => d.ten_lop).filter(Boolean))];
  const dsDaLoc = dsThanhVien.filter((tv) => {
    const khopLop = lopLoc === "ALL" || tv.ten_lop === lopLoc;
    const tk = tuKhoaTim.trim().toLowerCase();
    const khopTK =
      !tk ||
      String(tv.ma_so || "").toLowerCase().includes(tk) ||
      String(tv.ho_ten || "").toLowerCase().includes(tk) ||
      String(tv.ten_thanh || "").toLowerCase().includes(tk);
    return khopLop && khopTK;
  });

  return (
    <div>
      <div className="content-card no-print">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
          <h3 className="section-title" style={{ marginBottom: 0 }}>
            <i className="fa-solid fa-id-card" style={{ color: "var(--primary-color)" }}></i>
            Tạo & In Thẻ Mã QR ({dsDaLoc.length} thẻ)
          </h3>
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <select className="form-input" style={{ width: "200px" }} value={lopLoc} onChange={(e) => setLopLoc(e.target.value)}>
              <option value="ALL">Tất cả các lớp ({dsThanhVien.length})</option>
              {danhSachLop.map((lop) => <option key={lop} value={lop}>{lop}</option>)}
            </select>
            <input
              type="text"
              className="form-input"
              style={{ width: "220px" }}
              placeholder="Tìm tên hoặc mã 6 số..."
              value={tuKhoaTim}
              onChange={(e) => setTuKhoaTim(e.target.value)}
            />
            <button className="btn-submit" style={{ width: "auto" }} onClick={() => window.print()}>
              <i className="fa-solid fa-print" style={{ marginRight: "6px" }}></i>
              In Trang Thẻ QR
            </button>
          </div>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(175px, 1fr))", gap: "12px" }}>
        {dsDaLoc.map((tv) => (
          <div
            key={tv.ma_so}
            style={{
              background: "#fff",
              border: "1.5px solid #FECACA",
              borderRadius: "12px",
              padding: "12px",
              textAlign: "center",
              breakInside: "avoid"
            }}
          >
            <div style={{ fontSize: "11px", fontWeight: 800, color: "#DC2626", textTransform: "uppercase" }}>
              {tv.ten_lop || (tv.vai_tro === "GLV" ? "GIÁO LÝ VIÊN" : "")}
            </div>
            <div style={{ margin: "8px auto" }}>
              <QRCodeCanvas value={tv.ma_so} size={110} />
            </div>
            <div style={{ fontSize: "12px", fontWeight: 700, color: "#0F172A" }}>
              {tv.ten_thanh} {tv.ho_ten}
            </div>
            <div style={{ fontSize: "15px", fontWeight: 800, color: "#DC2626", marginTop: "3px", letterSpacing: "1px" }}>
              {tv.ma_so}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
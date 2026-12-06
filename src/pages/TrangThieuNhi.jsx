import React, { useState, useEffect } from "react";
import { doc, getDoc, collection, getDocs, query, where } from "firebase/firestore";
import { db } from "../firebase/config";

function chuanHoaNgayISO(val) {
  if (!val) return "";
  if (typeof val === "object" && val.seconds) {
    const d = new Date(val.seconds * 1000);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  const s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return "";
}

function dinhDangNgayVN(isoStr) {
  const m = String(isoStr || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return isoStr;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

// Tự động tạo danh sách tất cả các ngày Chúa Nhật từ ngay_bat_dau đến ngay_ket_thuc
function taoDanhSachChuaNhat(ngayBatDauISO, ngayKetThucISO, ngayNghiLeObj = {}) {
  const startISO = chuanHoaNgayISO(ngayBatDauISO);
  const endISO = chuanHoaNgayISO(ngayKetThucISO);
  if (!startISO || !endISO || startISO > endISO) return [];

  const [sy, sm, sd] = startISO.split("-").map(Number);
  const [ey, em, ed] = endISO.split("-").map(Number);

  let cur = new Date(sy, sm - 1, sd);
  const end = new Date(ey, em - 1, ed);

  // Nếu ngày bắt đầu chưa phải Chúa Nhật (getDay() === 0), dịch tới Chúa Nhật gần nhất
  if (cur.getDay() !== 0) {
    cur.setDate(cur.getDate() + (7 - cur.getDay()));
  }

  // Chuẩn hóa key của ngay_nghi_le về YYYY-MM-DD
  const mapNghiLe = {};
  Object.entries(ngayNghiLeObj || {}).forEach(([k, v]) => {
    const iso = chuanHoaNgayISO(k);
    if (iso) mapNghiLe[iso] = v;
  });

  const ketQua = [];
  while (cur <= end) {
    const iso = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, "0")}-${String(
      cur.getDate()
    ).padStart(2, "0")}`;

    ketQua.push({
      ngay: iso,
      nghi_le: Object.prototype.hasOwnProperty.call(mapNghiLe, iso),
      ghi_chu: mapNghiLe[iso] || ""
    });

    cur.setDate(cur.getDate() + 7);
  }

  return ketQua;
}

export default function TrangThieuNhi() {
  const [loading, setLoading] = useState(true);
  const [thongTin, setThongTin] = useState(null);
  const [lichNamHoc, setLichNamHoc] = useState([]);
  const [ngayDaDiemDanh, setNgayDaDiemDanh] = useState([]);
  const [tenNamHoc, setTenNamHoc] = useState("2026 - 2027");
  const [boLocTrangThai, setBoLocTrangThai] = useState("ALL");

  useEffect(() => {
    const taiDuLieuThieuNhi = async () => {
      try {
        const session = JSON.parse(localStorage.getItem("cdt_session") || "null");
        const maSo = String(session?.ma_so || session?.ma || "").trim().toUpperCase();
        if (!maSo) return;

        // 1. Lấy hồ sơ mới nhất của Thiếu nhi từ Firestore
        let duLieuTV = null;
        const docSnap = await getDoc(doc(db, "thanh_vien", maSo));
        if (docSnap.exists()) {
          duLieuTV = { ma_so: docSnap.id, ...docSnap.data() };
        } else {
          const q = query(collection(db, "thanh_vien"), where("ma_so", "==", maSo));
          const qSnap = await getDocs(q);
          if (!qSnap.empty) {
            duLieuTV = { ma_so: qSnap.docs[0].id, ...qSnap.docs[0].data() };
          }
        }
        const tvHienTai = duLieuTV || session;
        setThongTin(tvHienTai);

        // 2. Gom các ngày đã có mặt từ hồ sơ thành viên & collection diem_danh (nếu có)
        const tapNgay = new Set();
        const cacTruong = [
          tvHienTai.ngay_co_mat,
          tvHienTai.diem_danh,
          tvHienTai.lich_su_diem_danh,
          tvHienTai.ngay_diem_danh
        ];
        cacTruong.forEach((arr) => {
          if (Array.isArray(arr)) {
            arr.forEach((item) => {
              const iso = chuanHoaNgayISO(
                typeof item === "string" ? item : item?.ngay || item?.date || item?.ngay_diem_danh
              );
              if (iso) tapNgay.add(iso);
            });
          } else if (arr && typeof arr === "object") {
            Object.entries(arr).forEach(([k, v]) => {
              if (v) {
                const iso = chuanHoaNgayISO(k);
                if (iso) tapNgay.add(iso);
              }
            });
          }
        });

        try {
          const qDD = query(collection(db, "diem_danh"), where("ma_so", "==", maSo));
          const ddSnap = await getDocs(qDD);
          ddSnap.forEach((d) => {
            const data = d.data();
            const iso = chuanHoaNgayISO(data.ngay || data.ngay_diem_danh || data.date || d.id);
            if (iso) tapNgay.add(iso);
          });
        } catch {
          // Bỏ qua nếu không có collection diem_danh
        }
        setNgayDaDiemDanh([...tapNgay]);

        // 3. Lấy khung năm học (ngay_bat_dau, ngay_ket_thuc, ngay_nghi_le) từ collection "nam_hoc"
        const namHocSnap = await getDocs(collection(db, "nam_hoc"));
        if (!namHocSnap.empty) {
          const docChon =
            namHocSnap.docs.find((d) => d.id.includes("2026")) || namHocSnap.docs[0];
          const dataNamHoc = docChon.data();
          setTenNamHoc(docChon.id.replace("-", " - "));

          const dsChuaNhat = taoDanhSachChuaNhat(
            dataNamHoc.ngay_bat_dau,
            dataNamHoc.ngay_ket_thuc,
            dataNamHoc.ngay_nghi_le
          );
          setLichNamHoc(dsChuaNhat);
        }
      } catch (err) {
        console.error("Lỗi tải dữ liệu thiếu nhi:", err);
      } finally {
        setLoading(false);
      }
    };

    taiDuLieuThieuNhi();
  }, []);

  if (loading) {
    return (
      <div className="content-card" style={{ textAlign: "center", padding: "40px 20px" }}>
        <div style={{ fontWeight: 700, color: "var(--text-secondary)" }}>
          Đang tải hồ sơ & lịch năm học...
        </div>
      </div>
    );
  }

  if (!thongTin) {
    return (
      <div className="content-card" style={{ textAlign: "center", padding: "40px 20px" }}>
        <div style={{ fontWeight: 700, color: "var(--primary-color)" }}>
          Không tìm thấy dữ liệu thành viên trên hệ thống.
        </div>
      </div>
    );
  }

  const ngayCoMatSet = new Set(ngayDaDiemDanh);
  const homNayISO = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" });

  // Nếu có điểm danh ngoài khung ngày bắt đầu/kết thúc vẫn gộp vào để không bị sót
  const mapNgay = new Map();
  lichNamHoc.forEach((item) => mapNgay.set(item.ngay, item));
  ngayDaDiemDanh.forEach((ngay) => {
    if (!mapNgay.has(ngay)) {
      mapNgay.set(ngay, { ngay, nghi_le: false, ghi_chu: "" });
    }
  });

  const danhSachSapXep = [...mapNgay.values()].sort((a, b) => a.ngay.localeCompare(b.ngay));

  const danhSachThe = danhSachSapXep.map((buoi) => {
    const ngayISO = buoi.ngay;
    let trangThai = "CHUA_HOC";

    if (ngayCoMatSet.has(ngayISO)) {
      trangThai = "CO_MAT";
    } else if (buoi.nghi_le) {
      trangThai = "NGHI_LE";
    } else if (ngayISO <= homNayISO) {
      trangThai = "VANG";
    } else {
      trangThai = "CHUA_HOC";
    }

    return {
      key: ngayISO,
      ngayHienThi: dinhDangNgayVN(ngayISO),
      trangThai,
      ghiChuLe: buoi.ghi_chu || "Nghỉ lễ"
    };
  });

  const soCoMat = danhSachThe.filter((t) => t.trangThai === "CO_MAT").length;
  const soVang = danhSachThe.filter((t) => t.trangThai === "VANG").length;
  const tongBuoiDaHoc = soCoMat + soVang;
  const tyLeChuyenCan =
    tongBuoiDaHoc > 0 ? Math.round((soCoMat / tongBuoiDaHoc) * 100) : 100;

  const danhSachLoc = danhSachThe.filter((t) => {
    if (boLocTrangThai === "CO_MAT") return t.trangThai === "CO_MAT";
    if (boLocTrangThai === "VANG") return t.trangThai === "VANG";
    return true;
  });

  const d = thongTin.diem_so || {};
  const cacDiemHopLe = [d.giua_ky_1, d.cuoi_ky_1, d.giua_ky_2, d.cuoi_ky_2]
    .map((v) => (v !== undefined && v !== null && v !== "" ? Number(v) : NaN))
    .filter((n) => !Number.isNaN(n));
  const diemTB =
    cacDiemHopLe.length > 0
      ? (cacDiemHopLe.reduce((a, b) => a + b, 0) / cacDiemHopLe.length).toFixed(2)
      : "-";

  const styleTheoTrangThai = {
    CO_MAT: {
      bg: "#ecfdf5",
      border: "#6ee7b7",
      titleColor: "#047857",
      dotColor: "#10b981",
      statusColor: "#059669",
      label: "Có mặt"
    },
    VANG: {
      bg: "#fef2f2",
      border: "#fca5a5",
      titleColor: "#b91c1c",
      dotColor: "#ef4444",
      statusColor: "#dc2626",
      label: "Vắng"
    },
    NGHI_LE: {
      bg: "#f5f3ff",
      border: "#d8b4fe",
      titleColor: "#6d28d9",
      dotColor: "#8b5cf6",
      statusColor: "#7c3aed",
      label: "Nghỉ lễ"
    },
    CHUA_HOC: {
      bg: "var(--sub-bg, #f8fafc)",
      border: "var(--border-color, #e2e8f0)",
      titleColor: "var(--text-secondary, #64748b)",
      dotColor: "#94a3b8",
      statusColor: "var(--text-secondary, #64748b)",
      label: "Chưa học"
    }
  };

  return (
    <div>
      {/* 1. HỒ SƠ THIẾU NHI */}
      <div className="content-card">
        <span className="badge-role badge-tn" style={{ marginBottom: "8px", display: "inline-block" }}>
          Thiếu Nhi • Niên Khóa {tenNamHoc}
        </span>
        <h2 style={{ fontSize: "22px", fontWeight: 800, color: "var(--text-primary)", margin: "4px 0 12px" }}>
          {thongTin.ten_thanh} {thongTin.ho_ten}
        </h2>
        <div
          style={{
            display: "flex",
            gap: "24px",
            flexWrap: "wrap",
            fontSize: "14px",
            color: "var(--text-secondary)"
          }}
        >
          <div>
            <i className="fa-solid fa-id-card" style={{ width: "20px", color: "var(--primary-color)" }}></i>
            Mã định danh: <strong style={{ color: "var(--primary-color)" }}>{thongTin.ma_so}</strong>
          </div>
          <div>
            <i className="fa-solid fa-users-rectangle" style={{ width: "20px", color: "var(--primary-color)" }}></i>
            Lớp giáo lý: <strong style={{ color: "var(--text-primary)" }}>{thongTin.ten_lop || "Chưa phân lớp"}</strong>
          </div>
          <div>
            <i className="fa-solid fa-cake-candles" style={{ width: "20px", color: "var(--primary-color)" }}></i>
            Năm sinh: <strong style={{ color: "var(--text-primary)" }}>{thongTin.nam_sinh || "-"}</strong>
          </div>
        </div>
      </div>

      {/* 2. THỐNG KÊ NHANH */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-kicker">CHUYÊN CẦN</div>
          <div className="stat-value" style={{ color: "var(--primary-color)" }}>
            {soCoMat} <span style={{ fontSize: "15px", fontWeight: 600 }}>buổi</span>
          </div>
          <div className="stat-sub">
            {tongBuoiDaHoc > 0 ? `Đạt ${tyLeChuyenCan}% (${soCoMat}/${tongBuoiDaHoc} buổi học)` : "Chưa có buổi học nào"}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-kicker">SỐ BUỔI VẮNG</div>
          <div className="stat-value">{soVang}</div>
          <div className="stat-sub">Trong tổng số {danhSachThe.length} Chúa Nhật</div>
        </div>

        <div className="stat-card">
          <div className="stat-kicker">ĐIỂM TRUNG BÌNH</div>
          <div className="stat-value">{diemTB}</div>
          <div className="stat-sub">Tính trên các cột điểm đã nhập</div>
        </div>
      </div>

      {/* 3. BẢNG ĐIỂM GIÁO LÝ */}
      <div className="content-card">
        <h3 className="section-title">
          <i className="fa-solid fa-graduation-cap" style={{ color: "var(--primary-color)" }}></i>
          Kết Quả Học Tập Giáo Lý
        </h3>
        <div style={{ overflowX: "auto" }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Giữa Kỳ 1 (GK1)</th>
                <th>Cuối Kỳ 1 (CK1)</th>
                <th>Giữa Kỳ 2 (GK2)</th>
                <th>Cuối Kỳ 2 (CK2)</th>
                <th>Trung Bình</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><b>{d.giua_ky_1 ?? "-"}</b></td>
                <td><b>{d.cuoi_ky_1 ?? "-"}</b></td>
                <td><b>{d.giua_ky_2 ?? "-"}</b></td>
                <td><b>{d.cuoi_ky_2 ?? "-"}</b></td>
                <td style={{ color: "var(--primary-color)", fontWeight: 800 }}>{diemTB}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. LƯỚI THẺ ĐIỂM DANH CHÚA NHẬT */}
      <div className="content-card">
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
            flexWrap: "wrap",
            paddingBottom: "14px",
            marginBottom: "18px",
            borderBottom: "1px solid var(--border-color)"
          }}
        >
          <span style={{ fontSize: "13px", fontWeight: 600, color: "var(--text-secondary)", marginRight: "4px" }}>
            <i className="fa-solid fa-filter" style={{ marginRight: "6px" }}></i>
            Lọc:
          </span>

          {[
            { id: "ALL", label: `Tất cả (${danhSachThe.length})` },
            { id: "CO_MAT", label: `Có mặt (${soCoMat})` },
            { id: "VANG", label: `Vắng (${soVang})` }
          ].map((tab) => {
            const active = boLocTrangThai === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setBoLocTrangThai(tab.id)}
                style={{
                  padding: "6px 14px",
                  borderRadius: "999px",
                  border: active ? "1px solid #dc2626" : "1px solid transparent",
                  backgroundColor: active ? "#dc2626" : "transparent",
                  color: active ? "#ffffff" : "var(--text-primary)",
                  fontSize: "13px",
                  fontWeight: 700,
                  cursor: "pointer",
                  transition: "all 0.15s ease"
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {danhSachLoc.length === 0 ? (
          <div className="text-secondary" style={{ textAlign: "center", padding: "24px" }}>
            Không có buổi Chúa Nhật nào thuộc mục này.
          </div>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(132px, 1fr))",
              gap: "12px"
            }}
          >
            {danhSachLoc.map((the) => {
              const st = styleTheoTrangThai[the.trangThai];
              const laChuaHoc = the.trangThai === "CHUA_HOC";

              return (
                <div
                  key={the.key}
                  title={the.ghiChuLe || st.label}
                  style={{
                    backgroundColor: st.bg,
                    border: `1.5px solid ${st.border}`,
                    borderRadius: "14px",
                    padding: "12px 8px",
                    textAlign: "center",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "center",
                    alignItems: "center",
                    minHeight: "98px"
                  }}
                >
                  <div
                    style={{
                      fontSize: "10px",
                      fontWeight: 800,
                      letterSpacing: "0.4px",
                      color: st.titleColor,
                      textTransform: "uppercase",
                      marginBottom: "4px"
                    }}
                  >
                    CHÚA NHẬT
                  </div>

                  <div
                    style={{
                      fontSize: "14px",
                      fontWeight: 800,
                      color: laChuaHoc ? "var(--text-primary)" : "#0f172a",
                      marginBottom: "6px"
                    }}
                  >
                    {the.ngayHienThi}
                  </div>

                  <div
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "5px",
                      fontSize: "12px",
                      fontWeight: 700,
                      color: st.statusColor
                    }}
                  >
                    <span
                      style={{
                        width: "7px",
                        height: "7px",
                        borderRadius: "50%",
                        backgroundColor: st.dotColor,
                        display: "inline-block"
                      }}
                    ></span>
                    <span>{st.label}</span>
                  </div>

                  {the.trangThai === "NGHI_LE" && the.ghiChuLe && (
                    <div
                      style={{
                        marginTop: "4px",
                        fontSize: "10px",
                        fontWeight: 600,
                        color: "#5b21b6",
                        maxWidth: "100%",
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        padding: "0 4px"
                      }}
                    >
                      {the.ghiChuLe}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
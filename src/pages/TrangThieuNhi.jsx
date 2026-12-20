import React, { useState, useEffect } from "react";
import { doc, getDoc, collection, getDocs, query, where } from "firebase/firestore";
import { db } from "../firebase/config";
import { tinhDiemTongKet } from "../utils/diemSo";
import MemberProfileBanner from "../components/MemberProfileBanner";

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

function dinhDangNgaySinh(ngaySinh, namSinh) {
  const giaTri = ngaySinh || namSinh;
  if (!giaTri) return "-";

  if (giaTri instanceof Date && !Number.isNaN(giaTri.getTime())) {
    return `${String(giaTri.getDate()).padStart(2, "0")}/${String(giaTri.getMonth() + 1).padStart(2, "0")}/${giaTri.getFullYear()}`;
  }

  const ngayISO = chuanHoaNgayISO(giaTri);
  return ngayISO ? dinhDangNgayVN(ngayISO) : String(giaTri);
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
  const [loiTaiDuLieu, setLoiTaiDuLieu] = useState("");
  const [lichNamHoc, setLichNamHoc] = useState([]);
  const [ngayDaDiemDanh, setNgayDaDiemDanh] = useState([]);
  const [ngayDaHoc, setNgayDaHoc] = useState([]);
  const [ngayDaDiLe, setNgayDaDiLe] = useState([]);
  const [tenNamHoc, setTenNamHoc] = useState("2026 - 2027");
  const [boLocTrangThai, setBoLocTrangThai] = useState("ALL");
  const [boLocLoai, setBoLocLoai] = useState("HOC");

  useEffect(() => {
    const taiDuLieuThieuNhi = async () => {
      try {
        const session = JSON.parse(localStorage.getItem("cdt_session") || "null");
        const maSo = String(session?.ma_so || session?.ma || "").trim().toUpperCase();
        if (!maSo) {
          setLoiTaiDuLieu("Phiên đăng nhập thiếu mã định danh. Vui lòng đăng xuất rồi đăng nhập lại.");
          return;
        }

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
          tvHienTai.ngay_di_le,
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

        const tapNgayHoc = new Set();
        if (Array.isArray(tvHienTai.ngay_co_mat)) {
          tvHienTai.ngay_co_mat.forEach((ngay) => {
            const iso = chuanHoaNgayISO(ngay);
            if (iso) tapNgayHoc.add(iso);
          });
        }
        setNgayDaHoc([...tapNgayHoc]);

        const tapNgayLe = new Set();
        if (Array.isArray(tvHienTai.ngay_di_le)) {
          tvHienTai.ngay_di_le.forEach((ngay) => {
            const iso = chuanHoaNgayISO(ngay);
            if (iso) tapNgayLe.add(iso);
          });
        }
        setNgayDaDiLe([...tapNgayLe]);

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
        setLoiTaiDuLieu(err instanceof Error ? err.message : "Không tải được dữ liệu thiếu nhi.");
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
          {loiTaiDuLieu || "Không tìm thấy dữ liệu thành viên trên hệ thống."}
        </div>
      </div>
    );
  }

  const cacNgayHocSet = new Set(ngayDaHoc);
  const cacNgayLeSet = new Set(ngayDaDiLe);
  const ngayCoMatSet = boLocLoai === "LE" ? cacNgayLeSet : cacNgayHocSet;
  const homNayISO = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" });

  // Nếu có điểm danh ngoài khung ngày bắt đầu/kết thúc vẫn gộp vào để không bị sót
  const mapNgay = new Map();
  lichNamHoc.forEach((item) => mapNgay.set(item.ngay, item));
  [...cacNgayHocSet, ...cacNgayLeSet].forEach((ngay) => {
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
  const soChuaToi = danhSachThe.filter((t) => t.trangThai === "CHUA_HOC").length;
  const tongBuoiDaHoc = soCoMat + soVang;
  const tyLeChuyenCan =
    tongBuoiDaHoc > 0 ? Math.round((soCoMat / tongBuoiDaHoc) * 100) : null;
  const soBuoiHoc = [...cacNgayHocSet].filter((ngay) => lichNamHoc.some((buoi) => buoi.ngay === ngay)).length;
  const soBuoiLe = [...cacNgayLeSet].filter((ngay) => lichNamHoc.some((buoi) => buoi.ngay === ngay)).length;
  const tyLeHoc = danhSachThe.length > 0 ? Math.round((soBuoiHoc / danhSachThe.length) * 100) : 0;
  const tyLeLe = danhSachThe.length > 0 ? Math.round((soBuoiLe / danhSachThe.length) * 100) : 0;

  const danhSachLoc = danhSachThe.filter((t) => {
    if (boLocTrangThai === "CO_MAT") return t.trangThai === "CO_MAT";
    if (boLocTrangThai === "VANG") return t.trangThai === "VANG";
    return true;
  });

  const d = thongTin.diem_so || {};
  const { tbHK1, tbHK2, tbCaNam } = tinhDiemTongKet(d);

  const styleTheoTrangThai = {
    CO_MAT: {
      bg: "var(--status-present-bg)",
      border: "var(--status-present-border)",
      titleColor: "var(--status-present-text)",
      dotColor: "var(--status-present-dot)",
      statusColor: "var(--status-present-text)",
      dateColor: "var(--text-primary)",
      label: "Có mặt"
    },
    VANG: {
      bg: "var(--status-absent-bg)",
      border: "var(--status-absent-border)",
      titleColor: "var(--status-absent-text)",
      dotColor: "var(--status-absent-dot)",
      statusColor: "var(--status-absent-text)",
      dateColor: "var(--text-primary)",
      label: "Vắng"
    },
    NGHI_LE: {
      bg: "var(--status-holiday-bg)",
      border: "var(--status-holiday-border)",
      titleColor: "var(--status-holiday-text)",
      dotColor: "var(--status-holiday-dot)",
      statusColor: "var(--status-holiday-text)",
      dateColor: "var(--text-primary)",
      label: "Nghỉ lễ"
    },
    CHUA_HOC: {
      bg: "var(--sub-bg)",
      border: "var(--border-color)",
      titleColor: "var(--text-secondary)",
      dotColor: "var(--text-secondary)",
      statusColor: "var(--text-secondary)",
      dateColor: "var(--text-primary)",
      label: "Chưa học"
    }
  };

  return (
    <div className="tn-page">
      {/* 1. HỒ SƠ THIẾU NHI */}
      <MemberProfileBanner
        tenThanh={thongTin.ten_thanh}
        hoTen={thongTin.ho_ten}
        vaiTro="Thiếu Nhi"
        tenNamHoc={tenNamHoc}
        chiTiet={[
          { nhan: "Mã định danh", giaTri: thongTin.ma_so },
          { nhan: "Lớp giáo lý", giaTri: thongTin.ten_lop || "Chưa phân lớp" },
          { nhan: "Ngày sinh", giaTri: dinhDangNgaySinh(thongTin.ngay_sinh, thongTin.nam_sinh) }
        ]}
      />
      {loiTaiDuLieu && (
        <div className="content-card text-error" role="alert">
          {loiTaiDuLieu}
        </div>
      )}

      {/* 3. BẢNG ĐIỂM GIÁO LÝ */}
      <div className="content-card">
        <h3 className="section-title">
          <i className="fa-solid fa-graduation-cap tn-section-icon" aria-hidden="true"></i>
          Kết Quả Học Tập Giáo Lý
        </h3>
        <div className="tn-table-scroll">
          <table className="data-table grade-table">
            <thead>
              <tr>
                <th>Giữa Kỳ 1 (GK1)</th>
                <th>Cuối Kỳ 1 (CK1)</th>
                <th>TB Học Kỳ 1</th>
                <th>Giữa Kỳ 2 (GK2)</th>
                <th>Cuối Kỳ 2 (CK2)</th>
                <th>TB Học Kỳ 2</th>
                <th>TB Cả Năm</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td data-label="Giữa kỳ 1 (GK1)"><b>{d.giua_ky_1 ?? "-"}</b></td>
                <td data-label="Cuối kỳ 1 (CK1)"><b>{d.cuoi_ky_1 ?? "-"}</b></td>
                <td data-label="Trung bình học kỳ 1" style={{ fontWeight: 800 }}>{tbHK1.toFixed(1)}</td>
                <td data-label="Giữa kỳ 2 (GK2)"><b>{d.giua_ky_2 ?? "-"}</b></td>
                <td data-label="Cuối kỳ 2 (CK2)"><b>{d.cuoi_ky_2 ?? "-"}</b></td>
                <td data-label="Trung bình học kỳ 2" style={{ fontWeight: 800 }}>{tbHK2.toFixed(1)}</td>
                <td data-label="Trung bình cả năm" style={{ color: "var(--primary-color)", fontWeight: 800 }}>{tbCaNam.toFixed(1)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. LƯỚI THẺ ĐIỂM DANH CHÚA NHẬT */}
      <div className="content-card">
        <div className="tn-attendance-overview">
          <div className="tn-attendance-overview-top">
            <div className="tn-attendance-heading">
              <h3 className="tn-attendance-title">
                <i className="fa-solid fa-calendar-days" aria-hidden="true"></i>
                Lịch Điểm Danh Chúa Nhật - {boLocLoai === "LE" ? "Đi lễ" : "Học giáo lý"}
              </h3>
              <div className="tn-attendance-meta">
                Năm học: <strong>{tenNamHoc}</strong> · {danhSachThe.length} Buổi Chúa Nhật (học + lễ)
              </div>
            </div>
            <div className="tn-attendance-summary" role="group" aria-label="Tóm tắt điểm danh">
              <span className="tn-attendance-summary-item present">
                <i className="fa-solid fa-circle-check" aria-hidden="true"></i>
                Có mặt: <strong>{soCoMat}</strong>
              </span>
              <span className="tn-attendance-summary-item absent">
                <i className="fa-solid fa-circle-xmark" aria-hidden="true"></i>
                Vắng: <strong>{soVang}</strong>
              </span>
              <span className="tn-attendance-summary-item upcoming">
                <i className="fa-regular fa-circle" aria-hidden="true"></i>
                Chưa tới: <strong>{soChuaToi}</strong>
              </span>
              <span className="tn-attendance-summary-item rate">
                C.Cần: <strong>{tyLeChuyenCan === null ? "—" : `${tyLeChuyenCan}%`}</strong>
              </span>
            </div>
          </div>
          <div className="tn-attendance-legend" aria-label="Chú giải trạng thái">
            <span className="present"><i></i>Có mặt</span>
            <span className="absent"><i></i>Vắng</span>
            <span className="holiday"><i></i>Nghỉ lễ</span>
          </div>
        </div>

        <div className="tn-attendance-type-switch" role="group" aria-label="Chọn loại điểm danh">
          <button
            type="button"
            className={`tn-attendance-type-button study${boLocLoai === "HOC" ? " active" : ""}`}
            onClick={() => { setBoLocLoai("HOC"); setBoLocTrangThai("ALL"); }}
            aria-pressed={boLocLoai === "HOC"}
          >
            <span><i className="fa-solid fa-book-open" aria-hidden="true"></i>Học giáo lý</span>
            <strong>{tyLeHoc}%</strong>
          </button>
          <button
            type="button"
            className={`tn-attendance-type-button mass${boLocLoai === "LE" ? " active" : ""}`}
            onClick={() => { setBoLocLoai("LE"); setBoLocTrangThai("ALL"); }}
            aria-pressed={boLocLoai === "LE"}
          >
            <span><i className="fa-solid fa-church" aria-hidden="true"></i>Đi lễ</span>
            <strong>{tyLeLe}%</strong>
          </button>
        </div>

        <div className="tn-filter-bar">
          <span className="tn-filter-label">
            <i className="fa-solid fa-filter" aria-hidden="true"></i>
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
                className={`tn-filter-button${active ? " active" : ""}`}
                aria-pressed={active}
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
          <div className="tn-attendance-grid">
            {danhSachLoc.map((the) => {
              const st = styleTheoTrangThai[the.trangThai];
              const laChuaHoc = the.trangThai === "CHUA_HOC";

              return (
                <div
                  key={the.key}
                  title={the.ghiChuLe || st.label}
                  className={`tn-attendance-card${laChuaHoc ? " upcoming" : ""}`}
                  style={{
                    "--tn-status-bg": st.bg,
                    "--tn-status-border": st.border,
                    "--tn-status-title": st.titleColor,
                    "--tn-status-dot": st.dotColor,
                    "--tn-status-color": st.statusColor,
                    "--tn-status-date": st.dateColor
                  }}
                >
                  <div className="tn-attendance-label">
                    CHÚA NHẬT
                  </div>

                  <div className={`tn-attendance-date${laChuaHoc ? " upcoming" : ""}`}>
                    {the.ngayHienThi}
                  </div>

                  <div className="tn-attendance-status">
                    <span></span>
                    <span>{st.label}</span>
                  </div>

                  {the.trangThai === "NGHI_LE" && the.ghiChuLe && (
                    <div className="tn-holiday-note">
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
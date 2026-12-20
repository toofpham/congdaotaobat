import React, { useState, useEffect } from "react";
import { doc, getDoc, collection, getDocs, query, where } from "firebase/firestore";
import { db } from "../../firebase/config";
import { chuanHoaDanhSachLop } from "../../utils/danhSachLop";
import MemberProfileBanner from "../../components/MemberProfileBanner";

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

function taoDanhSachChuaNhat(ngayBatDauISO, ngayKetThucISO, ngayNghiLeObj = {}) {
  const startISO = chuanHoaNgayISO(ngayBatDauISO);
  const endISO = chuanHoaNgayISO(ngayKetThucISO);
  if (!startISO || !endISO || startISO > endISO) return [];

  const [sy, sm, sd] = startISO.split("-").map(Number);
  const [ey, em, ed] = endISO.split("-").map(Number);

  let cur = new Date(sy, sm - 1, sd);
  const end = new Date(ey, em - 1, ed);

  if (cur.getDay() !== 0) {
    cur.setDate(cur.getDate() + (7 - cur.getDay()));
  }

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

export default function GlvHoSoPage() {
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
    const taiDuLieu = async () => {
      try {
        const session = JSON.parse(localStorage.getItem("cdt_session") || "null");
        const maSo = String(session?.ma_so || session?.ma || "").trim().toUpperCase();
        if (!maSo) {
          setLoiTaiDuLieu("Phiên đăng nhập thiếu mã định danh. Vui lòng đăng xuất rồi đăng nhập lại.");
          return;
        }

        let duLieuGLV = null;
        const docSnap = await getDoc(doc(db, "thanh_vien", maSo));
        if (docSnap.exists()) {
          duLieuGLV = { ma_so: docSnap.id, ...docSnap.data() };
        } else {
          const q = query(collection(db, "thanh_vien"), where("ma_so", "==", maSo));
          const qSnap = await getDocs(q);
          if (!qSnap.empty) {
            duLieuGLV = { ma_so: qSnap.docs[0].id, ...qSnap.docs[0].data() };
          }
        }
        const lopTrongHoSo = chuanHoaDanhSachLop(duLieuGLV?.lop_phu_trach);
        const lopTrongSession = chuanHoaDanhSachLop(session?.lop_phu_trach);
        const dsLop = lopTrongHoSo.length
          ? lopTrongHoSo
          : lopTrongSession.length
            ? lopTrongSession
            : chuanHoaDanhSachLop(duLieuGLV?.ten_lop || session?.ten_lop);
        const glvHienTai = {
          ...session,
          ...duLieuGLV,
          role: "GLV",
          ma_so: duLieuGLV?.ma_so || session.ma_so || maSo,
          ten_lop: duLieuGLV?.ten_lop || session.ten_lop || dsLop[0] || "",
          lop_phu_trach: dsLop
        };
        setThongTin(glvHienTai);

        // Gom các ngày điểm danh của GLV
        const tapNgay = new Set();
        [
          glvHienTai.ngay_co_mat,
          glvHienTai.ngay_di_le,
          glvHienTai.diem_danh,
          glvHienTai.lich_su_diem_danh,
          glvHienTai.ngay_diem_danh
        ].forEach((arr) => {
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
        setNgayDaDiemDanh([...tapNgay]);
        setNgayDaHoc(
          (glvHienTai.ngay_co_mat || [])
            .map((ngay) => chuanHoaNgayISO(typeof ngay === "string" ? ngay : ngay?.ngay))
            .filter(Boolean)
        );
        setNgayDaDiLe(
          (glvHienTai.ngay_di_le || [])
            .map((ngay) => chuanHoaNgayISO(typeof ngay === "string" ? ngay : ngay?.ngay))
            .filter(Boolean)
        );

        // Lấy lịch năm học
        const namHocSnap = await getDocs(collection(db, "nam_hoc"));
        if (!namHocSnap.empty) {
          const docChon =
            namHocSnap.docs.find((d) => d.id.includes("2026")) || namHocSnap.docs[0];
          const dataNamHoc = docChon.data();
          setTenNamHoc(docChon.id.replace("-", " - "));
          setLichNamHoc(
            taoDanhSachChuaNhat(
              dataNamHoc.ngay_bat_dau,
              dataNamHoc.ngay_ket_thuc,
              dataNamHoc.ngay_nghi_le
            )
          );
        }

      } catch (err) {
        console.error("Lỗi tải hồ sơ GLV:", err);
        setLoiTaiDuLieu(err instanceof Error ? err.message : "Không tải được hồ sơ Giáo Lý Viên.");
      } finally {
        setLoading(false);
      }
    };

    taiDuLieu();
  }, []);

  if (loading) {
    return (
      <div className="content-card" style={{ textAlign: "center", padding: "40px 20px" }}>
        <div style={{ fontWeight: 700, color: "var(--text-secondary)" }}>
          Đang tải hồ sơ Giáo Lý Viên...
        </div>
      </div>
    );
  }

  if (!thongTin) {
    return (
      <div className="content-card text-error" role="alert">
        {loiTaiDuLieu || "Không tìm thấy hồ sơ Giáo Lý Viên. Vui lòng kiểm tra lại tài khoản."}
      </div>
    );
  }

  const dsLopPhuTrach = chuanHoaDanhSachLop(
    thongTin.lop_phu_trach?.length ? thongTin.lop_phu_trach : thongTin.ten_lop
  );
  const cacNgayHocSet = new Set(ngayDaHoc);
  const cacNgayLeSet = new Set(ngayDaDiLe);
  const ngayCoMatSet = boLocLoai === "LE" ? cacNgayLeSet : cacNgayHocSet;
  const homNayISO = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" });

  const mapNgay = new Map();
  lichNamHoc.forEach((item) => mapNgay.set(item.ngay, item));
  [...cacNgayHocSet, ...cacNgayLeSet].forEach((ngay) => {
    if (!mapNgay.has(ngay)) {
      mapNgay.set(ngay, { ngay, nghi_le: false, ghi_chu: "" });
    }
  });

  const danhSachThe = [...mapNgay.values()]
    .sort((a, b) => a.ngay.localeCompare(b.ngay))
    .map((buoi) => {
      const ngayISO = buoi.ngay;
      let trangThai = "CHUA_HOC";
      if (ngayCoMatSet.has(ngayISO)) trangThai = "CO_MAT";
      else if (buoi.nghi_le) trangThai = "NGHI_LE";
      else if (ngayISO <= homNayISO) trangThai = "VANG";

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

  const danhSachLoc = danhSachThe.filter((t) => {
    if (boLocTrangThai === "CO_MAT") return t.trangThai === "CO_MAT";
    if (boLocTrangThai === "VANG") return t.trangThai === "VANG";
    return true;
  });

  const styleTheoTrangThai = {
    CO_MAT: { bg: "#ecfdf5", border: "#6ee7b7", titleColor: "#047857", dotColor: "#10b981", statusColor: "#059669", dateColor: "#0f172a", label: "Có mặt" },
    VANG: { bg: "#fef2f2", border: "#fca5a5", titleColor: "#b91c1c", dotColor: "#ef4444", statusColor: "#dc2626", dateColor: "#0f172a", label: "Vắng" },
    NGHI_LE: { bg: "#f5f3ff", border: "#d8b4fe", titleColor: "#6d28d9", dotColor: "#8b5cf6", statusColor: "#7c3aed", dateColor: "#0f172a", label: "Nghỉ lễ" },
    CHUA_HOC: { bg: "var(--sub-bg, #f8fafc)", border: "var(--border-color, #e2e8f0)", titleColor: "var(--text-secondary, #64748b)", dotColor: "#94a3b8", statusColor: "var(--text-secondary, #64748b)", dateColor: "var(--text-primary)", label: "Chưa học" }
  };

  return (
    <div className="tn-page">
      {/* HỒ SƠ GIÁO LÝ VIÊN */}
      <MemberProfileBanner
        tenThanh={thongTin.ten_thanh}
        hoTen={thongTin.ho_ten}
        vaiTro="Giáo Lý Viên"
        tenNamHoc={tenNamHoc}
        chiTiet={[
          { nhan: "Mã định danh", giaTri: thongTin.ma_so },
          { nhan: "Lớp phụ trách", giaTri: dsLopPhuTrach.join(", ") || "Chưa phân công" },
          {
            nhan: thongTin.ngay_sinh ? "Ngày sinh" : "Năm sinh",
            giaTri: thongTin.ngay_sinh || thongTin.nam_sinh || "-"
          }
        ]}
      />

      {loiTaiDuLieu && (
        <div className="content-card text-error" role="alert">
          {loiTaiDuLieu}
        </div>
      )}

      {/* LƯỚI ĐIỂM DANH CHÚA NHẬT CỦA GLV */}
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
            <strong>{danhSachThe.length > 0 ? Math.round(cacNgayHocSet.size / danhSachThe.length * 100) : 0}%</strong>
          </button>
          <button
            type="button"
            className={`tn-attendance-type-button mass${boLocLoai === "LE" ? " active" : ""}`}
            onClick={() => { setBoLocLoai("LE"); setBoLocTrangThai("ALL"); }}
            aria-pressed={boLocLoai === "LE"}
          >
            <span><i className="fa-solid fa-church" aria-hidden="true"></i>Đi lễ</span>
            <strong>{danhSachThe.length > 0 ? Math.round(cacNgayLeSet.size / danhSachThe.length * 100) : 0}%</strong>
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
          ].map((tabItem) => {
            const active = boLocTrangThai === tabItem.id;
            return (
              <button
                key={tabItem.id}
                type="button"
                onClick={() => setBoLocTrangThai(tabItem.id)}
                className={`tn-filter-button${active ? " active" : ""}`}
                aria-pressed={active}
              >
                {tabItem.label}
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
                  <div className="tn-attendance-label">CHÚA NHẬT</div>
                  <div className={`tn-attendance-date${laChuaHoc ? " upcoming" : ""}`}>
                    {the.ngayHienThi}
                  </div>
                  <div className="tn-attendance-status">
                    <span></span>
                    <span>{st.label}</span>
                  </div>
                  {the.trangThai === "NGHI_LE" && the.ghiChuLe && (
                    <div className="tn-holiday-note">{the.ghiChuLe}</div>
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
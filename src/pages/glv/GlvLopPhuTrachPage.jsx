import React, { useState, useEffect } from "react";
import Swal from "sweetalert2";
import { doc, getDoc, collection, getDocs, query, where } from "firebase/firestore";
import { db } from "../../firebase/config";
import { exportExcelLopPhuTrach } from "../../firebase/excelService";
import { chuanHoaDanhSachLop } from "../../utils/danhSachLop";
import { tinhDiemTongKet } from "../../utils/diemSo";

export default function GlvLopPhuTrachPage() {
  const [loading, setLoading] = useState(true);
  const [xuatLoading, setXuatLoading] = useState(false);
  const [loiTaiDuLieu, setLoiTaiDuLieu] = useState("");
  const [thongTinGLV, setThongTinGLV] = useState(null);
  const [dsThieuNhiLop, setDsThieuNhiLop] = useState([]);
  const [lopDangChon, setLopDangChon] = useState("ALL");
  const [tuKhoaTim, setTuKhoaTim] = useState("");

  useEffect(() => {
    const taiDanhSachLop = async () => {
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
        const dsLopPhuTrach = lopTrongHoSo.length
          ? lopTrongHoSo
          : lopTrongSession.length
            ? lopTrongSession
            : chuanHoaDanhSachLop(duLieuGLV?.ten_lop || session?.ten_lop);
        const glvHienTai = {
          ...session,
          ...duLieuGLV,
          role: "GLV",
          ma_so: duLieuGLV?.ma_so || session.ma_so || maSo,
          ten_lop: duLieuGLV?.ten_lop || session.ten_lop || dsLopPhuTrach[0] || "",
          lop_phu_trach: dsLopPhuTrach
        };
        setThongTinGLV(glvHienTai);

        if (dsLopPhuTrach.length > 0) {
          const tvSnap = await getDocs(collection(db, "thanh_vien"));
          const listTN = [];
          tvSnap.forEach((d) => {
            const data = d.data();
            if (
              String(data.vai_tro || "").trim().toUpperCase() === "TN" &&
              dsLopPhuTrach.includes(String(data.ten_lop || "").trim().toUpperCase())
            ) {
              listTN.push(data);
            }
          });

          listTN.sort((a, b) => {
            const orderA = typeof a.thu_tu_nhap === "number" ? a.thu_tu_nhap : Number.MAX_SAFE_INTEGER;
            const orderB = typeof b.thu_tu_nhap === "number" ? b.thu_tu_nhap : Number.MAX_SAFE_INTEGER;
            if (orderA !== orderB) return orderA - orderB;
            return String(a.ma_so || "").localeCompare(String(b.ma_so || ""));
          });

          setDsThieuNhiLop(listTN);
        }
      } catch (err) {
        console.error("Lỗi tải danh sách lớp:", err);
        setLoiTaiDuLieu(err instanceof Error ? err.message : "Không tải được danh sách lớp.");
      } finally {
        setLoading(false);
      }
    };

    taiDanhSachLop();
  }, []);

  if (loading) {
    return (
      <div className="content-card" style={{ textAlign: "center", padding: "40px 20px" }}>
        <div style={{ fontWeight: 700, color: "var(--text-secondary)" }}>
          Đang tải danh sách lớp phụ trách...
        </div>
      </div>
    );
  }

  const dsLopPhuTrach = chuanHoaDanhSachLop(
    thongTinGLV?.lop_phu_trach?.length ? thongTinGLV.lop_phu_trach : thongTinGLV?.ten_lop
  );

  const handleXuatExcel = async () => {
    setXuatLoading(true);
    try {
      const lopCanXuat = lopDangChon === "ALL" ? dsLopPhuTrach : [lopDangChon];
      await exportExcelLopPhuTrach(lopCanXuat, thongTinGLV?.ho_ten);
    } catch (err) {
      Swal.fire("Không thể xuất file", err.message, "warning");
    } finally {
      setXuatLoading(false);
    }
  };

  const dsDaLoc = dsThieuNhiLop.filter((tv) => {
    const khopLop =
      lopDangChon === "ALL" ||
      String(tv.ten_lop || "").trim().toUpperCase() === lopDangChon;
    const tk = tuKhoaTim.trim().toLowerCase();
    const khopTK =
      !tk ||
      String(tv.ma_so || "").toLowerCase().includes(tk) ||
      String(tv.ho_ten || "").toLowerCase().includes(tk) ||
      String(tv.ten_thanh || "").toLowerCase().includes(tk);
    return khopLop && khopTK;
  });

  const cacLopHienThi =
    lopDangChon === "ALL"
      ? [...new Set(dsDaLoc.map((tv) => tv.ten_lop || "CHƯA PHÂN LỚP"))]
      : [lopDangChon];

  return (
    <div>
      {loiTaiDuLieu && (
        <div className="content-card text-error" role="alert">
          {loiTaiDuLieu}
        </div>
      )}

      {/* THANH CÔNG CỤ LỌC & XUẤT EXCEL */}
      <div className="content-card">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "12px",
            flexWrap: "wrap"
          }}
        >
          <div>
            <h3 className="section-title" style={{ marginBottom: "4px" }}>
              <i className="fa-solid fa-chalkboard-user" style={{ color: "var(--primary-color)" }}></i>
              Danh Sách Điểm Danh & Bảng Điểm Lớp ({dsDaLoc.length})
            </h3>
            <div style={{ fontSize: "13px", color: "var(--text-secondary)" }}>
              Lớp phụ trách: <b>{dsLopPhuTrach.join(", ") || "Chưa phân công"}</b> • Chế độ chỉ xem & xuất Excel
            </div>
          </div>

          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            {dsLopPhuTrach.length > 1 && (
              <select
                className="form-input"
                style={{ width: "175px" }}
                value={lopDangChon}
                onChange={(e) => setLopDangChon(e.target.value)}
              >
                <option value="ALL">Tất cả lớp phụ trách</option>
                {dsLopPhuTrach.map((lop) => (
                  <option key={lop} value={lop}>
                    {lop}
                  </option>
                ))}
              </select>
            )}

            <input
              type="text"
              className="form-input"
              style={{ width: "220px" }}
              placeholder="Tìm tên hoặc mã 6 số..."
              value={tuKhoaTim}
              onChange={(e) => setTuKhoaTim(e.target.value)}
            />

            <button
              type="button"
              className="btn-submit"
              style={{ width: "auto", whiteSpace: "nowrap" }}
              disabled={xuatLoading || dsThieuNhiLop.length === 0}
              onClick={handleXuatExcel}
            >
              <i className="fa-solid fa-file-excel" style={{ marginRight: "6px" }}></i>
              {xuatLoading ? "Đang xuất..." : "Xuất Excel Lớp"}
            </button>
          </div>
        </div>
      </div>

      {/* BẢNG DANH SÁCH TỪNG LỚP (KHÔNG CÓ Ô SỬA ĐIỂM) */}
      {dsDaLoc.length === 0 ? (
        <div className="content-card" style={{ textAlign: "center", padding: "32px" }}>
          <div className="text-secondary">
            Chưa có danh sách thiếu nhi trong lớp phụ trách hoặc không tìm thấy kết quả phù hợp.
          </div>
        </div>
      ) : (
        cacLopHienThi.map((tenLop) => {
          const dsCuaLop = dsDaLoc.filter(
            (tv) => String(tv.ten_lop || "CHƯA PHÂN LỚP").toUpperCase() === tenLop.toUpperCase()
          );

          return (
            <div className="content-card" key={tenLop}>
              <h3 className="section-title">
                <i className="fa-solid fa-children" style={{ color: "var(--primary-color)" }}></i>
                Lớp {tenLop} ({dsCuaLop.length} thiếu nhi)
              </h3>

              <div style={{ overflowX: "auto" }}>
                <table className="data-table grade-table">
                  <thead>
                    <tr>
                      <th>STT</th>
                      <th>Mã Số</th>
                      <th>Tên Thánh & Họ Tên</th>
                      <th>Ngày / Năm Sinh</th>
                      <th>Chuyên Cần</th>
                      <th>GK1</th>
                      <th>CK1</th>
                      <th>TB HK1</th>
                      <th>GK2</th>
                      <th>CK2</th>
                      <th>TB HK2</th>
                      <th>TB Cả Năm</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dsCuaLop.map((em, index) => {
                      const d = em.diem_so || {};
                      const tongKet = tinhDiemTongKet(d);

                      return (
                        <tr key={em.ma_so}>
                          <td data-label="STT">{index + 1}</td>
                          <td data-label="Mã số">
                            <strong style={{ color: "var(--primary-color)" }}>{em.ma_so}</strong>
                          </td>
                          <td data-label="Tên thánh & họ tên" style={{ textAlign: "left", fontWeight: 600 }}>
                            {em.ten_thanh} {em.ho_ten}
                          </td>
                          <td data-label="Ngày / năm sinh">{em.ngay_sinh || em.nam_sinh || "-"}</td>
                          <td data-label="Chuyên cần">
                            <b>{em.ngay_co_mat?.length || 0}</b> buổi
                          </td>
                          <td data-label="Giữa kỳ 1 (GK1)">{d.giua_ky_1 ?? "-"}</td>
                          <td data-label="Cuối kỳ 1 (CK1)">{d.cuoi_ky_1 ?? "-"}</td>
                          <td data-label="Trung bình học kỳ 1">{tongKet.tbHK1.toFixed(1)}</td>
                          <td data-label="Giữa kỳ 2 (GK2)">{d.giua_ky_2 ?? "-"}</td>
                          <td data-label="Cuối kỳ 2 (CK2)">{d.cuoi_ky_2 ?? "-"}</td>
                          <td data-label="Trung bình học kỳ 2">{tongKet.tbHK2.toFixed(1)}</td>
                          <td data-label="Trung bình cả năm" style={{ fontWeight: 800, color: "var(--primary-color)" }}>
                            {tongKet.tbCaNam.toFixed(1)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
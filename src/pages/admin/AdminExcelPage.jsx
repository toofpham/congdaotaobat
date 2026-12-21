import React, { useState, useEffect } from "react";
import Swal from "sweetalert2";
import {
  importExcelThieuNhi,
  importExcelGiaoLyVien,
  importExcelDiem,
  exportExcelDanhSachVaDiem,
  layDanhSachInQR,
  xoaTatCaThanhVien,
  taiMauNhapExcel
} from "../../firebase/excelService";
import { chuanHoaDanhSachLop } from "../../utils/danhSachLop";
import { tinhDiemTongKet } from "../../utils/diemSo";
import { useWebsiteBranding } from "../../context/WebsiteBrandingContext";

const chuanHoaVaiTro = (vaiTro) => String(vaiTro || "").trim().toUpperCase();

export default function AdminExcelPage() {
  const { websiteConfig } = useWebsiteBranding();
  const [loading, setLoading] = useState(false);
  const [tuDongXoaCu, setTuDongXoaCu] = useState(false);
  const [dsThanhVien, setDsThanhVien] = useState([]);
  const [vaiTroLoc, setVaiTroLoc] = useState("ALL");
  const [lopLoc, setLopLoc] = useState("ALL");
  const [tuKhoaTim, setTuKhoaTim] = useState("");

  const taiLaiDanhSach = async () => {
    const data = await layDanhSachInQR();
    setDsThanhVien(data);
  };

  useEffect(() => {
    taiLaiDanhSach();
  }, []);

  const handleUploadExcel = async (e, loai) => {
    const file = e.target.files[0];
    if (!file) return;

    if (tuDongXoaCu) {
      const confirm = await Swal.fire({
        title: "Xóa dữ liệu cũ & nạp file mới?",
        text: "Toàn bộ danh sách cũ (Thiếu nhi, GLV, điểm, điểm danh) sẽ bị xóa sạch trước khi nạp file này (tài khoản Admin được giữ nguyên)!",
        icon: "warning",
        showCancelButton: true,
        confirmButtonColor: "#DC2626",
        cancelButtonColor: "#64748B",
        confirmButtonText: "Xóa cũ & Nạp mới",
        cancelButtonText: "Hủy"
      });
      if (!confirm.isConfirmed) {
        e.target.value = "";
        return;
      }
    }

    setLoading(true);
    try {
      if (tuDongXoaCu) {
        await xoaTatCaThanhVien();
      }

      if (loai === "TN") {
        const res = await importExcelThieuNhi(file);
        await taiLaiDanhSach();
        setVaiTroLoc("TN");
        Swal.fire("Hoàn tất!", `Đã nạp ${res.tongSoEm} Thiếu nhi (${res.soLop} lớp)!`, "success");
      } else if (loai === "GLV") {
        const count = await importExcelGiaoLyVien(file);
        await taiLaiDanhSach();
        setVaiTroLoc("GLV");
        Swal.fire("Hoàn tất!", `Đã nạp ${count} Giáo lý viên!`, "success");
      } else if (loai === "DIEM") {
        const count = await importExcelDiem(file);
        await taiLaiDanhSach();
        setVaiTroLoc("TN");
        Swal.fire("Hoàn tất!", `Đã cập nhật điểm cho ${count} Thiếu nhi!`, "success");
      }
    } catch (err) {
      Swal.fire("Lỗi đọc file Excel", err.message, "error");
    } finally {
      setLoading(false);
      e.target.value = "";
    }
  };

  const handleTaiMauExcel = (loai) => {
    try {
      taiMauNhapExcel(loai);
    } catch (err) {
      Swal.fire("Không thể tải mẫu Excel", err.message, "error");
    }
  };

  const handleXoaDuLieuCu = async () => {
    const confirm = await Swal.fire({
      title: "Xóa toàn bộ danh sách cũ?",
      text: "Tất cả Thiếu nhi, Giáo lý viên, điểm số và lịch sử điểm danh cũ sẽ bị xóa vĩnh viễn (tài khoản Admin vẫn được giữ nguyên)!",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#DC2626",
      cancelButtonColor: "#64748B",
      confirmButtonText: "Đồng ý xóa hết",
      cancelButtonText: "Hủy"
    });

    if (!confirm.isConfirmed) return;

    setLoading(true);
    try {
      const soLuong = await xoaTatCaThanhVien();
      setVaiTroLoc("ALL");
      setLopLoc("ALL");
      setTuKhoaTim("");
      setDsThanhVien([]);
      await taiLaiDanhSach();
      Swal.fire("Đã làm sạch!", `Đã xóa ${soLuong} hồ sơ cũ khỏi hệ thống.`, "success");
    } catch (err) {
      Swal.fire("Lỗi", err.message, "error");
    } finally {
      setLoading(false);
    }
  };

  const tongTN = dsThanhVien.filter((d) => chuanHoaVaiTro(d.vai_tro) === "TN").length;
  const tongGLV = dsThanhVien.filter((d) => chuanHoaVaiTro(d.vai_tro) === "GLV").length;
  const tongTNCoLop = dsThanhVien.filter(
    (tv) =>
      chuanHoaVaiTro(tv.vai_tro) === "TN" &&
      chuanHoaDanhSachLop(tv.ten_lop).length > 0
  ).length;
  const tapLop = new Set();
  dsThanhVien.forEach((tv) => {
    chuanHoaDanhSachLop(tv.ten_lop).forEach((lop) => tapLop.add(lop));
    if (chuanHoaVaiTro(tv.vai_tro) === "GLV") {
      chuanHoaDanhSachLop(tv.lop_phu_trach).forEach((lop) => tapLop.add(lop));
    }
  });
  const danhSachLop = [...tapLop];

  const dsDaLoc = dsThanhVien.filter((tv) => {
    const vaiTro = chuanHoaVaiTro(tv.vai_tro);
    const lopCanLoc = String(lopLoc || "").trim().toUpperCase();
    const khopVaiTro = vaiTroLoc === "ALL" || vaiTro === vaiTroLoc;
    const khopLop =
      lopLoc === "ALL" ||
      chuanHoaDanhSachLop(tv.ten_lop).includes(lopCanLoc) ||
      (vaiTro === "GLV" && chuanHoaDanhSachLop(tv.lop_phu_trach).includes(lopCanLoc));
    const tk = tuKhoaTim.trim().toLowerCase();
    const khopTK =
      !tk ||
      String(tv.ma_so || "").toLowerCase().includes(tk) ||
      String(tv.ho_ten || "").toLowerCase().includes(tk) ||
      String(tv.ten_thanh || "").toLowerCase().includes(tk);
    return khopVaiTro && khopLop && khopTK;
  });

  return (
    <div>
      {/* BANNER ĐẦU TRANG */}
      <div className="profile-banner-card">
        <div className="banner-left">
          <div className="banner-square-badge">
            <i className="fa-solid fa-church"></i>
          </div>
          <div>
            <div className="banner-title">
              Quản Lý Dữ Liệu Xứ Đoàn <span className="status-chip">Đang hoạt động</span>
            </div>
            <div className="banner-meta">
              <span>Niên khóa: <b>2026 - 2027</b></span>
              <span>•</span>
              <span>{websiteConfig.ten_xu_doan}</span>
            </div>
          </div>
        </div>
      </div>

      {/* 4 THẺ CHỈ SỐ CHÍNH */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-kicker">TỔNG THIẾU NHI</div>
          <div className="stat-value" style={{ color: "var(--primary-color)" }}>{tongTN}</div>
          <div className="stat-sub">Đã cấp mã định danh 6 số</div>
        </div>
        <div className="stat-card">
          <div className="stat-kicker">GIÁO LÝ VIÊN</div>
          <div className="stat-value">{tongGLV}</div>
          <div className="stat-sub">Phụ trách các lớp giáo lý</div>
        </div>
        <div className="stat-card">
          <div className="stat-kicker">SỐ LỚP GIÁO LÝ</div>
          <div className="stat-value">{danhSachLop.length}</div>
          <div className="stat-sub">Đang sinh hoạt trên hệ thống</div>
        </div>
        <div className="stat-card">
          <div className="stat-kicker">THIẾU NHI ĐÃ XẾP LỚP</div>
          <div className="stat-value">{tongTNCoLop}</div>
          <div className="stat-sub">Có lớp giáo lý được phân công</div>
        </div>
      </div>

      {/* 4 CARD NHẬP / XUẤT EXCEL */}
      <div className="content-card">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "12px",
            marginBottom: "14px",
            flexWrap: "wrap"
          }}
        >
          <h3 className="section-title" style={{ marginBottom: 0 }}>
            <i className="fa-solid fa-file-import" style={{ color: "var(--primary-color)" }}></i>
            Nhập & Xuất Dữ Liệu Excel
          </h3>

          <label
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              padding: "7px 14px",
              borderRadius: "9px",
              border: tuDongXoaCu ? "1px solid var(--primary-color)" : "1px solid var(--border-color)",
              backgroundColor: tuDongXoaCu ? "var(--primary-soft)" : "var(--sub-bg)",
              color: tuDongXoaCu ? "var(--primary-color)" : "var(--text-primary)",
              fontSize: "13px",
              fontWeight: 700,
              cursor: "pointer",
              userSelect: "none"
            }}
          >
            <input
              type="checkbox"
              checked={tuDongXoaCu}
              onChange={(e) => setTuDongXoaCu(e.target.checked)}
              style={{ accentColor: "var(--primary-color)", width: "16px", height: "16px", cursor: "pointer" }}
            />
            <span>Tự động xóa dữ liệu cũ khi nạp file mới</span>
          </label>
        </div>

        <div className="info-notice">
          <i className="fa-solid fa-circle-info" style={{ marginRight: "6px" }}></i>
          <b>Lưu ý:</b> Mỗi tệp Excel được xử lý độc lập. Nếu cột <b>MÃ SỐ</b> để trống, hệ thống tự động cấp mã 6 số theo quy tắc <i>[NămSinh][GiớiTính][STT]</i>.
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "16px" }}>
          <div style={{ border: "1px solid var(--border-color)", borderRadius: "12px", padding: "16px" }}>
            <div className="form-label">
              <i className="fa-solid fa-children" style={{ color: "var(--primary-color)", marginRight: "6px" }}></i>
              1. Tệp Danh Sách Thiếu Nhi
            </div>
            <p className="text-secondary" style={{ fontSize: "12px", marginBottom: "10px" }}>Mẫu để tên sheet chung; đổi tên sheet theo lớp khi nhập, mỗi lớp là 1 sheet riêng.</p>
            <button type="button" className="btn-submit" style={{ marginBottom: "10px" }} onClick={() => handleTaiMauExcel("TN")}>
              <i className="fa-solid fa-download" style={{ marginRight: "6px" }}></i>
              Tải mẫu Thiếu nhi
            </button>
            <input type="file" accept=".xlsx, .xls" className="form-input" disabled={loading} onChange={(e) => handleUploadExcel(e, "TN")} />
          </div>

          <div style={{ border: "1px solid var(--border-color)", borderRadius: "12px", padding: "16px" }}>
            <div className="form-label">
              <i className="fa-solid fa-chalkboard-user" style={{ color: "var(--primary-color)", marginRight: "6px" }}></i>
              2. Tệp Giáo Lý Viên
            </div>
            <p className="text-secondary" style={{ fontSize: "12px", marginBottom: "10px" }}>Cấp mã 6 số & mã xác nhận lớp.</p>
            <button type="button" className="btn-submit" style={{ marginBottom: "10px" }} onClick={() => handleTaiMauExcel("GLV")}>
              <i className="fa-solid fa-download" style={{ marginRight: "6px" }}></i>
              Tải mẫu GLV
            </button>
            <input type="file" accept=".xlsx, .xls" className="form-input" disabled={loading} onChange={(e) => handleUploadExcel(e, "GLV")} />
          </div>

          <div style={{ border: "1px solid var(--border-color)", borderRadius: "12px", padding: "16px" }}>
            <div className="form-label">
              <i className="fa-solid fa-star-half-stroke" style={{ color: "var(--primary-color)", marginRight: "6px" }}></i>
              3. Tệp Bảng Điểm
            </div>
            <p className="text-secondary" style={{ fontSize: "12px", marginBottom: "10px" }}>Cập nhật GK1, CK1, GK2, CK2.</p>
            <button type="button" className="btn-submit" style={{ marginBottom: "10px" }} onClick={() => handleTaiMauExcel("DIEM")}>
              <i className="fa-solid fa-download" style={{ marginRight: "6px" }}></i>
              Tải mẫu Bảng điểm
            </button>
            <input type="file" accept=".xlsx, .xls" className="form-input" disabled={loading} onChange={(e) => handleUploadExcel(e, "DIEM")} />
          </div>

          <div style={{ border: "1px solid var(--border-color)", borderRadius: "12px", padding: "16px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
            <div>
              <div className="form-label">
                <i className="fa-solid fa-file-export" style={{ color: "var(--primary-color)", marginRight: "6px" }}></i>
                4. Xuất File Excel
              </div>
              <p className="text-secondary" style={{ fontSize: "12px", marginBottom: "10px" }}>Tải danh sách kèm mã & mẫu điểm.</p>
            </div>
            <button className="btn-submit" disabled={loading} onClick={exportExcelDanhSachVaDiem}>
              <i className="fa-solid fa-download" style={{ marginRight: "6px" }}></i>
              Tải Xuống Excel
            </button>
          </div>
        </div>
      </div>

      {/* BẢNG XEM DANH SÁCH ĐÃ NẠP — TỰ ĐỘNG TÁCH TỪNG BẢNG THEO LỚP */}
      {(() => {
        const dsThieuNhi = dsDaLoc.filter((tv) => chuanHoaVaiTro(tv.vai_tro) === "TN");
        const dsGLV = dsDaLoc.filter((tv) => chuanHoaVaiTro(tv.vai_tro) === "GLV");
        const cacLopThieuNhi = [
          ...new Set(dsThieuNhi.map((tv) => chuanHoaDanhSachLop(tv.ten_lop)[0] || "CHƯA PHÂN LỚP"))
        ];
        const cacLopHienThi = [
          ...cacLopThieuNhi,
          ...(dsGLV.length > 0 ? ["__DANH_SACH_GLV__"] : [])
        ];

        if (dsThieuNhi.length === 0 && dsGLV.length === 0) {
          return (
            <div className="content-card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", marginBottom: "16px", flexWrap: "wrap" }}>
                <h3 className="section-title" style={{ marginBottom: 0 }}>
                  <i className="fa-solid fa-users" style={{ color: "var(--primary-color)" }}></i>
                  Danh Sách Thành Viên (0)
                </h3>
                <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                  <select className="form-input" style={{ width: "160px" }} value={vaiTroLoc} onChange={(e) => setVaiTroLoc(e.target.value)}>
                    <option value="ALL">Tất cả vai trò</option>
                    <option value="TN">Thiếu Nhi</option>
                    <option value="GLV">Giáo Lý Viên</option>
                  </select>
                  <select className="form-input" style={{ width: "180px" }} value={lopLoc} onChange={(e) => setLopLoc(e.target.value)}>
                    <option value="ALL">Tất cả các lớp</option>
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
                  <button
                    type="button"
                    disabled={loading || dsThanhVien.length === 0}
                    onClick={handleXoaDuLieuCu}
                    style={{
                      padding: "9px 14px",
                      borderRadius: "9px",
                      border: "1px solid rgba(220, 38, 38, 0.35)",
                      backgroundColor: "var(--primary-soft)",
                      color: "var(--primary-color)",
                      fontSize: "13px",
                      fontWeight: 700,
                      cursor: "pointer",
                      whiteSpace: "nowrap"
                    }}
                  >
                    <i className="fa-solid fa-trash-can" style={{ marginRight: "6px" }}></i>
                    Xóa Dữ Liệu Cũ
                  </button>
                </div>
              </div>
              <div className="text-secondary" style={{ textAlign: "center", padding: "24px" }}>
                Chưa có dữ liệu trên hệ thống.
              </div>
            </div>
          );
        }

        return cacLopHienThi.map((tenLop, indexLop) => {
          const laDanhSachGLV = tenLop === "__DANH_SACH_GLV__";
          const dsCuaLop = laDanhSachGLV
            ? dsGLV
            : dsThieuNhi.filter(
                (tv) => (chuanHoaDanhSachLop(tv.ten_lop)[0] || "CHƯA PHÂN LỚP") === tenLop
              );

          return (
            <div className="content-card" key={tenLop}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "12px",
                  marginBottom: "16px",
                  flexWrap: "wrap"
                }}
              >
                <h3 className="section-title" style={{ marginBottom: 0 }}>
                  <i className="fa-solid fa-users" style={{ color: "var(--primary-color)" }}></i>
                  <span>
                    {laDanhSachGLV ? "Giáo Lý Viên" : tenLop} ({dsCuaLop.length})
                  </span>
                </h3>

                {indexLop === 0 && (
                  <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                    <select
                      className="form-input"
                      style={{ width: "160px" }}
                      value={vaiTroLoc}
                      onChange={(e) => setVaiTroLoc(e.target.value)}
                    >
                      <option value="ALL">Tất cả vai trò</option>
                      <option value="TN">Thiếu Nhi</option>
                      <option value="GLV">Giáo Lý Viên</option>
                    </select>
                    <select
                      className="form-input"
                      style={{ width: "180px" }}
                      value={lopLoc}
                      onChange={(e) => setLopLoc(e.target.value)}
                    >
                      <option value="ALL">Tất cả các lớp</option>
                      {danhSachLop.map((lop) => (
                        <option key={lop} value={lop}>
                          {lop}
                        </option>
                      ))}
                    </select>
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
                      disabled={loading || dsThanhVien.length === 0}
                      onClick={handleXoaDuLieuCu}
                      style={{
                        padding: "9px 14px",
                        borderRadius: "9px",
                        border: "1px solid rgba(220, 38, 38, 0.35)",
                        backgroundColor: "var(--primary-soft)",
                        color: "var(--primary-color)",
                        fontSize: "13px",
                        fontWeight: 700,
                        cursor: "pointer",
                        whiteSpace: "nowrap"
                      }}
                    >
                      <i className="fa-solid fa-trash-can" style={{ marginRight: "6px" }}></i>
                      Xóa Dữ Liệu Cũ
                    </button>
                  </div>
                )}
              </div>

              <div style={{ overflowX: "auto" }}>
                {laDanhSachGLV ? (
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Mã Số</th>
                        <th>Tên Thánh & Họ Tên</th>
                        <th>Ngày Sinh</th>
                        <th>Lớp Phụ Trách</th>
                        <th>Chuyên Cần</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dsCuaLop.map((tv) => (
                        <tr key={tv.ma_so}>
                          <td>
                            <strong style={{ color: "var(--primary-color)" }}>{tv.ma_so}</strong>
                          </td>
                          <td style={{ textAlign: "left", fontWeight: 600 }}>
                            {tv.ten_thanh} {tv.ho_ten}
                          </td>
                          <td>{tv.ngay_sinh || tv.nam_sinh || "-"}</td>
                          <td>
                            {chuanHoaDanhSachLop(tv.lop_phu_trach?.length ? tv.lop_phu_trach : tv.ten_lop).join(", ") || "-"}
                          </td>
                          <td>
                            <b>{tv.ngay_co_mat?.length || 0}</b> buổi
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Mã Số</th>
                        <th>Tên Thánh & Họ Tên</th>
                        <th>Ngày Sinh</th>
                        <th>Lớp</th>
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
                      {dsCuaLop.map((tv) => {
                        const tongKet = tinhDiemTongKet(tv.diem_so);
                        return (
                          <tr key={tv.ma_so}>
                            <td data-label="Mã số">
                              <strong style={{ color: "var(--primary-color)" }}>{tv.ma_so}</strong>
                            </td>
                            <td data-label="Tên thánh & họ tên" style={{ textAlign: "left", fontWeight: 600 }}>
                              {tv.ten_thanh} {tv.ho_ten}
                            </td>
                            <td data-label="Ngày sinh">{tv.ngay_sinh || tv.nam_sinh || "-"}</td>
                            <td data-label="Lớp">{tv.ten_lop || "-"}</td>
                            <td data-label="Chuyên cần">
                              <b>{tv.ngay_co_mat?.length || 0}</b> buổi
                            </td>
                            <td data-label="Giữa kỳ 1 (GK1)">{tv.diem_so?.giua_ky_1 ?? "-"}</td>
                            <td data-label="Cuối kỳ 1 (CK1)">{tv.diem_so?.cuoi_ky_1 ?? "-"}</td>
                            <td data-label="Trung bình học kỳ 1">{tongKet.tbHK1.toFixed(1)}</td>
                            <td data-label="Giữa kỳ 2 (GK2)">{tv.diem_so?.giua_ky_2 ?? "-"}</td>
                            <td data-label="Cuối kỳ 2 (CK2)">{tv.diem_so?.cuoi_ky_2 ?? "-"}</td>
                            <td data-label="Trung bình học kỳ 2">{tongKet.tbHK2.toFixed(1)}</td>
                            <td data-label="Trung bình cả năm" style={{ fontWeight: 800, color: "var(--primary-color)" }}>
                              {tongKet.tbCaNam.toFixed(1)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          );
        });
      })()}
    </div>
  );
}
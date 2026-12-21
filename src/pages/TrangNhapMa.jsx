import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import Swal from "sweetalert2";
import { kiemTraLoaiMa, xacThucBangMa } from "../firebase/dbService";
import { useWebsiteBranding } from "../context/WebsiteBrandingContext";

export default function TrangNhapMa() {
  const navigate = useNavigate();
  const { logoUrl, websiteConfig } = useWebsiteBranding();
  const [maCaNhan, setMaCaNhan] = useState("");
  const [maLop2, setMaLop2] = useState("");
  const [loaiTaiKhoan, setLoaiTaiKhoan] = useState(null); // null | "GLV" | "ADMIN"
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const maClean = maCaNhan.trim().toUpperCase();
    if (!maClean) return;
    setLoading(true);

    try {
      if (!loaiTaiKhoan) {
        const check = await kiemTraLoaiMa(maClean);
        if (check.canMatKhau) {
          setLoaiTaiKhoan(check.vaiTro);
          setLoading(false);
          return;
        }
      }

      const userData = await xacThucBangMa(maClean, maLop2);
      const role = String(userData.role || userData.vai_tro || "").trim().toUpperCase();
      if (!role) throw new Error("Không xác định được vai trò của tài khoản.");
      const pathByRole = {
        TN: "/thieu-nhi",
        GLV: "/giao-ly-vien",
        ADMIN: "/admin"
      };
      const destination = pathByRole[role];
      if (!destination) throw new Error("Vai trò tài khoản không hợp lệ.");

      localStorage.setItem("cdt_session", JSON.stringify({ ...userData, role }));
      navigate(destination, { replace: true });
    } catch (err) {
      Swal.fire("Không thể truy cập", err.message, "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-wrapper">
      <div className="login-header">
        <img className="login-logo" src={logoUrl} alt="Logo Xứ Đoàn" />
        <div className="login-org-name">
          {websiteConfig.ten_xu_doan}
          <span>{websiteConfig.ten_giao_xu}</span>
        </div>
        <p className="login-subtitle">{websiteConfig.mo_ta_trang_nhap}</p>
      </div>

      <div className="form-card">
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Mã định danh của bạn</label>
            <input
              type="text"
              className="form-input"
              placeholder="Nhập mã 6 số (VD: 161001)"
              value={maCaNhan}
              onChange={(e) => {
                setMaCaNhan(e.target.value);
                if (loaiTaiKhoan) {
                  setLoaiTaiKhoan(null);
                  setMaLop2("");
                }
              }}
              required
            />
          </div>

          {loaiTaiKhoan && (
            <div className="form-group">
              <label className="form-label">
                {loaiTaiKhoan === "ADMIN" ? "Mã bảo mật Ban Điều Hành" : "Mã xác nhận lớp phụ trách"}
              </label>
              <input
                type="password"
                className="form-input"
                placeholder="Nhập mã xác nhận lớp 2"
                value={maLop2}
                onChange={(e) => setMaLop2(e.target.value)}
                autoFocus
                required
              />
            </div>
          )}

          <button type="submit" className="btn-submit" disabled={loading}>
            {loading ? "Đang kiểm tra..." : "Tiếp Tục"}
          </button>
        </form>
      </div>
    </div>
  );
}
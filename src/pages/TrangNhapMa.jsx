import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import Swal from "sweetalert2";
import { kiemTraLoaiMa, xacThucBangMa } from "../firebase/dbService";

export default function TrangNhapMa() {
  const navigate = useNavigate();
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
      localStorage.setItem("cdt_session", JSON.stringify(userData));

      if (userData.role === "TN") navigate("/thieu-nhi", { replace: true });
      else if (userData.role === "GLV") navigate("/giao-ly-vien", { replace: true });
      else if (userData.role === "ADMIN") navigate("/admin", { replace: true });
    } catch (err) {
      Swal.fire("Không thể truy cập", err.message, "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-wrapper">
      <div className="login-header">
        <img className="login-logo" src="/logo.png" alt="Logo Xứ Đoàn" />
        <div className="login-org-name">
          XỨ ĐOÀN CÁC THÁNH TỬ ĐẠO VIỆT NAM
          <span>GIÁO XỨ BÌNH AN THƯỢNG</span>
        </div>
        <p className="login-subtitle">Cổng Tra Cứu Điểm Danh & Học Tập Thiếu Nhi</p>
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
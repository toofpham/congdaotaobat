import React, { useEffect, useState } from "react";
import Swal from "sweetalert2";
import {
  CAU_HINH_WEBSITE_MAC_DINH,
  useWebsiteBranding
} from "../../context/WebsiteBrandingContext";
import { nenAnhDataUrl } from "../../utils/nenAnh";

export default function AdminCauHinhWebPage() {
  const {
    logoUrl,
    tenTepLogo,
    loiTaiLogo,
    luuLogoWebsite,
    websiteConfig,
    loiTaiCauHinh,
    luuCauHinhWebsite,
    datLaiCauHinhWebsite
  } = useWebsiteBranding();
  const [logoMoi, setLogoMoi] = useState("");
  const [tenTepMoi, setTenTepMoi] = useState("");
  const [dangLuu, setDangLuu] = useState(false);
  const [form, setForm] = useState(websiteConfig);

  useEffect(() => {
    setForm(websiteConfig);
  }, [websiteConfig]);

  const chonLogo = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const dataUrl = await nenAnhDataUrl(file);
      setLogoMoi(dataUrl);
      setTenTepMoi(file.name);
    } catch (error) {
      Swal.fire("Không thể dùng logo", error.message, "error");
    } finally {
      e.target.value = "";
    }
  };

  const luuThayDoi = async () => {
    if (!logoMoi) return;
    setDangLuu(true);
    try {
      await luuLogoWebsite(logoMoi, tenTepMoi);
      setLogoMoi("");
      setTenTepMoi("");
      Swal.fire("Đã lưu!", "Logo mới đã được áp dụng trên website.", "success");
    } catch (error) {
      Swal.fire("Lỗi lưu logo", error.message, "error");
    } finally {
      setDangLuu(false);
    }
  };

  const luuThongTinWebsite = async () => {
    if (!form.ten_xu_doan.trim() || !form.ten_giao_xu.trim()) {
      Swal.fire("Thiếu thông tin", "Vui lòng nhập tên xứ đoàn và tên giáo xứ.", "warning");
      return;
    }
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      Swal.fire("Email chưa hợp lệ", "Vui lòng kiểm tra lại địa chỉ email liên hệ.", "warning");
      return;
    }

    setDangLuu(true);
    try {
      await luuCauHinhWebsite(form);
      Swal.fire("Đã lưu!", "Thông tin và giao diện website đã được cập nhật.", "success");
    } catch (error) {
      Swal.fire("Lỗi lưu cấu hình website", error.message, "error");
    } finally {
      setDangLuu(false);
    }
  };

  const khoiPhucCauHinhMacDinh = async () => {
    const confirm = await Swal.fire({
      title: "Khôi phục cấu hình website?",
      text: "Logo, tên, màu sắc và thông tin liên hệ sẽ trở về mặc định. Cấu hình thẻ QR theo niên khóa không bị thay đổi.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Khôi phục mặc định",
      cancelButtonText: "Hủy"
    });
    if (!confirm.isConfirmed) return;

    setDangLuu(true);
    try {
      await datLaiCauHinhWebsite();
      setLogoMoi("");
      setTenTepMoi("");
      setForm(CAU_HINH_WEBSITE_MAC_DINH);
      Swal.fire("Đã khôi phục!", "Cấu hình website đã trở về mặc định.", "success");
    } catch (error) {
      Swal.fire("Lỗi khôi phục cấu hình", error.message, "error");
    } finally {
      setDangLuu(false);
    }
  };

  const khoiPhucLogoMacDinh = async () => {
    const confirm = await Swal.fire({
      title: "Dùng lại logo mặc định?",
      text: "Logo đang cài trên website sẽ được thay bằng logo mặc định.",
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Khôi phục",
      cancelButtonText: "Hủy"
    });
    if (!confirm.isConfirmed) return;

    setDangLuu(true);
    try {
      await luuLogoWebsite("", "");
      setLogoMoi("");
      setTenTepMoi("");
      Swal.fire("Đã khôi phục!", "Website đang dùng lại logo mặc định.", "success");
    } catch (error) {
      Swal.fire("Lỗi khôi phục logo", error.message, "error");
    } finally {
      setDangLuu(false);
    }
  };

  return (
    <>
      <div className="content-card">
      <div className="qr-settings-heading">
        <div>
          <h3 className="section-title" style={{ marginBottom: "5px" }}>
            <i className="fa-solid fa-image" style={{ color: "var(--primary-color)" }}></i>
            Logo Website
          </h3>
          <p className="text-secondary" style={{ fontSize: "13px" }}>
            Logo chung hiển thị trên trang đăng nhập, thanh điều hướng và biểu tượng trình duyệt.
          </p>
        </div>
        <button type="button" className="btn-submit qr-save-button" disabled={!logoMoi || dangLuu} onClick={luuThayDoi}>
          <i className="fa-solid fa-floppy-disk" style={{ marginRight: "6px" }}></i>
          {dangLuu ? "Đang lưu..." : "Lưu logo website"}
        </button>
      </div>

      {loiTaiLogo && <div className="text-error" role="alert" style={{ marginBottom: "14px" }}>Không tải được cấu hình logo: {loiTaiLogo}</div>}

      <div className="qr-asset-card website-logo-settings">
        <div className="qr-asset-preview qr-logo-preview">
          <img src={logoMoi || logoUrl} alt="Xem trước logo website" />
        </div>
        <div className="qr-asset-details">
          <h4>Logo hiện tại</h4>
          <p>Đổi logo hiển thị trên toàn bộ giao diện website. Logo thẻ QR đã cấu hình riêng theo niên khóa sẽ không bị thay đổi.</p>
          <label htmlFor="website-logo-file" className="qr-file-picker">
            <span className="qr-file-button">Chọn logo mới</span>
            <span className="qr-file-name">{tenTepMoi || (logoMoi ? tenTepMoi : tenTepLogo)}</span>
            <input id="website-logo-file" type="file" accept="image/*" onChange={chonLogo} />
          </label>
          {logoUrl !== "/logo.png" && !logoMoi && (
            <button type="button" className="qr-file-remove" style={{ marginTop: "8px" }} disabled={dangLuu} onClick={khoiPhucLogoMacDinh}>
              Dùng logo mặc định
            </button>
          )}
        </div>
      </div>
      <div className="qr-settings-note">
        <i className="fa-solid fa-circle-info" aria-hidden="true"></i>
        <span>Chọn tệp logo, kiểm tra hình xem trước, rồi bấm “Lưu logo website” để áp dụng cho mọi người.</span>
      </div>
      </div>

      <div className="content-card">
        <div className="qr-settings-heading">
          <div>
            <h3 className="section-title" style={{ marginBottom: "5px" }}>
              <i className="fa-solid fa-sliders" style={{ color: "var(--primary-color)" }}></i>
              Thông Tin & Giao Diện
            </h3>
            <p className="text-secondary" style={{ fontSize: "13px" }}>
              Thay đổi nội dung chung, màu chủ đạo và thông tin liên hệ của website.
            </p>
          </div>
          <div className="website-config-actions">
            <button type="button" className="qr-file-remove" disabled={dangLuu} onClick={khoiPhucCauHinhMacDinh}>
              Khôi phục mặc định
            </button>
            <button type="button" className="btn-submit qr-save-button" disabled={dangLuu} onClick={luuThongTinWebsite}>
              <i className="fa-solid fa-floppy-disk" style={{ marginRight: "6px" }}></i>
              {dangLuu ? "Đang lưu..." : "Lưu cấu hình"}
            </button>
          </div>
        </div>

        {loiTaiCauHinh && <div className="text-error" role="alert" style={{ marginBottom: "14px" }}>Không tải được cấu hình website: {loiTaiCauHinh}</div>}

        <div className="website-settings-grid">
          <div>
            <label className="form-label" htmlFor="website-group-name">Tên xứ đoàn</label>
            <input
              id="website-group-name"
              type="text"
              className="form-input"
              value={form.ten_xu_doan}
              maxLength={100}
              onChange={(e) => setForm((prev) => ({ ...prev, ten_xu_doan: e.target.value }))}
            />
          </div>
          <div>
            <label className="form-label" htmlFor="website-parish-name">Tên giáo xứ</label>
            <input
              id="website-parish-name"
              type="text"
              className="form-input"
              value={form.ten_giao_xu}
              maxLength={100}
              onChange={(e) => setForm((prev) => ({ ...prev, ten_giao_xu: e.target.value }))}
            />
          </div>
          <div className="website-settings-wide">
            <label className="form-label" htmlFor="website-login-message">Giới thiệu ở trang đăng nhập</label>
            <input
              id="website-login-message"
              type="text"
              className="form-input"
              value={form.mo_ta_trang_nhap}
              maxLength={140}
              onChange={(e) => setForm((prev) => ({ ...prev, mo_ta_trang_nhap: e.target.value }))}
            />
          </div>
          <div>
            <label className="form-label" htmlFor="website-primary-color">Màu chủ đạo</label>
            <div className="website-color-picker">
              <input
                id="website-primary-color"
                type="color"
                value={form.mau_chu_dao}
                onChange={(e) => setForm((prev) => ({ ...prev, mau_chu_dao: e.target.value }))}
              />
              <span>{form.mau_chu_dao.toUpperCase()}</span>
              <span className="website-color-swatch" style={{ backgroundColor: form.mau_chu_dao }} />
            </div>
          </div>
          <div>
            <label className="form-label" htmlFor="website-contact-phone">Số điện thoại liên hệ</label>
            <input
              id="website-contact-phone"
              type="tel"
              className="form-input"
              value={form.dien_thoai}
              maxLength={30}
              onChange={(e) => setForm((prev) => ({ ...prev, dien_thoai: e.target.value }))}
            />
          </div>
          <div className="website-settings-wide">
            <label className="form-label" htmlFor="website-contact-email">Email liên hệ</label>
            <input
              id="website-contact-email"
              type="email"
              className="form-input"
              value={form.email}
              maxLength={120}
              onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
            />
          </div>
        </div>
        <div className="qr-settings-note">
          <i className="fa-solid fa-circle-info" aria-hidden="true"></i>
          <span>Thông tin này áp dụng cho trang đăng nhập và giao diện chung sau khi lưu.</span>
        </div>
      </div>
    </>
  );
}

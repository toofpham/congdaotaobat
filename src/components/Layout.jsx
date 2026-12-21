import React, { useState, useEffect } from "react";
import { Outlet, Link, useNavigate, useLocation } from "react-router-dom";
import { getMemberAvatarText } from "./MemberProfileBanner";
import { useWebsiteBranding } from "../context/WebsiteBrandingContext";

function congNgayUTC(ngay, soNgay) {
  return new Date(ngay.getTime() + soNgay * 24 * 60 * 60 * 1000);
}

function layChuaNhatPhucSinh(nam) {
  const a = nam % 19;
  const b = Math.floor(nam / 100);
  const c = nam % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const thang = Math.floor((h + l - 7 * m + 114) / 31);
  const ngay = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(nam, thang - 1, ngay));
}

function layMuaPhungVu() {
  const ngayHienTaiISO = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" });
  const [nam, thang, ngay] = ngayHienTaiISO.split("-").map(Number);
  const hienTai = new Date(Date.UTC(nam, thang - 1, ngay));
  const phucSinh = layChuaNhatPhucSinh(nam);
  const thuTuNgay = (date) => Math.floor(date.getTime() / (24 * 60 * 60 * 1000));
  const ngayPhucSinh = thuTuNgay(phucSinh);
  const ngayHienTai = thuTuNgay(hienTai);

  const thuTuAdvent = new Date(Date.UTC(nam, 10, 27));
  while (thuTuAdvent.getUTCDay() !== 0) thuTuAdvent.setUTCDate(thuTuAdvent.getUTCDate() + 1);
  const ketThucAdvent = new Date(Date.UTC(nam, 11, 24));
  if (ngayHienTai >= thuTuNgay(thuTuAdvent) && ngayHienTai <= thuTuNgay(ketThucAdvent)) {
    return { id: "advent" };
  }

  const thuTuRuaToi = new Date(Date.UTC(nam, 0, 6));
  const buocDenChuaNhat = thuTuRuaToi.getUTCDay() === 0 ? 1 : 7 - thuTuRuaToi.getUTCDay();
  thuTuRuaToi.setUTCDate(thuTuRuaToi.getUTCDate() + buocDenChuaNhat);
  if ((thang === 12 && ngay >= 25) || (thang === 1 && ngay <= thuTuRuaToi.getUTCDate())) {
    return { id: "christmas" };
  }

  const thuTuTro = thuTuNgay(congNgayUTC(phucSinh, -46));
  const thuTuTamNhat = thuTuNgay(congNgayUTC(phucSinh, -3));
  if (ngayHienTai >= thuTuTro && ngayHienTai <= thuTuTamNhat) {
    return { id: "lent" };
  }
  if (ngayHienTai >= ngayPhucSinh && ngayHienTai <= thuTuNgay(congNgayUTC(phucSinh, 49))) {
    return { id: "easter" };
  }
  return { id: "ordinary" };
}

export default function Layout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { logoUrl, websiteConfig } = useWebsiteBranding();
  const muaPhungVu = layMuaPhungVu();
  const session = (() => {
    try {
      const savedSession = JSON.parse(localStorage.getItem("cdt_session") || "null");
      return savedSession
        ? {
            ...savedSession,
            role: String(savedSession.role || savedSession.vai_tro || "").trim().toUpperCase()
          }
        : null;
    } catch {
      return null;
    }
  })();
  const hasSidebar = Boolean(
    session && session.role !== "TN" && session.vai_tro !== "TN"
  );
  const headerAvatarText =
    getMemberAvatarText(session?.ten_thanh, session?.ho_ten) ||
    (session?.role === "ADMIN" ? "AD" : "TN");
  const [installPrompt, setInstallPrompt] = useState(null);
  const [showInstallGuide, setShowInstallGuide] = useState(false);
  const [isHeaderScrolled, setIsHeaderScrolled] = useState(false);

  useEffect(() => {
    const handleBeforeInstallPrompt = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    const handleAppInstalled = () => {
      setInstallPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.remove("dark-mode");
    localStorage.removeItem("cdt_theme");
  }, []);

  useEffect(() => {
    const handleScroll = () => setIsHeaderScrolled(window.scrollY > 8);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("cdt_session");
    navigate("/", { replace: true });
  };

  const handleInstallApp = async () => {
    if (installPrompt) {
      await installPrompt.prompt();
      await installPrompt.userChoice;
      setInstallPrompt(null);
      return;
    }
    setShowInstallGuide(true);
  };

  return (
    <div className={`liturgical-theme-${muaPhungVu.id}`}>
      {hasSidebar && (
        <aside className="sidebar">
          <div className="sidebar-brand" title={websiteConfig.ten_xu_doan}>
            <img src={logoUrl} alt="Logo Xứ Đoàn" />
            <div>
              <div className="sidebar-brand-title">{websiteConfig.ten_xu_doan}</div>
              <div className="sidebar-brand-sub">{websiteConfig.ten_giao_xu}</div>
            </div>
          </div>

          <nav className="sidebar-nav" aria-label="Điều hướng chính">
            {session.role === "ADMIN" && (
              <>
                <div className="nav-group-label">QUẢN TRỊ DỮ LIỆU</div>
                <Link to="/admin" title="Quản lý Excel & DS" className={`nav-item ${location.pathname === "/admin" ? "active" : ""}`}>
                  <i className="fa-solid fa-file-excel nav-icon" aria-hidden="true"></i>
                  <span>Quản lý Excel & DS</span>
                </Link>
                <Link to="/admin/diem-danh" title="Quét QR Điểm danh" className={`nav-item ${location.pathname === "/admin/diem-danh" ? "active" : ""}`}>
                  <i className="fa-solid fa-qrcode nav-icon" aria-hidden="true"></i>
                  <span>Quét QR Điểm danh</span>
                </Link>
                <Link to="/admin/in-qr" title="Tạo & In thẻ QR" className={`nav-item ${location.pathname === "/admin/in-qr" ? "active" : ""}`}>
                  <i className="fa-solid fa-id-card nav-icon" aria-hidden="true"></i>
                  <span>Tạo & In thẻ QR</span>
                </Link>
                <Link to="/admin/may-chieu" title="Lịch máy chiếu" className={`nav-item ${location.pathname === "/admin/may-chieu" ? "active" : ""}`}>
                  <i className="fa-solid fa-video nav-icon" aria-hidden="true"></i>
                  <span>Lịch máy chiếu</span>
                </Link>
                <div className="nav-group-label">CẤU HÌNH HỆ THỐNG</div>
                <Link to="/admin/cau-hinh-web" title="Cấu hình website" className={`nav-item ${location.pathname === "/admin/cau-hinh-web" ? "active" : ""}`}>
                  <i className="fa-solid fa-paintbrush nav-icon" aria-hidden="true"></i>
                  <span>Cấu hình website</span>
                </Link>
                <Link to="/admin/lich-nam" title="Lịch năm học" className={`nav-item ${location.pathname === "/admin/lich-nam" ? "active" : ""}`}>
                  <i className="fa-solid fa-calendar-days nav-icon" aria-hidden="true"></i>
                  <span>Lịch năm học</span>
                </Link>
              </>
            )}

            {session.role === "GLV" && (
              <>
                <div className="nav-group-label">CÁ NHÂN GLV</div>
                <Link to="/giao-ly-vien" title="Hồ sơ & Chuyên cần" className={`nav-item ${location.pathname === "/giao-ly-vien" ? "active" : ""}`}>
                  <i className="fa-solid fa-user-check nav-icon" aria-hidden="true"></i>
                  <span>Hồ sơ & Chuyên cần</span>
                </Link>
                <div className="nav-group-label">QUẢN LÝ LỚP</div>
                <Link to="/giao-ly-vien/lop" title="Lớp phụ trách" className={`nav-item ${location.pathname === "/giao-ly-vien/lop" ? "active" : ""}`}>
                  <i className="fa-solid fa-chalkboard-user nav-icon" aria-hidden="true"></i>
                  <span>Lớp phụ trách</span>
                </Link>
                <Link to="/giao-ly-vien/diem-danh" title="Quét QR Điểm danh" className={`nav-item ${location.pathname === "/giao-ly-vien/diem-danh" ? "active" : ""}`}>
                  <i className="fa-solid fa-qrcode nav-icon" aria-hidden="true"></i>
                  <span>Quét QR Điểm danh</span>
                </Link>
                <Link to="/giao-ly-vien/may-chieu" title="Lịch máy chiếu" className={`nav-item ${location.pathname === "/giao-ly-vien/may-chieu" ? "active" : ""}`}>
                  <i className="fa-solid fa-video nav-icon" aria-hidden="true"></i>
                  <span>Lịch máy chiếu</span>
                </Link>
              </>
            )}
          </nav>
        </aside>
      )}

      {/* KHUNG PHẢI */}
      <div className="main-content" style={{ marginLeft: hasSidebar ? undefined : 0 }}>
        {!session && (
          <button
            type="button"
            onClick={handleInstallApp}
            className="floating-install-btn"
          >
            <i className="fa-solid fa-download"></i>
            <span>Cài đặt ứng dụng</span>
          </button>
        )}

        {session && (
          <header className={`header ${isHeaderScrolled ? "header-scrolled" : ""}`}>
            {session.role === "TN" && (
              <div className="desktop-header-brand">
                <img src={logoUrl} alt="Logo Xứ Đoàn" />
                <div>
                  <div className="desktop-brand-title">{websiteConfig.ten_xu_doan}</div>
                  <div className="desktop-brand-sub">{websiteConfig.ten_giao_xu}</div>
                </div>
              </div>
            )}

            {/* TRÊN ĐIỆN THOẠI: HIỆN LOGO + TÊN XỨ ĐOÀN */}
            <div className="mobile-header-brand">
              <img src={logoUrl} alt="Logo Xứ Đoàn" />
              <div>
                <div className="mobile-brand-title">{websiteConfig.ten_xu_doan}</div>
                <div className="mobile-brand-sub">{websiteConfig.ten_giao_xu}</div>
              </div>
            </div>

            <div className="header-actions">
              <button
                type="button"
                onClick={handleInstallApp}
                className="btn-icon-header btn-header-text btn-install-app"
                title="Cài đặt ứng dụng"
              >
                <i className="fa-solid fa-download" aria-hidden="true"></i>
                <span className="header-action-label desktop">Tải ứng dụng</span>
                <span className="header-action-label mobile">Tải</span>
              </button>

              <div className="user-pill">
                <div className="user-avatar-circle" role="img" aria-label="Ảnh đại diện">
                  {headerAvatarText}
                </div>
                <span className="user-pill-name">
                  {session.role === "ADMIN"
                    ? "ADMIN"
                    : `${session.ten_thanh || ""} ${session.ho_ten || session.ma}`.trim()}
                </span>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                className="btn-icon-header btn-header-text btn-logout-icon"
                title="Thoát"
              >
                <i className="fa-solid fa-right-from-bracket" aria-hidden="true"></i>
                <span className="header-action-label desktop">Thoát</span>
                <span className="header-action-label mobile">Thoát</span>
              </button>
            </div>
          </header>
        )}

        <main className="page-container">
          <div className="page-container-content">
            <Outlet />
          </div>
        </main>
        {(websiteConfig.dien_thoai || websiteConfig.email) && (
          <footer className="website-contact-footer no-print">
            <span>Liên hệ:</span>
            {websiteConfig.dien_thoai && <a href={`tel:${websiteConfig.dien_thoai}`}>{websiteConfig.dien_thoai}</a>}
            {websiteConfig.email && <a href={`mailto:${websiteConfig.email}`}>{websiteConfig.email}</a>}
          </footer>
        )}

      </div>

      {/* THANH MENU ĐÁY TRÊN ĐIỆN THOẠI CHO ADMIN */}
      {session && session.role === "ADMIN" && (
        <nav className="mobile-bottom-nav no-print">
          <Link
            to="/admin"
            className={`mobile-nav-item ${location.pathname === "/admin" ? "active" : ""}`}
            title="Excel & DS"
          >
            <i className="fa-solid fa-file-excel"></i>
            <span>Excel & DS</span>
          </Link>
          <Link
            to="/admin/diem-danh"
            className={`mobile-nav-item ${location.pathname === "/admin/diem-danh" ? "active" : ""}`}
            title="Quét QR"
          >
            <i className="fa-solid fa-qrcode"></i>
            <span>Quét QR</span>
          </Link>
          <Link
            to="/admin/in-qr"
            className={`mobile-nav-item ${location.pathname === "/admin/in-qr" ? "active" : ""}`}
            title="In Thẻ QR"
          >
            <i className="fa-solid fa-id-card"></i>
            <span>In Thẻ QR</span>
          </Link>
          <Link
            to="/admin/cau-hinh-web"
            className={`mobile-nav-item ${location.pathname === "/admin/cau-hinh-web" ? "active" : ""}`}
            title="Logo web"
          >
            <i className="fa-solid fa-paintbrush"></i>
            <span>Logo web</span>
          </Link>
          <Link
            to="/admin/lich-nam"
            className={`mobile-nav-item ${location.pathname === "/admin/lich-nam" ? "active" : ""}`}
            title="Lịch Năm"
          >
            <i className="fa-solid fa-calendar-days"></i>
            <span>Lịch Năm</span>
          </Link>
          <Link
            to="/admin/may-chieu"
            className={`mobile-nav-item ${location.pathname === "/admin/may-chieu" ? "active" : ""}`}
            title="Máy Chiếu"
          >
            <i className="fa-solid fa-video"></i>
            <span>Máy Chiếu</span>
          </Link>
        </nav>
      )}

      {/* THANH MENU ĐÁY TRÊN ĐIỆN THOẠI CHO GLV */}
      {session && session.role === "GLV" && (
        <nav className="mobile-bottom-nav no-print">
          <Link
            to="/giao-ly-vien"
            className={`mobile-nav-item ${location.pathname === "/giao-ly-vien" ? "active" : ""}`}
            title="Hồ Sơ"
          >
            <i className="fa-solid fa-user-check"></i>
            <span>Hồ Sơ</span>
          </Link>
          <Link
            to="/giao-ly-vien/lop"
            className={`mobile-nav-item ${location.pathname === "/giao-ly-vien/lop" ? "active" : ""}`}
            title="Lớp Học"
          >
            <i className="fa-solid fa-chalkboard-user"></i>
            <span>Lớp Học</span>
          </Link>
          <Link
            to="/giao-ly-vien/diem-danh"
            className={`mobile-nav-item ${location.pathname === "/giao-ly-vien/diem-danh" ? "active" : ""}`}
            title="Quét QR"
          >
            <i className="fa-solid fa-qrcode"></i>
            <span>Quét QR</span>
          </Link>
          <Link
            to="/giao-ly-vien/may-chieu"
            className={`mobile-nav-item ${location.pathname === "/giao-ly-vien/may-chieu" ? "active" : ""}`}
            title="Máy Chiếu"
          >
            <i className="fa-solid fa-video"></i>
            <span>Máy Chiếu</span>
          </Link>
        </nav>
      )}

      {showInstallGuide && (
        <div className="install-guide-backdrop" role="dialog" aria-modal="true">
          <div className="install-guide-card">
            <button
              type="button"
              className="install-guide-close"
              onClick={() => setShowInstallGuide(false)}
              aria-label="Đóng"
            >
              <i className="fa-solid fa-xmark"></i>
            </button>
            <div className="install-guide-icon">
              <i className="fa-solid fa-mobile-screen-button"></i>
            </div>
            <h3>Cài đặt ứng dụng</h3>
            <p>
              <b>iPhone/iPad:</b> nhấn nút Chia sẻ, rồi chọn <b>Thêm vào màn hình chính</b>.
            </p>
            <p>
              <b>Android/Chrome:</b> mở menu ⋮, rồi chọn <b>Cài đặt ứng dụng</b> hoặc <b>Thêm vào màn hình chính</b>.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
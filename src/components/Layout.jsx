import React, { useState, useEffect } from "react";
import { Outlet, Link, useNavigate, useLocation } from "react-router-dom";
import { getMemberAvatarText } from "./MemberProfileBanner";

export default function Layout() {
  const navigate = useNavigate();
  const location = useLocation();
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
  const headerTitleByPath = {
    "/admin": "Quản lý Excel & DS",
    "/admin/diem-danh": "Quét QR điểm danh",
    "/admin/in-qr": "Tạo & In thẻ QR",
    "/admin/lich-nam": "Lịch năm học",
    "/giao-ly-vien": "Hồ sơ & Chuyên cần",
    "/giao-ly-vien/lop": "Lớp phụ trách",
    "/giao-ly-vien/diem-danh": "Quét QR điểm danh"
  };
  const headerTitle = headerTitleByPath[location.pathname] || "Tổng quan";
  const headerAvatarText =
    getMemberAvatarText(session?.ten_thanh, session?.ho_ten) ||
    (session?.role === "ADMIN" ? "AD" : "TN");
  const [installPrompt, setInstallPrompt] = useState(null);
  const [showInstallGuide, setShowInstallGuide] = useState(false);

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
    <div>
      {hasSidebar && (
        <aside className="sidebar">
          <div className="sidebar-brand" title="Xứ Đoàn Các Thánh Tử Đạo Việt Nam">
            <img src="/logo.png" alt="Logo Xứ Đoàn" />
            <div>
              <div className="sidebar-brand-title">XỨ ĐOÀN CÁC THÁNH TỬ ĐẠO VIỆT NAM</div>
              <div className="sidebar-brand-sub">GIÁO XỨ BÌNH AN THƯỢNG</div>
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
                <div className="nav-group-label">CẤU HÌNH HỆ THỐNG</div>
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
          <header className="header">
            {session.role === "TN" && <div className="desktop-header-brand">
              <img src="/logo.png" alt="Logo Xứ Đoàn" />
              <div>
                <div className="desktop-brand-title">XỨ ĐOÀN CÁC THÁNH TỬ ĐẠO VIỆT NAM</div>
                <div className="desktop-brand-sub">GIÁO XỨ BÌNH AN THƯỢNG</div>
              </div>
            </div>}

            {(session.role === "ADMIN" || session.role === "GLV") && (
              <div className="desktop-page-heading">
                <span>
                  {session.role === "ADMIN" ? "TRANG QUẢN TRỊ" : "TRANG CÁ NHÂN GIÁO LÝ VIÊN"}
                </span>
                <strong>{headerTitle}</strong>
              </div>
            )}

            {/* TRÊN ĐIỆN THOẠI: HIỆN LOGO + TÊN XỨ ĐOÀN */}
            <div className="mobile-header-brand">
              <img src="/logo.png" alt="Logo Xứ Đoàn" />
              <div>
                <div className="mobile-brand-title">XỨ ĐOÀN CÁC THÁNH TỬ ĐẠO VIỆT NAM</div>
                <div className="mobile-brand-sub">GIÁO XỨ BÌNH AN THƯỢNG</div>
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
          <Outlet />
        </main>

      </div>

      {/* THANH MENU ĐÁY TRÊN ĐIỆN THOẠI CHO ADMIN */}
      {session && session.role === "ADMIN" && (
        <nav className="mobile-bottom-nav no-print">
          <Link
            to="/admin"
            className={`mobile-nav-item ${location.pathname === "/admin" ? "active" : ""}`}
          >
            <i className="fa-solid fa-file-excel"></i>
            <span>Excel & DS</span>
          </Link>
          <Link
            to="/admin/diem-danh"
            className={`mobile-nav-item ${location.pathname === "/admin/diem-danh" ? "active" : ""}`}
          >
            <i className="fa-solid fa-qrcode"></i>
            <span>Quét QR</span>
          </Link>
          <Link
            to="/admin/in-qr"
            className={`mobile-nav-item ${location.pathname === "/admin/in-qr" ? "active" : ""}`}
          >
            <i className="fa-solid fa-id-card"></i>
            <span>In Thẻ QR</span>
          </Link>
          <Link
            to="/admin/lich-nam"
            className={`mobile-nav-item ${location.pathname === "/admin/lich-nam" ? "active" : ""}`}
          >
            <i className="fa-solid fa-calendar-days"></i>
            <span>Lịch Năm</span>
          </Link>
        </nav>
      )}

      {/* THANH MENU ĐÁY TRÊN ĐIỆN THOẠI CHO GLV */}
      {session && session.role === "GLV" && (
        <nav className="mobile-bottom-nav no-print">
          <Link
            to="/giao-ly-vien"
            className={`mobile-nav-item ${location.pathname === "/giao-ly-vien" ? "active" : ""}`}
          >
            <i className="fa-solid fa-user-check"></i>
            <span>Hồ Sơ</span>
          </Link>
          <Link
            to="/giao-ly-vien/lop"
            className={`mobile-nav-item ${location.pathname === "/giao-ly-vien/lop" ? "active" : ""}`}
          >
            <i className="fa-solid fa-chalkboard-user"></i>
            <span>Lớp Học</span>
          </Link>
          <Link
            to="/giao-ly-vien/diem-danh"
            className={`mobile-nav-item ${location.pathname === "/giao-ly-vien/diem-danh" ? "active" : ""}`}
          >
            <i className="fa-solid fa-qrcode"></i>
            <span>Quét QR</span>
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
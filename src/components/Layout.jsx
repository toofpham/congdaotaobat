import React, { useState, useEffect } from "react";
import { Outlet, Link, useNavigate, useLocation } from "react-router-dom";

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

  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem("cdt_theme") === "dark";
  });

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add("dark-mode");
      localStorage.setItem("cdt_theme", "dark");
    } else {
      document.documentElement.classList.remove("dark-mode");
      localStorage.setItem("cdt_theme", "light");
    }
  }, [darkMode]);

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
      {/* SIDEBAR TRÁI CỐ ĐỊNH TRÊN MÁY TÍNH */}
      {hasSidebar && (
        <aside className="sidebar">
          <div className="sidebar-brand">
            <img src="/logo.png" alt="Logo Xứ Đoàn" />
            <div>
              <div className="sidebar-brand-title">XỨ ĐOÀN CÁC THÁNH TỬ ĐẠO VIỆT NAM</div>
              <div className="sidebar-brand-sub">GIÁO XỨ BÌNH AN THƯỢNG</div>
            </div>
          </div>

          <nav className="sidebar-nav">
            {session.role === "ADMIN" && (
              <>
                <div className="nav-group-label">QUẢN TRỊ DỮ LIỆU</div>
                <Link
                  to="/admin"
                  className={`nav-item ${location.pathname === "/admin" ? "active" : ""}`}
                >
                  <i className="fa-solid fa-file-excel nav-icon"></i>
                  <span>Quản lý Excel & DS</span>
                </Link>
                <Link
                  to="/admin/diem-danh"
                  className={`nav-item ${location.pathname === "/admin/diem-danh" ? "active" : ""}`}
                >
                  <i className="fa-solid fa-qrcode nav-icon"></i>
                  <span>Quét QR Điểm danh</span>
                </Link>
                <Link
                  to="/admin/in-qr"
                  className={`nav-item ${location.pathname === "/admin/in-qr" ? "active" : ""}`}
                >
                  <i className="fa-solid fa-id-card nav-icon"></i>
                  <span>Tạo & In thẻ QR</span>
                </Link>

                <div className="nav-group-label">CẤU HÌNH HỆ THỐNG</div>
                <Link
                  to="/admin/lich-nam"
                  className={`nav-item ${location.pathname === "/admin/lich-nam" ? "active" : ""}`}
                >
                  <i className="fa-solid fa-calendar-days nav-icon"></i>
                  <span>Lịch năm học</span>
                </Link>
              </>
            )}

            {session.role === "GLV" && (
              <>
                <div className="nav-group-label">CÁ NHÂN GLV</div>
                <Link
                  to="/giao-ly-vien"
                  className={`nav-item ${location.pathname === "/giao-ly-vien" ? "active" : ""}`}
                >
                  <i className="fa-solid fa-user-check nav-icon"></i>
                  <span>Hồ sơ & Chuyên cần</span>
                </Link>

                <div className="nav-group-label">QUẢN LÝ LỚP</div>
                <Link
                  to="/giao-ly-vien/lop"
                  className={`nav-item ${location.pathname === "/giao-ly-vien/lop" ? "active" : ""}`}
                >
                  <i className="fa-solid fa-chalkboard-user nav-icon"></i>
                  <span>Lớp phụ trách</span>
                </Link>
                <Link
                  to="/giao-ly-vien/diem-danh"
                  className={`nav-item ${location.pathname === "/giao-ly-vien/diem-danh" ? "active" : ""}`}
                >
                  <i className="fa-solid fa-qrcode nav-icon"></i>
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
            {session.role === "TN" && (
              <div className="desktop-header-brand">
                <img src="/logo.png" alt="Logo Xứ Đoàn" />
                <div>
                  <div className="desktop-brand-title">XỨ ĐOÀN CÁC THÁNH TỬ ĐẠO VIỆT NAM</div>
                  <div className="desktop-brand-sub">GIÁO XỨ BÌNH AN THƯỢNG</div>
                </div>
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
                className="btn-icon-header btn-install-app"
                title="Cài đặt ứng dụng"
              >
                <i className="fa-solid fa-download"></i>
              </button>

              <button
                type="button"
                onClick={() => setDarkMode(!darkMode)}
                className="btn-icon-header btn-theme-toggle"
                title={darkMode ? "Chuyển sang giao diện Sáng" : "Chuyển sang giao diện Tối"}
              >
                <i className={darkMode ? "fa-solid fa-sun" : "fa-solid fa-moon"}></i>
              </button>

              <div className="user-pill">
                <div className="user-avatar-circle">
                  <i className="fa-solid fa-user-shield"></i>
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
                className="btn-icon-header btn-logout-icon"
                title="Thoát"
              >
                <i className="fa-solid fa-right-from-bracket"></i>
              </button>
            </div>
          </header>
        )}

        <main className="page-container">
          <Outlet />
        </main>

        <footer className="app-footer">
          <div className="footer-brand-block">
            <span className="footer-accent-bar"></span>
            <div>
              <div className="footer-org-name">XỨ ĐOÀN CÁC THÁNH TỬ ĐẠO VIỆT NAM</div>
              <div className="footer-parish-sub">
                <i className="fa-solid fa-church" style={{ marginRight: "6px" }}></i>
                GIÁO XỨ BÌNH AN THƯỢNG • NIÊN KHÓA 2026 - 2027
              </div>
            </div>
          </div>

          <div className="footer-dev-pill">
            <i className="fa-solid fa-code"></i>
            <span>by <b>youngtoof</b></span>
          </div>
        </footer>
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
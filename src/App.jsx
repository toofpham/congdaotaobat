import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Layout from "./components/Layout";
import TrangNhapMa from "./pages/TrangNhapMa";
import TrangThieuNhi from "./pages/TrangThieuNhi";
import GlvHoSoPage from "./pages/glv/GlvHoSoPage";
import GlvLopPhuTrachPage from "./pages/glv/GlvLopPhuTrachPage";
import AdminExcelPage from "./pages/admin/AdminExcelPage";
import AdminQuetQRPage from "./pages/admin/AdminQuetQRPage";
import AdminInQRPage from "./pages/admin/AdminInQRPage";
import AdminCauHinhWebPage from "./pages/admin/AdminCauHinhWebPage";
import AdminLichNamPage from "./pages/admin/AdminLichNamPage";
import AdminMayChieuPage from "./pages/admin/AdminMayChieuPage";
import GlvMayChieuPage from "./pages/glv/GlvMayChieuPage";

function laySession() {
  try {
    const session = JSON.parse(localStorage.getItem("cdt_session") || "null");
    return session
      ? { ...session, role: String(session.role || session.vai_tro || "").trim().toUpperCase() }
      : null;
  } catch {
    return null;
  }
}

function layTrangMacDinh(session) {
  if (!session) return null;
  if (session.role === "ADMIN") return "/admin";
  if (session.role === "TN") return "/thieu-nhi";
  if (session.role === "GLV") return "/giao-ly-vien";
  return null;
}

function PublicLoginRoute({ children }) {
  const session = laySession();
  const trangMacDinh = layTrangMacDinh(session);
  if (trangMacDinh) {
    return <Navigate to={trangMacDinh} replace />;
  }
  return children;
}

function ProtectedRoute({ children, allowRole }) {
  const session = laySession();
  if (!session) return <Navigate to="/" replace />;
  if (allowRole && session.role !== allowRole) {
    return <Navigate to={layTrangMacDinh(session) || "/"} replace />;
  }
  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route
            path="/"
            element={
              <PublicLoginRoute>
                <TrangNhapMa />
              </PublicLoginRoute>
            }
          />

          {/* TRANG THIẾU NHI */}
          <Route
            path="/thieu-nhi"
            element={
              <ProtectedRoute allowRole="TN">
                <TrangThieuNhi />
              </ProtectedRoute>
            }
          />

          {/* 3 TRANG GIÁO LÝ VIÊN ĐÃ TÁCH RIÊNG */}
          <Route
            path="/giao-ly-vien"
            element={
              <ProtectedRoute allowRole="GLV">
                <GlvHoSoPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/giao-ly-vien/lop"
            element={
              <ProtectedRoute allowRole="GLV">
                <GlvLopPhuTrachPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/giao-ly-vien/diem-danh"
            element={
              <ProtectedRoute allowRole="GLV">
                <AdminQuetQRPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/giao-ly-vien/may-chieu"
            element={
              <ProtectedRoute allowRole="GLV">
                <GlvMayChieuPage />
              </ProtectedRoute>
            }
          />

          {/* CÁC TRANG ADMIN */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowRole="ADMIN">
                <AdminExcelPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/diem-danh"
            element={
              <ProtectedRoute allowRole="ADMIN">
                <AdminQuetQRPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/in-qr"
            element={
              <ProtectedRoute allowRole="ADMIN">
                <AdminInQRPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/cau-hinh-web"
            element={
              <ProtectedRoute allowRole="ADMIN">
                <AdminCauHinhWebPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/lich-nam"
            element={
              <ProtectedRoute allowRole="ADMIN">
                <AdminLichNamPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/may-chieu"
            element={
              <ProtectedRoute allowRole="ADMIN">
                <AdminMayChieuPage />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
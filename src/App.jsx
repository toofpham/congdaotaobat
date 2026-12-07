import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Layout from "./components/Layout";
import TrangNhapMa from "./pages/TrangNhapMa";
import TrangThieuNhi from "./pages/TrangThieuNhi";
// import TrangGiaoLyVien from "./pages/TrangGiaoLyVien";
import AdminExcelPage from "./pages/admin/AdminExcelPage";
import AdminQuetQRPage from "./pages/admin/AdminQuetQRPage";
import AdminInQRPage from "./pages/admin/AdminInQRPage";
import AdminLichNamPage from "./pages/admin/AdminLichNamPage";

function ProtectedRoute({ children, allowRole }) {
  const session = JSON.parse(localStorage.getItem("cdt_session") || "null");
  if (!session) return <Navigate to="/" replace />;
  const role = session.role || session.vai_tro;
  if (allowRole && role !== allowRole) return <Navigate to="/" replace />;
  return children;
}

function PublicRoute({ children }) {
  const session = JSON.parse(localStorage.getItem("cdt_session") || "null");
  const role = session?.role || session?.vai_tro;
  if (role === "ADMIN") return <Navigate to="/admin" replace />;
  if (role === "TN") return <Navigate to="/thieu-nhi" replace />;
  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<PublicRoute><TrangNhapMa /></PublicRoute>} />

          <Route
            path="/thieu-nhi"
            element={<ProtectedRoute allowRole="TN"><TrangThieuNhi /></ProtectedRoute>}
          />
          {/* <Route
            path="/giao-ly-vien"
            element={<ProtectedRoute allowRole="GLV"><TrangGiaoLyVien /></ProtectedRoute>}
          /> */}
          <Route path="/giao-ly-vien" element={<Navigate to="/" replace />} />

          {/* 4 TRANG ADMIN TÁCH BIỆT HOÀN TOÀN */}
          <Route
            path="/admin"
            element={<ProtectedRoute allowRole="ADMIN"><AdminExcelPage /></ProtectedRoute>}
          />
          <Route
            path="/admin/diem-danh"
            element={<ProtectedRoute allowRole="ADMIN"><AdminQuetQRPage /></ProtectedRoute>}
          />
          <Route
            path="/admin/in-qr"
            element={<ProtectedRoute allowRole="ADMIN"><AdminInQRPage /></ProtectedRoute>}
          />
          <Route
            path="/admin/lich-nam"
            element={<ProtectedRoute allowRole="ADMIN"><AdminLichNamPage /></ProtectedRoute>}
          />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
import { db } from "./config";
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  arrayUnion,
  collection,
  query,
  where,
  getDocs
} from "firebase/firestore";

// 1. Kiểm tra xem mã nhập vào có cần lớp bảo mật thứ 2 (GLV hoặc Admin) không
export async function kiemTraLoaiMa(maCaNhan) {
  const ma = maCaNhan.trim().toUpperCase();
  if (!ma) return { canMatKhau: false };

  const pqSnap = await getDoc(doc(db, "phan_quyen", ma));
  if (pqSnap.exists()) {
    return { canMatKhau: true, vaiTro: pqSnap.data().vai_tro };
  }
  return { canMatKhau: false };
}

// 2. Xác thực đăng nhập cho cả 3 vai trò (TN, GLV, ADMIN)
export async function xacThucBangMa(maCaNhan, maBaoMatLop2) {
  const ma = maCaNhan.trim().toUpperCase();
  const ma2 = (maBaoMatLop2 || "").trim().toUpperCase();

  // Kiểm tra trong bảng phân quyền trước (GLV hoặc Admin)
  const pqSnap = await getDoc(doc(db, "phan_quyen", ma));

  if (pqSnap.exists()) {
    const pqData = pqSnap.data();

    // Trường hợp ADMIN (Tài khoản tối giản không cần họ tên)
    if (pqData.vai_tro === "ADMIN") {
      if (!ma2) throw new Error("Vui lòng nhập Mã bảo mật Quản trị!");
      if (String(pqData.ma_bao_mat).trim().toUpperCase() !== ma2) {
        throw new Error("Mã bảo mật Quản trị không chính xác!");
      }
      return {
        role: "ADMIN",
        ma,
        ten_thanh: pqData.ten_thanh || "",
        ho_ten: pqData.ho_ten || "Ban Điều Hành"
      };
    }

    // Trường hợp GIÁO LÝ VIÊN
    if (pqData.vai_tro === "GLV") {
      if (!ma2) throw new Error("Vui lòng nhập Mã xác nhận của lớp phụ trách!");
      if (String(pqData.ma_xac_nhan_lop).trim().toUpperCase() !== ma2) {
        throw new Error("Mã xác nhận lớp không chính xác!");
      }

      const tvSnap = await getDoc(doc(db, "thanh_vien", ma));
      const tvData = tvSnap.exists() ? tvSnap.data() : {};
      return {
        role: "GLV",
        ma,
        ...tvData,
        lop_phu_trach: pqData.lop_phu_trach,
        ma_xac_nhan_lop: ma2
      };
    }
  }

  // Trường hợp THIẾU NHI (Tra cứu công khai chỉ cần 1 mã 6 số)
  const tvSnap = await getDoc(doc(db, "thanh_vien", ma));
  if (!tvSnap.exists()) {
    throw new Error("Không tìm thấy mã định danh này trong hệ thống!");
  }
  return { role: "TN", ma, ...tvSnap.data() };
}

// 3. Lấy khung lịch Chúa Nhật năm học
export async function layKhungNamHoc(namHocId = "2026-2027") {
  const snap = await getDoc(doc(db, "nam_hoc", namHocId));
  return snap.exists() ? snap.data() : null;
}

// 4. Lấy hồ sơ mật của lớp (SĐT Cha/Mẹ, Địa chỉ) + Dữ liệu điểm/chuyên cần cho GLV
export async function layHoSoMatLop(maLop, maBaoMatLop) {
  const matSnap = await getDoc(doc(db, "ho_so_mat", `${maLop}_${maBaoMatLop}`));
  if (!matSnap.exists()) throw new Error("Không tải được hồ sơ mật của lớp học!");

  const q = query(
    collection(db, "thanh_vien"),
    where("ma_lop", "==", maLop),
    where("vai_tro", "==", "TN")
  );
  const tvSnap = await getDocs(q);
  const mapCongKhai = {};
  tvSnap.forEach((d) => {
    mapCongKhai[d.id] = d.data();
  });

  return {
    ...matSnap.data(),
    du_lieu_cong_khai: mapCongKhai
  };
}

// 5. Ghi nhận điểm danh khi quét QR (cho cả Thiếu nhi & GLV)
export async function diemDanhBangMa(maQuet, ngayDiemDanh, nguoiQuet) {
  const ma = maQuet.trim().toUpperCase();
  const tvRef = doc(db, "thanh_vien", ma);
  const tvSnap = await getDoc(tvRef);

  if (!tvSnap.exists()) {
    throw new Error(`Mã ${ma} không tồn tại trên hệ thống!`);
  }

  const thanhVien = tvSnap.data();

  await updateDoc(tvRef, {
    ngay_co_mat: arrayUnion(ngayDiemDanh)
  });

  await setDoc(doc(db, "lich_su_diem_danh", `${ngayDiemDanh}_${ma}`), {
    ngay: ngayDiemDanh,
    ma_so: ma,
    vai_tro: thanhVien.vai_tro || "TN",
    ho_ten: `${thanhVien.ten_thanh || ""} ${thanhVien.ho_ten}`.trim(),
    ma_lop: thanhVien.ma_lop || thanhVien.lop_phu_trach || "",
    nguoi_quet: nguoiQuet,
    thoi_gian: new Date().toISOString()
  });

  return thanhVien;
}
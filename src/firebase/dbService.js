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
import { chuanHoaDanhSachLop } from "../utils/danhSachLop";

function chuanHoaVaiTro(vaiTro) {
  return String(vaiTro || "").trim().toUpperCase();
}

async function layThanhVienTheoMa(ma) {
  const docSnap = await getDoc(doc(db, "thanh_vien", ma));
  if (docSnap.exists()) {
    return { id: docSnap.id, data: docSnap.data() };
  }

  const qSnap = await getDocs(query(collection(db, "thanh_vien"), where("ma_so", "==", ma)));
  if (qSnap.empty) return null;

  const memberDoc = qSnap.docs[0];
  return { id: memberDoc.id, data: memberDoc.data() };
}

function xacThucGLV(ma, ma2, duLieuPhanQuyen = {}, thongTinGLV = {}) {
  if (!ma2) throw new Error("Vui lòng nhập Mã xác nhận của lớp phụ trách!");

  const maXacNhan =
    String(duLieuPhanQuyen.ma_xac_nhan_lop || "").trim().toUpperCase() ||
    String(thongTinGLV.ma_xac_nhan_lop || "").trim().toUpperCase();
  if (!maXacNhan) {
    throw new Error("Tài khoản GLV chưa được cấu hình mã xác nhận lớp.");
  }
  if (maXacNhan !== ma2) {
    throw new Error("Mã xác nhận lớp không chính xác!");
  }

  const lopPhanQuyen = chuanHoaDanhSachLop(duLieuPhanQuyen.lop_phu_trach);
  const lopHoSo = chuanHoaDanhSachLop(thongTinGLV.lop_phu_trach);
  const lopPhuTrach =
    lopPhanQuyen.length > 0
      ? lopPhanQuyen
      : lopHoSo.length > 0
        ? lopHoSo
        : chuanHoaDanhSachLop(thongTinGLV.ten_lop);

  return {
    ...thongTinGLV,
    role: "GLV",
    vai_tro: "GLV",
    ma,
    ma_so: thongTinGLV.ma_so || ma,
    ten_thanh: thongTinGLV.ten_thanh || duLieuPhanQuyen.ten_thanh || "",
    ho_ten: thongTinGLV.ho_ten || duLieuPhanQuyen.ho_ten || "",
    ten_lop: thongTinGLV.ten_lop || lopPhuTrach[0] || "",
    lop_phu_trach: lopPhuTrach
  };
}

// 1. Kiểm tra xem mã nhập vào có cần lớp bảo mật thứ 2 (GLV hoặc Admin) không
export async function kiemTraLoaiMa(maCaNhan) {
  const ma = String(maCaNhan || "").trim().toUpperCase();
  if (!ma) return { canMatKhau: false };

  const pqSnap = await getDoc(doc(db, "phan_quyen", ma));
  const vaiTroPhanQuyen = chuanHoaVaiTro(pqSnap.exists() ? pqSnap.data().vai_tro : "");
  if (vaiTroPhanQuyen === "ADMIN" || vaiTroPhanQuyen === "GLV") {
    return { canMatKhau: true, vaiTro: vaiTroPhanQuyen };
  }

  const thanhVien = await layThanhVienTheoMa(ma);
  const vaiTroThanhVien = chuanHoaVaiTro(thanhVien?.data.vai_tro);
  return {
    canMatKhau: vaiTroThanhVien === "GLV",
    vaiTro: vaiTroThanhVien
  };
}

// 2. Xác thực đăng nhập cho cả 3 vai trò (TN, GLV, ADMIN)
export async function xacThucBangMa(maCaNhan, maBaoMatLop2) {
  const ma = String(maCaNhan || "").trim().toUpperCase();
  const ma2 = (maBaoMatLop2 || "").trim().toUpperCase();
  if (!ma) throw new Error("Vui lòng nhập mã định danh.");

  const pqSnap = await getDoc(doc(db, "phan_quyen", ma));
  const pqData = pqSnap.exists() ? pqSnap.data() : {};
  const vaiTroPhanQuyen = chuanHoaVaiTro(pqData.vai_tro);

  if (vaiTroPhanQuyen === "ADMIN") {
    if (!ma2) throw new Error("Vui lòng nhập Mã bảo mật Quản trị!");
    const maBaoMat = String(pqData.ma_bao_mat || "").trim().toUpperCase();
    if (!maBaoMat) throw new Error("Tài khoản Admin chưa được cấu hình mã bảo mật.");
    if (maBaoMat !== ma2) {
      throw new Error("Mã bảo mật Quản trị không chính xác!");
    }

    return {
      role: "ADMIN",
      ma,
      ten_thanh: pqData.ten_thanh || "",
      ho_ten: pqData.ho_ten || "Ban Điều Hành"
    };
  }

  if (vaiTroPhanQuyen === "GLV") {
    const thanhVien = await layThanhVienTheoMa(ma);
    return xacThucGLV(ma, ma2, pqData, thanhVien?.data || {});
  }

  const thanhVien = await layThanhVienTheoMa(ma);
  if (!thanhVien) {
    throw new Error("Không tìm thấy mã định danh này trong hệ thống!");
  }

  const tvData = thanhVien.data;
  const vaiTroThanhVien = chuanHoaVaiTro(tvData.vai_tro);
  if (vaiTroThanhVien === "GLV") {
    return xacThucGLV(ma, ma2, {}, tvData);
  }
  if (vaiTroThanhVien && vaiTroThanhVien !== "TN") {
    throw new Error(`Vai trò tài khoản không được hỗ trợ: ${vaiTroThanhVien}`);
  }

  return {
    ...tvData,
    role: "TN",
    vai_tro: "TN",
    ma,
    ma_so: tvData.ma_so || thanhVien.id
  };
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
export async function diemDanhBangMa(
  maQuet,
  ngayDiemDanh,
  nguoiQuet
) {
  const ma = maQuet.trim().toUpperCase();
  const tvRef = doc(db, "thanh_vien", ma);
  const tvSnap = await getDoc(tvRef);

  if (!tvSnap.exists()) {
    throw new Error(`Mã ${ma} không tồn tại trên hệ thống!`);
  }

  const thanhVien = tvSnap.data();
  const bayGioVN = new Date().toLocaleTimeString("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour12: false,
    hour: "2-digit",
    minute: "2-digit"
  });
  const [gio, phut] = bayGioVN.split(":").map(Number);
  const tongPhut = gio * 60 + phut;
  let loaiChuan = "";
  let thongBaoLoai = "";

  if (tongPhut >= 390 && tongPhut <= 410) {
    loaiChuan = "DI_LE";
    thongBaoLoai = "Đi lễ";
  } else if (tongPhut >= 555 && tongPhut <= 570) {
    loaiChuan = "HOC_GIAO_LY";
    thongBaoLoai = "Học giáo lý";
  } else {
    throw new Error(`Ngoài khung giờ điểm danh: Đi lễ 06:30–06:50; Học giáo lý 09:15–09:30 (giờ hiện tại ${bayGioVN}).`);
  }

  await updateDoc(
    tvRef,
    loaiChuan === "DI_LE"
      ? { ngay_di_le: arrayUnion(ngayDiemDanh) }
      : { ngay_co_mat: arrayUnion(ngayDiemDanh) }
  );

  await setDoc(doc(db, "lich_su_diem_danh", `${loaiChuan}_${ngayDiemDanh}_${ma}`), {
    ngay: ngayDiemDanh,
    ma_so: ma,
    loai: loaiChuan,
    vai_tro: thanhVien.vai_tro || "TN",
    ho_ten: `${thanhVien.ten_thanh || ""} ${thanhVien.ho_ten}`.trim(),
    ma_lop: thanhVien.ma_lop || thanhVien.lop_phu_trach || "",
    nguoi_quet: nguoiQuet,
    ghi_chu: `${bayGioVN} - ${thongBaoLoai}`,
    thoi_gian: new Date().toISOString()
  });

  return {
    ...thanhVien,
    loaiDiemDanh: loaiChuan,
    thongBaoLoai,
    gioQuet: bayGioVN
  };
}
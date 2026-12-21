import * as XLSX from "xlsx";
import {
  collection,
  doc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  writeBatch
} from "firebase/firestore";
import { db } from "./config";
import { chuanHoaDanhSachLop } from "../utils/danhSachLop";
import { tinhDiemTongKet } from "../utils/diemSo";

const chuanHoaKey = (str) =>
  String(str || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, " ");

const mauNhapExcel = {
  TN: {
    tenFile: "Mau_Nhap_Danh_Sach_Thieu_Nhi.xlsx",
    tenSheet: "DANH SÁCH",
    headers: [
      "MÃ SỐ",
      "TÊN THÁNH",
      "HỌ VÀ TÊN",
      "NGÀY SINH",
      "GIỚI TÍNH",
      "TÊN THÁNH CHA",
      "HỌ VÀ TÊN CHA",
      "SĐT CHA",
      "TÊN THÁNH MẸ",
      "HỌ VÀ TÊN MẸ",
      "SĐT MẸ",
      "ĐỊA CHỈ",
      "GHI CHÚ"
    ]
  },
  GLV: {
    tenFile: "Mau_Nhap_Danh_Sach_GLV.xlsx",
    tenSheet: "GIAO LY VIEN",
    headers: [
      "MÃ SỐ",
      "TÊN THÁNH",
      "HỌ VÀ TÊN",
      "NGÀY SINH",
      "GIỚI TÍNH",
      "LỚP PHỤ TRÁCH",
      "MÃ XÁC NHẬN",
      "SĐT"
    ]
  },
  DIEM: {
    tenFile: "Mau_Nhap_Bang_Diem.xlsx",
    tenSheet: "BẢNG ĐIỂM",
    headers: ["MÃ SỐ", "GK1", "CK1", "GK2", "CK2"]
  }
};

export function taiMauNhapExcel(loai) {
  const mau = mauNhapExcel[loai];
  if (!mau) throw new Error("Không tìm thấy mẫu Excel phù hợp.");

  const workbook = XLSX.utils.book_new();
  const worksheet = XLSX.utils.aoa_to_sheet([mau.headers]);
  worksheet["!cols"] = mau.headers.map((header) => ({
    wch: Math.max(header.length + 4, 16)
  }));
  XLSX.utils.book_append_sheet(workbook, worksheet, mau.tenSheet);
  XLSX.writeFile(workbook, mau.tenFile);
}

// Bù lại số 0 ở đầu nếu Excel tự động cắt mất (VD: 31001 -> 031001)
const chuanHoaMaSo6KyTu = (rawMa) => {
  const s = String(rawMa || "").trim().toUpperCase();
  if (!s || s === "#NAME?" || s === "UNDEFINED") return "";
  if (/^\d{1,5}$/.test(s)) {
    return s.padStart(6, "0");
  }
  return s;
};

// Phân tích linh hoạt: chỉ năm (2016) HOẶC đầy đủ ngày/tháng/năm (15/08/2016, Date Excel...)
const phanTichNgayVaNamSinh = (val) => {
  if (!val) return { namSinh: "", ngaySinh: "" };

  // 1. Đối tượng Date của Excel (cellDates: true)
  if (val instanceof Date && !isNaN(val)) {
    const d = String(val.getDate()).padStart(2, "0");
    const m = String(val.getMonth() + 1).padStart(2, "0");
    const y = String(val.getFullYear());
    return { namSinh: y, ngaySinh: `${d}/${m}/${y}` };
  }

  // 2. Số serial Excel hoặc số năm 4 chữ số
  if (typeof val === "number") {
    if (val > 30000) {
      const date = new Date(Math.round((val - 25569) * 86400 * 1000));
      const d = String(date.getUTCDate()).padStart(2, "0");
      const m = String(date.getUTCMonth() + 1).padStart(2, "0");
      const y = String(date.getUTCFullYear());
      return { namSinh: y, ngaySinh: `${d}/${m}/${y}` };
    }
    const y = String(val).slice(0, 4);
    return { namSinh: y, ngaySinh: "" };
  }

  const str = String(val).trim();

  // 3. Dạng DD/MM/YYYY hoặc DD-MM-YYYY
  const matchVN = str.match(/^(\d{1,2})[/-](\d{1,2})[/-]((19|20)\d{2})$/);
  if (matchVN) {
    const d = matchVN[1].padStart(2, "0");
    const m = matchVN[2].padStart(2, "0");
    const y = matchVN[3];
    return { namSinh: y, ngaySinh: `${d}/${m}/${y}` };
  }

  // 4. Dạng YYYY-MM-DD
  const matchISO = str.match(/^((19|20)\d{2})[/-](\d{1,2})[/-](\d{1,2})$/);
  if (matchISO) {
    const y = matchISO[1];
    const m = matchISO[3].padStart(2, "0");
    const d = matchISO[4].padStart(2, "0");
    return { namSinh: y, ngaySinh: `${d}/${m}/${y}` };
  }

  // 5. Chỉ có năm sinh (VD: "2016")
  const matchNam = str.match(/(19|20)\d{2}/);
  return { namSinh: matchNam ? matchNam[0] : "", ngaySinh: "" };
};

const taoMaSoTuDong = (namSinh, gioiTinh, tapMaDaTonTai) => {
  const haiSoNam = String(namSinh || "16").slice(-2).padStart(2, "0");
  const gt = String(gioiTinh || "").trim().toLowerCase();
  const maGioiTinh = gt.includes("nữ") || gt === "nu" || gt === "f" ? "2" : "1";

  let stt = 1;
  while (stt <= 999) {
    const maUngVien = `${haiSoNam}${maGioiTinh}${String(stt).padStart(3, "0")}`;
    if (!tapMaDaTonTai.has(maUngVien)) {
      tapMaDaTonTai.add(maUngVien);
      return maUngVien;
    }
    stt++;
  }
  throw new Error("Đã hết dải mã số cho nhóm năm sinh này!");
};

const docSheetThongMinh = (sheet) => {
  const rawRows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });
  let headerRowIndex = 0;
  let tenLopTuTieuDe = "";

  for (let i = 0; i < Math.min(10, rawRows.length); i++) {
    const rowUpper = rawRows[i].map((cell) => chuanHoaKey(cell));
    if (rowUpper.some((c) => c === "HỌ VÀ TÊN" || c === "HỌ TÊN" || c === "HO TEN")) {
      headerRowIndex = i;
      break;
    }
    const textDong = rawRows[i].find((c) => String(c || "").trim() !== "");
    if (textDong && !tenLopTuTieuDe) {
      tenLopTuTieuDe = String(textDong).trim();
    }
  }

  const headers = (rawRows[headerRowIndex] || []).map((h) => chuanHoaKey(h));
  const dataRows = [];

  for (let r = headerRowIndex + 1; r < rawRows.length; r++) {
    const rowArr = rawRows[r];
    if (!rowArr || rowArr.every((cell) => String(cell || "").trim() === "")) continue;
    const obj = {};
    headers.forEach((h, idx) => {
      if (h) obj[h] = rowArr[idx];
    });
    dataRows.push(obj);
  }

  return { dataRows, tenLopTuTieuDe };
};

// Giữ nguyên phân hệ A / B / C / D... (VD: THIẾU 1A, THIẾU 1B, ẤU 1A) nếu có
const layTenLopChuan = (sheetName, tenLopTuTieuDe, fileName) => {
  const nguon = `${tenLopTuTieuDe} ${fileName} ${sheetName}`.toUpperCase();
  const matchLop = nguon.match(
    /(KHAI TÂM|RƯỚC LỄ|THÊM SỨC|BAO ĐỒNG|VÀO ĐỜI|THIẾU|ẤU|NGHĨA|HIỆP)\s*\d*\s*[A-Z]?/
  );
  if (matchLop) {
    return matchLop[0].replace(/\s+/g, " ").trim();
  }
  if (!sheetName.toLowerCase().includes("danh sách")) return sheetName.trim().toUpperCase();
  return fileName.replace(/\.[^/.]+$/, "").trim().toUpperCase();
};

export async function importExcelThieuNhi(file) {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array", cellDates: true });

  const snapHienTai = await getDocs(collection(db, "thanh_vien"));
  const tapMaDaTonTai = new Set();
  const mapTenThanhNamSinh = new Map();
  let thuTuHienTai = 0;

  snapHienTai.forEach((d) => {
    const data = d.data();
    if (data.ma_so) tapMaDaTonTai.add(chuanHoaMaSo6KyTu(data.ma_so));
    if (typeof data.thu_tu_nhap === "number" && data.thu_tu_nhap > thuTuHienTai) {
      thuTuHienTai = data.thu_tu_nhap;
    }
    if (data.ho_ten) {
      const key = `${String(data.ten_thanh || "").trim().toLowerCase()}|${String(data.ho_ten).trim().toLowerCase()}|${data.nam_sinh || ""}`;
      mapTenThanhNamSinh.set(key, chuanHoaMaSo6KyTu(data.ma_so));
    }
  });

  let tongSoEm = 0;
  const tapLop = new Set();

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    const { dataRows, tenLopTuTieuDe } = docSheetThongMinh(sheet);
    if (dataRows.length === 0) continue;

    const tenLop = layTenLopChuan(sheetName, tenLopTuTieuDe, file.name);
    tapLop.add(tenLop);

    for (const row of dataRows) {
      const hoTen = String(row["HỌ VÀ TÊN"] || row["HỌ TÊN"] || "").trim();
      if (!hoTen) continue;

      thuTuHienTai++;
      const tenThanh = String(row["TÊN THÁNH"] || "").trim();
      const rawNgaySinh =
        row["NGÀY SINH"] || row["NGÀY THÁNG NĂM SINH"] || row["NĂM SINH"] || row["NAM SINH"];
      const { namSinh, ngaySinh } = phanTichNgayVaNamSinh(rawNgaySinh);
      const gioiTinh = String(row["GIỚI TÍNH"] || "").trim();

      let maSo = chuanHoaMaSo6KyTu(row["MÃ SỐ"] || row["MA SO"]);
      if (!maSo) {
        const keyCheck = `${tenThanh.toLowerCase()}|${hoTen.toLowerCase()}|${namSinh}`;
        if (mapTenThanhNamSinh.has(keyCheck)) {
          maSo = mapTenThanhNamSinh.get(keyCheck);
        } else {
          maSo = taoMaSoTuDong(namSinh, gioiTinh, tapMaDaTonTai);
          mapTenThanhNamSinh.set(keyCheck, maSo);
        }
      } else {
        tapMaDaTonTai.add(maSo);
      }

      const payload = {
        ma_so: maSo,
        thu_tu_nhap: thuTuHienTai,
        vai_tro: "TN",
        ten_thanh: tenThanh,
        ho_ten: hoTen,
        nam_sinh: namSinh,
        ngay_sinh: ngaySinh,
        gioi_tinh: gioiTinh,
        ten_lop: tenLop,
        ten_thanh_cha: String(row["TÊN THÁNH CHA"] || "").trim(),
        ho_ten_cha: String(row["HỌ VÀ TÊN CHA"] || row["HỌ TÊN CHA"] || "").trim(),
        sdt_cha: String(row["SĐT CHA"] || "").trim(),
        ten_thanh_me: String(row["TÊN THÁNH MẸ"] || "").trim(),
        ho_ten_me: String(row["HỌ VÀ TÊN MẸ"] || row["HỌ TÊN MẸ"] || "").trim(),
        sdt_me: String(row["SĐT MẸ"] || "").trim(),
        dia_chi: String(row["ĐỊA CHỈ"] || "").trim(),
        ghi_chu: String(row["GHI CHÚ"] || "").trim()
      };

      await setDoc(doc(db, "thanh_vien", maSo), payload, { merge: true });
      tongSoEm++;
    }
  }

  return { tongSoEm, soLop: tapLop.size };
}

export async function importExcelGiaoLyVien(file) {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array", cellDates: true });

  const snapHienTai = await getDocs(collection(db, "thanh_vien"));
  const tapMaDaTonTai = new Set();
  let thuTuHienTai = 0;
  snapHienTai.forEach((d) => {
    const data = d.data();
    if (data.ma_so) tapMaDaTonTai.add(chuanHoaMaSo6KyTu(data.ma_so));
    if (typeof data.thu_tu_nhap === "number" && data.thu_tu_nhap > thuTuHienTai) {
      thuTuHienTai = data.thu_tu_nhap;
    }
  });

  let count = 0;
  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    const { dataRows } = docSheetThongMinh(sheet);

    for (const row of dataRows) {
      const hoTen = String(row["HỌ VÀ TÊN"] || row["HỌ TÊN"] || "").trim();
      if (!hoTen) continue;

      thuTuHienTai++;
      const tenThanh = String(row["TÊN THÁNH"] || "").trim();
      const rawNgaySinh =
        row["NGÀY SINH"] || row["NGÀY THÁNG NĂM SINH"] || row["NĂM SINH"] || row["NAM SINH"];
      const { namSinh, ngaySinh } = phanTichNgayVaNamSinh(rawNgaySinh);
      const gioiTinh = String(row["GIỚI TÍNH"] || "").trim();

      let maSo = chuanHoaMaSo6KyTu(row["MÃ SỐ"] || row["MA SO"]);
      if (!maSo) {
        maSo = taoMaSoTuDong(namSinh, gioiTinh, tapMaDaTonTai);
      } else {
        tapMaDaTonTai.add(maSo);
      }

      const lopPhuTrachRaw = String(row["LỚP PHỤ TRÁCH"] || row["LỚP"] || "").trim().toUpperCase();
      const danhSachLop = chuanHoaDanhSachLop(lopPhuTrachRaw);

      const maXacNhan = String(row["MÃ XÁC NHẬN"] || row["MÃ LỚP"] || "GLV2026").trim().toUpperCase();

      await setDoc(
        doc(db, "thanh_vien", maSo),
        {
          ma_so: maSo,
          thu_tu_nhap: thuTuHienTai,
          vai_tro: "GLV",
          ten_thanh: tenThanh,
          ho_ten: hoTen,
          nam_sinh: namSinh,
          ngay_sinh: ngaySinh,
          gioi_tinh: gioiTinh,
          ten_lop: danhSachLop[0] || "",
          lop_phu_trach: danhSachLop,
          ma_xac_nhan_lop: maXacNhan,
          sdt: String(row["SĐT"] || row["SỐ ĐIỆN THOẠI"] || "").trim()
        },
        { merge: true }
      );
      count++;
    }
  }

  return count;
}

const docDiemAnToan = (val) => {
  if (val === "" || val === undefined || val === null) return null;
  if (typeof val === "number") return Number.isFinite(val) ? val : null;

  const str = String(val).trim().replace(",", ".");
  if (!str || str === "-" || str.toLowerCase() === "nan") return null;

  const num = Number(str);
  return Number.isFinite(num) ? num : null;
};

export async function importExcelDiem(file) {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });
  const diemTheoMa = new Map();

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    const { dataRows } = docSheetThongMinh(sheet);

    for (const row of dataRows) {
      const maSo = chuanHoaMaSo6KyTu(row["MÃ SỐ"] || row["MA SO"]);
      if (!maSo) continue;

      diemTheoMa.set(maSo, {
        giua_ky_1: docDiemAnToan(row["GK1"]),
        cuoi_ky_1: docDiemAnToan(row["CK1"]),
        giua_ky_2: docDiemAnToan(row["GK2"]),
        cuoi_ky_2: docDiemAnToan(row["CK2"])
      });
    }
  }

  if (diemTheoMa.size === 0) return 0;

  const thanhVienSnap = await getDocs(collection(db, "thanh_vien"));
  const capNhat = [];
  thanhVienSnap.forEach((docSnap) => {
    const maSo = chuanHoaMaSo6KyTu(docSnap.data().ma_so);
    const diemSo = diemTheoMa.get(maSo);
    if (diemSo) capNhat.push({ ref: docSnap.ref, diemSo });
  });

  for (let i = 0; i < capNhat.length; i += 450) {
    const batch = writeBatch(db);
    capNhat.slice(i, i + 450).forEach(({ ref, diemSo }) => {
      batch.update(ref, { diem_so: diemSo });
    });
    await batch.commit();
  }

  return capNhat.length;
}

export async function layDanhSachInQR() {
  const snap = await getDocs(collection(db, "thanh_vien"));
  const list = [];
  snap.forEach((d) => {
    const data = d.data();
    if (data.vai_tro === "TN" || data.vai_tro === "GLV") {
      list.push(data);
    }
  });

  // Sắp xếp đúng theo thứ tự dòng đã thêm trong file Excel
  return list.sort((a, b) => {
    const orderA = typeof a.thu_tu_nhap === "number" ? a.thu_tu_nhap : Number.MAX_SAFE_INTEGER;
    const orderB = typeof b.thu_tu_nhap === "number" ? b.thu_tu_nhap : Number.MAX_SAFE_INTEGER;
    if (orderA !== orderB) return orderA - orderB;
    return String(a.ma_so || "").localeCompare(String(b.ma_so || ""));
  });
}

export async function xoaTatCaThanhVien() {
  const snap = await getDocs(collection(db, "thanh_vien"));
  let daXoa = 0;

  for (const d of snap.docs) {
    const data = d.data();
    if (data.vai_tro === "TN" || data.vai_tro === "GLV") {
      await deleteDoc(doc(db, "thanh_vien", d.id));
      daXoa++;
    }
  }

  return daXoa;
}

// Ép cột MÃ SỐ thành Text (@) khi xuất file để Excel không cắt mất số 0 đầu
const dinhDangCotMaSoText = (ws) => {
  if (!ws || !ws["!ref"]) return;
  const range = XLSX.utils.decode_range(ws["!ref"]);
  for (let r = range.s.r + 1; r <= range.e.r; r++) {
    const cellRef = XLSX.utils.encode_cell({ r, c: 1 }); // Cột B (MÃ SỐ)
    if (ws[cellRef]) {
      ws[cellRef].t = "s";
      ws[cellRef].z = "@";
    }
  }
};

export async function exportExcelDanhSachVaDiem() {
  const ds = await layDanhSachInQR();
  const wb = XLSX.utils.book_new();

  const nhomLop = {};
  const dsGLV = [];

  ds.forEach((tv) => {
    if (tv.vai_tro === "GLV") {
      dsGLV.push(tv);
    } else {
      const lop = tv.ten_lop || "CHƯA PHÂN LỚP";
      if (!nhomLop[lop]) nhomLop[lop] = [];
      nhomLop[lop].push(tv);
    }
  });

  Object.keys(nhomLop).sort().forEach((tenLop) => {
    const rows = nhomLop[tenLop].map((em, idx) => {
      const tongKet = tinhDiemTongKet(em.diem_so);
      return {
        "STT": idx + 1,
        "MÃ SỐ": chuanHoaMaSo6KyTu(em.ma_so),
        "TÊN THÁNH": em.ten_thanh || "",
        "HỌ VÀ TÊN": em.ho_ten || "",
        "NGÀY SINH": em.ngay_sinh || em.nam_sinh || "",
        "GIỚI TÍNH": em.gioi_tinh || "",
        "SỐ BUỔI CÓ MẶT CHÚA NHẬT": em.ngay_co_mat?.length || 0,
        "GK1": em.diem_so?.giua_ky_1 ?? "",
        "CK1": em.diem_so?.cuoi_ky_1 ?? "",
        "TB HK1": tongKet.tbHK1,
        "GK2": em.diem_so?.giua_ky_2 ?? "",
        "CK2": em.diem_so?.cuoi_ky_2 ?? "",
        "TB HK2": tongKet.tbHK2,
        "TB CẢ NĂM": tongKet.tbCaNam,
        "SĐT CHA": em.sdt_cha || "",
        "SĐT MẸ": em.sdt_me || ""
      };
    });
    const ws = XLSX.utils.json_to_sheet(rows);
    dinhDangCotMaSoText(ws);
    XLSX.utils.book_append_sheet(wb, ws, tenLop.slice(0, 31));
  });

  if (dsGLV.length > 0) {
    const rowsGLV = dsGLV.map((g, idx) => ({
      "STT": idx + 1,
      "MÃ SỐ": chuanHoaMaSo6KyTu(g.ma_so),
      "TÊN THÁNH": g.ten_thanh || "",
      "HỌ VÀ TÊN": g.ho_ten || "",
      "NGÀY SINH": g.ngay_sinh || g.nam_sinh || "",
      "LỚP PHỤ TRÁCH": chuanHoaDanhSachLop(
        g.lop_phu_trach?.length ? g.lop_phu_trach : g.ten_lop
      ).join(", "),
      "SỐ BUỔI CÓ MẶT CHÚA NHẬT": g.ngay_co_mat?.length || 0
    }));
    const wsGLV = XLSX.utils.json_to_sheet(rowsGLV);
    dinhDangCotMaSoText(wsGLV);
    XLSX.utils.book_append_sheet(wb, wsGLV, "GIAO LY VIEN");
  }

  XLSX.writeFile(wb, "Danh_Sach_Va_Bang_Diem_Xu_Doan_2026_2027.xlsx");
}

export async function exportExcelLopPhuTrach(danhSachLop = [], tenGLV = "") {
  const ds = await layDanhSachInQR();
  const wb = XLSX.utils.book_new();
  const tapLopSet = new Set(danhSachLop.map((l) => String(l).trim().toUpperCase()));

  const nhomLop = {};
  ds.forEach((tv) => {
    if (tv.vai_tro === "TN") {
      const lop = String(tv.ten_lop || "").trim().toUpperCase();
      if (tapLopSet.has(lop)) {
        if (!nhomLop[lop]) nhomLop[lop] = [];
        nhomLop[lop].push(tv);
      }
    }
  });

  const cacLopCoData = Object.keys(nhomLop).sort();
  if (cacLopCoData.length === 0) {
    throw new Error("Không có dữ liệu thiếu nhi trong các lớp phụ trách để xuất!");
  }

  cacLopCoData.forEach((tenLop) => {
    const rows = nhomLop[tenLop].map((em, idx) => {
      const tongKet = tinhDiemTongKet(em.diem_so);
      return {
        "STT": idx + 1,
        "MÃ SỐ": chuanHoaMaSo6KyTu(em.ma_so),
        "TÊN THÁNH": em.ten_thanh || "",
        "HỌ VÀ TÊN": em.ho_ten || "",
        "NGÀY SINH": em.ngay_sinh || em.nam_sinh || "",
        "GIỚI TÍNH": em.gioi_tinh || "",
        "SỐ BUỔI CÓ MẶT CHÚA NHẬT": em.ngay_co_mat?.length || 0,
        "GK1": em.diem_so?.giua_ky_1 ?? "",
        "CK1": em.diem_so?.cuoi_ky_1 ?? "",
        "TB HK1": tongKet.tbHK1,
        "GK2": em.diem_so?.giua_ky_2 ?? "",
        "CK2": em.diem_so?.cuoi_ky_2 ?? "",
        "TB HK2": tongKet.tbHK2,
        "TB CẢ NĂM": tongKet.tbCaNam,
        "SĐT CHA": em.sdt_cha || "",
        "SĐT MẸ": em.sdt_me || ""
      };
    });
    const ws = XLSX.utils.json_to_sheet(rows);
    dinhDangCotMaSoText(ws);
    XLSX.utils.book_append_sheet(wb, ws, tenLop.slice(0, 31));
  });

  const slugLop = cacLopCoData.join("_").replace(/\s+/g, "_");
  XLSX.writeFile(wb, `Diem_Danh_Va_Diem_${slugLop || tenGLV || "Lop"}_2026_2027.xlsx`);
}
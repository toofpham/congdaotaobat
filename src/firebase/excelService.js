import * as XLSX from "xlsx";
import {
  collection,
  doc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where
} from "firebase/firestore";
import { db } from "./config";

const chuanHoaKey = (str) =>
  String(str || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, " ");

const trichXuatNamSinh = (val) => {
  if (!val) return "";
  if (val instanceof Date && !isNaN(val)) {
    return String(val.getFullYear());
  }
  if (typeof val === "number") {
    if (val > 30000) {
      const date = new Date(Math.round((val - 25569) * 86400 * 1000));
      return String(date.getFullYear());
    }
    return String(val).slice(0, 4);
  }
  const match = String(val).match(/(19|20)\d{2}/);
  return match ? match[0] : "";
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
    if (data.ma_so) tapMaDaTonTai.add(String(data.ma_so));
    if (typeof data.thu_tu_nhap === "number" && data.thu_tu_nhap > thuTuHienTai) {
      thuTuHienTai = data.thu_tu_nhap;
    }
    if (data.ho_ten) {
      const key = `${String(data.ten_thanh || "").trim().toLowerCase()}|${String(data.ho_ten).trim().toLowerCase()}|${data.nam_sinh || ""}`;
      mapTenThanhNamSinh.set(key, String(data.ma_so));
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
      const namSinh = trichXuatNamSinh(row["NĂM SINH"] || row["NGÀY SINH"]);
      const gioiTinh = String(row["GIỚI TÍNH"] || "").trim();

      let maSo = String(row["MÃ SỐ"] || row["MA SO"] || "").trim().toUpperCase();
      if (!maSo || maSo === "#NAME?" || maSo === "UNDEFINED") {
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
    if (data.ma_so) tapMaDaTonTai.add(String(data.ma_so));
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
      const namSinh = trichXuatNamSinh(row["NĂM SINH"] || row["NGÀY SINH"]);
      const gioiTinh = String(row["GIỚI TÍNH"] || "").trim();

      let maSo = String(row["MÃ SỐ"] || row["MA SO"] || "").trim().toUpperCase();
      if (!maSo || maSo === "#NAME?" || maSo === "UNDEFINED") {
        maSo = taoMaSoTuDong(namSinh, gioiTinh, tapMaDaTonTai);
      } else {
        tapMaDaTonTai.add(maSo);
      }

      const lopPhuTrachRaw = String(row["LỚP PHỤ TRÁCH"] || row["LỚP"] || "").trim().toUpperCase();
      const danhSachLop = lopPhuTrachRaw
        ? lopPhuTrachRaw.split(",").map((l) => l.trim()).filter(Boolean)
        : [];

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

export async function importExcelDiem(file) {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });

  let count = 0;
  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    const { dataRows } = docSheetThongMinh(sheet);

    for (const row of dataRows) {
      const maSo = String(row["MÃ SỐ"] || row["MA SO"] || "").trim().toUpperCase();
      if (!maSo || maSo === "#NAME?" || maSo === "UNDEFINED") continue;

      const q = query(collection(db, "thanh_vien"), where("ma_so", "==", maSo));
      const snap = await getDocs(q);
      if (snap.empty) continue;

      const diemSo = {
        giua_ky_1: row["GK1"] !== "" && row["GK1"] !== undefined ? Number(row["GK1"]) : null,
        cuoi_ky_1: row["CK1"] !== "" && row["CK1"] !== undefined ? Number(row["CK1"]) : null,
        giua_ky_2: row["GK2"] !== "" && row["GK2"] !== undefined ? Number(row["GK2"]) : null,
        cuoi_ky_2: row["CK2"] !== "" && row["CK2"] !== undefined ? Number(row["CK2"]) : null
      };

      for (const docSnap of snap.docs) {
        await updateDoc(doc(db, "thanh_vien", docSnap.id), { diem_so: diemSo });
        count++;
      }
    }
  }

  return count;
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
    const rows = nhomLop[tenLop].map((em, idx) => ({
      "STT": idx + 1,
      "MÃ SỐ": em.ma_so || "",
      "TÊN THÁNH": em.ten_thanh || "",
      "HỌ VÀ TÊN": em.ho_ten || "",
      "NĂM SINH": em.nam_sinh || "",
      "GIỚI TÍNH": em.gioi_tinh || "",
      "SỐ BUỔI CÓ MẶT": em.ngay_co_mat?.length || 0,
      "GK1": em.diem_so?.giua_ky_1 ?? "",
      "CK1": em.diem_so?.cuoi_ky_1 ?? "",
      "GK2": em.diem_so?.giua_ky_2 ?? "",
      "CK2": em.diem_so?.cuoi_ky_2 ?? "",
      "SĐT CHA": em.sdt_cha || "",
      "SĐT MẸ": em.sdt_me || ""
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, tenLop.slice(0, 31));
  });

  if (dsGLV.length > 0) {
    const rowsGLV = dsGLV.map((g, idx) => ({
      "STT": idx + 1,
      "MÃ SỐ": g.ma_so || "",
      "TÊN THÁNH": g.ten_thanh || "",
      "HỌ VÀ TÊN": g.ho_ten || "",
      "LỚP PHỤ TRÁCH": (g.lop_phu_trach || [g.ten_lop]).filter(Boolean).join(", "),
      "SỐ BUỔI CÓ MẶT": g.ngay_co_mat?.length || 0
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rowsGLV), "GIAO LY VIEN");
  }

  XLSX.writeFile(wb, "Danh_Sach_Va_Bang_Diem_Xu_Doan_2026_2027.xlsx");
}
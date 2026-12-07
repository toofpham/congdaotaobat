function diemHoacKhong(diem) {
  const giaTri = typeof diem === "number" ? diem : Number(String(diem ?? "").trim().replace(",", "."));
  return Number.isFinite(giaTri) ? giaTri : 0;
}

function lamTronMotChuSo(diem) {
  return Math.round((diem + Number.EPSILON) * 10) / 10;
}

export function tinhDiemTongKet(diemSo = {}) {
  const duLieu = diemSo || {};
  const tbHK1 = lamTronMotChuSo(
    (diemHoacKhong(duLieu.giua_ky_1) + diemHoacKhong(duLieu.cuoi_ky_1) * 2) / 3
  );
  const tbHK2 = lamTronMotChuSo(
    (diemHoacKhong(duLieu.giua_ky_2) + diemHoacKhong(duLieu.cuoi_ky_2) * 2) / 3
  );

  return {
    tbHK1,
    tbHK2,
    tbCaNam: lamTronMotChuSo((tbHK1 + tbHK2) / 2)
  };
}


export function chuanHoaDanhSachLop(giaTri) {
  const danhSach = Array.isArray(giaTri)
    ? giaTri
    : typeof giaTri === "string"
      ? giaTri.split(/[,;\n]+/)
      : [];

  return [
    ...new Set(
      danhSach
        .map((lop) => (lop == null ? "" : String(lop).trim().toUpperCase()))
        .filter(Boolean)
    )
  ];
}

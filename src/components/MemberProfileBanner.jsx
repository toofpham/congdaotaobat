import React from "react";

export function getMemberAvatarText(tenThanh, hoTen) {
  const cacTuHoTen = String(hoTen || "").trim().split(/\s+/).filter(Boolean);
  const chuVietTat = cacTuHoTen
    .slice(-2)
    .map((tu) => Array.from(tu)[0])
    .join("")
    .toUpperCase();
  const chuCaiTenThanh = Array.from(String(tenThanh || "").trim())[0];

  return chuVietTat || (chuCaiTenThanh ? chuCaiTenThanh.toUpperCase() : "");
}

export default function MemberProfileBanner({ tenThanh, hoTen, vaiTro, tenNamHoc, chiTiet = [] }) {
  const avatarText = getMemberAvatarText(tenThanh, hoTen) || "TN";
  const tenHienThi = [tenThanh, hoTen].filter(Boolean).join(" ");

  return (
    <div className="profile-banner-card member-profile-banner">
      <div className="banner-square-badge member-banner-avatar" aria-hidden="true">
        {avatarText}
      </div>
      <div className="banner-title member-banner-title">
        {tenHienThi}
        <span className="status-chip">{vaiTro}</span>
      </div>
      <div className="banner-meta member-banner-meta">
        <span>Niên khóa: <b>{tenNamHoc}</b></span>
        {chiTiet.map((muc, index) => (
          <React.Fragment key={`${muc.nhan}-${index}`}>
            <span aria-hidden="true">•</span>
            <span>{muc.nhan}: <b>{muc.giaTri || "-"}</b></span>
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}

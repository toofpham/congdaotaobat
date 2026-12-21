import React, { useEffect, useState } from "react";
import Swal from "sweetalert2";
import { doc, setDoc } from "firebase/firestore";
import { QRCodeSVG } from "qrcode.react";
import { db } from "../../firebase/config";
import { layKhungNamHoc } from "../../firebase/dbService";
import { layDanhSachInQR } from "../../firebase/excelService";
import { useWebsiteBranding } from "../../context/WebsiteBrandingContext";
import { nenAnhDataUrl } from "../../utils/nenAnh";

const NAM_HOC_MAC_DINH = "2026-2027";
const TEN_XU_DOAN_MAC_DINH = "XỨ ĐOÀN CÁC THÁNH TỬ ĐẠO VIỆT NAM";

const apDungCauHinhThe = (
  data,
  setTenXuDoan,
  setLogoData,
  setAnhNenData,
  setTenLogoFile,
  setTenAnhNenFile
) => {
  const cauHinh = data?.thiet_ke_the_qr || {};
  setTenXuDoan(cauHinh.ten_xu_doan || TEN_XU_DOAN_MAC_DINH);
  setLogoData(cauHinh.logo_data || "");
  setAnhNenData(cauHinh.anh_nen_data || "");
  setTenLogoFile(cauHinh.logo_ten_tep || (cauHinh.logo_data ? "Logo đã lưu theo niên khóa" : "Đang dùng logo mặc định"));
  setTenAnhNenFile(cauHinh.anh_nen_ten_tep || (cauHinh.anh_nen_data ? "Ảnh nền đã lưu theo niên khóa" : "Chưa chọn ảnh nền"));
};

export default function AdminInQRPage() {
  const { logoUrl: logoWebsite } = useWebsiteBranding();
  const [dsThanhVien, setDsThanhVien] = useState([]);
  const [lopLoc, setLopLoc] = useState("ALL");
  const [tuKhoaTim, setTuKhoaTim] = useState("");
  const [namHocNhap, setNamHocNhap] = useState(NAM_HOC_MAC_DINH);
  const [namHoc, setNamHoc] = useState(NAM_HOC_MAC_DINH);
  const [tenXuDoan, setTenXuDoan] = useState(TEN_XU_DOAN_MAC_DINH);
  const [logoData, setLogoData] = useState("");
  const [anhNenData, setAnhNenData] = useState("");
  const [tenLogoFile, setTenLogoFile] = useState("Đang dùng logo mặc định");
  const [tenAnhNenFile, setTenAnhNenFile] = useState("Chưa chọn ảnh nền");
  const [dangTai, setDangTai] = useState(true);
  const [dangLuu, setDangLuu] = useState(false);

  useEffect(() => {
    let dangHoatDong = true;

    layDanhSachInQR()
      .then((data) => {
        if (dangHoatDong) setDsThanhVien(data);
      })
      .catch((err) => Swal.fire("Lỗi tải danh sách", err.message, "error"));

    const taiCauHinhBanDau = async () => {
      try {
        const data = await layKhungNamHoc(NAM_HOC_MAC_DINH);
        if (dangHoatDong) {
          apDungCauHinhThe(
            data,
            setTenXuDoan,
            setLogoData,
            setAnhNenData,
            setTenLogoFile,
            setTenAnhNenFile
          );
        }
      } catch (err) {
        if (dangHoatDong) Swal.fire("Lỗi tải cấu hình thẻ", err.message, "error");
      } finally {
        if (dangHoatDong) setDangTai(false);
      }
    };
    taiCauHinhBanDau();

    return () => {
      dangHoatDong = false;
    };
  }, []);

  const danhSachLop = [...new Set(dsThanhVien.map((d) => d.ten_lop).filter(Boolean))];
  const dsDaLoc = dsThanhVien.filter((tv) => {
    const khopLop = lopLoc === "ALL" || tv.ten_lop === lopLoc;
    const tk = tuKhoaTim.trim().toLowerCase();
    const khopTK =
      !tk ||
      String(tv.ma_so || "").toLowerCase().includes(tk) ||
      String(tv.ho_ten || "").toLowerCase().includes(tk) ||
      String(tv.ten_thanh || "").toLowerCase().includes(tk);
    return khopLop && khopTK;
  });

  const taiCauHinhNamHoc = async () => {
    const id = namHocNhap.trim();
    if (!id) {
      Swal.fire("Thiếu niên khóa", "Vui lòng nhập niên khóa cần tải.", "warning");
      return;
    }
    if (id === namHoc) return;

    setDangTai(true);
    try {
      const data = await layKhungNamHoc(id);
      setNamHoc(id);
      apDungCauHinhThe(
        data,
        setTenXuDoan,
        setLogoData,
        setAnhNenData,
        setTenLogoFile,
        setTenAnhNenFile
      );
    } catch (err) {
      Swal.fire("Lỗi tải cấu hình thẻ", err.message, "error");
    } finally {
      setDangTai(false);
    }
  };

  const xuLyTaiAnh = async (e, setAnh, setTenTep) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setAnh(await nenAnhDataUrl(file));
      setTenTep(file.name);
    } catch (err) {
      Swal.fire("Không thể dùng hình ảnh", err.message, "error");
    } finally {
      e.target.value = "";
    }
  };

  const luuCauHinhThe = async () => {
    if (!tenXuDoan.trim()) {
      Swal.fire("Thiếu tên xứ đoàn", "Vui lòng nhập tên sẽ in trên thẻ.", "warning");
      return;
    }

    setDangLuu(true);
    try {
      await setDoc(
        doc(db, "nam_hoc", namHoc),
        {
          thiet_ke_the_qr: {
            ten_xu_doan: tenXuDoan.trim(),
            logo_data: logoData,
            logo_ten_tep: logoData ? tenLogoFile : "",
            anh_nen_data: anhNenData,
            anh_nen_ten_tep: anhNenData ? tenAnhNenFile : ""
          }
        },
        { merge: true }
      );
      Swal.fire("Đã lưu!", `Đã lưu mẫu thẻ cho niên khóa ${namHoc}.`, "success");
    } catch (err) {
      Swal.fire("Lỗi lưu cấu hình thẻ", err.message, "error");
    } finally {
      setDangLuu(false);
    }
  };

  return (
    <div>
      <div className="content-card no-print">
        <div className="qr-settings-heading">
          <div>
            <h3 className="section-title" style={{ marginBottom: "5px" }}>
              <i className="fa-solid fa-palette" style={{ color: "var(--primary-color)" }}></i>
              Thiết Kế Thẻ Theo Niên Khóa
            </h3>
            <p className="text-secondary" style={{ fontSize: "13px" }}>
              Cập nhật tên, logo hoặc ảnh; nhấn lưu để áp dụng cho niên khóa này.
            </p>
          </div>
          <button type="button" className="btn-submit qr-save-button" disabled={dangLuu || dangTai} onClick={luuCauHinhThe}>
            <i className="fa-solid fa-floppy-disk" style={{ marginRight: "6px" }}></i>
            {dangLuu ? "Đang lưu..." : "Lưu thay đổi"}
          </button>
        </div>

        <div className="qr-settings-meta">
          <div>
            <label className="form-label" htmlFor="qr-school-year">Niên khóa</label>
            <div>
              <input
                id="qr-school-year"
                type="text"
                className="form-input"
                value={namHocNhap}
                onChange={(e) => setNamHocNhap(e.target.value)}
                onBlur={taiCauHinhNamHoc}
                placeholder="VD: 2026-2027"
              />
            </div>
            <div className="qr-field-hint">
              {dangTai ? "Đang tải cấu hình niên khóa..." : "Đổi niên khóa rồi rời ô này để tự tải cấu hình đã lưu."}
            </div>
          </div>
          <div>
            <label className="form-label" htmlFor="qr-group-name">Tên xứ đoàn trên thẻ</label>
            <input
              id="qr-group-name"
              type="text"
              className="form-input"
              value={tenXuDoan}
              onChange={(e) => setTenXuDoan(e.target.value)}
              maxLength={70}
            />
          </div>
        </div>

        <div className="qr-asset-grid">
          <section className="qr-asset-card">
            <div className="qr-asset-preview qr-logo-preview">
              <img src={logoData || logoWebsite} alt="Xem trước logo xứ đoàn" />
            </div>
            <div className="qr-asset-details">
              <h4>Logo xứ đoàn</h4>
              <p>Đổi logo tại đây. Thay đổi áp dụng cho niên khóa đang chọn.</p>
              <label htmlFor="qr-logo" className="qr-file-picker">
                <span className="qr-file-button">Chọn logo</span>
                <span className="qr-file-name">{tenLogoFile}</span>
                <input id="qr-logo" type="file" accept="image/*" onChange={(e) => xuLyTaiAnh(e, setLogoData, setTenLogoFile)} />
              </label>
              {logoData && (
                <button type="button" className="qr-file-remove" onClick={() => { setLogoData(""); setTenLogoFile("Đang dùng logo mặc định"); }}>
                  Dùng logo mặc định
                </button>
              )}
            </div>
          </section>

          <section className="qr-asset-card qr-background-card">
            <div className="qr-asset-preview qr-background-preview">
              {anhNenData ? <img src={anhNenData} alt="Xem trước ảnh nền thẻ" /> : <i className="fa-regular fa-image" aria-hidden="true"></i>}
            </div>
            <div className="qr-asset-details">
              <h4>Ảnh trang trí / nền thẻ</h4>
              <p>Ảnh sẽ làm nền mờ nhẹ để giữ mã QR dễ quét.</p>
              <label htmlFor="qr-background" className="qr-file-picker">
                <span className="qr-file-button">Chọn ảnh</span>
                <span className="qr-file-name">{tenAnhNenFile}</span>
                <input id="qr-background" type="file" accept="image/*" onChange={(e) => xuLyTaiAnh(e, setAnhNenData, setTenAnhNenFile)} />
              </label>
              {anhNenData && (
                <button type="button" className="qr-file-remove" onClick={() => { setAnhNenData(""); setTenAnhNenFile("Chưa chọn ảnh nền"); }}>
                  Bỏ ảnh nền
                </button>
              )}
            </div>
          </section>
        </div>
        <div className="qr-settings-note">
          <i className="fa-solid fa-circle-info" aria-hidden="true"></i>
          <span>Thẻ in theo khổ thẻ sinh viên 85,6 × 54 mm. Logo và ảnh được lưu riêng theo từng niên khóa.</span>
        </div>
      </div>

      <div className="content-card no-print">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
          <h3 className="section-title" style={{ marginBottom: 0 }}>
            <i className="fa-solid fa-id-card" style={{ color: "var(--primary-color)" }}></i>
            Tạo & In Thẻ Mã QR ({dsDaLoc.length} thẻ)
          </h3>
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <select className="form-input" style={{ width: "200px" }} value={lopLoc} onChange={(e) => setLopLoc(e.target.value)}>
              <option value="ALL">Tất cả các lớp ({dsThanhVien.length})</option>
              {danhSachLop.map((lop) => <option key={lop} value={lop}>{lop}</option>)}
            </select>
            <input
              type="text"
              className="form-input"
              style={{ width: "220px" }}
              placeholder="Tìm tên hoặc mã 6 số..."
              value={tuKhoaTim}
              onChange={(e) => setTuKhoaTim(e.target.value)}
            />
            <button type="button" className="btn-submit" style={{ width: "auto" }} onClick={() => window.print()}>
              <i className="fa-solid fa-print" style={{ marginRight: "6px" }}></i>
              In Trang Thẻ QR
            </button>
          </div>
        </div>
      </div>

      <div className="qr-print-grid">
        {dsDaLoc.map((tv) => (
          <article
            className="qr-card"
            key={tv.ma_so}
          >
            {anhNenData && <img className="qr-card-background" src={anhNenData} alt="" />}
            <header className="qr-card-header">
              <img className="qr-card-logo" src={logoData || logoWebsite} alt="" />
              <div className="qr-card-brand">
                <div className="qr-card-group">{tenXuDoan}</div>
                <div className="qr-card-year">NIÊN KHÓA {namHoc.replace("-", " - ")}</div>
              </div>
            </header>
            <div className="qr-card-main">
              <div className="qr-card-code">
                <QRCodeSVG value={String(tv.ma_so || "")} size={180} level="M" marginSize={4} />
              </div>
              <div className="qr-card-member">
                <div className="qr-card-role">{tv.ten_lop || (tv.vai_tro === "GLV" ? "GIÁO LÝ VIÊN" : "THIẾU NHI")}</div>
                <div className="qr-card-saint">{tv.ten_thanh || ""}</div>
                <div className="qr-card-name">{tv.ho_ten || ""}</div>
                <div className="qr-card-id">{tv.ma_so || ""}</div>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

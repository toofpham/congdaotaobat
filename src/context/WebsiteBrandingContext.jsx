import React, { createContext, useContext, useEffect, useState } from "react";
import { doc, onSnapshot, setDoc, writeBatch } from "firebase/firestore";
import { db } from "../firebase/config";

const LOGO_MAC_DINH = "/logo.png";
export const CAU_HINH_WEBSITE_MAC_DINH = {
  ten_xu_doan: "XỨ ĐOÀN CÁC THÁNH TỬ ĐẠO VIỆT NAM",
  ten_giao_xu: "GIÁO XỨ BÌNH AN THƯỢNG",
  mo_ta_trang_nhap: "Cổng Tra Cứu Điểm Danh & Học Tập Thiếu Nhi",
  mau_chu_dao: "#DC2626",
  dien_thoai: "",
  email: ""
};
const WebsiteBrandingContext = createContext(null);

export function WebsiteBrandingProvider({ children }) {
  const [logoUrl, setLogoUrl] = useState(LOGO_MAC_DINH);
  const [tenTepLogo, setTenTepLogo] = useState("Logo mặc định");
  const [loiTaiLogo, setLoiTaiLogo] = useState("");
  const [websiteConfig, setWebsiteConfig] = useState(CAU_HINH_WEBSITE_MAC_DINH);
  const [loiTaiCauHinh, setLoiTaiCauHinh] = useState("");

  useEffect(() => {
    const unsubscribe = onSnapshot(
      doc(db, "cau_hinh_web", "logo"),
      (snapshot) => {
        const data = snapshot.data() || {};
        setLogoUrl(data.logo_data || LOGO_MAC_DINH);
        setTenTepLogo(data.logo_ten_tep || (data.logo_data ? "Logo website đã lưu" : "Logo mặc định"));
        setLoiTaiLogo("");
      },
      (error) => setLoiTaiLogo(error.message)
    );

    return unsubscribe;
  }, []);

  useEffect(() => {
    const unsubscribe = onSnapshot(
      doc(db, "cau_hinh_web", "giao_dien"),
      (snapshot) => {
        const data = snapshot.data() || {};
        const mauChuDao = /^#[0-9A-F]{6}$/i.test(data.mau_chu_dao || "")
          ? data.mau_chu_dao
          : CAU_HINH_WEBSITE_MAC_DINH.mau_chu_dao;
        setWebsiteConfig({
          ten_xu_doan: data.ten_xu_doan || CAU_HINH_WEBSITE_MAC_DINH.ten_xu_doan,
          ten_giao_xu: data.ten_giao_xu || CAU_HINH_WEBSITE_MAC_DINH.ten_giao_xu,
          mo_ta_trang_nhap: data.mo_ta_trang_nhap || CAU_HINH_WEBSITE_MAC_DINH.mo_ta_trang_nhap,
          mau_chu_dao: mauChuDao,
          dien_thoai: data.dien_thoai || "",
          email: data.email || ""
        });
        setLoiTaiCauHinh("");
      },
      (error) => setLoiTaiCauHinh(error.message)
    );

    return unsubscribe;
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const color = websiteConfig.mau_chu_dao;
    root.style.setProperty("--primary-color", color);
    root.style.setProperty("--primary-hover", `color-mix(in srgb, ${color} 85%, black)`);
    root.style.setProperty("--primary-light", `color-mix(in srgb, ${color} 18%, white)`);
    root.style.setProperty("--primary-soft", `color-mix(in srgb, ${color} 7%, white)`);
    root.style.setProperty("--primary-border", `color-mix(in srgb, ${color} 28%, transparent)`);
    root.style.setProperty("--primary-focus", `color-mix(in srgb, ${color} 14%, transparent)`);
    root.style.setProperty("--primary-shadow", `color-mix(in srgb, ${color} 20%, transparent)`);
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.content = color;
  }, [websiteConfig.mau_chu_dao]);

  useEffect(() => {
    document
      .querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"]')
      .forEach((link) => {
        link.href = logoUrl;
      });
  }, [logoUrl]);

  const luuLogoWebsite = async (logoData, tenTep) => {
    await setDoc(
      doc(db, "cau_hinh_web", "logo"),
      { logo_data: logoData, logo_ten_tep: tenTep },
      { merge: true }
    );
    setLogoUrl(logoData || LOGO_MAC_DINH);
    setTenTepLogo(tenTep || "Logo mặc định");
  };

  const luuCauHinhWebsite = async (config) => {
    const mauChuDao = /^#[0-9A-F]{6}$/i.test(config.mau_chu_dao || "")
      ? config.mau_chu_dao
      : CAU_HINH_WEBSITE_MAC_DINH.mau_chu_dao;
    const configDaChuanHoa = {
      ten_xu_doan: String(config.ten_xu_doan || "").trim(),
      ten_giao_xu: String(config.ten_giao_xu || "").trim(),
      mo_ta_trang_nhap: String(config.mo_ta_trang_nhap || "").trim(),
      mau_chu_dao: mauChuDao,
      dien_thoai: String(config.dien_thoai || "").trim(),
      email: String(config.email || "").trim()
    };

    await setDoc(doc(db, "cau_hinh_web", "giao_dien"), configDaChuanHoa);
    setWebsiteConfig(configDaChuanHoa);
  };

  const datLaiCauHinhWebsite = async () => {
    const batch = writeBatch(db);
    batch.set(doc(db, "cau_hinh_web", "logo"), { logo_data: "", logo_ten_tep: "" });
    batch.set(doc(db, "cau_hinh_web", "giao_dien"), CAU_HINH_WEBSITE_MAC_DINH);
    await batch.commit();
    setLogoUrl(LOGO_MAC_DINH);
    setTenTepLogo("Logo mặc định");
    setWebsiteConfig(CAU_HINH_WEBSITE_MAC_DINH);
  };

  const value = {
    logoUrl,
    tenTepLogo,
    loiTaiLogo,
    luuLogoWebsite,
    websiteConfig,
    loiTaiCauHinh,
    luuCauHinhWebsite,
    datLaiCauHinhWebsite
  };

  return <WebsiteBrandingContext.Provider value={value}>{children}</WebsiteBrandingContext.Provider>;
}

export function useWebsiteBranding() {
  const context = useContext(WebsiteBrandingContext);
  if (!context) throw new Error("useWebsiteBranding phải được dùng trong WebsiteBrandingProvider.");
  return context;
}

const DUNG_LUONG_ANH_TOI_DA = 220000;

export function nenAnhDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("Vui lòng chọn tệp hình ảnh."));
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const maxDimension = 1400;
      const initialScale = Math.min(1, maxDimension / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d");
      if (!context) {
        reject(new Error("Trình duyệt không thể xử lý hình ảnh này."));
        return;
      }

      for (let scale = initialScale; scale >= 0.2; scale *= 0.75) {
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        context.clearRect(0, 0, canvas.width, canvas.height);
        context.fillStyle = "#FFFFFF";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);

        for (const quality of [0.82, 0.7, 0.58, 0.46]) {
          const webp = canvas.toDataURL("image/webp", quality);
          const dataUrl = webp.startsWith("data:image/webp")
            ? webp
            : canvas.toDataURL("image/jpeg", quality);
          if (dataUrl.length <= DUNG_LUONG_ANH_TOI_DA) {
            resolve(dataUrl);
            return;
          }
        }
      }

      reject(new Error("Ảnh quá lớn sau khi nén. Vui lòng chọn ảnh khác."));
    };

    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Không đọc được hình ảnh đã chọn."));
    };
    image.src = objectUrl;
  });
}

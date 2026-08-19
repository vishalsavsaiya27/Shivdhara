import { useEffect, useRef, useState } from "react";
import { uploadStorageFile, validateImageFile } from "../utils/supabaseHelpers";
import { toastError } from "../components/Toast";

const ImageUploader = ({
  label,
  value,
  onChange,
  folder = "products",
  bucket = "product-images",
  multiple = false,
}) => {
  const [uploading, setUploading] = useState(false);
  const [previews, setPreviews] = useState([]);
  const [progress, setProgress] = useState(0);
  const uploadInProgress = useRef(false);

  const safeValue = Array.isArray(value) ? value.filter(Boolean) : [];

  useEffect(() => {
    return () => {
      previews.forEach((preview) => {
        if (preview.startsWith("blob:")) {
          URL.revokeObjectURL(preview);
        }
      });
    };
  }, [previews]);

  const removeImage = (indexToRemove) => {
    if (!multiple) return;

    const updated = safeValue.filter((_, index) => index !== indexToRemove);
    onChange(updated);
  };

  const handleFiles = async (files) => {
    if (uploadInProgress.current) return;

    const fileArray = [...new Map(
      Array.from(files).map((file) => [
        `${file.name}-${file.size}-${file.lastModified}`,
        file,
      ])
    ).values()];
    if (!fileArray.length) return;

    const invalid = fileArray.find((file) => validateImageFile(file));

    if (invalid) {
      toastError("Invalid image", validateImageFile(invalid));
      return;
    }

    const localPreviews = fileArray.map((file) => URL.createObjectURL(file));
    if (multiple) {
      setPreviews((prev) => [...prev, ...localPreviews]);
    } else {
      setPreviews(localPreviews);
    }

    uploadInProgress.current = true;
    setUploading(true);
    setProgress(0);

    const progressInterval = setInterval(() => {
      setProgress((prev) => Math.min(prev + 14, 90));
    }, 180);

    try {
      const uploadedUrls = [];
      for (let file of fileArray) {
        const { publicUrl } = await uploadStorageFile(file, { bucket, folder });
        uploadedUrls.push(publicUrl);
      }

      if (multiple) {
        const merged = [...safeValue, ...uploadedUrls].filter(Boolean);
        const uniqueMerged = [...new Set(merged)];
        onChange(uniqueMerged);
      } else {
        onChange(uploadedUrls[0]);
      }
      setPreviews([]);
      setProgress(100);
    } catch (err) {
      toastError("Upload failed", err.message || "Try again later.");
    } finally {
      clearInterval(progressInterval);
      uploadInProgress.current = false;
      setUploading(false);
      setTimeout(() => setProgress(0), 300);
    }
  };

  return (
    <div className="space-y-3">
      <p className="font-medium">{label}</p>

      <div
        onDrop={(e) => {
          e.preventDefault();
          handleFiles(e.dataTransfer.files);
        }}
        onDragOver={(e) => e.preventDefault()}
        className="border-2 border-dashed border-gray-300 rounded-xl p-6 text-center cursor-pointer hover:border-lime-500 transition"
      >
        <input
          type="file"
          accept="image/*"
          multiple={multiple}
          hidden
          id={label}
          disabled={uploading}
          onChange={(e) => handleFiles(e.target.files)}
        />

        <label htmlFor={label} className="cursor-pointer block">
          {uploading ? "Uploading image..." : "Drag & Drop image here or Click to browse"}
        </label>

        {uploading && (
          <div className="mt-4">
            <div className="h-2 w-full bg-gray-200 rounded-full overflow-hidden">
              <div className="h-full bg-lime-500 transition-all" style={{ width: `${progress}%` }} />
            </div>
            <p className="mt-2 text-xs text-gray-500">{progress}%</p>
          </div>
        )}
      </div>

      <div className="grid grid-cols-3 gap-3">
        {multiple && safeValue.length > 0 &&
          safeValue.map((img, i) => (
            <div key={`saved-${i}`} className="relative group">
              <img src={img} alt={`saved-${i}`} className="h-24 w-full rounded-lg object-cover border" />
              <button
                type="button"
                onClick={() => removeImage(i)}
                className="absolute -top-2 -right-2 h-6 w-6 rounded-full bg-red-500 text-white text-xs flex items-center justify-center shadow hover:bg-red-600"
                title="Remove image"
              >
                x
              </button>
            </div>
          ))}

        {previews.length > 0 &&
          previews.map((src, i) => (
            <div key={`preview-${i}`} className="relative group">
              <img src={src} alt={`preview-${i}`} className="h-24 w-full rounded-lg object-cover border" />
              <button
                type="button"
                onClick={() => setPreviews((prev) => prev.filter((_, idx) => idx !== i))}
                className="absolute -top-2 -right-2 h-6 w-6 rounded-full bg-red-500 text-white text-xs flex items-center justify-center shadow hover:bg-red-600"
                title="Remove new preview"
              >
                x
              </button>
            </div>
          ))}

        {!multiple && value && previews.length === 0 && (
          <div className="relative inline-block">
            <img src={value} alt="saved" className="h-24 rounded-lg object-cover border" />
            <button
              type="button"
              onClick={() => onChange("")}
              className="absolute -top-2 -right-2 h-6 w-6 rounded-full bg-red-500 text-white text-xs flex items-center justify-center shadow hover:bg-red-600"
              title="Remove image"
            >
              x
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default ImageUploader;


import axios from "axios";
import toast from "react-hot-toast";

// Cấu hình base URL từ môi trường
const BASE_URL = import.meta.env.VITE_BASE_URL;
console.log("Current API Base URL:", import.meta.env.VITE_BASE_URL);

// Flag để đảm bảo thông báo Lỗi Mạng (Network Error) chỉ hiển thị 1 LẦN DUY NHẤT
// tránh bị stack trùng lặp hoặc nhảy toast liên tục khi chuyển trang lúc server tắt.
let isNetworkErrorShown = false;

/**
 * Hàm helper xử lý hiển thị toast cho các lỗi API:
 * - Nếu là Network Error: chỉ hiện 1 toast duy nhất với `id: "network-error"` (không stack),
 *   và không lặp lại khi chuyển trang hay gọi API tiếp theo cho tới khi server online trở lại.
 * - Các lỗi khác (400, 403, 500...): hiển thị thông báo bình thường.
 */
export const handleApiError = (error, defaultMsg = "An error occurred") => {
  const isNetwork =
    !error?.response ||
    error?.code === "ERR_NETWORK" ||
    error?.message === "Network Error";

  if (isNetwork) {
    if (!isNetworkErrorShown) {
      isNetworkErrorShown = true;
      toast.error(
        "Network Error: Cannot connect to server. Please check server connection.",
        {
          id: "network-error",
          duration: 4000,
        },
      );
    }
    return;
  }

  const message = error.response?.data?.message || error.message || defaultMsg;
  toast.error(message);
};

// Gắn interceptor để reset flag khi có request thành công hoặc có phản hồi từ server
const applyInterceptors = (instance) => {
  instance.interceptors.response.use(
    (response) => {
      // Server đã phản hồi thành công -> reset flag
      isNetworkErrorShown = false;
      return response;
    },
    (error) => {
      // Nếu nhận được phản hồi HTTP từ server (400, 403, 500...), server đã sống -> reset flag network error
      if (error.response) {
        isNetworkErrorShown = false;
      }
      return Promise.reject(error);
    },
  );
  return instance;
};

// Tạo instance axios cơ bản
const api = applyInterceptors(
  axios.create({
    baseURL: BASE_URL,
  }),
);

// Hàm helper: tạo axios instance với token từ Clerk
export const authorizedApi = async (getToken) => {
  try {
    // Lấy token mới nhất từ Clerk (tránh lấy token cũ)
    const token = await getToken({ skipCache: true });
    // Kiểm tra token hợp lệ
    if (!token) {
      throw new Error("Token is not available.");
    }

    // Xử lý token, loại bỏ khoảng trắng và ký tự không hợp lệ
    const cleanToken = token.replace(/["\s]/g, "");

    const instance = axios.create({
      baseURL: BASE_URL,
      headers: {
        Authorization: `Bearer ${cleanToken}`,
      },
    });

    return applyInterceptors(instance);
  } catch (error) {
    console.error("Error while getting token:", error.message);
    throw new Error("Failed to get token");
  }
};

export default api;

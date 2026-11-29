export type Theme = "light" | "dark";
export const THEME_KEY = "bandcraft.theme";
/** Chạy trong <head> trước khi vẽ trang, để không chớp nền sáng khi đang chọn tối. */
export const themeScript = `try{if(localStorage.getItem("${THEME_KEY}")==="dark")document.documentElement.setAttribute("data-theme","dark")}catch(e){}`;

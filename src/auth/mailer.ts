import nodemailer from "nodemailer";
import { z } from "zod";

export type SendResetLink = (to: string, url: string) => Promise<void>;

const settings = z.object({
  SMTP_HOST: z.string().min(1),
  SMTP_PORT: z.coerce.number().int().positive().default(465),
  SMTP_USER: z.string().min(1),
  SMTP_PASSWORD: z.string().min(1),
  MAIL_FROM: z.string().optional(),
});

/** MAIL_FROM chỉ ghi tên thì ghép với địa chỉ đăng nhập SMTP, để hộp thư hiện tên đó. */
export function mailSender(from: string | undefined, user: string) {
  const value = from?.trim() || "BandCraft";
  return value.includes("@") ? value : { name: value, address: user };
}

/**
 * Có cấu hình SMTP thì gửi email thật. Khi chạy dev mà chưa cấu hình, in liên kết ra
 * cửa sổ chạy máy chủ. Bản production chưa cấu hình thì tắt chức năng (không ghi liên kết ra log).
 */
export function resetMailer(env: Record<string, string | undefined>): SendResetLink | undefined {
  // Điền sẵn máy chủ và cổng nhưng chưa có tài khoản gửi vẫn tính là chưa cấu hình.
  if (!env.SMTP_USER && !env.SMTP_PASSWORD) {
    if (env.NODE_ENV !== "development") return undefined;
    return async (to, url) => console.info(`[dev] Liên kết đặt lại mật khẩu cho ${to}:\n${url}`);
  }
  const config = settings.parse({ ...env, SMTP_PORT: env.SMTP_PORT || undefined });
  const transport = nodemailer.createTransport({
    host: config.SMTP_HOST,
    port: config.SMTP_PORT,
    secure: config.SMTP_PORT === 465,
    auth: { user: config.SMTP_USER, pass: config.SMTP_PASSWORD },
  });
  return async (to, url) => {
    await transport.sendMail({
      from: mailSender(config.MAIL_FROM, config.SMTP_USER),
      to,
      subject: "Đặt lại mật khẩu BandCraft",
      text: `Bạn vừa yêu cầu đặt lại mật khẩu BandCraft.\n\nMở liên kết sau để đặt mật khẩu mới, có hiệu lực trong 1 giờ:\n${url}\n\nNếu bạn không yêu cầu, hãy bỏ qua email này; mật khẩu không thay đổi.`,
    });
  };
}

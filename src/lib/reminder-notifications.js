import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";

const OFFSET_KEY = userId => `myfinance247.reminder-offsets.v1.${userId}`;
const PERMISSION_KEY = userId => `myfinance247.notifications-prompted.v1.${userId}`;
const EXACT_PERMISSION_KEY = userId => `myfinance247.exact-alarm-prompted.v1.${userId}`;
const SCHEDULED_IDS_KEY = userId => `myfinance247.scheduled-reminder-ids.v1.${userId}`;
const CHANNEL_ID = "myfinance-reminders";

export function getReminderOffset(userId, reminderId) {
  try {
    const values = JSON.parse(localStorage.getItem(OFFSET_KEY(userId)) || "{}");
    const value = Number(values[reminderId]);
    return [0, 5, 1440].includes(value) ? value : 0;
  } catch { return 0; }
}

export function saveReminderOffset(userId, reminderId, minutes) {
  try {
    const values = JSON.parse(localStorage.getItem(OFFSET_KEY(userId)) || "{}");
    values[reminderId] = Number(minutes);
    localStorage.setItem(OFFSET_KEY(userId), JSON.stringify(values));
  } catch {}
}

function notificationId(reminderId) {
  let hash = 2166136261;
  for (const char of String(reminderId)) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return (hash >>> 1) || 1;
}

function isAndroidApp() {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";
}

export async function ensureReminderNotificationPermission(userId) {
  if (!isAndroidApp()) return false;
  try {
    let status = await LocalNotifications.checkPermissions();
    if (status.display !== "granted") {
      let prompted = false;
      try { prompted = localStorage.getItem(PERMISSION_KEY(userId)) === "1"; } catch {}
      if (prompted) return false;
      try { localStorage.setItem(PERMISSION_KEY(userId), "1"); } catch {}
      status = await LocalNotifications.requestPermissions();
    }
    if (status.display !== "granted") return false;
    // Android 12+ can silently downgrade scheduled reminders to inexact alarms
    // unless the user enables the special "Alarms & reminders" access.
    try {
      const exact = await LocalNotifications.checkExactNotificationSetting();
      if (exact?.exact_alarm !== "granted") {
        let exactPrompted = false;
        try { exactPrompted = localStorage.getItem(EXACT_PERMISSION_KEY(userId)) === "1"; } catch {}
        if (!exactPrompted) {
          // Chỉ tự mở trang cài đặt một lần để tránh làm phiền ở mỗi lần mở app.
          try { localStorage.setItem(EXACT_PERMISSION_KEY(userId), "1"); } catch {}
          await LocalNotifications.changeExactNotificationSetting();
        }
        // Chờ người dùng quay lại từ Cài đặt rồi kiểm tra lại quyền.
        // Nếu chưa cấp, syncReminderNotifications vẫn đặt lịch inexact làm phương án dự phòng.
        try { await LocalNotifications.checkExactNotificationSetting(); } catch {}
      }
    } catch (error) {
      console.warn("Chưa xác minh được quyền báo thức chính xác:", error);
    }
    await LocalNotifications.createChannel({
      id: CHANNEL_ID,
      name: "Nhắc lịch MyFinance",
      description: "Thông báo lịch hẹn và việc cần nhớ",
      importance: 4,
      visibility: 1,
      vibration: false,
    });
    return true;
  } catch (error) {
    console.warn("Không thể khởi tạo thông báo MyFinance:", error);
    return false;
  }
}

export async function syncReminderNotifications(userId, reminders) {
  if (!isAndroidApp()) return;
  try {
    const permission = await LocalNotifications.checkPermissions();
    if (permission.display !== "granted") return;
    // Chỉ quản lý các thông báo lịch hẹn do MyFinance đã lập lịch cho tài khoản này.
    // Không hủy toàn bộ hàng đợi Android vì có thể ảnh hưởng thông báo khác.
    let previousIds = [];
    try {
      const saved = JSON.parse(localStorage.getItem(SCHEDULED_IDS_KEY(userId)) || "[]");
      if (Array.isArray(saved)) previousIds = saved.map(Number).filter(Number.isInteger);
    } catch {}
    const now = Date.now();
    const notifications = (reminders || []).filter(item => item.status === "active").map(item => {
      const dueAt = new Date(item.due_at);
      if (!Number.isFinite(+dueAt) || +dueAt <= now) return null;
      const offset = getReminderOffset(userId, item.id);
      const preferredAt = new Date(+dueAt - offset * 60000);
      // If the selected lead-time has already passed, notify at the appointment time
      // instead of silently dropping the reminder.
      const fallbackToDueTime = !Number.isFinite(+preferredAt) || +preferredAt <= now;
      const at = fallbackToDueTime ? dueAt : preferredAt;
      const details = [item.person, item.note].filter(Boolean).join(" · ");
      const prefix = fallbackToDueTime ? "Đến giờ hẹn: " : "";
      return {
        id: notificationId(item.id),
        title: "MyFinance · Nhắc lịch",
        body: details ? `${prefix}${item.title} — ${details}` : `${prefix}${item.title}`,
        schedule: { at, allowWhileIdle: true },
        channelId: CHANNEL_ID,
        smallIcon: "ic_stat_myfinance",
        extra: { reminderId: item.id },
      };
    }).filter(Boolean);
    const nextIds = notifications.map(item => item.id);
    const nextIdSet = new Set(nextIds);
    const staleIds = previousIds.filter(id => !nextIdSet.has(id));
    if (staleIds.length) {
      await LocalNotifications.cancel({ notifications: staleIds.map(id => ({ id })) });
    }
    // schedule() cập nhật lịch có cùng ID và tạo lịch mới cho các nhắc hẹn mới.
    if (notifications.length) await LocalNotifications.schedule({ notifications });
    try { localStorage.setItem(SCHEDULED_IDS_KEY(userId), JSON.stringify(nextIds)); } catch {}
  } catch (error) {
    console.warn("Không thể đồng bộ lịch thông báo MyFinance:", error);
  }
}

export async function clearReminderNotifications(userId) {
  if (!isAndroidApp() || !userId) return;
  try {
    // Chỉ hủy đúng các thông báo do MyFinance đã lập cho tài khoản này,
    // không động vào thông báo khác của app như thông báo thử.
    let scheduledIds = [];
    try {
      const saved = JSON.parse(localStorage.getItem(SCHEDULED_IDS_KEY(userId)) || "[]");
      if (Array.isArray(saved)) scheduledIds = saved.map(Number).filter(Number.isInteger);
    } catch {}
    if (!scheduledIds.length) return;
    const pending = await LocalNotifications.getPending();
    const pendingIds = new Set((pending?.notifications || []).map(item => Number(item.id)));
    const targets = scheduledIds.filter(id => pendingIds.has(id));
    if (targets.length) {
      await LocalNotifications.cancel({ notifications: targets.map(id => ({ id })) });
    }
    try { localStorage.removeItem(SCHEDULED_IDS_KEY(userId)); } catch {}
  } catch (error) {
    console.warn("Không thể hủy thông báo MyFinance:", error);
  }
}


// Đối chiếu lịch nhắc mà ứng dụng cần có với hàng đợi native Android.
// Dữ liệu này giúp phân biệt lỗi lập lịch trong ứng dụng với giới hạn nền của ColorOS.
export async function getReminderNotificationStatus(userId, reminders = []) {
  if (!isAndroidApp()) return { supported: false, reason: "Chỉ hỗ trợ trong APK Android." };
  const permission = await LocalNotifications.checkPermissions();
  let exact = "unknown";
  try {
    const result = await LocalNotifications.checkExactNotificationSetting();
    exact = result?.exact_alarm || "unknown";
  } catch {}
  const pendingResult = await LocalNotifications.getPending();
  const pending = pendingResult?.notifications || [];
  const now = Date.now();
  const expected = (reminders || []).filter(item => {
    if (item.status !== "active") return false;
    const dueAt = new Date(item.due_at).getTime();
    if (!Number.isFinite(dueAt) || dueAt <= now) return false;
    const offset = getReminderOffset(userId, item.id);
    return dueAt - offset * 60000 > now || dueAt > now;
  }).map(item => notificationId(item.id));
  const pendingIds = new Set(pending.map(item => Number(item.id)));
  const missing = expected.filter(id => !pendingIds.has(id));
  return {
    supported: true,
    permission: permission?.display || "unknown",
    exact,
    expected: expected.length,
    pending: pending.length,
    matched: expected.length - missing.length,
    missing: missing.length
  };
}


export async function sendTestReminderNotification() {
  if (!isAndroidApp()) return false;
  try {
    const permission = await LocalNotifications.checkPermissions();
    if (permission.display !== "granted") return false;
    await LocalNotifications.createChannel({
      id: CHANNEL_ID,
      name: "Nhắc lịch MyFinance",
      description: "Thông báo lịch hẹn và việc cần nhớ",
      importance: 5,
      visibility: 1,
      vibration: true,
    });
    await LocalNotifications.schedule({
      notifications: [{
        id: 2147483000,
        title: "MyFinance · Thông báo thử",
        body: "Thông báo trên điện thoại đang hoạt động.",
        schedule: { at: new Date(Date.now() + 10000), allowWhileIdle: true },
        channelId: CHANNEL_ID,
        smallIcon: "ic_stat_myfinance",
      }],
    });
    return true;
  } catch (error) {
    console.warn("Không thể tạo thông báo thử MyFinance:", error);
    return false;
  }
}

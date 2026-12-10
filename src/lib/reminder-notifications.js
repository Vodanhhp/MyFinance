import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";

const OFFSET_KEY = userId => `myfinance247.reminder-offsets.v1.${userId}`;
const PERMISSION_KEY = userId => `myfinance247.notifications-prompted.v1.${userId}`;
const CHANNEL_ID = "myfinance-reminders";

export function getReminderOffset(userId, reminderId) {
  try {
    const values = JSON.parse(localStorage.getItem(OFFSET_KEY(userId)) || "{}");
    return Number.isFinite(Number(values[reminderId])) ? Number(values[reminderId]) : 60;
  } catch { return 60; }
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
    await LocalNotifications.createChannel({
      id: CHANNEL_ID,
      name: "Nhắc lịch MyFinance",
      description: "Thông báo lịch hẹn và việc cần nhớ",
      importance: 5,
      visibility: 1,
      sound: "default",
      vibration: true,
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
    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length) {
      await LocalNotifications.cancel({ notifications: pending.notifications.map(item => ({ id: item.id })) });
    }
    const now = Date.now();
    const notifications = (reminders || []).filter(item => item.status === "active").map(item => {
      const offset = getReminderOffset(userId, item.id);
      const at = new Date(new Date(item.due_at).getTime() - offset * 60000);
      if (!Number.isFinite(+at) || +at <= now) return null;
      const details = [item.person, item.note].filter(Boolean).join(" · ");
      return {
        id: notificationId(item.id),
        title: "MyFinance · Nhắc lịch",
        body: details ? `${item.title} — ${details}` : item.title,
        schedule: { at, allowWhileIdle: true },
        channelId: CHANNEL_ID,
        sound: "default",
        smallIcon: "ic_stat_myfinance",
        extra: { reminderId: item.id },
      };
    }).filter(Boolean);
    if (notifications.length) await LocalNotifications.schedule({ notifications });
  } catch (error) {
    console.warn("Không thể đồng bộ lịch thông báo MyFinance:", error);
  }
}

export async function clearReminderNotifications() {
  if (!isAndroidApp()) return;
  try {
    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length) {
      await LocalNotifications.cancel({ notifications: pending.notifications.map(item => ({ id: item.id })) });
    }
  } catch (error) {
    console.warn("Không thể hủy thông báo MyFinance:", error);
  }
}

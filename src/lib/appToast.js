const TOAST_EVENT = "fcs:app-toast";

export const showAppToast = (message, type = "info", duration = 4000) => {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent(TOAST_EVENT, {
      detail: {
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        message: String(message ?? ""),
        type,
        duration,
      },
    })
  );
};

// Route native alert() dialogs into the app's toast system so every error or
// outcome across the portal surfaces as a top-right notification.
if (typeof window !== "undefined") {
  window.alert = (message) => showAppToast(message, "warning");
}

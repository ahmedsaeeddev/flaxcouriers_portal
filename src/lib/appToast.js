const TOAST_EVENT = "fcs:app-toast";

const speakNotification = (message) => {
  if (
    typeof window === "undefined" ||
    !window.speechSynthesis ||
    typeof window.SpeechSynthesisUtterance !== "function"
  ) {
    return;
  }

  const text = String(message ?? "").trim();
  if (!text) return;

  try {
    window.speechSynthesis.cancel();
    const utterance = new window.SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    window.speechSynthesis.speak(utterance);
  } catch (error) {
    console.warn("Could not speak app notification:", error);
  }
};

export const showAppToast = (message, type = "info", duration = 4000) => {
  if (typeof window === "undefined") return;
  if (type === "error" || type === "warning") {
    speakNotification(message);
  }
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

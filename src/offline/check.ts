export async function checkOffline(set: (s: string) => void) {
  if (process.env.NODE_ENV === "development") {
    set("Offline tests require the static build");
    return;
  }
  if (!window.isSecureContext || !("serviceWorker" in navigator)) {
    set("Offline unavailable · use trusted HTTPS or localhost");
    return;
  }
  try {
    const registration = await navigator.serviceWorker.register("/sw.js");
    const ready = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(Error("Cache install timed out")), 30000),
      ),
    ]);
    const channel = new MessageChannel();
    channel.port1.onmessage = ({ data }) => {
      set(
        data.length
          ? "Missing offline files: " + data.join(", ")
          : registration.waiting
            ? "Update ready · close all test windows"
            : "Offline ready",
      );
      channel.port1.close();
    };
    ready.active?.postMessage("check", [channel.port2]);
  } catch (e) {
    set("Offline unavailable · " + String(e));
  }
}

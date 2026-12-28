// /update stays outside the app shell, including on hosts with clean URLs.
// Keep /lab.html?update working for existing local installations.
if (location.pathname === "/update" || location.search === "?update") {
  window.addEventListener("load", () => {
    const dialog = document.createElement("dialog");
    dialog.style.cssText =
      "background:#171827;color:#fff7dd;padding:24px;width:min(90vw,380px);margin:auto;border-radius:14px;font:16px/1.55 system-ui";
    dialog.innerHTML = `
      <h1 style="font:28px Georgia,serif">Update Lunethorn</h1>
      <p role="status" style="margin:16px 0">Pause playback in other tabs first. Your saved mixes and settings will stay on this device.</p>
      <button style="background:#fed698;color:#201629;border-radius:8px;padding:14px">Update and open Home</button>
      <a href="/" style="display:block;padding:16px 0 0">Cancel</a>`;
    document.body.append(dialog);
    dialog.showModal();
    const button = dialog.querySelector("button");
    const status = dialog.querySelector("p");
    button.onclick = async () => {
      button.disabled = true;
      status.textContent = "Checking for the latest app files…";
      try {
        const registration = await navigator.serviceWorker.register("/sw.js", {
          updateViaCache: "none",
        });
        await registration.update();
        const deadline = Date.now() + 45000;
        let requested;
        while (Date.now() < deadline) {
          const { installing, waiting, active } = registration;
          if (installing) {
            status.textContent = "Downloading app files…";
          } else if (waiting && waiting !== requested) {
            requested = waiting;
            status.textContent = "Applying the update…";
            waiting.postMessage("activate-update");
          } else if (
            !waiting &&
            active?.state === "activated" &&
            navigator.serviceWorker.controller === active
          ) {
            const channel = new MessageChannel();
            const confirmed = new Promise((resolve) => {
              channel.port1.onmessage = ({ data }) => resolve(data);
              setTimeout(() => resolve(false), 1800);
            });
            active.postMessage("version", [channel.port2]);
            const version = await confirmed;
            channel.port1.close();
            if (version === "__RELEASE__") {
              location.replace("/");
              return;
            }
            break;
          }
          await new Promise((resolve) => setTimeout(resolve, 150));
        }
        throw Error("Update not confirmed");
      } catch {
        status.textContent =
          "Couldn’t confirm the update. Check Wi-Fi, close other Lunethorn tabs and try again.";
        button.disabled = false;
      }
    };
  });
}

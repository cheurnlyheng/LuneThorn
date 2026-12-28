import { ArrowUp } from "lucide-react";
import { useState } from "react";
import { Dialog } from "./Dialog";

export function Footer() {
  const [help, open] = useState(false);
  return (
    <footer className="site-footer wrap">
      <div className="row">
        <span className="footer-brand">
          <span className="crest" aria-hidden="true" />
          Lunethorn
        </span>
        <button onClick={() => open(true)}>Listening guide</button>
        <button
          onClick={() => {
            document
              .querySelector<HTMLButtonElement>(".top .logo")
              ?.focus({ preventScroll: true });
            window.scrollTo(0, 0);
          }}
        >
          Back to top <ArrowUp size={15} />
        </button>
      </div>
      {help && (
        <Dialog title="Listening guide" close={() => open(false)}>
          <h3>Find a scene</h3>
          <p>
            Start listening picks a scene at random. Tap Another scene to
            switch, or pause from the player.
          </p>
          <h3>Build a mix</h3>
          <p>
            In Studio, tap Add and select a sound’s name to preview it. Tap + to
            add it. Use the pencil to name your mix, then Save to keep it in My
            Library.
          </p>
          <h3>Listen offline</h3>
          <p>
            In My Library, choose Download mix while online. Wait for Offline
            ready before disconnecting. Downloads stay on this device.
          </p>
        </Dialog>
      )}
    </footer>
  );
}

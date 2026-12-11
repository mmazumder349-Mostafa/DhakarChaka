"use client";

import { useEffect, useState } from "react";

type InstallChoice = { outcome: "accepted" | "dismissed"; platform: string };
type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<InstallChoice>;
};

export default function PWAInstallControl() {
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [online, setOnline] = useState(true);
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    setOnline(navigator.onLine);
    setInstalled(
      (typeof window.matchMedia === "function" && window.matchMedia("(display-mode: standalone)").matches) ||
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
    );

    const onInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as InstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setInstallEvent(null);
      setHelpOpen(false);
    };
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);

    window.addEventListener("beforeinstallprompt", onInstallPrompt);
    window.addEventListener("appinstalled", onInstalled);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
        // Installation still works in browsers that do not allow service workers.
      });
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onInstallPrompt);
      window.removeEventListener("appinstalled", onInstalled);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const install = async () => {
    if (!installEvent) {
      setHelpOpen(true);
      return;
    }
    try {
      await installEvent.prompt();
      const choice = await installEvent.userChoice;
      if (choice.outcome === "accepted") setInstalled(true);
    } catch {
      setHelpOpen(true);
    } finally {
      setInstallEvent(null);
    }
  };

  return (
    <>
      <button
        type="button"
        className="pwa-install-button"
        onClick={install}
        aria-label={installed ? "Dhakar Chaka installed" : "Install Dhakar Chaka"}
        title={installed ? "Dhakar Chaka is installed" : "Install Dhakar Chaka"}
      >
        <span className="pwa-install-icon" aria-hidden="true">↓</span>
        <span>{installed ? "INSTALLED" : installEvent ? "INSTALL APP" : "GET APP"}</span>
        <i className={online ? "pwa-status-dot is-online" : "pwa-status-dot"} aria-label={online ? "Online" : "Offline"} />
      </button>

      {helpOpen && (
        <div className="pwa-help-backdrop" role="presentation" onClick={() => setHelpOpen(false)}>
          <section className="pwa-help-card" role="dialog" aria-modal="true" aria-labelledby="pwa-help-title" onClick={(event) => event.stopPropagation()}>
            <button type="button" className="pwa-help-close" onClick={() => setHelpOpen(false)} aria-label="Close">×</button>
            <div className="pwa-help-icon">DC</div>
            <div className="eyebrow">YOUR GAME · YOUR HOME SCREEN</div>
            <h2 id="pwa-help-title">Install Dhakar Chaka</h2>
            <p><strong>Android / Chrome:</strong> open the browser menu ⋮ and choose <em>Install app</em> or <em>Add to Home screen</em>.</p>
            <p><strong>iPhone / iPad:</strong> tap Share in Safari, then choose <em>Add to Home Screen</em>.</p>
            <p><strong>Desktop:</strong> use the install icon in the address bar or the browser menu.</p>
            <small>Open the game once while online. The app shell can then show a basic offline screen; live map tiles and road routing still need internet.</small>
            <button type="button" className="pwa-help-done" onClick={() => setHelpOpen(false)}>GOT IT</button>
          </section>
        </div>
      )}
    </>
  );
}

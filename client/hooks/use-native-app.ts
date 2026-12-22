import { useEffect } from "react";
import { Capacitor, SystemBars, SystemBarsStyle } from "@capacitor/core";
import { useLocation } from "wouter";
import { handleCallDeepLink } from "./use-call";
import { resolveAssignedServicePushPath } from "@/lib/push-navigation";

export function useNativeApp() {
  const [location, setLocation] = useLocation();

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    let cleanupFns: Array<() => void> = [];
    const navigateFromUrl = (rawUrl: string) => {
      if (handleCallDeepLink(rawUrl)) return;
      try {
        const url = new URL(rawUrl);
        const pushType = url.searchParams.get("pushType");
        const pushRelatedId = url.searchParams.get("pushRelatedId");
        if (pushType && pushRelatedId) {
          url.searchParams.delete("pushType");
          url.searchParams.delete("pushRelatedId");
          const fallbackPath = url.pathname + url.search;
          void resolveAssignedServicePushPath({
            type: pushType,
            relatedId: pushRelatedId,
          }).then((destination) => {
            setLocation(destination ?? fallbackPath);
          });
          return;
        }
        const path = url.pathname + url.search;
        if (path && path !== "/") setLocation(path);
      } catch {}
    };

    (async () => {
      try {
        // SystemBars usa la API edge-to-edge moderna para fijar iconos claros
        // sin las llamadas de color de ventana obsoletas en Android 15+.
        await SystemBars.setStyle({ style: SystemBarsStyle.Dark });
        cleanupFns.push(() => {});
      } catch {}

      try {
        // App — botón Atrás de Android + deep links
        const { App } = await import("@capacitor/app");

        const backHandler = await App.addListener("backButton", ({ canGoBack }) => {
          if (canGoBack) {
            window.history.back();
          } else if (location !== "/") {
            setLocation("/");
          } else {
            App.exitApp();
          }
        });

        const urlHandler = await App.addListener("appUrlOpen", (data) => {
          navigateFromUrl(data.url);
        });

        // Cold start: la app se abrió desde el deep link de "Contestar" estando
        // cerrada. appUrlOpen no se dispara en arranque en frío, así que leemos
        // la URL de lanzamiento manualmente.
        try {
          const launch = await App.getLaunchUrl();
          if (launch?.url) navigateFromUrl(launch.url);
        } catch {}

        const resumeHandler = await App.addListener("resume", async () => {
          try {
            await SystemBars.setStyle({ style: SystemBarsStyle.Dark });
          } catch {}
        });

        cleanupFns.push(() => {
          backHandler.remove();
          urlHandler.remove();
          resumeHandler.remove();
        });
      } catch {}
    })();

    return () => {
      cleanupFns.forEach((fn) => fn());
    };
  }, []);
}

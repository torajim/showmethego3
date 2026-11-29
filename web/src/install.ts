import { useEffect, useState } from "react";

/** Chrome·삼성 인터넷 등이 보내는 설치 프롬프트 이벤트(표준 타입에 없음). */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    listeners.forEach((f) => f());
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    listeners.forEach((f) => f());
  });
}

export function isStandalone(): boolean {
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/** iPhone·iPad 사파리는 설치 프롬프트가 없어 '공유 → 홈 화면에 추가'를 안내해야 한다. */
export function isIosSafari(ua: string = navigator.userAgent): boolean {
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && "ontouchend" in document);
  return ios && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|KAKAOTALK|NAVER|Instagram|FBAN/.test(ua);
}

export type InstallMode = "prompt" | "ios" | null;

/** 지금 보여줄 수 있는 설치 방법. 이미 앱으로 열었거나 방법이 없으면 null. */
export function useInstall(): { mode: InstallMode; install: () => Promise<boolean> } {
  const [, bump] = useState(0);
  useEffect(() => {
    const f = () => bump((n) => n + 1);
    listeners.add(f);
    return () => {
      listeners.delete(f);
    };
  }, []);
  const mode: InstallMode = isStandalone() ? null : deferred ? "prompt" : isIosSafari() ? "ios" : null;
  const install = async () => {
    if (!deferred) return false;
    const e = deferred;
    deferred = null;
    await e.prompt();
    const { outcome } = await e.userChoice;
    bump((n) => n + 1);
    return outcome === "accepted";
  };
  return { mode, install };
}

/** 운영 빌드에서만 서비스 워커를 등록한다(개발 서버 캐시 꼬임 방지). */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {
      /* 오프라인 지원만 빠질 뿐 앱은 동작한다 */
    });
  });
}

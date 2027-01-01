"use client";

import { useEffect, useState } from "react";

export type TelegramThemeParams = {
  bg_color?: string;
  secondary_bg_color?: string;
  text_color?: string;
  hint_color?: string;
  link_color?: string;
  button_color?: string;
  button_text_color?: string;
  destructive_text_color?: string;
  header_bg_color?: string;
  accent_text_color?: string;
  section_bg_color?: string;
  section_separator_color?: string;
  subtitle_text_color?: string;
  section_header_text_color?: string;
};

export type TelegramHaptic = {
  impactOccurred?: (style: "light" | "medium" | "heavy" | "rigid" | "soft") => void;
  notificationOccurred?: (type: "error" | "success" | "warning") => void;
  selectionChanged?: () => void;
};

export type TelegramButton = {
  setText?: (text: string) => void;
  show?: () => void;
  hide?: () => void;
  enable?: () => void;
  disable?: () => void;
  onClick?: (handler: () => void) => void;
  offClick?: (handler: () => void) => void;
};

export type TelegramWebApp = {
  initData: string;
  initDataUnsafe?: {
    user?: { id?: number; first_name?: string; last_name?: string; username?: string };
    start_param?: string;
  };
  colorScheme?: "light" | "dark";
  themeParams?: TelegramThemeParams;
  platform?: string;
  version?: string;
  ready?: () => void;
  expand?: () => void;
  close?: () => void;
  openTelegramLink?: (url: string) => void;
  openLink?: (url: string) => void;
  showAlert?: (message: string) => void;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  HapticFeedback?: TelegramHaptic;
  MainButton?: TelegramButton;
  BackButton?: TelegramButton;
};

declare global {
  interface Window {
    Telegram?: { WebApp?: TelegramWebApp };
  }
}

/**
 * Загружает Telegram WebApp SDK (скрипт подключается в layout) и сообщает,
 * открыто ли приложение внутри Telegram.
 */
export function useTelegramWebApp() {
  const [webApp, setWebApp] = useState<TelegramWebApp | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let attempts = 0;

    const detect = () => {
      if (stopped) return;
      const app = window.Telegram?.WebApp;
      if (app) {
        try {
          app.ready?.();
          app.expand?.();
        } catch {
          // SDK может быть заглушкой вне Telegram — игнорируем
        }
        setWebApp(app);
        setChecked(true);
        return;
      }
      attempts += 1;
      if (attempts > 10) {
        setChecked(true);
        return;
      }
      timer = setTimeout(detect, 90);
    };

    detect();

    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
    };
  }, []);

  return { webApp, checked, isTelegram: Boolean(webApp?.initData) };
}

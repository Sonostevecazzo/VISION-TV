import { Capacitor, registerPlugin, type PluginListenerHandle } from "@capacitor/core";

export type NativePlayerBounds = {
  left: number;
  top: number;
  width: number;
  height: number;
};

export type NativePlayerPlugin = {
  play(options: {
    url: string;
    headers?: Record<string, string>;
  } & NativePlayerBounds): Promise<void>;
  resize(bounds: NativePlayerBounds): Promise<void>;
  pause(): Promise<void>;
  resume(): Promise<void>;
  setMuted(options: { muted: boolean }): Promise<void>;
  setFullscreen(options: { enabled: boolean }): Promise<{ fullscreen: boolean }>;
  enterPictureInPicture(): Promise<void>;
  stop(): Promise<void>;
  saveXtreamCredentials(options: {server:string;username:string;password:string}): Promise<void>;
  getXtreamCredentials(): Promise<{saved:boolean;server:string;username:string;password:string}>;
  clearXtreamCredentials(): Promise<void>;
  addListener(
    eventName: "playerError",
    listenerFunc: (event: { code: string }) => void
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: "fullscreenChanged",
    listenerFunc: (event: { fullscreen: boolean }) => void
  ): Promise<PluginListenerHandle>;
};

export const NativePlayer = registerPlugin<NativePlayerPlugin>("NativePlayer");

export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";
}

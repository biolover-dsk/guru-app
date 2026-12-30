import { Capacitor } from '@capacitor/core'

/** True when running inside the Android (or iOS) Capacitor shell. */
export const isNative = (): boolean => Capacitor.isNativePlatform()

/** 'android' | 'ios' | 'web' */
export const platform = (): string => Capacitor.getPlatform()

export const isAndroid = (): boolean => platform() === 'android'
export const isWeb = (): boolean => !isNative()

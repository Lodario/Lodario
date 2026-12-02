'use client';

import { useSyncExternalStore } from 'react';
import { isNativeApp } from '@/lib/native-app';

const subscribe = () => () => {};
const getServerSnapshot = () => false;

export function useNativeApp() {
  return useSyncExternalStore(subscribe, isNativeApp, getServerSnapshot);
}

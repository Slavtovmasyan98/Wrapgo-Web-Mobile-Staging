import React from 'react';

let recovering = false;
const listeners = new Set();

export const setRecovering = (value) => {
  recovering = value;
  listeners.forEach((fn) => fn());
};

export const useRecovering = () =>
  React.useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => recovering,
  );

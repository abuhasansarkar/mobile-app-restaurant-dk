import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { io, type Socket } from 'socket.io-client';
import { currentGuest, currentSession, onIdentity, origin, socketAuth, useGuest, useSession } from './client';

/**
 * One live connection. The server checks the token when connecting and every minute after, so a
 * new token is fetched for each (re)connect. Events only say "something changed"; the screens
 * always read the new state over REST.
 */
let socket: Socket | null = null;
let who = '';
function connection(identity: string): Socket {
  if (socket && who === identity) return socket;
  close();
  who = identity;
  socket = io(origin + '/rt', {
    path: '/socket.io',
    transports: ['websocket'],
    auth: (send) => {
      socketAuth().then(
        (auth) => send(auth ?? {}),
        () => send({}),
      );
    },
    reconnectionDelay: 1500,
    reconnectionDelayMax: 20000,
  });
  const current = socket;
  // The server closes a connection whose token ran out, and refuses one without a valid token.
  // Socket.IO does not reconnect by itself after either.
  const again = () => setTimeout(() => socket === current && !current.connected && current.connect(), 3000);
  current.on('disconnect', (reason) => {
    if (reason === 'io server disconnect') again();
  });
  let refused = 0;
  current.on('connect', () => {
    refused = 0;
  });
  current.on('connect_error', () => {
    if (!current.active && ++refused < 4) again();
  });
  return current;
}
function close() {
  socket?.disconnect();
  socket = null;
  who = '';
}
AppState.addEventListener('change', (s) => {
  // Phones freeze background sockets; reconnect on return instead of trusting a dead one.
  if (s === 'active' && socket && !socket.connected) socket.connect();
});

/** Calls `onChange` for these events and after every reconnect, while the screen is open. */
export function useLive(events: string[], onChange: () => void, room?: string, enabled = true) {
  const user = useSession()?.user.id,
    guest = useGuest()?.phone;
  const identity = user ?? guest ?? '';
  const fn = useRef(onChange);
  useEffect(() => {
    fn.current = onChange;
  }, [onChange]);
  const names = events.join(' ');
  useFocusEffect(
    useCallback(() => {
      if (!identity || !enabled) return;
      const s = connection(identity);
      const change = () => fn.current();
      const join = () => {
        if (room) s.emit('join', { room });
        change();
      };
      s.on('connect', join);
      names.split(' ').forEach((e) => s.on(e, change));
      if (s.connected && room) s.emit('join', { room });
      return () => {
        s.off('connect', join);
        names.split(' ').forEach((e) => s.off(e, change));
        if (room && s.connected) s.emit('leave', { room });
      };
    }, [identity, names, room, enabled]),
  );
}
// Signing out or switching account must not leave the old person's connection open.
onIdentity(() => {
  if (who && who !== (currentSession()?.user.id ?? currentGuest()?.phone ?? '')) close();
});

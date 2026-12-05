/*
 * Salas en directo entre dos aparatos, sobre los canales de «broadcast» de Supabase Realtime: los
 * mensajes van de uno a otro y no se guardan en ninguna tabla. Se habla el protocolo a mano.
 */
const URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const hasRooms = !!URL && !!KEY;

export interface Room {
  send: (event: string, payload: object) => void;
  close: () => void;
}

/** Entra en la sala `name`. Si se cae la conexión, vuelve a entrar solo. */
export function openRoom(name: string, onMessage: (event: string, payload: unknown) => void, onJoined: (joined: boolean) => void): Room {
  const topic = `realtime:botin-${name}`;
  let socket: WebSocket | undefined;
  let joined = false;
  let closed = false;
  let ref = 1;
  let beat: ReturnType<typeof setInterval> | undefined;
  let retry: ReturnType<typeof setTimeout> | undefined;

  const post = (to: string, event: string, payload: object) => {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ topic: to, event, payload, ref: String(++ref), join_ref: '1' }));
  };

  const connect = () => {
    socket = new WebSocket(`${URL!.replace(/^http/, 'ws')}/realtime/v1/websocket?apikey=${encodeURIComponent(KEY!)}&vsn=1.0.0`);
    socket.onopen = () => {
      post(topic, 'phx_join', { config: { broadcast: { ack: false, self: false }, presence: { key: '' }, postgres_changes: [], private: false } });
      beat = setInterval(() => post('phoenix', 'heartbeat', {}), 25_000);
    };
    socket.onmessage = (e) => {
      let message: { topic: string; event: string; payload: { status?: string; event?: string; payload?: unknown } };
      try {
        message = JSON.parse(String(e.data));
      } catch {
        return;
      }
      if (message.topic !== topic) return;
      if (message.event === 'phx_reply' && !joined && message.payload.status === 'ok') {
        joined = true;
        onJoined(true);
      } else if (message.event === 'broadcast' && message.payload.event) onMessage(message.payload.event, message.payload.payload);
      else if (message.event === 'phx_error' || message.event === 'phx_close') socket?.close();
    };
    socket.onclose = () => {
      clearInterval(beat);
      joined = false;
      if (closed) return;
      onJoined(false);
      retry = setTimeout(connect, 1500);
    };
  };
  connect();

  return {
    send: (event, payload) => {
      if (joined) post(topic, 'broadcast', { type: 'broadcast', event, payload });
    },
    close: () => {
      closed = true;
      clearTimeout(retry);
      clearInterval(beat);
      socket?.close();
    },
  };
}

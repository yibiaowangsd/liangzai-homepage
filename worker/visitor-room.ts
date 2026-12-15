// The room uses only live WebSockets. Hibernation preserves the small private
// attachment on each connection, never a transcript or a list in the database.
type Guest = { token: string; alias: string; last: number };
type Peer = WebSocket & {
  serializeAttachment(value: Guest): void;
  deserializeAttachment(): Guest | null;
};
interface RoomState {
  acceptWebSocket(socket: Peer): void;
  getWebSockets(): Peer[];
  setWebSocketAutoResponse(pair: unknown): void;
}
declare const WebSocketPair: new () => { 0: WebSocket; 1: Peer };
declare const WebSocketRequestResponsePair: new (request: string, response: string) => unknown;

export interface VisitorBindings {
  VISITOR_ROOM?: { idFromName(name: string): unknown; get(id: unknown): { fetch(request: Request): Promise<Response> } };
  VISITOR_CONNECT_LIMIT?: { limit(options: { key: string }): Promise<{ success: boolean }> };
}

const reject = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });

export async function connectVisitors(request: Request, env: VisitorBindings) {
  if (request.method !== "GET" || request.headers.get("Upgrade")?.toLowerCase() !== "websocket") return reject(426);
  if (request.headers.get("Origin") !== new URL(request.url).origin) return reject(403);
  if (!env.VISITOR_ROOM) return reject(503);
  const key = request.headers.get("CF-Connecting-IP") || "local";
  if (env.VISITOR_CONNECT_LIMIT && !(await env.VISITOR_CONNECT_LIMIT.limit({ key })).success) return reject(429);
  const room = env.VISITOR_ROOM;
  return room.get(room.idFromName("visitors-v1")).fetch(request);
}

const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
const maxPeers = 400;
const algorithms = ["Kyber", "Falcon", "Saber", "Frodo", "Dilithium", "SPHINCS", "Aigis", "LAC"];

function send(peer: Peer, data: string) {
  try { peer.send(data); } catch { /* A departing tab must not interrupt other deliveries. */ }
}

export class VisitorRoom {
  private state: RoomState;
  private joining = new Map<Peer, ReturnType<typeof setTimeout>>();

  constructor(state: RoomState) {
    this.state = state;
    state.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }

  fetch() {
    if (this.state.getWebSockets().length >= maxPeers) return reject(503);
    const { 0: client, 1: server } = new WebSocketPair();
    this.state.acceptWebSocket(server);
    // Expire handshakes that never identify a session. Active connections
    // have no application timers so the room can hibernate.
    this.joining.set(server, setTimeout(() => {
      this.joining.delete(server);
      if (!server.deserializeAttachment()) server.close(1008, "Join timeout");
    }, 12000));
    return new Response(null, { status: 101, webSocket: client } as ResponseInit);
  }

  private endHandshake(socket: Peer) {
    clearTimeout(this.joining.get(socket));
    this.joining.delete(socket);
  }

  private members(except?: Peer) {
    const sockets = new Map<Peer, Guest>();
    for (const socket of this.state.getWebSockets()) {
      if (socket === except || socket.readyState !== 1) continue;
      const guest = socket.deserializeAttachment();
      if (guest) sockets.set(socket, guest);
    }
    return sockets;
  }

  private presence(members: Map<Peer, Guest>) {
    const count = new Set(Array.from(members.values(), guest => guest.token)).size;
    const payload = JSON.stringify({ type: "presence", count });
    for (const peer of members.keys()) send(peer, payload);
  }

  private join(socket: Peer, token: string) {
    const members = this.members();
    const guests = Array.from(members.values());
    this.endHandshake(socket);
    const tabs = guests.filter(g => g.token === token);
    if (tabs.length >= 12) return socket.close(1008, "Tab limit");
    let guest = tabs[0];
    if (!guest) {
      // The public name is never derived from the private browser token.
      let alias: string;
      do {
        const id = crypto.randomUUID();
        alias = algorithms[parseInt(id[0], 16) % algorithms.length] + " · " + id.slice(1, 5).toUpperCase();
      } while (guests.some(g => g.alias === alias));
      guest = { token, alias, last: 0 };
    }
    socket.serializeAttachment(guest);
    members.set(socket, guest);
    send(socket, JSON.stringify({ type: "welcome", alias: guest.alias }));
    this.presence(members);
  }

  webSocketMessage(socket: Peer, raw: string | ArrayBuffer) {
    if (typeof raw !== "string" || raw.length > 1800) return socket.close(1009, "Invalid frame");
    let message;
    try { message = JSON.parse(raw); } catch { return socket.close(1007, "Invalid JSON"); }
    const guest = socket.deserializeAttachment();
    if (!guest) {
      if (message?.type !== "join" || typeof message.token !== "string" ||
        !uuid.test(message.token))
        return socket.close(1008, "Missing session");
      return this.join(socket, message.token);
    }
    if (message?.type !== "say" || typeof message.text !== "string" || typeof message.id !== "string" || !uuid.test(message.id)) return socket.close(1008, "Invalid message");
    const text = message.text.replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu, " ").trim();
    if (!text || text.length > 280) return send(socket, '{"type":"invalid"}');
    const now = Date.now();
    if (now - guest.last < 1500) return send(socket, '{"type":"slow"}');
    const event = { type: "message", alias: guest.alias, text, time: now };
    const payload = JSON.stringify(event);
    for (const [peer, other] of this.members()) {
      if (other.token === guest.token) peer.serializeAttachment({ ...other, last: now });
      send(peer, peer === socket ? JSON.stringify({ ...event, id: message.id }) : payload);
    }
  }

  webSocketClose(socket: Peer, code: number) {
    this.endHandshake(socket);
    if (code !== 1006) socket.close(1000, "Goodbye");
    this.presence(this.members(socket));
  }

  webSocketError(socket: Peer) {
    this.endHandshake(socket);
    socket.close(1011, "Disconnected");
    this.presence(this.members(socket));
  }
}

import type { RoomConnection, VideoSignal } from './realtime';

type VideoRole = 'paciente' | 'profesional' | 'interprete';
interface Peer {
  pc: RTCPeerConnection;
  role: VideoRole;
  audio: RTCRtpSender | null;
  video: RTCRtpSender | null;
  ready: Promise<void>;
  queue: Promise<void>;
  candidates: RTCIceCandidateInit[];
  started: boolean;
}

/** WebRTC usa el canal de la sala para negociar; la cámara y el audio viajan entre navegadores. */
export function createVideoCall(options: {
  connection: RoomConnection;
  role: VideoRole;
  name: string;
  onStream: (role: VideoRole, stream: MediaStream | null) => void;
  onPeer: (role: VideoRole, name: string, connected: boolean) => void;
  onStatus: (message: string) => void;
}) {
  const id = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const peers = new Map<string, Peer>();
  let stream: MediaStream | null = null;
  let closed = false;

  function send(accion: VideoSignal['accion'], destino?: string, data: Partial<VideoSignal> = {}) {
    if (closed) return;
    options.connection.send({ tipo: 'video-signal', desde: id, destino, rol: options.role, nombre: options.name, accion, ...data });
  }

  function peerFor(remoteId: string, role: VideoRole, name: string): Peer {
    const old = peers.get(remoteId);
    if (old) return old;
    const pc = new RTCPeerConnection();
    // Solo quien inicia crea las líneas de medios. El otro usa las recibidas en la oferta.
    const audio = id < remoteId ? pc.addTransceiver('audio', { direction: 'sendrecv' }).sender : null;
    const video = id < remoteId ? pc.addTransceiver('video', { direction: 'sendrecv' }).sender : null;
    const peer: Peer = { pc, role, audio, video, candidates: [], queue: Promise.resolve(), started: false,
      ready: Promise.all([audio?.replaceTrack(stream?.getAudioTracks()[0] ?? null), video?.replaceTrack(stream?.getVideoTracks()[0] ?? null)]).then(() => undefined) };
    peers.set(remoteId, peer);
    pc.onicecandidate = (event) => { if (event.candidate) send('candidato', remoteId, { candidato: event.candidate.toJSON() }); };
    const remoteStream = new MediaStream();
    pc.ontrack = (event) => {
      if (!remoteStream.getTracks().some((track) => track.id === event.track.id)) remoteStream.addTrack(event.track);
      options.onStream(role, remoteStream);
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') {
        options.onPeer(role, name, true);
        options.onStatus('Conexión entre dispositivos establecida.');
      } else if (pc.connectionState === 'failed') {
        options.onStatus('No se pudo conectar el video. Comprueba la red y pulsa Reintentar conexión.');
      } else if (pc.connectionState === 'disconnected') {
        options.onStatus('La conexión de video se interrumpió. Puedes reintentar.');
      }
    };
    return peer;
  }

  function enqueue(peer: Peer, task: () => Promise<void>) {
    peer.queue = peer.queue.then(task).catch(() => { options.onStatus('No se pudo conectar el video. Comprueba los permisos y reintenta.'); });
  }

  function startOffer(remoteId: string, peer: Peer) {
    if (peer.started || id > remoteId) return;
    peer.started = true;
    enqueue(peer, async () => {
      await peer.ready;
      await peer.pc.setLocalDescription(await peer.pc.createOffer());
      send('oferta', remoteId, { descripcion: peer.pc.localDescription!.toJSON() });
    });
  }

  async function flushCandidates(peer: Peer) {
    for (const candidate of peer.candidates.splice(0)) await peer.pc.addIceCandidate(candidate);
  }

  function handle(signal: VideoSignal) {
    if (closed || signal.desde === id || (signal.destino && signal.destino !== id)) return;
    if (!['paciente', 'profesional', 'interprete'].includes(signal.rol)) return;
    const role = signal.rol as VideoRole;
    if (signal.accion === 'salir') {
      const old = peers.get(signal.desde);
      if (old) { old.pc.close(); peers.delete(signal.desde); options.onStream(old.role, null); options.onPeer(old.role, signal.nombre, false); }
      return;
    }
    const peer = peerFor(signal.desde, role, signal.nombre);
    if (signal.accion === 'hola') {
      options.onPeer(role, signal.nombre, true);
      send('respuesta', signal.desde);
      startOffer(signal.desde, peer);
    } else if (signal.accion === 'respuesta') {
      options.onPeer(role, signal.nombre, true);
      startOffer(signal.desde, peer);
    } else if (signal.accion === 'oferta' && signal.descripcion?.type === 'offer') {
      enqueue(peer, async () => {
        await peer.ready;
        await peer.pc.setRemoteDescription(signal.descripcion!);
        for (const transceiver of peer.pc.getTransceivers()) {
          transceiver.direction = 'sendrecv';
          if (transceiver.receiver.track.kind === 'audio') peer.audio = transceiver.sender;
          if (transceiver.receiver.track.kind === 'video') peer.video = transceiver.sender;
        }
        await Promise.all([peer.audio?.replaceTrack(stream?.getAudioTracks()[0] ?? null), peer.video?.replaceTrack(stream?.getVideoTracks()[0] ?? null)]);
        await flushCandidates(peer);
        await peer.pc.setLocalDescription(await peer.pc.createAnswer());
        send('aceptar', signal.desde, { descripcion: peer.pc.localDescription!.toJSON() });
      });
    } else if (signal.accion === 'aceptar' && signal.descripcion?.type === 'answer') {
      enqueue(peer, async () => { await peer.pc.setRemoteDescription(signal.descripcion!); await flushCandidates(peer); });
    } else if (signal.accion === 'candidato' && signal.candidato) {
      enqueue(peer, async () => {
        if (peer.pc.remoteDescription) await peer.pc.addIceCandidate(signal.candidato!);
        else peer.candidates.push(signal.candidato!);
      });
    }
  }

  return {
    start(local: MediaStream | null) { stream = local; send('hola'); },
    handle,
    async setStream(local: MediaStream | null) {
      stream = local;
      await Promise.all([...peers.values()].flatMap((p) => [p.audio?.replaceTrack(local?.getAudioTracks()[0] ?? null), p.video?.replaceTrack(local?.getVideoTracks()[0] ?? null)]));
    },
    restart() {
      send('salir');
      peers.forEach((peer) => { peer.pc.close(); options.onStream(peer.role, null); });
      peers.clear();
      options.onStatus('Buscando a la otra persona…');
      send('hola');
    },
    close() { send('salir'); closed = true; peers.forEach((peer) => peer.pc.close()); peers.clear(); },
  };
}

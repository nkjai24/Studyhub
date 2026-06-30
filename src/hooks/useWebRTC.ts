import { useEffect, useRef, useCallback, useState } from 'react';
import { getSocket } from '@/lib/socket-client';

interface PeerConnection {
  connection: RTCPeerConnection;
  stream: MediaStream | null;
}

export const useWebRTC = (roomId: string, userId: string, type: 'voice' | 'video', localStream: MediaStream | null) => {
  const socket = getSocket();
  const peers = useRef<Map<string, PeerConnection>>(new Map());
  const [remoteStreams, setRemoteStreams] = useState<Map<string, MediaStream>>(new Map());

  const createPeerConnection = useCallback((targetId: string, isCaller: boolean) => {
    const pc = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
    });

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        socket.emit(`${type}-signal`, { roomId, targetId, signal: { candidate: event.candidate }, callerId: userId });
      }
    };

    pc.ontrack = (event) => {
      console.log(`[WebRTC] Received track from ${targetId}`, event.streams[0]);
      setRemoteStreams(prev => {
        const next = new Map(prev);
        next.set(targetId, event.streams[0]);
        return next;
      });
    };

    if (localStream) {
      localStream.getTracks().forEach(track => {
        pc.addTrack(track, localStream);
      });
    }

    peers.current.set(targetId, { connection: pc, stream: null });
    return pc;
  }, [roomId, userId, type, localStream, socket]);

  // Update tracks when localStream changes
  useEffect(() => {
    if (!localStream) return;
    
    peers.current.forEach(({ connection }) => {
      const senders = connection.getSenders();
      localStream.getTracks().forEach(track => {
        const sender = senders.find(s => s.track?.kind === track.kind);
        if (sender) {
          sender.replaceTrack(track);
        } else {
          connection.addTrack(track, localStream);
        }
      });
    });
  }, [localStream]);

  useEffect(() => {
    if (!roomId || !userId) return;

    const handleSignal = async (data: { signal: any, callerId: string }) => {
      const { signal, callerId } = data;
      let pc = peers.current.get(callerId)?.connection;

      if (!pc) {
        pc = createPeerConnection(callerId, false);
      }

      try {
        if (signal.sdp) {
          await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
          if (signal.sdp.type === 'offer') {
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            socket.emit(`${type}-signal`, { roomId, targetId: callerId, signal: { sdp: answer }, callerId: userId });
          }
        } else if (signal.candidate) {
          await pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
        }
      } catch (err) {
        console.error("[WebRTC] Signaling error:", err);
      }
    };

    const handleParticipants = async (participants: any[]) => {
      console.log(`[WebRTC] ${type} participants updated:`, participants);
      for (const p of participants) {
        if (p.userId !== userId && !peers.current.has(p.userId)) {
          // Initiate connection to new participant
          const pc = createPeerConnection(p.userId, true);
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          socket.emit(`${type}-signal`, { roomId, targetId: p.userId, signal: { sdp: offer }, callerId: userId });
        }
      }
      
      // Cleanup peers who left
      const activeIds = participants.map(p => p.userId);
      peers.current.forEach((peer, id) => {
        if (!activeIds.includes(id)) {
          peer.connection.close();
          peers.current.delete(id);
          setRemoteStreams(prev => {
            const next = new Map(prev);
            next.delete(id);
            return next;
          });
        }
      });
    };

    socket.on(`${type}-signal`, handleSignal);
    socket.on(`${type}-participants-updated`, handleParticipants);

    return () => {
      socket.off(`${type}-signal`, handleSignal);
      socket.off(`${type}-participants-updated`, handleParticipants);
      peers.current.forEach(peer => peer.connection.close());
      peers.current.clear();
      setRemoteStreams(new Map());
    };
  }, [roomId, userId, type, createPeerConnection, socket]);

  return { remoteStreams };
};

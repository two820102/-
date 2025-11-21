import { NetworkMessage } from '../types';

const CHANNEL_NAME = 'pool_party_sync_v1';

class CommsService {
  private channel: BroadcastChannel;
  private listeners: ((msg: NetworkMessage) => void)[] = [];

  constructor() {
    this.channel = new BroadcastChannel(CHANNEL_NAME);
    this.channel.onmessage = (event) => {
      this.notify(event.data as NetworkMessage);
    };
  }

  public send(message: NetworkMessage) {
    this.channel.postMessage(message);
  }

  public subscribe(callback: (msg: NetworkMessage) => void) {
    this.listeners.push(callback);
    return () => {
      this.listeners = this.listeners.filter(l => l !== callback);
    };
  }

  private notify(message: NetworkMessage) {
    this.listeners.forEach(l => l(message));
  }
  
  public close() {
      this.channel.close();
  }
}

export const comms = new CommsService();
import { Server } from '@hocuspocus/server';

export default class CollaborationWebSocketServer {
  private server: Server | undefined;

  constructor(private readonly port: number) {}

  async start(): Promise<void> {
    this.server = new Server({
      address: '0.0.0.0',
      name: 'bpmn-collab',
      port: this.port,
      quiet: true,
    });

    await this.server.listen();
  }

  async stop(): Promise<void> {
    const server = this.server;
    this.server = undefined;
    await server?.destroy();
  }
}

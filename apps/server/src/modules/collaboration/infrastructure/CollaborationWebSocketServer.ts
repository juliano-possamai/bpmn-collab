import { Server } from '@hocuspocus/server';
import { BpmnElementState, findOrphanConnectionIds } from '../domain/BpmnGraphIntegrity.js';
import IdentityAccessService from '../../identity-access/application/IdentityAccessService.js';

export default class CollaborationWebSocketServer {
  private server: Server | undefined;

  constructor(
    private readonly port: number,
    private readonly identityAccess: IdentityAccessService,
    private readonly logAuthenticationFailure: (documentName: string) => void,
  ) {}

  async start(): Promise<void> {
    this.server = new Server({
      address: '0.0.0.0',
      name: 'bpmn-collab',
      port: this.port,
      quiet: true,
      onAuthenticate: async ({ token, documentName }) => {
        try {
          const identity = await this.identityAccess.authorizeDocument(token, documentName);
          return { userId: identity.id, username: identity.username };
        } catch (error) {
          this.logAuthenticationFailure(documentName);
          throw error;
        }
      },
      onChange: async ({ document }) => {
        const elements = document.getMap<BpmnElementState>('bpmn-elements');
        const orphanIds = findOrphanConnectionIds(elements.values());
        if (orphanIds.length === 0) return;

        document.transact(() => {
          for (const orphanId of orphanIds) elements.delete(orphanId);
        }, 'bpmn-integrity-reconciliation');
      },
    });

    await this.server.listen();
  }

  async stop(): Promise<void> {
    const server = this.server;
    this.server = undefined;
    await server?.destroy();
  }
}

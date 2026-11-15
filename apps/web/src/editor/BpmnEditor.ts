import BpmnModeler from 'bpmn-js/lib/Modeler';
import BpmnCollaboration from '../collaboration/BpmnCollaboration';
import BpmnModelerAdapter from '../collaboration/BpmnModelerAdapter';
import createHocuspocusProvider from '../collaboration/HocuspocusProviderFactory';

export default class BpmnEditor {
  private readonly modeler: BpmnModeler;
  private readonly status: HTMLElement;
  private readonly collaborationStatus: HTMLElement;
  private readonly importInput: HTMLInputElement;
  private readonly initialLoad: Promise<void>;
  private collaboration: BpmnCollaboration | undefined;

  constructor(private readonly root: HTMLElement, private readonly accessToken: string) {
    const canvas = root.querySelector<HTMLElement>('#canvas');
    const status = root.querySelector<HTMLElement>('#editor-status');
    const collaborationStatus = root.querySelector<HTMLElement>('#collaboration-status');
    const importInput = root.querySelector<HTMLInputElement>('#import-file');

    if (!canvas || !status || !collaborationStatus || !importInput) {
      throw new Error('BPMN editor markup is incomplete.');
    }

    this.status = status;
    this.collaborationStatus = collaborationStatus;
    this.importInput = importInput;
    this.modeler = new BpmnModeler({ container: canvas });

    root.querySelector('#import-button')?.addEventListener('click', () => {
      this.importInput.click();
    });
    root.querySelector('#export-button')?.addEventListener('click', () => {
      void this.exportDiagram();
    });
    this.importInput.addEventListener('change', () => {
      void this.importSelectedFile();
    });

    window.addEventListener('pagehide', (event) => {
      if (!event.persisted) {
        this.collaboration?.destroy();
        this.modeler.destroy();
      }
    });
    this.initialLoad = this.loadStarterDiagram();
    void this.initialLoad.then(() => {
      this.collaboration = new BpmnCollaboration(
        new BpmnModelerAdapter(this.modeler),
        this.accessToken,
        (message) => {
          this.collaborationStatus.textContent = message;
        },
        createHocuspocusProvider,
      );
    });

    root.querySelector('#sign-out-button')?.addEventListener('click', () => window.location.reload());
  }

  private async loadStarterDiagram(): Promise<void> {
    try {
      const response = await fetch('/starter.bpmn');
      if (!response.ok) {
        throw new Error(`Starter diagram request failed: ${response.status}`);
      }

      await this.replaceDiagram(await response.text());
      this.setStatus('Starter diagram loaded.');
    } catch {
      this.setStatus('Could not load the starter BPMN diagram.');
    }
  }

  private async importSelectedFile(): Promise<void> {
    const file = this.importInput.files?.[0];
    if (!file) return;

    try {
      await this.initialLoad;
      await this.replaceDiagram(await file.text());
      this.collaboration?.syncLocalState();
      this.setStatus('Diagram imported successfully.');
    } catch {
      this.setStatus('Could not import BPMN XML. Check that the file is valid.');
    } finally {
      this.importInput.value = '';
    }
  }

  private async replaceDiagram(xml: string): Promise<void> {
    await this.modeler.importXML(xml);
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

    const canvas = this.modeler.get('canvas') as {
      viewbox: (box?: {
        x: number;
        y: number;
        width: number;
        height: number;
      }) => {
        inner: { x: number; y: number; width: number; height: number };
        outer: { width: number; height: number };
      };
    };
    const { inner, outer } = canvas.viewbox();
    const scale = Math.min(outer.width / inner.width, outer.height / inner.height) * 0.8;
    const width = outer.width / scale;
    const height = outer.height / scale;

    canvas.viewbox({
      x: inner.x + inner.width / 2 - width / 2,
      y: inner.y + inner.height / 2 - height / 2,
      width,
      height,
    });
  }

  private async exportDiagram(): Promise<void> {
    try {
      const { xml } = await this.modeler.saveXML({ format: true });
      if (!xml) throw new Error('The BPMN modeler returned empty XML.');

      const url = URL.createObjectURL(new Blob([xml], { type: 'application/xml' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'diagram.bpmn';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      this.setStatus('Diagram exported successfully.');
    } catch {
      this.setStatus('Could not export BPMN XML.');
    }
  }

  private setStatus(message: string): void {
    this.status.textContent = message;
  }
}

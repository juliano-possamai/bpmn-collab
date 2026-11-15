import BpmnEditor from './editor/BpmnEditor';
import './editor/editor.css';

const editorRoot = document.querySelector<HTMLElement>('#editor');

if (editorRoot) {
  new BpmnEditor(editorRoot);
}

const backendStatus = document.querySelector<HTMLParagraphElement>('#backend-status');

if (backendStatus) {
  void fetch('/api/health')
    .then(async (response) => {
      const health = (await response.json()) as { status: string; database?: string };
      backendStatus.textContent = response.ok
        ? `Backend: ${health.status}; MongoDB: ${health.database}`
        : 'Backend or MongoDB unavailable';
    })
    .catch(() => {
      backendStatus.textContent = 'Could not reach the backend';
    });
}

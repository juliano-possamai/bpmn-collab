import BpmnEditor from './editor/BpmnEditor';
import './editor/editor.css';

const editorRoot = document.querySelector<HTMLElement>('#editor');
const loginPanel = document.querySelector<HTMLElement>('#login-panel');
const loginForm = document.querySelector<HTMLFormElement>('#login-form');
const loginStatus = document.querySelector<HTMLElement>('#login-status');
const loginSubmit = document.querySelector<HTMLButtonElement>('#login-submit');

if (editorRoot && loginPanel && loginForm && loginStatus && loginSubmit) {
  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    loginStatus.textContent = '';
    loginSubmit.disabled = true;

    const formData = new FormData(loginForm);
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: formData.get('username'),
          password: formData.get('password'),
        }),
      });
      const result = await response.json() as {
        accessToken?: string;
        error?: string;
      };

      if (!response.ok || !result.accessToken) {
        loginStatus.textContent = result.error ?? 'Sign in failed.';
        return;
      }

      loginForm.reset();
      loginPanel.hidden = true;
      editorRoot.hidden = false;
      new BpmnEditor(editorRoot, result.accessToken);
    } catch {
      loginStatus.textContent = 'Could not reach the authentication service.';
    } finally {
      loginSubmit.disabled = false;
    }
  });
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

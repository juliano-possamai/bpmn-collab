const statusElement = document.querySelector<HTMLParagraphElement>('#backend-status');

if (statusElement) {
  void (async () => {
    try {
      const response = await fetch('/api/health');
      const health = (await response.json()) as { status: string; database?: string };
      statusElement.textContent = response.ok
        ? `Backend: ${health.status}; MongoDB: ${health.database}`
        : 'Backend or MongoDB unavailable';
    } catch {
      statusElement.textContent = 'Could not reach the backend';
    }
  })();
}

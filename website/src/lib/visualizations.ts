type Step = { label: string; description: string; state?: string };
type Visualization = { title: string; steps: Step[] };

/** Upgrade authored, validated JSON steps without executing author-supplied scripts. */
export function mountVisualizations(): void {
  document.querySelectorAll<HTMLElement>('.step-visualization[data-viz]').forEach((host) => {
    try {
      const encoded = host.dataset.viz ?? '';
      const bytes = Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0));
      const data = JSON.parse(new TextDecoder().decode(bytes)) as Visualization;
      let index = 0;

      const heading = document.createElement('h3');
      heading.textContent = data.title;
      const counter = document.createElement('span');
      counter.className = 'visualization-counter';
      const label = document.createElement('strong');
      const description = document.createElement('p');
      const state = document.createElement('pre');
      const previous = document.createElement('button');
      const next = document.createElement('button');
      previous.type = next.type = 'button';
      previous.textContent = '← Previous step';
      next.textContent = 'Next step →';
      const controls = document.createElement('div');
      controls.className = 'visualization-controls';
      controls.append(previous, next);
      const current = document.createElement('div');
      current.className = 'visualization-current';
      current.setAttribute('aria-live', 'polite');
      current.append(label, description, state);
      host.replaceChildren(heading, counter, current, controls);
      host.setAttribute('role', 'region');
      host.setAttribute('aria-label', data.title);

      const render = () => {
        const step = data.steps[index];
        counter.textContent = `Step ${index + 1} of ${data.steps.length}`;
        label.textContent = step.label;
        description.textContent = step.description;
        state.textContent = step.state ?? '';
        state.hidden = !step.state;
        previous.disabled = index === 0;
        next.disabled = index === data.steps.length - 1;
      };
      previous.addEventListener('click', () => { index -= 1; render(); });
      next.addEventListener('click', () => { index += 1; render(); });
      render();
    } catch {
      host.textContent = 'This visualization could not load.';
    }
  });
}

// When WebGL would run in software, let the same data drive the 2D layer alone.
function accelerated() {
  const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return !!gl;
}

// A steady Townlet camera behind the diagram's own axes or labels.
function townDiagram(element, world, view = '3d') {
  const town = Townlet.createTown(element, { world, view, mode: 'day', board: false, motion: 'still' });
  const host = element.firstElementChild;
  host.style.minHeight = '0';
  const root = host.shadowRoot;
  if (!root.querySelector('canvas')) {
    town.destroy();
    return null;
  }
  const skin = document.createElement('style');
  skin.textContent = '.stage::after, .labels { display: none }';
  root.append(skin);
  return town;
}

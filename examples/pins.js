// Pin HTML controls to Townlet's projected labels, so they follow every move of
// the camera. Slotted controls keep the example's own styling and event handlers.
function townPins(host, ids) {
  const root = host.shadowRoot;
  if (!root.querySelector('canvas')) {
    // Both examples use six round plots. Without WebGL, pin the controls to the
    // same plots in a still of the 1440 × 720 view, in town.set order.
    const spots = [[720, 480], [443, 508], [997, 411], [923, 593], [517, 326], [646, 642], [794, 277]];
    const postcard = document.createElement('div');
    postcard.id = 'postcard';
    host.hidden = true;
    host.after(postcard);
    return (button, id) => {
      const [x, y] = spots[ids.indexOf(id) + 1];
      const spot = document.createElement('div');
      spot.style.cssText = `position:absolute; left:${x / 1440 * 100}%; top:${y / 720 * 100}%`;
      spot.append(button);
      postcard.append(spot);
    };
  }

  const labels = root.querySelector('.labels');
  labels.removeAttribute('aria-hidden');
  const skin = document.createElement('style');
  skin.textContent = `
    .labels .label {
      width: 1px; height: 1px; border: 0 !important; padding: 0 !important; opacity: 1 !important;
      pointer-events: none; background: none; transition: none;
    }
    .labels .label > b, .labels .label > p { display: none; }
    .labels .title { z-index: 1; }
  `;
  root.append(skin);
  return (button, id) => {
    const slot = document.createElement('slot');
    slot.name = button.slot = id || 'centre';
    labels.querySelector(`[data-id="${id}"]`).append(slot);
    button.addEventListener('click', (event) => event.stopPropagation());
    host.append(button);
  };
}

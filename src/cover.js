import { FramebufferTexture, Mesh, PlaneGeometry, ShaderMaterial, Vector2 } from 'three';
import { smooth } from './maths.js';

/** One world makes way for the next in this many seconds. */
export const FADE = 0.7;

/** A picture of the last world that lies over the next one and fades. It never leaves the graphics card, because reading it back takes a browser longer than drawing it. */
export class Cover {
  #left = FADE;
  /** Whether the next world can be drawn underneath without holding up the page. */ ready = false;

  constructor() {
    this.uniforms = { uPicture: { value: /** @type {FramebufferTexture | null} */ (null) }, uShare: { value: 1 } };
    this.mesh = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vSpot; void main() { vSpot = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: 'uniform sampler2D uPicture; uniform float uShare; varying vec2 vSpot; void main() { gl_FragColor = vec4(texture2D(uPicture, vSpot).rgb, uShare); }',
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 9;
  }

  get taken() {
    return this.uniforms.uPicture.value !== null;
  }

  /** Takes the picture that was drawn just now. @param {import('three').WebGLRenderer} renderer */
  take(renderer) {
    const { x, y } = renderer.getDrawingBufferSize(new Vector2());
    this.uniforms.uPicture.value = new FramebufferTexture(x, y);
    renderer.copyFramebufferToTexture(this.uniforms.uPicture.value);
  }

  /** @param {number} dt @returns {boolean} whether there is anything left to see */
  tick(dt) {
    this.#left -= dt;
    this.uniforms.uShare.value = smooth(Math.max(0, this.#left / FADE));
    return this.#left > 0;
  }

  dispose() {
    this.uniforms.uPicture.value?.dispose();
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

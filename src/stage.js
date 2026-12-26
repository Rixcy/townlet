import {
  Color, DirectionalLight, HalfFloatType, HemisphereLight, NoToneMapping, OrthographicCamera, PCFShadowMap, Scene,
  Vector2, Vector3, WebGLRenderer, WebGLRenderTarget,
} from 'three';
import { Air } from './air.js';
import { Around } from './around.js';
import { Cover } from './cover.js';
import { LOOP } from './kit.js';
import { Materials } from './materials.js';
import { Palette } from './palette.js';

/** Things on this layer are lamps. They are painted into the map of light instead of the picture. */
export const LAMPS = 1;

const FRONT = Math.PI / 4;
const mixed = (a, b, amount) => a + (b - a) * amount;

/**
 * @typedef {object} Framing what the camera looks at
 * @property {number} x @property {number} z
 * @property {number} size how much of the town fits between the middle and the top edge
 * @property {number} turn how far the viewer has walked around the town, in radians
 * @property {number} steep how steeply the viewer looks down, in radians
 * @property {number} above 0 shows a town that stands, 1 a flat map of it
 */

/** @param {HTMLCanvasElement} canvas */
export function createRenderer(canvas) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  renderer.toneMapping = NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.info.autoReset = false;
  // Asking for the notes on a shader makes some browsers build it a second time. `check` only asks whether it works.
  renderer.debug.checkShaderErrors = false;
  return renderer;
}

/** One world's light and camera, drawn with a renderer that the next world can use again. It knows nothing about places. */
export class Stage {
  #spot = new Vector3();
  aspect = 16 / 9;
  /** The size of the picture on the page. Nothing is drawn until it has one. */
  view = { width: 0, height: 0 };
  /** @type {Framing} */ framing = { x: 0, z: 0, size: 20, turn: 0, steep: 0.72, above: 0 };
  reach = 30;
  night = 0;
  /** What is left to see of the world before this one. @type {Cover | null} */ cover = null;

  /** @param {WebGLRenderer} renderer @param {import('./world.js').World} world */
  constructor(renderer, world) {
    this.world = world;
    this.renderer = renderer;

    this.scene = new Scene();
    this.camera = new OrthographicCamera(-1, 1, 1, -1, 1, 420);
    this.lampCamera = new OrthographicCamera(-1, 1, 1, -1, 1, 200);
    this.lampCamera.layers.set(LAMPS);
    this.lampMap = new WebGLRenderTarget(512, 512, { type: HalfFloatType, depthBuffer: false });

    this.palette = new Palette(world);
    this.materials = new Materials(this.palette, this.lampMap.texture);
    this.around = new Around(world.around, this.materials);
    this.air = new Air(world.air, this.materials, this.palette);

    this.sun = new DirectionalLight();
    this.sun.castShadow = true;
    this.sun.shadow.radius = 2.4;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.05;
    this.sky = new HemisphereLight();
    this.scene.add(this.around.mesh, ...this.air.meshes, this.sun, this.sun.target, this.sky);

    const { edges } = world.look;
    const shared = this.materials.shared;
    if (edges) shared.uEdge.value.set(0, 0, 0, edges.strength ?? 1);
    shared.uEdgeWidth.value = edges?.width ?? 1.1;
    shared.uFill.value = world.look.fill ?? 1;
    shared.uClouds.value = world.look.clouds ?? (['water', 'land'].includes(world.around) ? 1 : 0);

    this.setReach(this.reach);
    this.setNight(this.night);
    this.aim(this.framing);
  }

  /** Gets ready to take over from another world, with the shaders that no world may have needed yet. The page goes on meanwhile. */
  async prepare() {
    const { renderer, camera, scene } = this;
    this.cover = new Cover();
    scene.add(this.cover.mesh);
    const meshes = [this.around.mesh, ...this.air.meshes, this.cover.mesh];
    if (renderer.extensions.has('KHR_parallel_shader_compile')) return Promise.all(meshes.map((mesh) => renderer.compileAsync(mesh, camera, scene)));
    for (const mesh of meshes) renderer.compile(mesh, camera, scene);
    await this.#idle();
  }

  /**
   * Waits until the graphics card has done everything so far. The first use of a shader asks for its
   * details, and the page would stand still until all that comes before the answer is drawn.
   */
  async #idle() {
    const gl = /** @type {WebGL2RenderingContext} */ (this.renderer.getContext());
    const done = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    while (done && gl.getSyncParameter(done, gl.SYNC_STATUS) === gl.UNSIGNALED) await new Promise((resolve) => setTimeout(resolve, 8));
    gl.deleteSync(done);
  }

  /** Says so when a shader does not work. */
  check() {
    const gl = this.renderer.getContext();
    for (const { name, type, program } of /** @type {any[]} */ (this.renderer.info.programs)) {
      if (!gl.isContextLost() && !gl.getProgramParameter(program, gl.LINK_STATUS)) console.error(`Townlet: the shader ${name || type} does not work. ${gl.getProgramInfoLog(program)}`);
    }
  }

  /** Covers this stage with what is on the canvas. */
  async take() {
    const { cover } = this;
    if (!cover) return;
    cover.take(this.renderer);
    await this.#idle();
    cover.ready = true;
  }

  /** Sends something to the graphics card without drawing it, so the first picture has less to wait for. @param {import('three').Object3D} group */
  send(group) {
    const { renderer, lampCamera, lampMap, materials } = this;
    const all = Object.values(materials.settled);
    for (const material of all) material.visible = false;
    lampCamera.layers.enableAll();
    renderer.setRenderTarget(lampMap);
    renderer.render(group, lampCamera);
    renderer.setRenderTarget(null);
    lampCamera.layers.set(LAMPS);
    for (const material of all) material.visible = true;
  }

  /** Lets the last world fade a little further. @param {number} dt */
  uncover(dt) {
    if (!this.cover || this.cover.tick(dt)) return;
    this.cover.dispose();
    this.cover = null;
  }

  /** @param {number} width @param {number} height @param {number} ratio */
  resize(width, height, ratio) {
    const { renderer } = this;
    const { x, y } = renderer.getSize(new Vector2());
    // A canvas that gets a size is made again, even when it is the size it had.
    if (x !== width || y !== height || renderer.getPixelRatio() !== ratio) renderer.setDrawingBufferSize(width, height, ratio);
    this.aspect = width / Math.max(1, height);
    this.view = { width, height };
    this.aim(this.framing);
  }

  /** @param {Framing} framing */
  aim(framing) {
    this.framing = framing;
    const { x, z, size, turn, steep, above } = framing;
    const { camera, aspect } = this;
    const [flat, up] = [Math.cos(steep), Math.sin(steep)];
    camera.position.set(x + Math.cos(FRONT + turn) * flat * 200, up * 200, z + Math.sin(FRONT + turn) * flat * 200);
    // Not with `lookAt`: from straight above it cannot tell which way is up, and the map would turn while it moves.
    camera.rotation.set(-steep, Math.PI / 2 - FRONT - turn, 0, 'YXZ');
    Object.assign(camera, { left: -size * aspect, right: size * aspect, top: size, bottom: -size });
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    this.air.middle.set(x, z);
    this.air.pixel.value = (size * 2) / Math.max(1, this.view.height);
    // Shadows would make a map look as if it still stood.
    this.sun.shadow.intensity = 1 - above;
    this.materials.shared.uAbove.value = above;
  }

  /**
   * Makes the light, the shadows and the haze reach as far as the town does.
   * @param {number} reach distance from the middle to the furthest plot
   */
  setReach(reach) {
    this.reach = reach;
    const wide = reach + 14;
    // Left and right are swapped, so the map runs along x and z the way the shaders read it.
    Object.assign(this.lampCamera, { left: wide, right: -wide, top: wide, bottom: -wide });
    this.lampCamera.position.set(0, 100, 0);
    this.lampCamera.up.set(0, 0, 1);
    this.lampCamera.lookAt(0, 0, 0);
    this.lampCamera.updateProjectionMatrix();
    this.materials.shared.uLampArea.value.set(0, 0, 1 / (wide * 2));
    this.materials.shared.uHazeReach.value.set(reach * 0.72, reach * 1.9 + 16);
    this.air.setReach(reach);

    const { shadow } = this.sun;
    Object.assign(shadow.camera, { left: -wide, right: wide, top: wide, bottom: -wide, near: 1, far: 260 });
    shadow.camera.updateProjectionMatrix();
    const detail = wide > 48 ? 4096 : 2048;
    if (shadow.mapSize.x !== detail) {
      shadow.mapSize.set(detail, detail);
      shadow.map?.dispose();
      shadow.map = null;
    }
  }

  /** Blends from day (0) to night (1). @param {number} night */
  setNight(night) {
    this.night = night;
    const { palette, world, materials } = this;
    const { from, sun, sky } = world.light;
    palette.set(night);
    materials.shared.uNight.value = night;
    this.around.paint(palette, night);
    this.air.setNight(night);

    const [x, y, z] = from;
    this.sun.position.set(mixed(x, x * 0.72, night), y + Math.sin(night * Math.PI) * -0.22, mixed(z, z * 1.25, night)).normalize().multiplyScalar(130);
    this.sun.color.setRGB(...palette.at('sun', night));
    this.sun.intensity = Math.PI * mixed(0.72, 0.46, night) * sun;
    this.sky.color.setRGB(...palette.at('sky', night));
    this.sky.groundColor.setRGB(...palette.at('ground', night)).lerp(new Color(1, 1, 1), 0.35);
    this.sky.intensity = Math.PI * mixed(0.55, 0.6, night) * sky;

    const haze = palette.at('haze', night);
    materials.shared.uHaze.value.set(...haze, world.look.haze ?? 0.62);
    if (world.look.edges) {
      const [r, g, b] = palette.at(world.look.edges.color ?? 'ink', night);
      const edge = materials.shared.uEdge.value;
      edge.set(r, g, b, edge.w);
    }
    this.renderer.setClearColor(new Color().setRGB(...haze));
  }

  /** @param {number} seconds the town's clock */
  render(seconds) {
    const { renderer, scene } = this;
    // Small numbers keep the shaders exact. Everything they move repeats after LOOP seconds.
    this.materials.shared.uTime.value = seconds % LOOP;
    renderer.info.reset();
    renderer.setRenderTarget(this.lampMap);
    const clear = renderer.getClearColor(new Color());
    renderer.setClearColor(0);
    renderer.render(scene, this.lampCamera);
    renderer.setClearColor(clear);
    renderer.setRenderTarget(null);
    renderer.shadowMap.needsUpdate = this.sun.shadow.intensity > 0;
    renderer.render(scene, this.camera);
  }

  /** Where a spot in town is on the screen, in pixels. @param {number} x @param {number} y @param {number} z @returns {[number, number]} */
  toScreen(x, y, z) {
    const spot = this.#spot.set(x, y, z).project(this.camera);
    return [((spot.x + 1) / 2) * this.view.width, ((1 - spot.y) / 2) * this.view.height];
  }

  dispose() {
    this.cover?.dispose();
    this.around.dispose();
    this.air.dispose();
    this.materials.dispose();
    this.palette.dispose();
    this.lampMap.dispose();
    this.sun.dispose();
  }
}

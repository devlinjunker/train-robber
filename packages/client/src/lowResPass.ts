// Draws one layer of the world at a lower resolution than the rest (Devlin, PR #83: lowering the
// whole picture made the text blurry and the trains and figures jagged, so the graphics level
// only lowers the ground and land). At full resolution the layer is drawn in place as usual; below
// it, the layer is drawn into a texture at that resolution each frame and a sprite in its place in
// the parent shows the texture stretched over the screen.
import { Container, RenderTexture, Sprite, Texture, type Renderer } from 'pixi.js';

export class LowResPass {
  readonly sprite = new Sprite();
  private rt: RenderTexture | null = null;
  private antialias = true;
  private size = { w: 0, h: 0, r: 0 };
  private swapped = false;

  /**
   * `content` is a child of `parent` (the world root: scaled, pivoted and positioned, nothing
   * else). `clearColor` fills the texture first: the background for the bottom layer, clear (null)
   * for one drawn over other things.
   */
  constructor(private readonly renderer: Renderer, private readonly parent: Container, private readonly content: Container, private readonly clearColor: number | null) {
    this.sprite.label = `${content.label}-low-res`;
  }

  /** Whether the layer is being drawn through the texture. */
  get active(): boolean { return this.swapped; }

  /** Call once per frame, after the parent's transform is set and before the stage is drawn. */
  update(resolution: number, antialias: boolean, width: number, height: number): void {
    const low = resolution < 0.999;
    if (low !== this.swapped) this.swap(low);
    if (!low || !this.parent.visible || width < 1 || height < 1) return;
    // A new texture for any change of size, resolution or smoothing, never a resize: resizing a
    // multisampled render texture left the picture scaled against the rest (Devlin, PR #83).
    if (!this.rt || antialias !== this.antialias || this.size.w !== width || this.size.h !== height || this.size.r !== resolution) {
      this.rt?.destroy(true);
      this.rt = RenderTexture.create({ width, height, resolution, antialias });
      this.antialias = antialias;
      this.size = { w: width, h: height, r: resolution };
      this.sprite.texture = this.rt;
    }
    // The sprite undoes the parent's transform, so the texture covers the screen exactly.
    const p = this.parent;
    p.updateLocalTransform();
    const s = p.scale.x;
    this.sprite.scale.set(1 / s, 1 / p.scale.y);
    this.sprite.position.set(p.pivot.x - p.position.x / s, p.pivot.y - p.position.y / p.scale.y);
    this.renderer.render({
      container: this.content, target: this.rt, transform: p.localTransform,
      clear: true, clearColor: this.clearColor === null ? [0, 0, 0, 0] : this.clearColor,
    });
  }

  private swap(low: boolean): void {
    const [from, to] = low ? [this.content, this.sprite] : [this.sprite, this.content];
    const i = this.parent.getChildIndex(from);
    this.parent.removeChildAt(i);
    this.parent.addChildAt(to, i);
    this.swapped = low;
    if (!low && this.rt) { this.rt.destroy(true); this.rt = null; this.sprite.texture = Texture.EMPTY; }
  }
}

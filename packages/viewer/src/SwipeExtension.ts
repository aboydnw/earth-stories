import { LayerExtension, type Layer } from "@deck.gl/core";
import type { ShaderModule } from "@luma.gl/shadertools";
export type SwipeRange = [number, number];
const module: ShaderModule<{
  range: SwipeRange;
  width: number;
  origin: number;
}> = {
  name: "rasterSwipe",
  fs: `layout(std140) uniform rasterSwipeUniforms {
  vec2 range;
  float width;
  float origin;
} rasterSwipe;`,
  uniformTypes: { range: "vec2<f32>", width: "f32", origin: "f32" },
};
/** Screen-space clipping keeps comparison layers on the same camera and canvas. */
export class SwipeExtension extends LayerExtension {
  static extensionName = "RasterSwipe";
  static defaultProps = { swipeRange: [0, 1] };
  getShaders() {
    return {
      modules: [module],
      inject: {
        "fs:DECKGL_FILTER_COLOR": `float swipeX = (gl_FragCoord.x - rasterSwipe.origin) / rasterSwipe.width; if (swipeX < rasterSwipe.range.x || swipeX >= rasterSwipe.range.y) discard;`,
      },
    };
  }
  draw(this: Layer<{ swipeRange: SwipeRange }>) {
    this.setShaderModuleProps({
      rasterSwipe: {
        range: this.props.swipeRange,
        width:
          this.context.viewport.width *
          (this.context.device.canvasContext?.cssToDeviceRatio() ?? 1),
        origin:
          this.context.viewport.x *
          (this.context.device.canvasContext?.cssToDeviceRatio() ?? 1),
      },
    });
  }
}
export const swipeExtension = new SwipeExtension();

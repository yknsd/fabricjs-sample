import { filters } from 'fabric'

/** 元画像の色ではなく、周りの画素や模様から絵を作り直すフィルター。GPU で計算する */
const COMMON = `
  precision highp float;
  uniform sampler2D uTexture;
  uniform float uStepW;
  uniform float uStepH;
  uniform float uSize;
  varying vec2 vTexCoord;

  // 透明な部分は、白い紙として扱う
  vec3 paper(vec2 offset) {
    vec4 color = texture2D(uTexture, vTexCoord + offset * vec2(uStepW, uStepH));
    return mix(vec3(1.0), color.rgb, color.a);
  }

  float luma(vec3 color) {
    return dot(color, vec3(0.299, 0.587, 0.114));
  }

  float light(float x, float y) {
    return luma(paper(vec2(x, y) * uSize));
  }

  float smoothLight() {
    return (light(0.0, 0.0) * 2.0 + light(1.5, 0.0) + light(-1.5, 0.0) + light(0.0, 1.5)
      + light(0.0, -1.5)) / 6.0;
  }

  // 明るさの変わり目の強さ
  float edge() {
    float tl = light(-1.0, -1.0), t = light(0.0, -1.0), tr = light(1.0, -1.0);
    float l = light(-1.0, 0.0), r = light(1.0, 0.0);
    float bl = light(-1.0, 1.0), b = light(0.0, 1.0), br = light(1.0, 1.0);
    return length(vec2(
      tr + 2.0 * r + br - tl - 2.0 * l - bl,
      bl + 2.0 * b + br - tl - 2.0 * t - tr
    ));
  }

  const mat2 TILT = mat2(0.7071, 0.7071, -0.7071, 0.7071);

  // 斜め 45 度に並ぶ網点。darkness は点が占める面積の割合
  float dots(float darkness, float cell) {
    vec2 grid = TILT * (vTexCoord / vec2(uStepW, uStepH)) / cell;
    float radius = sqrt(darkness / 3.1416);
    float blur = 0.7 / cell;
    return 1.0 - smoothstep(radius - blur, radius + blur, length(fract(grid) - 0.5));
  }

  // 色ごとに段階を付けると色味が変わるため、明るさだけを段階にする
  vec3 posterize(vec3 color, float levels) {
    float before = max(luma(color), 0.01);
    float after = (floor(min(before, 0.999) * levels) + 0.6) / levels;
    return clamp(color * after / before, 0.0, 1.0);
  }

  vec3 saturate(vec3 color, float amount) {
    return clamp(mix(vec3(luma(color)), color, amount), 0.0, 1.0);
  }
`

/** GLSL の式から、Fabric のフィルターを作る。body は、色を vec3 で返す関数の中身 */
function defineFilter(type: string, body: string) {
  return class extends filters.BaseFilter<string, { size: number }> {
    static override type = type
    static override defaults = { size: 1 }
    static override uniformLocations = ['uSize']
    declare size: number

    protected override getFragmentSource(): string {
      return `${COMMON}
        vec3 render() { ${body} }
        void main() {
          gl_FragColor = vec4(render(), texture2D(uTexture, vTexCoord).a);
        }`
    }

    override sendUniformData(
      gl: WebGLRenderingContext,
      locations: Record<string, WebGLUniformLocation | null>,
    ): void {
      gl.uniform1f(locations.uSize ?? null, this.size)
    }
  }
}

/** 主線・ベタ・2 段階のスクリーントーン・白に分ける */
export const Manga = defineFilter(
  'Manga',
  `
    float tone = smoothLight();
    float cell = max(uSize * 5.0, 4.0);
    float ink = smoothstep(0.35, 0.6, edge());
    if (tone < 0.24) ink = 1.0;
    else if (tone < 0.46) ink = max(ink, dots(0.42, cell));
    else if (tone < 0.7) ink = max(ink, dots(0.14, cell));
    return vec3(1.0 - ink);
  `,
)

export const Sketch = defineFilter(
  'Sketch',
  `
    float shade = (1.0 - smoothLight()) * 0.22;
    return vec3(1.0 - clamp(edge() * 0.9 + shade, 0.0, 0.85));
  `,
)

export const Comic = defineFilter(
  'Comic',
  `
    vec3 color = saturate(posterize(paper(vec2(0.0)), 5.0), 1.6);
    return color * (1.0 - smoothstep(0.35, 0.65, edge()));
  `,
)

export const Poster = defineFilter(
  'Poster',
  `return saturate(posterize(paper(vec2(0.0)), 4.0), 1.9);`,
)

/** 印刷物のように、点の大きさで濃さを表す */
export const Halftone = defineFilter(
  'Halftone',
  `
    float cell = max(uSize * 7.0, 5.0);
    vec2 position = vTexCoord / vec2(uStepW, uStepH);
    vec2 center = (floor(TILT * position / cell) + 0.5) * cell * TILT;
    vec3 color = paper(center - position);
    float darkness = 1.0 - luma(color);
    return mix(vec3(1.0), saturate(color, 1.5) * 0.9, dots(0.12 + darkness * 0.75, cell));
  `,
)

/** 周り 4 方向のうち、最も色のむらが少ない方向の平均を使う（Kuwahara フィルター） */
export const Painting = defineFilter(
  'Painting',
  `
    vec3 best = vec3(0.0);
    float least = 1e6;
    for (int side = 0; side < 4; side++) {
      vec2 direction = vec2(side == 0 || side == 2 ? 1.0 : -1.0, side < 2 ? 1.0 : -1.0);
      vec3 sum = vec3(0.0);
      vec3 squares = vec3(0.0);
      for (int x = 0; x < 5; x++) {
        for (int y = 0; y < 5; y++) {
          vec3 color = paper(vec2(float(x), float(y)) * direction * uSize * 1.2);
          sum += color;
          squares += color * color;
        }
      }
      vec3 mean = sum / 25.0;
      float variance = dot(squares / 25.0 - mean * mean, vec3(1.0));
      if (variance < least) {
        least = variance;
        best = mean;
      }
    }
    return saturate(best, 1.2);
  `,
)

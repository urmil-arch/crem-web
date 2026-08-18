import { useEffect, useRef, type RefObject } from 'react';
import * as THREE from 'three';

/**
 * A WebGL image plane whose UVs are pushed around by the cursor, so the picture
 * ripples like liquid where the pointer passes and settles back when it leaves.
 *
 * Ported from React Bits' `GridDistortion` (reactbits.dev). The algorithm is
 * theirs and deliberately unchanged: a `grid`x`grid` RGBA float texture holds a
 * per-cell UV offset, the fragment shader samples the image displaced by it, the
 * cursor's frame-to-frame velocity is written into the cells within `mouse`
 * radius of it, and every cell decays toward zero by `relaxation` each frame.
 * The cells start at random values, so the image arrives warped and smooths
 * itself out over the first second.
 *
 * Four deliberate departures from the published source, none of them to the
 * effect itself:
 *
 *   - TypeScript, because this codebase is strict TS. `imageAspect` went with
 *     it: the original tracks it but never reads it, and `noUnusedLocals` is on.
 *   - The render loop is gated by an `IntersectionObserver`. The original runs
 *     `requestAnimationFrame` forever, which on a page this long means a WebGL
 *     draw plus a `grid²` JS loop every frame for a section nobody is looking
 *     at. It now runs only while the container is on screen.
 *   - No companion CSS file. The upstream `GridDistortion.css` only sets
 *     `width/height/overflow`, which is three Tailwind classes here, and this
 *     project styles with Tailwind rather than per-component stylesheets.
 *   - `container.innerHTML = ''` before mounting the canvas is gone. React owns
 *     this element; there is nothing to clear, and clearing it would be a way to
 *     silently delete React-managed children if any were ever passed in.
 *
 * A note on fit: the plane is stretched to the container's aspect rather than
 * cover-cropped, so a container whose aspect differs from the image's distorts
 * it. That is upstream behaviour, and fine for the abstract artwork this is used
 * with — it would not be for a photograph of anything recognisable.
 */

const vertexShader = `
uniform float time;
varying vec2 vUv;
varying vec3 vPosition;

void main() {
  vUv = uv;
  vPosition = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const fragmentShader = `
uniform sampler2D uDataTexture;
uniform sampler2D uTexture;
uniform vec4 resolution;
varying vec2 vUv;

void main() {
  vec2 uv = vUv;
  vec4 offset = texture2D(uDataTexture, vUv);
  gl_FragColor = texture2D(uTexture, uv - 0.02 * offset.rg);
}`;

export interface GridDistortionProps {
  /** Image to distort. A path under `public/` works as an absolute URL. */
  imageSrc: string;
  /** Cells per side of the displacement grid. Higher is finer and costs more per frame. */
  grid?: number;
  /** Radius of the cursor's influence, as a fraction of the grid. */
  mouse?: number;
  /** How hard the cursor pushes. */
  strength?: number;
  /** Per-frame decay toward rest — closer to 1 settles more slowly. */
  relaxation?: number;
  /**
   * Element to read cursor motion from, when this canvas is a background layer
   * with other content stacked on top of it.
   *
   * Mouse events do not travel from a sibling layer down into this one, so with
   * the default (the canvas container itself) the distortion would only respond
   * over the parts of the card that happen to be bare — move the cursor across
   * the heading and nothing would happen, because the heading is the event
   * target. Pointing this at the card makes the whole surface responsive without
   * having to make the content `pointer-events-none`, which would cost text
   * selection and the button's own hit area.
   */
  pointerTarget?: RefObject<HTMLElement | null>;
  className?: string;
}

export default function GridDistortion({
  imageSrc,
  grid = 15,
  mouse = 0.1,
  strength = 0.15,
  relaxation = 0.9,
  pointerTarget,
  className = '',
}: GridDistortionProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);
    // Fills the container regardless of the backing-store size chosen above.
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const camera = new THREE.OrthographicCamera(0, 0, 0, 0, -1000, 1000);
    camera.position.z = 2;

    const uniforms = {
      time: { value: 0 },
      resolution: { value: new THREE.Vector4() },
      uTexture: { value: null as THREE.Texture | null },
      uDataTexture: { value: null as THREE.DataTexture | null },
    };

    const size = grid;
    // Held onto directly rather than reached for through `dataTexture.image`
    // each frame: it is the same buffer, and this keeps it typed.
    const data = new Float32Array(4 * size * size);
    for (let i = 0; i < size * size; i++) {
      data[i * 4] = Math.random() * 255 - 125;
      data[i * 4 + 1] = Math.random() * 255 - 125;
    }

    const dataTexture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.FloatType);
    dataTexture.needsUpdate = true;
    uniforms.uDataTexture.value = dataTexture;

    const material = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms,
      vertexShader,
      fragmentShader,
      transparent: true,
    });

    const geometry = new THREE.PlaneGeometry(1, 1, size - 1, size - 1);
    const plane = new THREE.Mesh(geometry, material);
    scene.add(plane);

    const handleResize = () => {
      // `offsetWidth/Height`, not `getBoundingClientRect()` as upstream has it.
      // The rect is the *post-transform* box, so inside a scaled ancestor — this
      // is mounted in a card that `scale()`s from 0.78 to 1 — the renderer would
      // be sized to the visual box: a 1440x900 panel got a 1123x702 canvas that
      // covered 78% of it and was then scaled back up soft. The layout box is
      // what the canvas must match; the ancestor's transform scales the result
      // afterwards, which is the intent.
      const width = container.offsetWidth;
      const height = container.offsetHeight;
      if (width === 0 || height === 0) return;

      const containerAspect = width / height;
      // `updateStyle: false` — the canvas is left to fill the container from its
      // own attribute size instead of being pinned to inline pixel dimensions,
      // so a scaled ancestor cannot leave it stranded at the wrong size.
      renderer.setSize(width, height, false);
      plane.scale.set(containerAspect, 1, 1);

      const frustumHeight = 1;
      const frustumWidth = frustumHeight * containerAspect;
      camera.left = -frustumWidth / 2;
      camera.right = frustumWidth / 2;
      camera.top = frustumHeight / 2;
      camera.bottom = -frustumHeight / 2;
      camera.updateProjectionMatrix();

      uniforms.resolution.value.set(width, height, 1, 1);
    };

    const textureLoader = new THREE.TextureLoader();
    textureLoader.load(imageSrc, (texture) => {
      texture.minFilter = THREE.LinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.wrapS = THREE.ClampToEdgeWrapping;
      texture.wrapT = THREE.ClampToEdgeWrapping;
      uniforms.uTexture.value = texture;
      handleResize();
    });

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    const mouseState = { x: 0, y: 0, prevX: 0, prevY: 0, vX: 0, vY: 0 };

    // `getBoundingClientRect` reports the post-transform box and `clientX/Y` are
    // viewport coordinates, so this stays correct while the card that owns this
    // container is being scaled by `TrustBand`'s scroll expansion.
    const handleMouseMove = (event: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width;
      const y = 1 - (event.clientY - rect.top) / rect.height;
      mouseState.vX = x - mouseState.prevX;
      mouseState.vY = y - mouseState.prevY;
      Object.assign(mouseState, { x, y, prevX: x, prevY: y });
    };

    const handleMouseLeave = () => {
      dataTexture.needsUpdate = true;
      Object.assign(mouseState, { x: 0, y: 0, prevX: 0, prevY: 0, vX: 0, vY: 0 });
    };

    const pointerSurface = pointerTarget?.current ?? container;
    pointerSurface.addEventListener('mousemove', handleMouseMove);
    pointerSurface.addEventListener('mouseleave', handleMouseLeave);

    handleResize();

    let frame: number | null = null;

    const animate = () => {
      frame = requestAnimationFrame(animate);
      uniforms.time.value += 0.05;

      for (let i = 0; i < size * size; i++) {
        data[i * 4] *= relaxation;
        data[i * 4 + 1] *= relaxation;
      }

      const gridMouseX = size * mouseState.x;
      const gridMouseY = size * mouseState.y;
      const maxDist = size * mouse;

      for (let i = 0; i < size; i++) {
        for (let j = 0; j < size; j++) {
          const distSq = Math.pow(gridMouseX - i, 2) + Math.pow(gridMouseY - j, 2);
          if (distSq < maxDist * maxDist) {
            const index = 4 * (i + size * j);
            const power = Math.min(maxDist / Math.sqrt(distSq), 10);
            data[index] += strength * 100 * mouseState.vX * power;
            data[index + 1] -= strength * 100 * mouseState.vY * power;
          }
        }
      }

      dataTexture.needsUpdate = true;
      renderer.render(scene, camera);
    };

    // Only draw while the container is actually on screen. `animate` is the sole
    // scheduler of the next frame, so cancelling and nulling the handle stops the
    // loop; restarting is a single call.
    const visibility = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          if (frame === null) animate();
        } else if (frame !== null) {
          cancelAnimationFrame(frame);
          frame = null;
        }
      },
      { rootMargin: '10%' },
    );
    visibility.observe(container);

    return () => {
      if (frame !== null) cancelAnimationFrame(frame);
      visibility.disconnect();
      resizeObserver.disconnect();
      pointerSurface.removeEventListener('mousemove', handleMouseMove);
      pointerSurface.removeEventListener('mouseleave', handleMouseLeave);

      geometry.dispose();
      material.dispose();
      dataTexture.dispose();
      uniforms.uTexture.value?.dispose();

      renderer.dispose();
      renderer.forceContextLoss();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [grid, mouse, strength, relaxation, imageSrc, pointerTarget]);

  return <div ref={containerRef} className={`h-full w-full min-h-0 min-w-0 overflow-hidden ${className}`} />;
}

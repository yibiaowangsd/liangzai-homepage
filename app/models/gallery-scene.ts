import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { loadCharacter, disposeObject, type ModelMode, type ModelView } from "../experience/three/character-assets";
import { createStudioEnvironment } from "../experience/three/observatory";
import { createFrameScheduler } from "../experience/three/render-scheduler";
export type GalleryScene = ReturnType<typeof createGalleryScene>;
export function createGalleryScene(canvas: HTMLCanvasElement, onFirstFrame: () => void, onFailure: () => void) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0xe6e7e1);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, .1, 100);
    const controls = new OrbitControls(camera, canvas);
    controls.target.set(0, 2.3, 0);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.minDistance = 6;
    controls.maxDistance = 24;
    controls.maxPolarAngle = Math.PI * .85;
    controls.autoRotateSpeed = .8;
    const pmrem = new THREE.PMREMGenerator(renderer), studio = createStudioEnvironment(), environment = pmrem.fromScene(studio, .06);
    scene.environment = environment.texture;
    scene.environmentIntensity = 1;
    disposeObject(studio);
    pmrem.dispose();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x7e8492, 2.2));
    const key = new THREE.DirectionalLight(0xfff7eb, 4);
    key.position.set(5, 8, 7);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x9eb7ff, 2);
    rim.position.set(-5, 5, -3);
    scene.add(rim);
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, .16, 96), new THREE.MeshStandardMaterial({ color: 0xd4d7ce, roughness: .8 }));
    floor.position.y = -.1;
    scene.add(floor);
    const actors = new THREE.Group();
    scene.add(actors);
    let disposed = false, visible = true, distance = 14;
    let loaded = false, firstFrame = true, needsResize = true;
    // Never clear the WebGL drawing buffer in a ResizeObserver callback. Resize
    // and render together, so an idle gallery cannot be left with an empty canvas.
    function fitCanvas() {
        const { width, height } = canvas.getBoundingClientRect();
        if (width < 1 || height < 1) return false;
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        const halfFov = THREE.MathUtils.degToRad(17.5);
        camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(halfFov) / Math.min(1, camera.aspect)));
        camera.updateProjectionMatrix();
        needsResize = false;
        return true;
    }

    // Damping only schedules another frame while OrbitControls is still moving.
    const scheduler = createFrameScheduler({
        requestFrame: callback => requestAnimationFrame(callback),
        cancelFrame: handle => cancelAnimationFrame(handle),
        canRender: () => loaded && visible && !document.hidden && !disposed,
        continuous: () => controls.autoRotate,
        fps: () => 60,
        render: (_, delta) => {
            try {
                if (needsResize && !fitCanvas()) return;
                controls.update(delta);
                renderer.render(scene, camera);
                if (firstFrame && !renderer.getContext().isContextLost()) {
                    firstFrame = false;
                    onFirstFrame();
                }
            } catch {
                onFailure();
            }
        },
    });
    controls.addEventListener("change", scheduler.invalidate);
    const syncVisibility = () => {
        scheduler.sync();
        scheduler.invalidate();
    };
    const visibility = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        syncVisibility();
    });
    visibility.observe(canvas.parentElement ?? canvas);
    document.addEventListener("visibilitychange", syncVisibility);

    function setView(view: ModelView) {
        const angle = view === "side" ? Math.PI / 2 : view === "back" ? Math.PI : 0;
        // Clear any remaining inertia before snapping to a named viewpoint.
        controls.enableDamping = false;
        controls.update(0);
        controls.enableDamping = true;
        controls.target.set(0, 2.3, 0);
        camera.position.set(Math.sin(angle) * distance, 4.7, Math.cos(angle) * distance);
        controls.update(0);
        scheduler.invalidate();
    }
    const observer = new ResizeObserver(() => {
        needsResize = true;
        scheduler.invalidate();
    });
    observer.observe(canvas);
    const lost = (event: Event) => { event.preventDefault(); onFailure(); };
    canvas.addEventListener("webglcontextlost", lost);
    return {
        async load(mode: ModelMode, signal: AbortSignal) {
            const ids = mode === "duo" ? ["liangzai", "nailong"] as const : [mode] as const;
            const settled = await Promise.allSettled(ids.map(id => loadCharacter(id, signal)));
            const models = settled.flatMap(result => result.status === "fulfilled" ? [result.value] : []);
            if (signal.aborted || disposed || models.length !== ids.length) {
                models.forEach(disposeObject);
                if (!signal.aborted)
                    throw new Error("Model load incomplete");
                return;
            }
            models.forEach((model, index) => { model.position.x = mode === "duo" ? (index === 0 ? -1.7 : 1.7) : 0; actors.add(model); });
            distance = mode === "duo" ? 16 : 12;
            loaded = true;
            setView("front");
        },
        setView,
        zoom(factor: number) {
            const offset = camera.position.clone().sub(controls.target);
            const nextDistance = THREE.MathUtils.clamp(offset.length() * factor, controls.minDistance, controls.maxDistance);
            camera.position.copy(controls.target).add(offset.setLength(nextDistance));
            controls.update();
        },
        setRotate(value: boolean) {
            controls.autoRotate = value;
            scheduler.invalidate();
        },
        dispose() {
            if (disposed) return;
            disposed = true;
            scheduler.dispose();
            visibility.disconnect();
            observer.disconnect();
            document.removeEventListener("visibilitychange", syncVisibility);
            canvas.removeEventListener("webglcontextlost", lost);
            controls.removeEventListener("change", scheduler.invalidate);
            controls.dispose();
            disposeObject(scene);
            environment.dispose();
            renderer.dispose();
        },
    };
}

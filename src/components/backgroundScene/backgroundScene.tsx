import { addAfterEffect, Canvas, useFrame, useLoader, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import {
  AdditiveBlending,
  Box3,
  CanvasTexture,
  Color,
  Group,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Vector3,
  type HemisphereLight,
  type MeshBasicMaterial,
  type PointLight,
  type SpotLight,
  type SpriteMaterial,
} from "three";
import modelUrl from "../../assets/late_night_office-lossless.glb?url";
import type { DesktopTheme } from "../../App";
import styles from "./backgroundScene.module.scss";
import { playClickSound } from "../folder/clickSound";
import { OfficeModelLoader } from "./officeModelLoader";

// Координаты экрана и источника перед ним в системе координат GLB.
const MONITOR_GLOW_POSITION: [number, number, number] = [1.56, 1.3, 0.92];
const MONITOR_LIGHT_POSITION: [number, number, number] = [1.51, 1.28, 0.81];
// Корпус монитора входит в общий меш с мебелью.
const MONITOR_BOUNDS = new Box3(new Vector3(1.35, 1.043, 0.903), new Vector3(1.934, 1.563, 1.495));
const MONITOR_HINT_TARGET = new Vector3(1.39, 1.54, 0.91);
const WINDOW_LIGHT_POSITION: [number, number, number] = [-1.23, 1.91, 1.47];
const WINDOW_LIGHT_TARGET: [number, number, number] = [0.55, 0.82, 0.12];
const NIGHT_SKY = new Color("#b3c5ed");
const NIGHT_GROUND = new Color("#8494b6");
const DAY_SKY = new Color("#dce9ff");
const DAY_GROUND = new Color("#b5a689");
const LIGHT_TRANSITION_SECONDS = 0.72;
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

type BackgroundSceneProps = {
  theme: DesktopTheme;
  onProgress: (progress: number | undefined) => void;
  onReady: () => void;
  onMonitorClick: (origin: { x: number; y: number }) => void;
};

function FullscreenModel({
  theme, onProgress, onReady, onMonitorClick, monitorHintRef,
}: BackgroundSceneProps & { monitorHintRef: RefObject<HTMLDivElement | null> }) {
  const { scene } = useLoader(OfficeModelLoader, modelUrl, undefined, (event) => {
    const progress = event.lengthComputable && event.total > 0
      ? Math.min(100, Math.floor(event.loaded / event.total * 100))
      : undefined;
    onProgress(progress);
  });

  useEffect(() => {
    const unsubscribe = addAfterEffect(() => {
      unsubscribe();
      onReady();
    });
    return unsubscribe;
  }, [onReady]);

  const { model, center, dimensions, emissiveMaterials } = useMemo(() => {
    const model = scene.clone(true);
    const bounds = new Box3().setFromObject(model);
    const emissiveMaterials: MeshStandardMaterial[] = [];

    model.traverse((object) => {
      if (!(object instanceof Mesh) || !(object.material instanceof MeshStandardMaterial)) return;

      const { name } = object.material;
      if (name !== "BOXES_Mat" && name !== "WINDOW_Mat") return;

      const material = object.material.clone();
      material.emissive.setScalar(name === "BOXES_Mat" ? 1.5 : 0);
      object.material = material;
      emissiveMaterials.push(material);
    });

    return {
      model,
      center: bounds.getCenter(new Vector3()),
      dimensions: bounds.getSize(new Vector3()),
      emissiveMaterials,
    };
  }, [scene]);

  const monitorGlow = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 64;

    const context = canvas.getContext("2d");
    if (!context) return null;

    const glow = context.createRadialGradient(32, 32, 0, 32, 32, 32);
    glow.addColorStop(0, "rgba(255, 255, 255, 0.8)");
    glow.addColorStop(0.45, "rgba(255, 255, 255, 0.35)");
    glow.addColorStop(1, "rgba(255, 255, 255, 0)");
    context.fillStyle = glow;
    context.fillRect(0, 0, canvas.width, canvas.height);

    return new CanvasTexture(canvas);
  }, []);

  useEffect(() => () => {
    for (const material of emissiveMaterials) material.dispose();
    monitorGlow?.dispose();
  }, [emissiveMaterials, monitorGlow]);

  const groupRef = useRef<Group>(null);
  const dayProgress = useRef(theme === "light" ? 1 : 0);
  const skyLight = useRef<HemisphereLight>(null);
  const monitorLight = useRef<PointLight>(null);
  const monitorGlowMaterial = useRef<SpriteMaterial>(null);
  const windowLight = useRef<SpotLight>(null);
  const windowPane = useRef<MeshBasicMaterial>(null);
  const windowTarget = useMemo(() => {
    const target = new Object3D();
    target.position.fromArray(WINDOW_LIGHT_TARGET);
    return target;
  }, []);

  const { camera, size } = useThree();
  const hitPoint = useMemo(() => new Vector3(), []);
  const hintTarget = useMemo(() => MONITOR_HINT_TARGET.clone().sub(center), [center]);
  const projectedHint = useMemo(() => new Vector3(), []);
  const hintPosition = useRef({ x: 0, y: 0 });

  const handleModelClick = (event: ThreeEvent<MouseEvent>) => {
    // Учитываем только ближайшую видимую поверхность под курсором.
    event.stopPropagation();
    model.worldToLocal(hitPoint.copy(event.point));
    if (MONITOR_BOUNDS.containsPoint(hitPoint)) {
      onMonitorClick({ x: event.clientX, y: event.clientY });
    }
  };

  // Нормализованное положение мыши: от -1 до 1 по обеим осям
  const mouse = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
      mouse.current.x = (event.clientX / window.innerWidth) * 2 - 1;
      mouse.current.y = (event.clientY / window.innerHeight) * 2 - 1;
    };

    window.addEventListener("pointermove", handlePointerMove, {
      passive: true,
    });

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
    };
  }, []);

  // Центрируем модель и масштабируем так, чтобы она покрывала область кадра
  // const { center, scale } = useMemo(() => {
  //   const bounds = new Box3().setFromObject(model);
  //   const center = bounds.getCenter(new Vector3());
  //   const dimensions = bounds.getSize(new Vector3());
  //   const zoom = 1;

  //   const cameraDistance = 5;
  //   const fov = 50;
  //   const viewHeight = 2 * cameraDistance * Math.tan((fov * Math.PI) / 360);
  //   const viewWidth = viewHeight * (size.width / size.height);

  //   const scale = Math.max(
  //     viewWidth / Math.max(dimensions.x, 0.001),
  //     viewHeight / Math.max(dimensions.y, 0.001),
  //   ) * zoom;

  //   return { center, scale };
  // }, [model, size.width, size.height]);

  const cameraDistance = 5;
  const fov = 50;
  const viewHeight = 2 * cameraDistance * Math.tan((fov * Math.PI) / 360);
  const viewWidth = viewHeight * (size.width / size.height);

  const scale = Math.max(
    viewWidth / Math.max(dimensions.x, 0.001),
    viewHeight / Math.max(dimensions.y, 0.001),
  );

  const offSetX = size.width <= 600 ? viewWidth * 1 : 0;

  // Плавно догоняем положение мыши, а не поворачиваемся резко
  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group) return;

    const targetRotationY = mouse.current.x * 0.09;
    const targetRotationX = -mouse.current.y * 0.09;
    const smoothing = 1 - Math.exp(-delta * 3);

    group.rotation.y += (targetRotationY - group.rotation.y) * smoothing;
    group.rotation.x += (targetRotationX - group.rotation.x) * smoothing;

    const hint = monitorHintRef.current;
    if (hint) {
      group.localToWorld(projectedHint.copy(hintTarget)).project(camera);
      const x = Math.max(10, Math.round((projectedHint.x + 1) * size.width / 2));
      const y = Math.max(94, Math.round((1 - projectedHint.y) * size.height / 2));
      const previous = hintPosition.current;

      if (hint.hidden || x !== previous.x || y !== previous.y) {
        hint.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        hint.hidden = false;
        previous.x = x;
        previous.y = y;
      }
    }

    const targetDaylight = theme === "light" ? 1 : 0;
    const step = reducedMotion.matches ? 1 : delta / LIGHT_TRANSITION_SECONDS;
    dayProgress.current += MathUtils.clamp(targetDaylight - dayProgress.current, -step, step);
    const daylight = MathUtils.smoothstep(dayProgress.current, 0, 1);
    const night = 1 - daylight;

    if (skyLight.current) {
      skyLight.current.intensity = MathUtils.lerp(0.85, 1.65, daylight);
      skyLight.current.color.lerpColors(NIGHT_SKY, DAY_SKY, daylight);
      skyLight.current.groundColor.lerpColors(NIGHT_GROUND, DAY_GROUND, daylight);
    }

    if (monitorLight.current) monitorLight.current.intensity = 0.54 * scale ** 2 * night;
    if (monitorGlowMaterial.current) monitorGlowMaterial.current.opacity = 0.14 * night;
    if (windowLight.current) windowLight.current.intensity = 15 * scale ** 2 * daylight;
    if (windowPane.current) windowPane.current.opacity = 0.96 * daylight;

    for (const material of emissiveMaterials) {
      material.emissive.setScalar(material.name === "BOXES_Mat"
        ? MathUtils.lerp(1.5, 0.4, daylight)
        : 0.24 * daylight);
    }
  });

  // На случай изменения размеров экрана сохраняем актуальный aspect ratio
  useEffect(() => {
    if ("fov" in camera) {
      camera.fov = 50;
      camera.position.set(0, 0, 5);
      camera.updateProjectionMatrix();
    }
  }, [camera]);

  return (
    <>
      <hemisphereLight ref={skyLight} />
      <group position={[offSetX, 1, 0]} rotation={[0, Math.PI, 0]} scale={scale}>
        <group ref={groupRef}>
          <group position={[-center.x, -center.y, -center.z]}>
            <primitive object={model} onClick={handleModelClick} />
            <pointLight
              ref={monitorLight}
              position={MONITOR_LIGHT_POSITION}
              color="#bbf68d"
              distance={2.6 * scale}
            />
            {monitorGlow && (
              <sprite position={MONITOR_GLOW_POSITION} scale={[0.95, 0.9, 1]}>
                <spriteMaterial
                  ref={monitorGlowMaterial}
                  map={monitorGlow}
                  color="#a6ef74"
                  blending={AdditiveBlending}
                  depthWrite={false}
                  transparent
                />
              </sprite>
            )}
            <primitive object={windowTarget} />
            <spotLight
              ref={windowLight}
              position={WINDOW_LIGHT_POSITION}
              target={windowTarget}
              color="#fff0d6"
              angle={0.95}
              penumbra={0.65}
              distance={5.5 * scale}
            />
            <mesh position={[-1.2345, 1.4883, 1.65]} rotation={[0, Math.PI, 0]} renderOrder={-1}>
              <planeGeometry args={[0.773, 1.157]} />
              <meshBasicMaterial ref={windowPane} color="#eaf4ff" toneMapped={false} depthWrite={false} transparent />
            </mesh>
          </group>
        </group>
      </group>
    </>
  );
}

export default function BackgroundScene({ theme, onProgress, onReady, onMonitorClick }: BackgroundSceneProps) {
  const monitorHintRef = useRef<HTMLDivElement>(null);

  return (
    <div className={styles.scene} onClick={playClickSound}>
      <Canvas
        aria-hidden="true"
        className={styles.scene__canvas}
        camera={{ position: [0, 0, 5], fov: 50 }}
        dpr={[1, 1.5]}
        gl={{ alpha: true, antialias: true }}
      >
        <FullscreenModel
          theme={theme}
          onProgress={onProgress}
          onReady={onReady}
          onMonitorClick={onMonitorClick}
          monitorHintRef={monitorHintRef}
        />
      </Canvas>
      <div className={styles.scene__terminalAnchor} ref={monitorHintRef} hidden>
        <button
          className={styles.scene__terminalHint}
          type="button"
          aria-haspopup="dialog"
          onClick={(event) => {
            const rect = event.currentTarget.getBoundingClientRect();
            onMonitorClick({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
          }}
        >
          <span aria-hidden="true">&gt;_</span>
          Открыть терминал
        </button>
      </div>
    </div>
  );
}

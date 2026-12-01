import { addAfterEffect, Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  AdditiveBlending,
  Box3,
  CanvasTexture,
  Group,
  Mesh,
  MeshStandardMaterial,
  Vector3,
} from "three";
import modelUrl from "../../assets/late_night_office-lossless.glb?url";
import styles from "./backgroundScene.module.scss";
import { playClickSound } from "../folder/clickSound";
import { OfficeModelLoader } from "./officeModelLoader";

// Координаты экрана и источника перед ним в системе координат GLB.
const MONITOR_GLOW_POSITION: [number, number, number] = [1.56, 1.3, 0.92];
const MONITOR_LIGHT_POSITION: [number, number, number] = [1.51, 1.28, 0.81];

type BackgroundSceneProps = {
  onProgress: (progress: number | undefined) => void;
  onReady: () => void;
};

function FullscreenModel({ onProgress, onReady }: BackgroundSceneProps) {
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
      material.emissiveIntensity = name === "BOXES_Mat" ? 1.5 : 0;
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

  const { camera, size } = useThree();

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
    if (!groupRef.current) return;

    const targetRotationY = mouse.current.x * 0.09;
    const targetRotationX = -mouse.current.y * 0.09;
    const smoothing = 1 - Math.exp(-delta * 3);

    groupRef.current.rotation.y +=
      (targetRotationY - groupRef.current.rotation.y) * smoothing;

    groupRef.current.rotation.x +=
      (targetRotationX - groupRef.current.rotation.x) * smoothing;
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
    <group position={[offSetX, 1, 0]} rotation={[0, Math.PI, 0]} scale={scale}>
      <group ref={groupRef}>
        <group position={[-center.x, -center.y, -center.z]}>
          <primitive object={model} />
          <pointLight
            position={MONITOR_LIGHT_POSITION}
            color="#bbf68d"
            intensity={0.54 * scale ** 2}
            distance={2.6 * scale}
          />
          {monitorGlow && (
            <sprite position={MONITOR_GLOW_POSITION} scale={[0.95, 0.9, 1]}>
              <spriteMaterial
                map={monitorGlow}
                color="#a6ef74"
                opacity={0.14}
                blending={AdditiveBlending}
                depthWrite={false}
                transparent
              />
            </sprite>
          )}
        </group>
      </group>
    </group>
  );
}

export default function BackgroundScene({ onProgress, onReady }: BackgroundSceneProps) {

  const handleClick = (() => {
    playClickSound();
  });

  return (
    <div className={styles.scene} aria-hidden="true" onClick={handleClick}>
      <Canvas
        className={styles.scene__canvas}
        camera={{ position: [0, 0, 5], fov: 50 }}
        dpr={[1, 1.5]}
        gl={{ alpha: true, antialias: true }}
      >
        <hemisphereLight
          intensity={0.85}
          color="#b3c5ed"
          groundColor="#8494b6"
        />

        <FullscreenModel onProgress={onProgress} onReady={onReady} />
      </Canvas>
    </div>
  );
}

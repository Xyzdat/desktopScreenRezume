import { useState } from "react";
import type { DesktopTheme } from "../../App";
import dayLandscape from "../../assets/day-office-landscape.webp";
import dayPortrait from "../../assets/day-office-portrait.webp";
import nightLandscape from "../../assets/late-night-office-landscape.webp";
import nightPortrait from "../../assets/late-night-office-portrait.webp";
import { playClickSound } from "../folder/clickSound";
import styles from "./backgroundScene.module.scss";

const photos = [
  { theme: "dark", landscape: nightLandscape, portrait: nightPortrait },
  { theme: "light", landscape: dayLandscape, portrait: dayPortrait },
] as const;

export default function ScenePhoto({ theme }: { theme: DesktopTheme }) {
  const [loaded, setLoaded] = useState<Partial<Record<DesktopTheme, true>>>({});
  const showDay = loaded.light && (theme === "light" || !loaded.dark);

  return (
    <div className={styles.scene} aria-hidden="true" onClick={playClickSound}>
      {photos.map((photo) => (
        (photo.theme === theme || loaded[photo.theme]) && (
          <picture
            key={photo.theme}
            className={styles.scene__photoLayer}
            data-theme={photo.theme}
            data-visible={Boolean(photo.theme === "light" ? showDay : loaded.dark)}
          >
            <source media="(orientation: landscape)" srcSet={photo.landscape} />
            <img
              className={styles.scene__photo}
              src={photo.portrait}
              alt=""
              fetchPriority="high"
              onLoad={() => {
                setLoaded((current) => current[photo.theme] ? current : { ...current, [photo.theme]: true });
              }}
            />
          </picture>
        )
      ))}
    </div>
  );
}

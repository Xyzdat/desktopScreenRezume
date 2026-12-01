import React from "react";
import styles from "./folder.module.scss"
import { playFolderClickSound } from "./clickSound";

interface FolderProps {
  name?: string,
  variant?: 'classic' | 'glass',
  style?: React.CSSProperties, 
  onDoubleClick?: React.MouseEventHandler<HTMLButtonElement>,
  onPointerDown?: React.PointerEventHandler<HTMLButtonElement>,
  onPointerMove?: React.PointerEventHandler<HTMLButtonElement>,
  onPointerUp?: React.PointerEventHandler<HTMLButtonElement>,
  onPointerCancel?: React.PointerEventHandler<HTMLButtonElement>;
  onClick?: React.MouseEventHandler<HTMLButtonElement>;
}

const Folder: React.FC<FolderProps> = ({ 
  name = 'Folder', 
  variant = 'classic',
  style,
  onDoubleClick,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onClick,
  }) => {
  const handleClick: React.MouseEventHandler<HTMLButtonElement> = (event) => {
    playFolderClickSound();
    onClick?.(event);
  };

  return (
    <button className={variant === 'glass' ? `${styles.folder} ${styles['folder--glass']}` : styles.folder}
      type="button"
      style = {style}
      onDoubleClick={onDoubleClick}
      onPointerDown = {onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel} 
      onClick={handleClick}
    >
      <span className={styles.folder__icon} aria-hidden="true">
        {variant === 'glass' ? (
          <>
            <span className={styles.folder__glassBack} />
            <span className={`${styles.folder__paper} ${styles.folder__paperRight}`} />
            <span className={styles.folder__paper} />
            <span className={`${styles.folder__paper} ${styles.folder__paperLeft}`} />
            <span className={styles.folder__glassFront} />
          </>
        ) : (
          <>
            <span className={styles.folder__back}>
              <span className={styles.folder__tab} />
            </span>
            <span className={styles.folder__body} />
          </>
        )}
      </span>

      <span className={styles.folder__name}>{name}</span>
    </button>

  );
};

export default Folder;

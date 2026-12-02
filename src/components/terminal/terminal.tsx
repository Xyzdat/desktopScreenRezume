import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import styles from './terminal.module.scss';

const commands = [
  { name: 'help', description: 'Показать список команд' },
  { name: 'projects', description: 'Открыть папку с проектами', folder: 'projects', response: 'Открываю папку с проектами…' },
  { name: 'contact', description: 'Открыть контакты', folder: 'contacts', response: 'Открываю контакты…' },
] as const;

const help = commands.map(({ name, description }) => `${name}  —  ${description}`).join('\n');
const prompt = 'artem@office:~$';
const greeting = String.raw`
 _______________________
< Hello, my dear friend >
 -----------------------
        \   ^__^
         \  (oo)\_______
            (__)\       )\/\
                ||----w |
                ||     ||
`.slice(1, -1);

function createCurvatureMap() {
  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) return null;

  const map = context.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const horizontal = (2 * x) / (size - 1) - 1;
      const vertical = (2 * y) / (size - 1) - 1;
      const radiusSquared = (horizontal ** 2 + vertical ** 2) / 2;
      const pixel = (y * size + x) * 4;

      // Красный и зелёный каналы задают сдвиг по X и Y от центра.
      map.data[pixel] = 127.5 * (1 + horizontal * radiusSquared);
      map.data[pixel + 1] = 127.5 * (1 + vertical * radiusSquared);
      map.data[pixel + 3] = 255;
    }
  }
  context.putImageData(map, 0, 0);
  return canvas.toDataURL();
}

type TerminalProps = {
  onOpenFolder: (folder: 'projects' | 'contacts') => void;
};

function Terminal({ onOpenFolder }: TerminalProps) {
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<{ command: string; response: string }[]>([]);
  const [curvatureMap] = useState(createCurvatureMap);
  const curvatureId = useId();
  const grainId = `${curvatureId}-grain`;
  const curvature = curvatureMap ? { filter: `url("#${curvatureId}")` } : undefined;
  const inputRef = useRef<HTMLInputElement>(null);
  const consoleRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      inputRef.current?.focus({ preventScroll: true });
    }
  }, []);

  useEffect(() => {
    const screen = consoleRef.current;
    if (screen) screen.scrollTop = screen.scrollHeight;
  }, [history]);

  const execute = (value: string) => {
    const entered = value.trim();
    if (!entered) return;

    const command = commands.find(({ name }) => name === entered.toLowerCase());
    const response = command
      ? 'response' in command ? command.response : help
      : 'Неизвестная команда. Введи help для подсказки.';

    setHistory((previous) => [...previous, { command: entered, response }]);
    setInput('');

    if (command && 'folder' in command) {
      inputRef.current?.blur();
      onOpenFolder(command.folder);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    execute(input);
  };

  return (
    <div className={styles.terminal}>
      <svg className={styles.filterDefinitions} width="0" height="0" aria-hidden="true">
        <defs>
          {curvatureMap && (
            <filter
              id={curvatureId}
              x="0"
              y="0"
              width="1"
              height="1"
              filterUnits="objectBoundingBox"
              primitiveUnits="objectBoundingBox"
              colorInterpolationFilters="sRGB"
            >
              <feImage href={curvatureMap} x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="curvature" />
              <feDisplacementMap in="SourceGraphic" in2="curvature" scale="0.24" xChannelSelector="R" yChannelSelector="G" />
            </filter>
          )}
          <filter id={grainId}>
            <feTurbulence type="fractalNoise" baseFrequency="0.78" numOctaves="2" seed="7" />
            <feColorMatrix type="saturate" values="0" />
          </filter>
        </defs>
      </svg>

      <div className={styles.screen}>
        <div className={styles.picture} style={curvature} aria-hidden="true" />
        <svg className={styles.grain} viewBox="0 0 320 210" preserveAspectRatio="none" aria-hidden="true">
          <rect width="320" height="210" filter={`url(#${grainId})`} />
        </svg>

        <div className={styles.console} ref={consoleRef} role="region" aria-label="Экран терминала" tabIndex={0}>
          <p aria-hidden="true">{prompt} help</p>
          <div className={styles.shortcuts} role="group" aria-label="Доступные команды">
            Доступные команды:
            {commands.map(({ name }) => (
              <button type="button" key={name} onClick={() => execute(name)}>{name}</button>
            ))}
          </div>

          <pre className={styles.greeting} style={curvature} role="img" aria-label="ASCII-собачка с фразой Hello, my dear friend">{greeting}</pre>

          <div className={styles.output} role="log" aria-label="Вывод терминала">
            {history.map(({ command, response }, index) => (
              <div className={styles.entry} key={index}>
                <p>{prompt} {command}</p>
                <p>{response}</p>
              </div>
            ))}
          </div>

          <form className={styles.prompt} onSubmit={handleSubmit}>
            <span aria-hidden="true">{prompt}</span>
            <div className={styles.commandField}>
              <input
                ref={inputRef}
                aria-label="Команда"
                placeholder=" "
                value={input}
                onChange={(event) => setInput(event.target.value)}
                autoCapitalize="none"
                autoComplete="off"
                spellCheck={false}
                enterKeyHint="go"
                maxLength={80}
              />
              <span className={styles.cursor} aria-hidden="true" />
            </div>
            {/* <button type="submit" aria-label="Выполнить команду" title="Выполнить команду">↵</button> */}
          </form>
        </div>
      </div>
    </div>
  );
}

export default Terminal;

import { useRef, useState, type FC } from 'react'
import { personalInfo } from '../../data/resume'
import Modal from '../modalWindow/modal'
import styles from './taskPanel.module.scss'
import { Moon, Music, Sun, Terminal as TerminalIcon } from "lucide-react"
import { playClickSound } from '../folder/clickSound'
import type { DesktopTheme } from '../../App'

type TaskPanelProps = {
    theme: DesktopTheme
    onToggleTheme: () => void
    showTerminalShortcut: boolean
    onOpenTerminal: (origin: { x: number; y: number }) => void
}

const TaskPanel: FC<TaskPanelProps> = ({ theme, onToggleTheme, showTerminalShortcut, onOpenTerminal }) => {
    const [notesOpen, setNotesOpen] = useState(false)
    const [notes, setNotes] = useState(() => localStorage.getItem('portfolio_notes') ?? '')
    const [musicEnabled, setMusicEnabled] = useState(false);
    const audioRef = useRef<HTMLAudioElement>(null);

    const toggleMusic = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = 0.3;

    if (musicEnabled) {
        audio.pause();
        setMusicEnabled(false);
    } else {
        try {
        await audio.play();
        setMusicEnabled(true);
        } catch {
        setMusicEnabled(false);
        }
    }
    };

    const updateNotes = (value: string) => {
        setNotes(value)
        localStorage.setItem('portfolio_notes', value)
    }

    return (
        <>
            <nav className={`${styles.taskbar} ${showTerminalShortcut ? styles.taskbar_withTerminal : ''}`} aria-label="Панель задач">
                <a
                    className={styles.taskbar__item}
                    href={`https://${personalInfo.contacts.github}`}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="GitHub"
                    title="GitHub"
                    onClick={() => {playClickSound()}}
                >
                    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .9a11.1 11.1 0 0 0-3.51 21.63c.56.1.76-.24.76-.54v-2.1c-3.1.67-3.76-1.32-3.76-1.32-.5-1.28-1.23-1.62-1.23-1.62-1.01-.69.08-.68.08-.68 1.12.08 1.7 1.15 1.7 1.15 1 1.7 2.62 1.2 3.26.92.1-.72.4-1.2.71-1.48-2.48-.28-5.09-1.24-5.09-5.52 0-1.22.44-2.22 1.15-3-.12-.28-.5-1.42.11-2.96 0 0 .94-.3 3.05 1.15A10.6 10.6 0 0 1 12 6.16c.95 0 1.9.13 2.8.38 2.12-1.45 3.05-1.15 3.05-1.15.61 1.54.23 2.68.12 2.96.71.78 1.14 1.78 1.14 3 0 4.3-2.61 5.23-5.1 5.5.4.35.76 1.03.76 2.08v3.06c0 .3.2.65.77.54A11.1 11.1 0 0 0 12 .9Z" /></svg>
                </a>
                <button
                    className={styles.taskbar__item}
                    type="button"
                    onClick={() => { setNotesOpen(true); playClickSound()}}
                    aria-label="Открыть заметки"
                    title="Заметки"
                >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h8l6-6V4a2 2 0 0 0-2-2z" /><path d="M14 2v6h6M8 13h8M8 17h4" /></svg>
                </button>
                {/* <a className={styles.taskbar__item}
                    href="+7 (915) 293 29 30"
                    target="_blank"
                    rel="noreferrer"
                    aria-label="Телефон"
                    title="Телефон"
                    onClick={() => {playClickSound()}}
                >
                    <Phone />
                </a> */}

                <audio ref={audioRef} src="/audio/music.mp3" loop preload="none" />
                <button
                    className={`${styles.taskbar__item} ${!musicEnabled ? styles.taskbar__item_musicOff : ''}`}
                    type="button"
                    onClick={() => {toggleMusic(); playClickSound()}}
                    aria-label={musicEnabled ? 'Выключить музыку' : 'Включить музыку'}
                    aria-pressed={musicEnabled}
                    title={musicEnabled ? 'Выключить музыку' : 'Включить музыку'}
                >
                    <Music />
                    {!musicEnabled && <span className={styles.taskbar__musicSlash} aria-hidden="true" />}
                </button>
                <button
                    className={`${styles.taskbar__item} ${styles.taskbar__theme}`}
                    type="button"
                    role="switch"
                    aria-label="Светлая тема"
                    aria-checked={theme === 'light'}
                    title={theme === 'light' ? 'Включить тёмную тему' : 'Включить светлую тему'}
                    onClick={() => { onToggleTheme(); playClickSound() }}
                >
                    <Sun className={styles.taskbar__sun} aria-hidden="true" />
                    <Moon className={styles.taskbar__moon} aria-hidden="true" />
                </button>
                <button
                    className={`${styles.taskbar__item} ${styles.taskbar__terminal} ${showTerminalShortcut ? '' : styles.taskbar__item_keyboardOnly}`}
                    type="button"
                    aria-label="Открыть терминал"
                    title="Терминал"
                    onClick={(event) => {
                        const rect = event.currentTarget.getBoundingClientRect();
                        playClickSound();
                        onOpenTerminal({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
                    }}
                >
                    <TerminalIcon aria-hidden="true" />
                </button>
            </nav>
            <Modal isOpen={notesOpen} title="Заметки" onClose={() => setNotesOpen(false)}>
                <textarea
                    className={styles.notes}
                    value={notes}
                    onChange={(event) => updateNotes(event.target.value)}
                    placeholder="Напишите заметку…"
                    aria-label="Текст заметки"
                />
            </Modal>
        </>
    );
}

export default TaskPanel

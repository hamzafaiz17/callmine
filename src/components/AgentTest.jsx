'use client';
import { useEffect, useRef, useState } from 'react';

export default function AgentTest({ agent, onClose }) {
    const [message, setMessage] = useState('Hi, I run a clothing shop. How can you help?');
    const [voice, setVoice] = useState(false);
    const [rows, setRows] = useState([]);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [listening, setListening] = useState(false);
    const [remaining, setRemaining] = useState(5);
    const [seconds, setSeconds] = useState(60);
    const recognition = useRef(null), playback = useRef(null), controller = useRef(null);
    const stopped = useRef(false);
    const inputClass = 'w-full rounded-xl border border-neutral-200 bg-white p-3 text-sm dark:border-ink-700 dark:bg-ink-950';
    const buttonClass = 'rounded-lg border border-neutral-200 px-3 py-2 text-sm disabled:opacity-40 dark:border-ink-700';
    function stop() {
        stopped.current = true;
        recognition.current?.abort(); playback.current?.pause(); controller.current?.abort();
        setListening(false); setSeconds(0);
    }
    useEffect(() => {
        const timer = setInterval(() => setSeconds(value => Math.max(0, value - 1)), 1000);
        return () => { clearInterval(timer); stopped.current = true; recognition.current?.abort(); playback.current?.pause(); controller.current?.abort(); };
    }, []);
    useEffect(() => { if (!seconds) stop(); }, [seconds]);
    function record() {
        const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!Speech) { setError('Speech input is unavailable in this browser. Type your message or try Chrome/Edge.'); return; }
        playback.current?.pause();
        const instance = new Speech(); recognition.current = instance;
        instance.lang = agent.language || 'en-US'; instance.continuous = false; instance.interimResults = false;
        instance.onresult = event => setMessage(event.results[0][0].transcript.slice(0, 500));
        instance.onend = () => setListening(false);
        instance.onerror = event => { setListening(false); setError(`Microphone input failed (${event.error}). You can type instead.`); };
        setError(''); setListening(true);
        try { instance.start(); } catch { setListening(false); setError('Microphone could not start. Type a message instead.'); }
    }
    async function send(event) {
        event.preventDefault(); if (busy || !message.trim() || !seconds || !remaining) return;
        recognition.current?.abort(); playback.current?.pause();
        setBusy(true); setError(''); controller.current = new AbortController();
        const question = message.trim();
        try {
            const response = await fetch(`/api/app/agents/${agent.id}/test`, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: question, voice, reset: rows.length === 0 }), signal: controller.current.signal });
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || 'Test unavailable.');
            if (stopped.current) return;
            setRows(old => [...old, { question, ...data }]); setMessage(''); setRemaining(data.remaining);
            if (data.warning) setError(data.warning);
            if (data.audio) { playback.current = new Audio(data.audio); playback.current.play().catch(() => setError('Press Play on the reply to hear the audio.')); }
            if (data.end) stop();
        } catch (failure) { if (failure.name !== 'AbortError') setError(failure.message); }
        finally { setBusy(false); }
    }
    return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label="Test agent" onKeyDown={event => { if (event.key === 'Escape') onClose(); }}>
        <section className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl bg-white p-5 text-neutral-900 shadow-xl dark:bg-ink-900 dark:text-white">
            <div className="flex items-start justify-between gap-4"><div><h2 className="text-lg font-semibold">Test {agent.name}</h2><p className="mt-1 text-xs text-neutral-500">{seconds}s left · Up to {remaining} replies · OpenAI and optional ElevenLabs usage applies</p></div><button className={buttonClass} onClick={onClose}>Close</button></div>
            <p className="my-3 text-xs text-neutral-500">Speak, review the transcript, then send. Browser speech recognition may use your browser provider’s service. Voice replies use the agent’s selected ElevenLabs voice.</p>
            <div className="min-h-24 flex-1 space-y-3 overflow-y-auto py-2" aria-live="polite">{rows.map((row,index)=><div key={index} className="space-y-2"><p className="rounded-xl bg-neutral-100 p-3 text-sm dark:bg-ink-800"><strong>You</strong> {row.question}</p><p className="rounded-xl bg-brand-50 p-3 text-sm dark:bg-brand-500/10"><strong>Agent</strong> {row.text}</p>{row.audio && <audio controls src={row.audio} className="h-9 w-full" />}</div>)}</div>
            {error && <p role="alert" className="my-2 text-sm text-amber-600 dark:text-amber-300">{error}</p>}
            {!seconds && <p className="my-2 text-sm">Session ended. Close and reopen to start again. The five-reply budget resets every ten minutes.</p>}
            <form onSubmit={send} className="mt-3 space-y-3"><textarea autoFocus aria-label="Test message" className={inputClass} value={message} maxLength={500} onChange={event=>setMessage(event.target.value)} disabled={busy || !seconds} rows={2} />
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={voice} onChange={event=>setVoice(event.target.checked)} disabled={busy} />Generate ElevenLabs voice reply (uses voice credits)</label>
                <div className="flex flex-wrap gap-2"><button type="button" className={buttonClass} disabled={busy || !seconds || listening} onClick={record}>{listening ? 'Listening…' : 'Use microphone'}</button>{listening && <button type="button" className={buttonClass} onClick={()=>recognition.current?.stop()}>Finish speaking</button>}<button className="rounded-lg bg-brand-600 px-4 py-2 text-sm text-white disabled:opacity-40" disabled={busy || !seconds || !remaining || !message.trim()}>{busy ? 'Generating…' : 'Send'}</button><button type="button" className={buttonClass} onClick={stop}>Stop session</button></div>
            </form>
        </section>
    </div>;
}

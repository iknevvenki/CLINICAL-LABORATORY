import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  Mic,
  MicOff,
  Sparkles,
  SpellCheck2,
  Square,
  Wand2,
} from 'lucide-react';
import { Modal } from './CommonUI';
import { autocorrectText, OFFLINE_DICTIONARY_COUNT, type AutocorrectChange } from '../../lib/offlineAutocorrect';
import { parseVoiceCommandOffline } from '../../lib/offlineVoiceParser';

export type VoiceMode = 'purchase' | 'lab-report' | 'billing';

interface SafeJsonResult<T = Record<string, unknown>> {
  ok: boolean;
  isJson: boolean;
  status: number;
  data: T | null;
}

async function safeParseJsonResponse<T = Record<string, unknown>>(resp: Response): Promise<SafeJsonResult<T>> {
  const contentType = resp.headers.get('content-type') || '';
  const isJsonHeader = contentType.toLowerCase().includes('application/json');
  let rawText = '';
  try {
    rawText = await resp.text();
  } catch {
    return { ok: resp.ok, isJson: false, status: resp.status, data: null };
  }
  if (!rawText.trim()) {
    return { ok: resp.ok, isJson: false, status: resp.status, data: null };
  }
  if (!isJsonHeader && !rawText.trim().startsWith('{') && !rawText.trim().startsWith('[')) {
    return { ok: resp.ok, isJson: false, status: resp.status, data: null };
  }
  try {
    const parsed = JSON.parse(rawText) as T;
    return { ok: resp.ok, isJson: true, status: resp.status, data: parsed };
  } catch {
    return { ok: resp.ok, isJson: false, status: resp.status, data: null };
  }
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionInstance) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as Record<string, unknown>;
  return (w.SpeechRecognition || w.webkitSpeechRecognition || null) as (new () => SpeechRecognitionInstance) | null;
}

interface VoiceAssistantButtonProps {
  mode: VoiceMode;
  label?: string;
  title?: string;
  context?: Record<string, unknown>;
  extraVocab?: string[];
  examples?: string[];
  compact?: boolean;
  onApply: (parsed: Record<string, unknown>, transcript: string) => void;
}

export const VoiceAssistantButton: React.FC<VoiceAssistantButtonProps> = ({
  mode,
  label = 'Voice AI',
  title,
  context = {},
  extraVocab = [],
  examples = [],
  compact = false,
  onApply,
}) => {
  const [open, setOpen] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [listening, setListening] = useState(false);
  const [recordingAudio, setRecordingAudio] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [autoCorrectOn, setAutoCorrectOn] = useState(true);
  const [changes, setChanges] = useState<AutocorrectChange[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [geminiAvailable, setGeminiAvailable] = useState<boolean | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const speechSupported = useMemo(() => Boolean(getSpeechRecognitionCtor()), []);

  const modalTitle =
    title ||
    (mode === 'purchase'
      ? 'Voice Assistant — Purchase Entry'
      : mode === 'lab-report'
        ? 'Voice Assistant — Lab Report Entry'
        : 'Voice Assistant — Lab Billing');

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      try {
        const resp = await fetch('/api/health');
        const res = await safeParseJsonResponse<{ ok?: boolean; geminiConfigured?: boolean }>(resp);
        if (!cancelled) {
          setGeminiAvailable(res.ok && res.isJson ? Boolean(res.data?.geminiConfigured) : false);
        }
      } catch {
        if (!cancelled) setGeminiAvailable(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      try {
        mediaRecorderRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  const stopAllCapture = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    setListening(false);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    setRecordingAudio(false);
  };

  const handleClose = () => {
    stopAllCapture();
    setOpen(false);
  };

  const runOfflineAutocorrect = (inputText: string, showToastNote = true) => {
    const result = autocorrectText(inputText, extraVocab);
    setTranscript(result.corrected);
    setChanges(result.changes);
    if (showToastNote) {
      setStatusMsg(
        result.changes.length > 0
          ? `Offline library corrected ${result.changes.length} word(s).`
          : 'No spelling issues found in offline dictionary.'
      );
      setErrorMsg(null);
    }
    return result.corrected;
  };

  const startWebSpeech = () => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setErrorMsg('Live browser dictation is not available in this browser. Please type your command below and click Smart Fill.');
      return;
    }
    setErrorMsg(null);
    setStatusMsg('Listening... Speak clearly into your microphone.');
    const rec = new Ctor();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = 'en-IN';
    let finalBuffer = transcript ? `${transcript.trim()} ` : '';

    rec.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const piece = res[0]?.transcript ?? '';
        if (res.isFinal) {
          finalBuffer += `${piece} `;
        } else {
          interim += piece;
        }
      }
      const combined = `${finalBuffer}${interim}`.trim();
      if (autoCorrectOn && interim === '') {
        const fixed = autocorrectText(combined, extraVocab);
        setTranscript(fixed.corrected);
        setChanges(fixed.changes);
      } else {
        setTranscript(combined);
      }
    };

    rec.onerror = (ev) => {
      setListening(false);
      if (ev?.error === 'not-allowed') {
        setErrorMsg('Microphone access was blocked. Allow microphone permission in your browser or type your command below.');
      } else if (ev?.error === 'no-speech') {
        setErrorMsg('No speech detected. Try speaking closer to your microphone or type your command below.');
      } else {
        setErrorMsg(`Voice dictation stopped (${ev?.error || 'mic unavailable'}). You can try again or type your command below.`);
      }
    };

    rec.onend = () => {
      setListening(false);
      setStatusMsg((prev) => (prev?.startsWith('Listening') ? 'Dictation paused.' : prev));
    };

    recognitionRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      setErrorMsg('Could not start microphone dictation. Check browser mic permissions or type below.');
      setListening(false);
    }
  };

  const startAudioRecording = async () => {
    setErrorMsg(null);
    if (geminiAvailable === false) {
      setErrorMsg(
        speechSupported
          ? 'Cloud audio transcription is not active on this server. Click "Start Voice Dictation" to use your browser microphone directly, or type your command below.'
          : 'Cloud audio transcription is not active on this server. Please type or paste your notes below and use Offline Autocorrect & Smart Fill.'
      );
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setErrorMsg('Audio recording is not supported in this browser. Use Start Voice Dictation or type your notes below.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        setRecordingAudio(false);
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size < 200) return;
        setTranscribing(true);
        setStatusMsg('Transcribing audio...');
        try {
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => {
              const res = typeof reader.result === 'string' ? reader.result : '';
              const comma = res.indexOf(',');
              resolve(comma >= 0 ? res.slice(comma + 1) : res);
            };
            reader.onerror = () => reject(new Error('Failed to read recorded audio.'));
            reader.readAsDataURL(blob);
          });

          const resp = await fetch('/api/gemini/transcribe-audio', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ audioBase64: base64, mimeType: blob.type || 'audio/webm' }),
          });
          const res = await safeParseJsonResponse<{ transcript?: string; error?: string }>(resp);
          if (!res.isJson) {
            setGeminiAvailable(false);
            throw new Error(
              speechSupported
                ? 'Audio transcription service is not available on this server. Use "Start Voice Dictation" (built-in mic) or type your command below.'
                : 'Audio transcription service is not available on this server. Please type your command below and click Smart Fill.'
            );
          }
          if (!res.ok) {
            if (res.status === 503) setGeminiAvailable(false);
            throw new Error(res.data?.error || 'Audio transcription is currently unavailable. Use "Start Voice Dictation" or type below.');
          }
          const transcribed = (res.data?.transcript ?? '').trim();
          const combined = transcript ? `${transcript.trim()} ${transcribed}` : transcribed;
          if (autoCorrectOn) {
            runOfflineAutocorrect(combined, true);
          } else {
            setTranscript(combined);
            setStatusMsg('Audio transcribed.');
          }
        } catch (err: unknown) {
          setErrorMsg(
            err instanceof Error
              ? err.message
              : 'Audio transcription is unavailable. Use "Start Voice Dictation" or type below.'
          );
          setStatusMsg(null);
        } finally {
          setTranscribing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecordingAudio(true);
      setStatusMsg('Recording audio... Click Stop when finished.');
    } catch {
      setErrorMsg('Microphone permission denied. Please allow access or type below.');
    }
  };

  const applyOfflineFallback = (finalText: string, notePrefix: string) => {
    const parsed = parseVoiceCommandOffline(mode, finalText, context, extraVocab);
    const offlineSummary = `${notePrefix} ${String(parsed.summary || 'Fields filled using built-in offline mode.')}`;
    const payload = { ...parsed, summary: offlineSummary };
    onApply(payload, finalText);
    setStatusMsg(offlineSummary);
    window.setTimeout(() => {
      setOpen(false);
    }, 550);
  };

  const handleSmartFill = async () => {
    setErrorMsg(null);
    const cleaned = transcript.trim();
    if (!cleaned) {
      setErrorMsg('Speak or type a command first.');
      return;
    }

    const finalText = autoCorrectOn ? runOfflineAutocorrect(cleaned, false) : cleaned;
    setParsing(true);

    // When cloud AI is known to be unconfigured, run the built-in offline parser transparently
    if (geminiAvailable === false) {
      try {
        setStatusMsg('Parsing with built-in offline voice engine...');
        applyOfflineFallback(finalText, 'Offline mode (cloud AI unavailable):');
      } finally {
        setParsing(false);
      }
      return;
    }

    setStatusMsg('Parsing voice command...');
    try {
      const resp = await fetch('/api/gemini/voice-parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          transcript: finalText,
          context,
        }),
      });
      const res = await safeParseJsonResponse<{ parsed?: Record<string, unknown>; error?: string }>(resp);

      if (!res.isJson || res.status === 503 || res.status === 502 || res.status === 404) {
        if (res.status === 503 || !res.isJson) setGeminiAvailable(false);
        applyOfflineFallback(finalText, 'Cloud AI unavailable — used built-in offline parser.');
        return;
      }

      if (!res.ok) {
        throw new Error(res.data?.error || 'Could not parse voice command.');
      }

      const parsedData = res.data?.parsed ?? {};
      onApply(parsedData, finalText);
      setStatusMsg(typeof parsedData.summary === 'string' ? parsedData.summary : 'Fields filled automatically.');
      window.setTimeout(() => {
        setOpen(false);
      }, 350);
    } catch (err: unknown) {
      if (err instanceof TypeError) {
        // Network error / offline browser
        setGeminiAvailable(false);
        applyOfflineFallback(finalText, 'Server unreachable — used built-in offline parser.');
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Could not parse voice command.');
        setStatusMsg(null);
      }
    } finally {
      setParsing(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setErrorMsg(null);
          setStatusMsg(null);
          setOpen(true);
        }}
        title={modalTitle}
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#0D9488]/50 bg-[#F0FDFA] text-[#0F766E] hover:bg-[#CCFBF1] transition-colors font-semibold cursor-pointer whitespace-nowrap ${
          compact ? 'px-2.5 py-1.5 text-[12px]' : 'px-3.5 py-2 text-[13px]'
        }`}
      >
        <Mic className="w-4 h-4 shrink-0" />
        <span>{label}</span>
      </button>

      <Modal
        open={open}
        onClose={handleClose}
        title={modalTitle}
        subtitle={`Dictate or type naturally · Built-in offline autocorrect (${OFFLINE_DICTIONARY_COUNT}+ lab terms)`}
        maxWidth="max-w-xl"
      >
        <div className="space-y-4">
          {geminiAvailable === false && (
            <div className="rounded-lg bg-[#F0F9FF] border border-[#BAE6FD] px-3 py-2 text-[12px] text-[#0C4A6E]">
              <strong>Built-in Offline Voice Mode active.</strong> Cloud AI is not configured on this server, so{' '}
              <strong>Start Voice Dictation</strong> (browser mic) and <strong>Smart Fill (Offline)</strong> run locally with no extra files required.
            </div>
          )}

          {/* Mic Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {!listening && !recordingAudio ? (
              <>
                {speechSupported && (
                  <button
                    type="button"
                    onClick={startWebSpeech}
                    disabled={transcribing}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F766E] text-white text-[13px] font-semibold hover:bg-[#0C4A6E] disabled:opacity-50 cursor-pointer"
                  >
                    <Mic className="w-4 h-4" />
                    <span>Start Voice Dictation</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={startAudioRecording}
                  disabled={transcribing}
                  title={geminiAvailable === false ? 'Requires cloud AI audio transcription' : 'Record audio clip and transcribe with AI'}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-[13px] font-semibold cursor-pointer disabled:opacity-50 ${
                    speechSupported
                      ? 'bg-white border border-[#CBD5E1] text-[#1E293B] hover:bg-[#F8FAFC]'
                      : 'bg-[#0F766E] text-white hover:bg-[#0C4A6E]'
                  } ${geminiAvailable === false ? 'opacity-65' : ''}`}
                >
                  <Sparkles className="w-4 h-4 text-[#0D9488]" />
                  <span>Record Audio (AI)</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={stopAllCapture}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#BE123C] text-white text-[13px] font-semibold hover:bg-[#9F1239] cursor-pointer"
              >
                {listening ? <MicOff className="w-4 h-4" /> : <Square className="w-4 h-4" />}
                <span>Stop Listening</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => runOfflineAutocorrect(transcript, true)}
              disabled={!transcript.trim()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-[#0C4A6E]/30 text-[#0C4A6E] text-[12px] font-semibold hover:bg-[#E0F2FE] disabled:opacity-40 cursor-pointer ml-auto"
            >
              <SpellCheck2 className="w-4 h-4" />
              <span>Autocorrect Words</span>
            </button>
          </div>

          {/* Transcript Box */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[12px] font-semibold text-[#475569]">Voice Transcript / Command</label>
              <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#475569] cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoCorrectOn}
                  onChange={(e) => setAutoCorrectOn(e.target.checked)}
                  className="w-3.5 h-3.5 accent-[#0F766E]"
                />
                <span>Auto-fix spelling offline</span>
              </label>
            </div>
            <textarea
              rows={4}
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder="Speak or type here (misspelled medical, reagent & billing words auto-correct offline)..."
              className="w-full px-3 py-2.5 rounded-lg border border-[#CBD5E1] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488]"
            />
          </div>

          {/* Quick Example Prompts */}
          {examples.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold text-[#627188]">Quick voice examples (click to try):</p>
              <div className="flex flex-wrap gap-1.5">
                {examples.map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => {
                      setTranscript(ex);
                      setChanges([]);
                      setErrorMsg(null);
                    }}
                    className="text-left px-2.5 py-1 rounded-md bg-[#F1F5F9] hover:bg-[#E0F2FE] text-[11px] text-[#334155] border border-[#E2E8F0] cursor-pointer"
                  >
                    &ldquo;{ex}&rdquo;
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Offline Autocorrect Fixes Preview */}
          {changes.length > 0 && (
            <div className="p-3 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] space-y-1.5">
              <p className="text-[11px] font-semibold text-[#065F46] flex items-center gap-1">
                <SpellCheck2 className="w-3.5 h-3.5" />
                Offline Autocorrections Applied ({changes.length})
              </p>
              <div className="flex flex-wrap gap-1.5">
                {changes.map((c, idx) => (
                  <span key={`${c.from}-${idx}`} className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-[#A7F3D0] text-[11px]">
                    <span className="line-through text-[#9F1239]">{c.from}</span>
                    <span className="text-[#64748B]">→</span>
                    <span className="font-semibold text-[#065F46]">{c.to}</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Status & Errors */}
          {statusMsg && !errorMsg && (
            <p className="text-[12px] text-[#065F46] flex items-center gap-1.5">
              {(transcribing || parsing) ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
              <span>{statusMsg}</span>
            </p>
          )}
          {errorMsg && (
            <p className="text-[12px] text-[#9F1239] bg-[#FFF1F2] border border-[#FECDD3] rounded-lg px-3 py-2">
              {errorMsg}
            </p>
          )}

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0]">
            <button
              type="button"
              onClick={() => {
                setTranscript('');
                setChanges([]);
                setErrorMsg(null);
                setStatusMsg(null);
              }}
              className="px-3 py-2 rounded-lg text-[12px] font-medium text-[#475569] hover:bg-[#F1F5F9] cursor-pointer"
            >
              Clear
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSmartFill}
                disabled={parsing || transcribing || !transcript.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0C4A6E] text-white text-[13px] font-semibold hover:bg-[#0F766E] disabled:opacity-50 clinical-shadow cursor-pointer"
              >
                {parsing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
                <span>
                  {parsing
                    ? 'Filling Form...'
                    : geminiAvailable === false
                      ? 'Smart Fill (Offline)'
                      : geminiAvailable === true
                        ? 'Smart Fill with AI'
                        : 'Smart Fill'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </Modal>
    </>
  );
};

interface OfflineAutocorrectButtonProps {
  value: string;
  onCorrected: (corrected: string, count: number) => void;
  extraVocab?: string[];
  label?: string;
}

export const OfflineAutocorrectButton: React.FC<OfflineAutocorrectButtonProps> = ({
  value,
  onCorrected,
  extraVocab = [],
  label = 'Autocorrect',
}) => {
  return (
    <button
      type="button"
      onClick={() => {
        const res = autocorrectText(value, extraVocab);
        onCorrected(res.corrected, res.changes.length);
      }}
      title="Run built-in offline spelling & medical term autocorrection"
      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[#CBD5E1] bg-white text-[11px] font-semibold text-[#0C4A6E] hover:bg-[#E0F2FE] cursor-pointer whitespace-nowrap"
    >
      <SpellCheck2 className="w-3 h-3" />
      <span>{label}</span>
    </button>
  );
};

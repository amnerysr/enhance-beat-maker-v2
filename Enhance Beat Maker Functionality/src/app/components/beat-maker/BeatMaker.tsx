import { useEffect, useRef, useState, useCallback } from 'react';
import { toast } from 'sonner';
import {
  DrumSynth,
  DEFAULT_TRACKS,
  PRESET_BEATS,
  Track,
  TrackId,
} from './AudioEngine';
import { edgeFetch, parseEdgeJson } from '../../../lib/serverApi';

const NUM_STEPS = 16;
const STEP_GROUP = 4;

interface SavedBeat {
  id: string;
  name: string;
  bpm: number;
  swing: number;
  tracks: Track[];
  createdAt: string;
}

interface BeatMakerProps {
  user?: any | null;
  accessToken?: string | null;
}

export function BeatMaker({ user, accessToken }: BeatMakerProps) {
  const [tracks, setTracks] = useState<Track[]>(DEFAULT_TRACKS.map(t => ({ ...t, steps: [...t.steps] })));
  const [bpm, setBpm] = useState(120);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentStep, setCurrentStep] = useState(-1);
  const [masterVolume, setMasterVolume] = useState(0.8);
  const [swing, setSwing] = useState(0);
  const [selectedPreset, setSelectedPreset] = useState('');

  // Save/load state
  const [savedBeats, setSavedBeats] = useState<SavedBeat[]>([]);
  const [beatName, setBeatName] = useState('My Beat');
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [loadingBeats, setLoadingBeats] = useState(false);
  const [showSavePanel, setShowSavePanel] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [panelError, setPanelError] = useState<string | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const synthRef = useRef<DrumSynth | null>(null);
  const schedulerRef = useRef<number | null>(null);
  const stepRef = useRef(0);
  const nextStepTimeRef = useRef(0);
  const tracksRef = useRef(tracks);
  const bpmRef = useRef(bpm);
  const swingRef = useRef(swing);
  const masterVolumeRef = useRef(masterVolume);
  /** Playhead step for UI — updated by scheduler, read once per frame via rAF (avoids many setState/s per beat). */
  const uiStepRef = useRef(0);
  const isPlayingRef = useRef(false);

  useEffect(() => { tracksRef.current = tracks; }, [tracks]);
  useEffect(() => { bpmRef.current = bpm; }, [bpm]);
  useEffect(() => { swingRef.current = swing; }, [swing]);
  useEffect(() => {
    masterVolumeRef.current = masterVolume;
    if (masterGainRef.current) masterGainRef.current.gain.value = masterVolume;
  }, [masterVolume]);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  /** Sync playhead UI at display refresh rate instead of per-step setTimeout. */
  useEffect(() => {
    if (!isPlaying) return;
    let id = 0;
    const tick = () => {
      if (!isPlayingRef.current) return;
      setCurrentStep(uiStepRef.current);
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [isPlaying]);

  // Load saved beats when user logs in
  useEffect(() => {
    if (user && accessToken) {
      fetchSavedBeats();
    } else {
      setSavedBeats([]);
    }
  }, [user, accessToken]);

  const fetchSavedBeats = async () => {
    if (!accessToken) return;
    setLoadingBeats(true);
    setPanelError(null);
    try {
      const res = await edgeFetch('/beats', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const data = await parseEdgeJson<{ beats?: SavedBeat[]; error?: string }>(res);
      if (res.ok) {
        setSavedBeats(data.beats || []);
      } else {
        const msg = data.error || `Could not load beats (${res.status})`;
        setPanelError(msg);
        toast.error(msg);
        console.error('Failed to load beats:', data.error);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Network error loading beats';
      setPanelError(msg);
      toast.error(msg);
      console.error('Error fetching beats:', err);
    } finally {
      setLoadingBeats(false);
    }
  };

  const saveBeat = async () => {
    if (!accessToken || !beatName.trim()) return;
    setSaveStatus('saving');
    setPanelError(null);
    try {
      const res = await edgeFetch('/save-beat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ name: beatName.trim(), tracks, bpm, swing }),
      });
      const data = await parseEdgeJson<{ beat?: SavedBeat; error?: string }>(res);
      if (res.ok && data.beat) {
        setSaveStatus('saved');
        setSavedBeats(prev => [data.beat!, ...prev]);
        toast.success('Beat saved');
        setTimeout(() => setSaveStatus('idle'), 2500);
      } else {
        const msg = data.error || `Save failed (${res.status})`;
        setPanelError(msg);
        toast.error(msg);
        console.error('Save beat error:', data.error);
        setSaveStatus('error');
        setTimeout(() => setSaveStatus('idle'), 2500);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Network error while saving';
      setPanelError(msg);
      toast.error(msg);
      console.error('Save beat network error:', err);
      setSaveStatus('error');
      setTimeout(() => setSaveStatus('idle'), 2500);
    }
  };

  const loadBeat = (beat: SavedBeat) => {
    setTracks(beat.tracks.map(t => ({ ...t })));
    setBpm(beat.bpm);
    setSwing(beat.swing ?? 0);
    setBeatName(beat.name);
    setSelectedPreset('');
    setShowSavePanel(false);
  };

  const deleteBeat = async (beatId: string) => {
    if (!accessToken) return;
    if (!window.confirm('Delete this saved beat? This cannot be undone.')) return;
    setDeletingId(beatId);
    setPanelError(null);
    try {
      const res = await edgeFetch(`/beats/${beatId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (res.ok) {
        setSavedBeats(prev => prev.filter(b => b.id !== beatId));
        toast.success('Beat deleted');
      } else {
        const data = await parseEdgeJson<{ error?: string }>(res);
        const msg = data.error || `Delete failed (${res.status})`;
        setPanelError(msg);
        toast.error(msg);
        console.error('Delete beat error:', data.error);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Network error while deleting';
      setPanelError(msg);
      toast.error(msg);
      console.error('Delete beat network error:', err);
    } finally {
      setDeletingId(null);
    }
  };

  const getOrCreateAudioCtx = () => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioContext();
      masterGainRef.current = audioCtxRef.current.createGain();
      masterGainRef.current.gain.value = masterVolumeRef.current;
      masterGainRef.current.connect(audioCtxRef.current.destination);
      synthRef.current = new DrumSynth(audioCtxRef.current, masterGainRef.current);
    }
    if (audioCtxRef.current.state === 'suspended') audioCtxRef.current.resume();
    return audioCtxRef.current;
  };

  const fireStep = useCallback((step: number, time: number) => {
    const synth = synthRef.current;
    if (!synth) return;
    tracksRef.current.forEach(track => {
      if (track.muted) return;
      if (track.steps[step]) {
        const vol = track.volume;
        switch (track.id) {
          case 'kick':     synth.kick(time, vol); break;
          case 'snare':    synth.snare(time, vol); break;
          case 'closedHH': synth.closedHiHat(time, vol); break;
          case 'openHH':   synth.openHiHat(time, vol); break;
          case 'clap':     synth.clap(time, vol); break;
          case 'tomHigh':  synth.tomHigh(time, vol); break;
          case 'tomLow':   synth.tomLow(time, vol); break;
          case 'cowbell':  synth.cowbell(time, vol); break;
        }
      }
    });
  }, []);

  const schedule = useCallback(() => {
    const ctx = audioCtxRef.current!;
    const scheduleAhead = 0.1;
    while (nextStepTimeRef.current < ctx.currentTime + scheduleAhead) {
      const step = stepRef.current % NUM_STEPS;
      const swingOffset = (step % 2 === 1) ? (swingRef.current / 100) * (60 / bpmRef.current) * 0.5 : 0;
      fireStep(step, nextStepTimeRef.current + swingOffset);
      const capturedStep = step;
      uiStepRef.current = capturedStep;
      const sixteenth = 60 / bpmRef.current / 4;
      nextStepTimeRef.current += sixteenth;
      stepRef.current = (stepRef.current + 1) % NUM_STEPS;
    }
    schedulerRef.current = window.setTimeout(schedule, 25);
  }, [fireStep]);

  const startPlayback = () => {
    const ctx = getOrCreateAudioCtx();
    stepRef.current = 0;
    nextStepTimeRef.current = ctx.currentTime + 0.05;
    setIsPlaying(true);
    schedule();
  };

  const stopPlayback = () => {
    setIsPlaying(false);
    setCurrentStep(-1);
    if (schedulerRef.current !== null) {
      clearTimeout(schedulerRef.current);
      schedulerRef.current = null;
    }
  };

  const togglePlay = () => { if (isPlaying) stopPlayback(); else startPlayback(); };

  const toggleStep = (trackIdx: number, step: number) => {
    setTracks(prev => prev.map((t, i) => {
      if (i !== trackIdx) return t;
      const steps = [...t.steps];
      steps[step] = !steps[step];
      return { ...t, steps };
    }));
  };

  const toggleMute = (trackIdx: number) => {
    setTracks(prev => prev.map((t, i) => i === trackIdx ? { ...t, muted: !t.muted } : t));
  };

  const setTrackVolume = (trackIdx: number, vol: number) => {
    setTracks(prev => prev.map((t, i) => i === trackIdx ? { ...t, volume: vol } : t));
  };

  const clearAll = () => {
    setTracks(prev => prev.map(t => ({ ...t, steps: Array(NUM_STEPS).fill(false) })));
  };

  const randomize = () => {
    setTracks(prev => prev.map(t => ({
      ...t,
      steps: Array.from({ length: NUM_STEPS }, () => Math.random() < 0.25),
    })));
  };

  const loadPreset = (presetName: string) => {
    const preset = PRESET_BEATS.find(p => p.name === presetName);
    if (!preset) return;
    setSelectedPreset(presetName);
    setTracks(prev => prev.map(t => ({
      ...t,
      steps: preset.tracks[t.id] ? [...preset.tracks[t.id]] : Array(NUM_STEPS).fill(false),
    })));
  };

  const previewTrack = (trackId: TrackId) => {
    const ctx = getOrCreateAudioCtx();
    if (!synthRef.current) return;
    const time = ctx.currentTime + 0.01;
    switch (trackId) {
      case 'kick':     synthRef.current.kick(time); break;
      case 'snare':    synthRef.current.snare(time); break;
      case 'closedHH': synthRef.current.closedHiHat(time); break;
      case 'openHH':   synthRef.current.openHiHat(time); break;
      case 'clap':     synthRef.current.clap(time); break;
      case 'tomHigh':  synthRef.current.tomHigh(time); break;
      case 'tomLow':   synthRef.current.tomLow(time); break;
      case 'cowbell':  synthRef.current.cowbell(time); break;
    }
  };

  useEffect(() => () => {
    if (schedulerRef.current) clearTimeout(schedulerRef.current);
    audioCtxRef.current?.close();
  }, []);

  const saveStatusColor = saveStatus === 'saved' ? '#22c55e' : saveStatus === 'error' ? '#ef4444' : '#8200db';
  const saveStatusLabel = saveStatus === 'saving' ? 'Saving...' : saveStatus === 'saved' ? '✓ Saved!' : saveStatus === 'error' ? '✗ Error' : '💾 Save Beat';

  return (
    <div className="min-h-screen bg-[#18181b] text-white flex flex-col">
      <h1 className="sr-only">
        Super Beats — browser drum machine and step sequencer to create and save beats
      </h1>
      {/* Controls Bar */}
      <div className="bg-[#09090b] border-b border-[#3f3f47] px-6 py-4 flex flex-wrap gap-4 items-center justify-between">
        {/* Transport */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={togglePlay}
            aria-pressed={isPlaying}
            aria-label={isPlaying ? 'Stop playback' : 'Start playback'}
            className="flex items-center gap-2 px-5 py-2 rounded-lg font-semibold transition-all text-white"
            style={{ background: isPlaying ? '#dc2626' : '#8200db', boxShadow: isPlaying ? '0 0 16px #dc262680' : '0 0 16px #8200db80' }}
          >
            {isPlaying ? (
              <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><rect x="3" y="2" width="4" height="12" rx="1"/><rect x="9" y="2" width="4" height="12" rx="1"/></svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M3 2.5l11 5.5-11 5.5V2.5z"/></svg>
            )}
            {isPlaying ? 'Stop' : 'Play'}
          </button>

          {/* BPM */}
          <div className="flex items-center gap-2 bg-[#18181b] border border-[#3f3f47] rounded-lg px-3 py-2">
            <span className="text-[#a1a1aa] text-sm">BPM</span>
            <button onClick={() => setBpm(b => Math.max(40, b - 1))} className="text-[#a1a1aa] hover:text-white w-5 h-5 flex items-center justify-center">‹</button>
            <input
              type="number"
              value={bpm}
              min={40} max={220}
              onChange={e => setBpm(Math.min(220, Math.max(40, Number(e.target.value))))}
              className="w-12 text-center bg-transparent text-white outline-none"
            />
            <button onClick={() => setBpm(b => Math.min(220, b + 1))} className="text-[#a1a1aa] hover:text-white w-5 h-5 flex items-center justify-center">›</button>
          </div>
        </div>

        {/* Middle Controls */}
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="text-[#a1a1aa] text-sm">Swing</span>
            <input type="range" min={0} max={50} value={swing} onChange={e => setSwing(Number(e.target.value))} className="w-24 accent-purple-500" />
            <span className="text-[#a1a1aa] text-xs w-8">{swing}%</span>
          </div>
          <div className="flex items-center gap-2">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="#a1a1aa"><path d="M2 5h3l4-3v12l-4-3H2V5zm9.5 1A3 3 0 0112 8a3 3 0 01-.5 2"/></svg>
            <input type="range" min={0} max={1} step={0.01} value={masterVolume} onChange={e => setMasterVolume(Number(e.target.value))} className="w-20 accent-purple-500" />
          </div>
          <select
            value={selectedPreset}
            onChange={e => loadPreset(e.target.value)}
            className="bg-[#27272a] border border-[#3f3f47] text-white text-sm rounded-lg px-3 py-2 outline-none cursor-pointer"
          >
            <option value="">Load Preset</option>
            {PRESET_BEATS.map(p => <option key={p.name} value={p.name}>{p.name}</option>)}
          </select>
        </div>

        {/* Actions */}
        <div className="flex gap-2 items-center">
          <button onClick={randomize} className="px-4 py-2 rounded-lg border border-[#3f3f47] text-[#a1a1aa] hover:text-white hover:border-[#8200db] transition-all text-sm">
            🎲 Randomize
          </button>
          <button onClick={clearAll} className="px-4 py-2 rounded-lg border border-[#3f3f47] text-[#a1a1aa] hover:text-white hover:border-red-500 transition-all text-sm">
            Clear
          </button>

          {/* Save Beat - only for logged in users */}
          {user && (
            <button
              type="button"
              onClick={() => {
                setPanelError(null);
                setShowSavePanel((p) => !p);
              }}
              className="px-4 py-2 rounded-lg font-medium text-sm transition-all text-white"
              style={{
                background: showSavePanel ? '#27272a' : `${saveStatusColor}22`,
                border: `1px solid ${saveStatusColor}`,
                color: saveStatusColor,
              }}
            >
              {saveStatusLabel}
            </button>
          )}
        </div>
      </div>

      {/* Save Panel */}
      {user && showSavePanel && (
        <div className="bg-[#09090b] border-b border-[#3f3f47] px-6 py-4">
          <div className="flex flex-col gap-4 max-w-3xl">
            {panelError && (
              <div
                role="alert"
                className="rounded-lg border border-red-800/60 bg-red-950/40 px-4 py-2.5 text-sm text-red-300"
              >
                {panelError}
              </div>
            )}
            {/* Save new beat */}
            <div className="flex items-center gap-3">
              <span className="text-[#a1a1aa] text-sm whitespace-nowrap">Beat name:</span>
              <input
                type="text"
                value={beatName}
                onChange={e => setBeatName(e.target.value)}
                placeholder="Enter beat name..."
                className="flex-1 bg-[#18181b] border border-[#3f3f47] rounded-lg px-3 py-2 text-white placeholder-[#52525b] outline-none focus:border-[#8200db] text-sm transition-colors"
              />
              <button
                onClick={saveBeat}
                disabled={saveStatus === 'saving' || !beatName.trim()}
                className="px-5 py-2 rounded-lg font-semibold text-white text-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                style={{ background: '#8200db', boxShadow: '0 0 12px #8200db50' }}
              >
                {saveStatus === 'saving' ? 'Saving...' : 'Save'}
              </button>
            </div>

            {/* Saved beats list */}
            {loadingBeats ? (
              <p className="text-[#71717a] text-sm">Loading your beats...</p>
            ) : savedBeats.length > 0 ? (
              <div>
                <p className="text-[#a1a1aa] text-xs mb-2 uppercase tracking-wider">Your saved beats</p>
                <div className="flex flex-col gap-1 max-h-48 overflow-y-auto">
                  {savedBeats.map(beat => (
                    <div
                      key={beat.id}
                      className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#18181b] border border-[#27272a] hover:border-[#3f3f47] transition-colors group"
                    >
                      <div>
                        <span className="text-white text-sm font-medium">{beat.name}</span>
                        <span className="text-[#52525b] text-xs ml-2">{beat.bpm} BPM</span>
                        <span className="text-[#52525b] text-xs ml-2">
                          {new Date(beat.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => loadBeat(beat)}
                          className="px-3 py-1 text-xs rounded text-[#a855f7] border border-[#a855f7] hover:bg-[#a855f7] hover:text-white transition-all"
                        >
                          Load
                        </button>
                        <button
                          onClick={() => deleteBeat(beat.id)}
                          disabled={deletingId === beat.id}
                          className="px-3 py-1 text-xs rounded text-red-400 border border-red-800 hover:bg-red-900 transition-all disabled:opacity-50"
                        >
                          {deletingId === beat.id ? '...' : 'Delete'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-[#52525b] text-sm">No saved beats yet. Save your first beat above!</p>
            )}
          </div>
        </div>
      )}

      {/* Step Numbers */}
      <div className="px-6 pt-4 pb-1">
        <div className="flex">
          <div className="w-32 flex-shrink-0" />
          <div className="w-10 flex-shrink-0" />
          <div className="w-24 flex-shrink-0" />
          <div className="flex flex-1 gap-1">
            {Array.from({ length: NUM_STEPS }, (_, i) => (
              <div
                key={i}
                className="flex-1 text-center text-xs"
                style={{ color: currentStep === i ? '#8200db' : i % STEP_GROUP === 0 ? '#a1a1aa' : '#52525b' }}
              >
                {i % 4 === 0 ? Math.floor(i / 4) + 1 : '·'}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Sequencer Grid */}
      <div className="px-6 pb-6 flex flex-col gap-2 overflow-x-auto">
        {tracks.map((track, trackIdx) => (
          <div key={track.id} className="flex items-center gap-0">
            <button
              onClick={() => previewTrack(track.id)}
              title={`Preview ${track.label}`}
              className="w-32 flex-shrink-0 text-left pr-3 text-sm font-medium transition-colors hover:text-white"
              style={{ color: track.muted ? '#52525b' : '#e4e4e7' }}
            >
              {track.label}
            </button>
            <button
              onClick={() => toggleMute(trackIdx)}
              className="w-10 flex-shrink-0 flex justify-center"
              title={track.muted ? 'Unmute' : 'Mute'}
            >
              <div
                className="w-6 h-6 rounded-full flex items-center justify-center text-xs transition-all"
                style={{
                  background: track.muted ? '#3f3f47' : `${track.color}33`,
                  border: `1px solid ${track.muted ? '#52525b' : track.color}`,
                  color: track.muted ? '#52525b' : track.color,
                }}
              >
                {track.muted ? 'M' : '●'}
              </div>
            </button>
            <div className="w-24 flex-shrink-0 px-2">
              <input
                type="range" min={0} max={1} step={0.01} value={track.volume}
                onChange={e => setTrackVolume(trackIdx, Number(e.target.value))}
                className="w-full"
                style={{ accentColor: track.color }}
              />
            </div>
            <div className="flex flex-1 gap-1">
              {track.steps.map((on, stepIdx) => {
                const isActive = currentStep === stepIdx;
                const group = Math.floor(stepIdx / STEP_GROUP);
                return (
                  <button
                    key={stepIdx}
                    onClick={() => toggleStep(trackIdx, stepIdx)}
                    className="flex-1 h-10 rounded transition-all relative overflow-hidden"
                    style={{
                      background: on
                        ? isActive ? `${track.color}` : `${track.color}cc`
                        : isActive ? '#3f3f47' : group % 2 === 0 ? '#27272a' : '#1c1c1f',
                      border: on
                        ? `1px solid ${track.color}`
                        : `1px solid ${isActive ? '#52525b' : 'transparent'}`,
                      boxShadow: on && isActive ? `0 0 12px ${track.color}` : undefined,
                      transform: on ? 'scaleY(1)' : 'scaleY(0.95)',
                    }}
                  >
                    {on && (
                      <div
                        className="absolute inset-0 opacity-30"
                        style={{ background: 'linear-gradient(180deg, rgba(255,255,255,0.3) 0%, transparent 60%)' }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Playhead */}
      <div className="px-6 pb-2">
        <div className="flex ml-[calc(128px+40px+96px)] gap-1">
          {Array.from({ length: NUM_STEPS }, (_, i) => (
            <div
              key={i}
              className="flex-1 h-1 rounded-full transition-all duration-75"
              style={{
                background: currentStep === i ? '#8200db' : '#27272a',
                boxShadow: currentStep === i ? '0 0 8px #8200db' : undefined,
              }}
            />
          ))}
        </div>
      </div>

      <div className="text-center text-[#52525b] text-xs pb-4 mt-auto">
        {user
          ? `Logged in as ${user.user_metadata?.name || user.email} • Click 💾 Save Beat to save your work`
          : 'Click track name to preview sound • Click steps to toggle • Log in to save your beats'}
      </div>
    </div>
  );
}

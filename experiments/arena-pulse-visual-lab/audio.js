// Original synthesized cues. Every scheduled node has a bounded lifetime.
let audioContext;
let master;
function unlockAudio() {
  try {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return Promise.resolve(false);
    audioContext ??= new Context();
    if (!master) {
      master = audioContext.createGain();
      master.gain.value = 0.42;
      master.connect(audioContext.destination);
    }
    master.gain.value = 0.42;
    // Prime output in the same tap that unlocks the context on mobile Safari.
    const prime=audioContext.createBufferSource();
    prime.buffer=audioContext.createBuffer(1,1,audioContext.sampleRate);
    prime.connect(master);
    prime.start();
    return audioContext.resume().then(() => true, () => false);
  } catch {
    return Promise.resolve(false);
  }
}
function muteAudio() {
  if (master) master.gain.setTargetAtTime(0, audioContext.currentTime, 0.018);
}
function cue(kind, intensity = 0.62) {
  if (!settings.sound || audioContext?.state !== 'running' || document.hidden) return;
  const ctx = audioContext;
  const start = ctx.currentTime;
  function envelope(at, duration, volume, attack = 0.018) {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(Math.max(volume,0.0002), at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    gain.connect(master);
    return gain;
  }
  function tone(frequency, delay, duration, volume, shape = 'sine', end = frequency) {
    const at = start + delay;
    const oscillator = ctx.createOscillator();
    oscillator.type = shape;
    oscillator.frequency.setValueAtTime(frequency, at);
    oscillator.frequency.exponentialRampToValueAtTime(end, at + duration);
    oscillator.connect(envelope(at,duration,volume));
    oscillator.start(at);
    oscillator.stop(at+duration);
  }
  function noise(duration, volume, frequency, attack) {
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duration), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random()*2-1) * (0.7 + 0.3 * Math.sin(i/760));
    const sample = ctx.createBufferSource();
    sample.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = 0.58;
    sample.connect(filter);
    filter.connect(envelope(start,duration,volume,attack));
    sample.start(start);
  }
  switch (kind) {
    case 'bell':
      [515, 888, 1409, 1865, 2261].forEach((pitch,i)=>tone(pitch,0,1.1-i*0.12,0.17/(i+1)));
      break;
    case 'count':
      for (let i=0;i<3;i++) tone(110,i*0.64,0.15,0.4,'triangle',38);
      break;
    case 'cheer':
      noise(2.6, 0.8*intensity, 1050+intensity*550,0.26);
      [440,580,710].forEach((pitch,i)=>tone(pitch,0.12+i*0.21,0.55,0.035*intensity,'triangle',pitch*1.18));
      break;
    case 'boo':
      noise(2.3,0.75*intensity,360,0.26);
      [99,123,166].forEach(pitch=>tone(pitch,0.06,1.1,0.075*intensity,'triangle',pitch*0.76));
      break;
    case 'shock':
      noise(0.7,0.9*intensity,1800,0.028);
      tone(140,0,0.43,0.27,'triangle',48);
      break;
    case 'pyro':
      noise(1.06,0.94*intensity,280,0.022);
      tone(95,0,0.38,0.34,'sine',25);
      break;
    case 'sting':
    case 'celebration': {
      const notes = kind === 'sting' ? [147,220,294] : [220,277,330,440,554];
      notes.forEach((pitch,i)=>tone(pitch,i*0.105,0.55,0.14,'triangle'));
      if (kind === 'celebration') noise(1.9,0.45,1600,0.24);
      break;
    }
    default: tone(560,0,0.12,0.11,'sine',390);
  }
}

(async ()=>{
  const startMic = document.getElementById('startMic');
  const recordBtn = document.getElementById('record');
  const stopBtn = document.getElementById('stop');
  const playBtn = document.getElementById('play');
  const clearBtn = document.getElementById('clear');
  const status = document.getElementById('status');
  const lengthInput = document.getElementById('length');
  const barsInput = document.getElementById('bars');
  const bpmInput = document.getElementById('bpm');
  const bpmVal = document.getElementById('bpmVal');
  const monitorPrev = document.getElementById('monitorPrev');
  const metronomeChk = document.getElementById('metronome');
  const reverbChk = document.getElementById('reverb');
  const reverbAmount = document.getElementById('reverbAmount');
  const player = document.getElementById('player');

  let stream = null;
  let mediaRecorder = null;
  let chunks = [];
  let loopBlob = null;
  let autoStopTimer = null;

  // multi-track support
  const MAX_TRACKS = 16;
  const tracks = []; // {buffer, muted}
  let audioCtx = null;
  let masterStartTime = 0;
  let isPlaying = false;

  function setStatus(s){ status.textContent = 'Status: '+s }

  function barsToSeconds(){
    const bars = Math.max(1, Number(barsInput.value)||1);
    const bpm = Math.max(40, Number(bpmInput.value)||120);
    const beatsPerBar = 4;
    return bars * beatsPerBar * (60 / bpm);
  }

  bpmInput.addEventListener('input', ()=>{ bpmVal.textContent = bpmInput.value });

  startMic.addEventListener('click', async ()=>{
    try{
      stream = await navigator.mediaDevices.getUserMedia({audio:true});
      setStatus('mic ready');
      recordBtn.disabled = false;
      addTrack.disabled = false;
      startMic.disabled = true;
    }catch(e){
      setStatus('mic permission denied');
      console.error(e);
    }
  });

  // track UI helpers
  const tracksDiv = document.getElementById('tracks');
  const addTrack = document.getElementById('addTrack');
  const trackList = document.getElementById('trackList');
  const lanes = document.getElementById('lanes');
  const playheadEl = document.getElementById('playhead');
  let timelineWidth = 2000; // px representing full loop
  function renderTracks(){
    tracksDiv.innerHTML = '';
    trackList.innerHTML = '';
    lanes.innerHTML = '';
    tracks.forEach((t,i)=>{
      const el = document.createElement('div');
      el.className = 'track';
      el.innerHTML = `Track ${i+1} <div><button data-action="rec" data-i="${i}">Record</button> <button data-action="mute" data-i="${i}">${t.muted? 'Unmute':'Mute'}</button> <button data-action="del" data-i="${i}">Delete</button></div>`;
      tracksDiv.appendChild(el);
      // add track list entry
      const li = document.createElement('div'); li.className='trackItem'; li.textContent = 'Track '+(i+1);
      trackList.appendChild(li);
      // add timeline lane
      const lane = document.createElement('div'); lane.className='lane';
      const wave = document.createElement('div'); wave.className='wave';
      lane.appendChild(wave);
      lanes.appendChild(lane);
    });
  }
  addTrack.addEventListener('click', ()=>{
    if(tracks.length>=MAX_TRACKS) return setStatus('max tracks reached');
    tracks.push({buffer:null,muted:false});
    renderTracks();
  });

  tracksDiv.addEventListener('click', async (ev)=>{
    const btn = ev.target.closest('button');
    if(!btn) return;
    const action = btn.dataset.action;
    const idx = Number(btn.dataset.i);
    if(action==='del'){
      tracks.splice(idx,1);
      renderTracks();
    }else if(action==='mute'){
      tracks[idx].muted = !tracks[idx].muted;
      renderTracks();
    }else if(action==='rec'){
      // record overdub for this track
      if(!stream) return setStatus('no mic');
      const length = barsToSeconds();
      mediaRecorder = new MediaRecorder(stream);
      chunks = [];
      mediaRecorder.ondataavailable = e=>{ if(e.data && e.data.size>0) chunks.push(e.data) };
      mediaRecorder.onstop = async ()=>{
        // stop monitored playback
        tracks.forEach(t=>{ if(t._monitorSrc){ try{ t._monitorSrc.stop(); }catch{} t._monitorSrc=null } });
        stopMetronome();
        const blob = new Blob(chunks,{type:chunks[0]?.type||'audio/webm'});
        const array = await blob.arrayBuffer();
        if(!audioCtx) audioCtx = new (window.AudioContext||window.webkitAudioContext)();
        const buf = await audioCtx.decodeAudioData(array.slice(0));
        // ensure buffer length matches loop length
        const loopLen = Math.round(length * audioCtx.sampleRate);
        const out = audioCtx.createBuffer(buf.numberOfChannels, loopLen, audioCtx.sampleRate);
        for(let ch=0; ch<buf.numberOfChannels; ch++){
          const src = buf.getChannelData(ch);
          const dst = out.getChannelData(ch);
          dst.set(src.subarray(0, Math.min(src.length, loopLen)));
        }
        tracks[idx].buffer = out;
        setStatus(`track ${idx+1} recorded`);
      };
      mediaRecorder.start();
      // start monitored playback of existing tracks if requested
      if(monitorPrev.checked){
        if(!audioCtx) audioCtx = new (window.AudioContext||window.webkitAudioContext)();
        try{ await audioCtx.resume(); }catch(e){}
        const startAt = audioCtx.currentTime + 0.05;
        tracks.forEach(t=>{
          if(!t || !t.buffer || t.muted) return;
          const src = audioCtx.createBufferSource();
          src.buffer = t.buffer;
          src.loop = true;
          const g = audioCtx.createGain(); g.gain.value = 1;
          src.connect(g);
          if(reverbChk.checked){
            const conv = audioCtx.createConvolver(); conv.buffer = createReverbIR(audioCtx, reverbAmount.value);
            g.connect(conv); conv.connect(audioCtx.destination);
          }else{
            g.connect(audioCtx.destination);
          }
          src.start(startAt);
          t._monitorSrc = src;
        });
        // start metronome if enabled
        if(metronomeChk.checked) startMetronome();
      }
      setStatus(`recording track ${idx+1}`);
      setTimeout(()=>{ if(mediaRecorder && mediaRecorder.state==='recording') mediaRecorder.stop(); }, length*1000);
    }
  });

  recordBtn.addEventListener('click', ()=>{
    if(!stream) { setStatus('no mic'); return; }
    const length = barsToSeconds();
    try{
      mediaRecorder = new MediaRecorder(stream);
    }catch(e){
      setStatus('MediaRecorder not supported');
      console.error(e);
      return;
    }
    chunks = [];
    mediaRecorder.ondataavailable = e=>{ if(e.data && e.data.size>0) chunks.push(e.data) };
    mediaRecorder.onstop = ()=>{
      loopBlob = new Blob(chunks,{type:chunks[0]?.type||'audio/webm'});
      (async ()=>{
        const array = await loopBlob.arrayBuffer();
        if(!audioCtx) audioCtx = new (window.AudioContext||window.webkitAudioContext)();
        const buf = await audioCtx.decodeAudioData(array.slice(0));
        // pad/trim base to loop length
        const loopLen = Math.round(length * audioCtx.sampleRate);
        const out = audioCtx.createBuffer(buf.numberOfChannels, loopLen, audioCtx.sampleRate);
        for(let ch=0; ch<buf.numberOfChannels; ch++){
          const src = buf.getChannelData(ch);
          const dst = out.getChannelData(ch);
          dst.set(src.subarray(0, Math.min(src.length, loopLen)));
        }
        tracks[0] = {buffer:out, muted:false};
        renderTracks();
        playBtn.disabled = false;
        clearBtn.disabled = false;
        addTrack.disabled = false;
        setStatus('base recorded');
      })();
    };
    mediaRecorder.start();
    setStatus('recording');
    recordBtn.disabled = true;
    stopBtn.disabled = false;
    // auto-stop after length seconds
    autoStopTimer = setTimeout(()=>{
      if(mediaRecorder && mediaRecorder.state==='recording') mediaRecorder.stop();
      stopBtn.disabled = true;
      recordBtn.disabled = false;
    }, length*1000);
  });

  stopBtn.addEventListener('click', ()=>{
    if(mediaRecorder && mediaRecorder.state==='recording') mediaRecorder.stop();
    if(autoStopTimer) { clearTimeout(autoStopTimer); autoStopTimer = null; }
    stopBtn.disabled = true;
    recordBtn.disabled = false;
    setStatus('stopped');
  });

  playBtn.addEventListener('click', async ()=>{
    if(tracks.length===0 || !tracks[0] || !tracks[0].buffer) return setStatus('no base loop');
    if(!audioCtx) audioCtx = new (window.AudioContext||window.webkitAudioContext)();
    if(isPlaying) return setStatus('already playing');
    // ensure audio context running
    try{ await audioCtx.resume(); }catch(e){}
    // prepare reverb convolver if needed
    let convolver = null;
    if(reverbChk.checked){
      convolver = audioCtx.createConvolver();
      const ir = createReverbIR(audioCtx, reverbAmount.value);
      convolver.buffer = ir;
    }
    // start all tracks in sync through gain nodes
    masterStartTime = audioCtx.currentTime + 0.1;
    const loopDur = tracks[0].buffer.length / audioCtx.sampleRate;
    tracks.forEach(t=>{
      if(!t || !t.buffer || t.muted) return;
      const src = audioCtx.createBufferSource();
      src.buffer = t.buffer;
      src.loop = true;
      const g = audioCtx.createGain();
      g.gain.value = 1;
      src.connect(g);
      if(convolver){ g.connect(convolver); convolver.connect(audioCtx.destination); }
      else g.connect(audioCtx.destination);
      src.start(masterStartTime);
      t._src = src;
      t._gain = g;
    });
    // move playhead visually
    isPlaying = true;
    const loopSec = tracks[0].buffer.length / audioCtx.sampleRate;
    const pxPerSec = timelineWidth / loopSec;
    const start = audioCtx.currentTime;
    function update(){
      if(!isPlaying) return;
      const t = audioCtx.currentTime - start;
      const x = (t % loopSec) * pxPerSec;
      playheadEl.style.left = x + 'px';
      requestAnimationFrame(update);
    }
    requestAnimationFrame(update);
    setStatus('playing all');
  });

  clearBtn.addEventListener('click', ()=>{
    // stop any playing sources
    tracks.forEach(t=>{ if(t._src){ try{ t._src.stop(); }catch{} t._src=null } });
    tracks.length = 0;
    loopBlob = null;
    player.pause();
    player.removeAttribute('src');
    playBtn.disabled = true;
    clearBtn.disabled = true;
    addTrack.disabled = true;
    renderTracks();
    isPlaying = false;
    setStatus('cleared all');
  });

  // metronome implementation
  let metroInterval = null;
  function startMetronome(startAt, loopSec){
    stopMetronome();
    if(!metronomeChk.checked) return;
    const bpm = Number(bpmInput.value)||120;
    const beatSec = 60 / bpm;
    // schedule using AudioContext
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    gain.gain.value = 0;
    osc.type = 'sine';
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    // simple interval using setInterval aligned to context time
    metroInterval = setInterval(()=>{
      const t = audioCtx.currentTime + 0.05;
      gain.gain.setValueAtTime(0.8, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t+0.08);
    }, beatSec*1000);
  }
  function stopMetronome(){ if(metroInterval){ clearInterval(metroInterval); metroInterval=null } }

  // simple reverb IR generator
  function createReverbIR(ctx, decay){
    const rate = ctx.sampleRate;
    const length = rate * 2.0;
    const ir = ctx.createBuffer(2, length, rate);
    for(let ch=0; ch<2; ch++){
      const data = ir.getChannelData(ch);
      for(let i=0;i<length;i++) data[i] = (Math.random()*2-1) * Math.pow(1 - i/length, decay*5+0.1);
    }
    return ir;
  }

})();

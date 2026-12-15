// Original 14-bar instrumental cue, in stereo at 48 kHz. Times are shared
// with motion.js so clicks, progress ticks and the resolution stay in sync.
module.exports = function mix(beat, beats) {
  const rate = 48000, tau = 2*Math.PI;
  const length = Math.round(rate*beats*beat);
  const out = new Float32Array(2*length);
  let seed = 181;
  function noise() {
    seed = (1664525*seed + 1013904223) >>> 0;
    return seed/2147483648 - 1;
  }
  function play(at, seconds, volume, pan, synth) {
    const start = Math.round(at*beat*rate);
    const left = volume*Math.sqrt((1-pan)/2), right = volume*Math.sqrt((1+pan)/2);
    const count = Math.min(length-start, Math.floor(seconds*rate));
    for (let n = 0; n < count; n++) {
      const s = synth(n/rate, n/count)*Math.min(1, (count-n)/550);
      out[2*(start+n)] += s*left;
      out[2*(start+n)+1] += s*right;
    }
  }
  function key(at, note, vol, decay, pan = 0, brightness = .24) {
    const w = tau*440*Math.pow(2, (note-69)/12);
    play(at, decay*5, vol, pan, t => {
      const a = Math.exp(-t/decay)*(1-Math.exp(-t*205));
      return a*(Math.sin(w*t) + .12*Math.sin(w*t*1.003)
        + brightness*Math.exp(-8*t)*Math.sin(2*w*t)
        + .08*Math.exp(-16*t)*Math.sin(3.01*w*t));
    });
  }
  function tick(at, vol, pan, speed) {
    let last = 0;
    play(at, .13, vol, pan, t => {
      const x = noise(), h = x-last;
      last = x;
      return h*Math.exp(-t*speed)*(1-Math.exp(-t*1250));
    });
  }
  // Felt keys, muted bass, brushed offbeats. Leave space for the UI sounds.
  const voicings = [[38,57,61,64,66],[33,56,59,61,64],[35,54,57,61,62],[31,54,57,59,62]];
  const chordOrder = [0,3,0,1,2,3,0,1,2,3,1,3,1,0];
  for (const [bar, chord] of chordOrder.entries()) {
    const b = bar*4, [bass,...notes] = voicings[chord];
    const last = bar === chordOrder.length - 1;
    key(b, bass, .142, last ? .64 : .44);
    if (!last) key(b+2.5, bass+12, .072, .22);
    notes.forEach((note,i) => {
      key(b+i*.032, note, .049, .65, (i-1.5)*.25);
      if (!last) key(b+2+i*.027, note, .032, .36, (1.5-i)*.25);
    });
    for (const [offset, i] of (last ? [[0,3]] : [[.5,1],[1.5,3],[2.75,2],[3.5,0]])) {
      key(b+offset,notes[i]+12,.043,.19,.22,.12);
      key(b+offset+.42,notes[i]+12,.009,.19,-.52);
    }
    if (last) break;
    for (const hit of [0,2.5]) {
      play(b+hit,.31,.145,0,t => Math.sin(tau*(51*t+1.7*(1-Math.exp(-48*t))))*Math.exp(-16*t));
    }
    for (const hit of [1,3]) {
      tick(b+hit,.035,.04,35);
      key(b+hit,68,.026,.035,-.2,.44);
    }
    for (const hit of [.5,1.5,2.5,3.5]) tick(b+hit,.018,.31,69);
  }
  for (const b of [1.6,4.78,8.86,12.87,16.04,23.76,33.47,38.45,49.82]) {
    let low = 0;
    play(b-.5,.52,.058,0,(t,f) => {
      low = .94*low+.06*noise();
      return low*Math.sin(Math.PI*f)**3;
    });
  }
  for (const b of [20,30,38]) {
    tick(b,.24,.13,230);
    tick(b+.135,.136,.13,320);
    key(b,76,.098,.023,.14,.65);
    key(b+.135,81,.053,.022,.14,.42);
  }
  for (const [b, note] of [[1.86,78],[5.62,83],[12.92,81],[13.27,85],[20.35,78],[30.34,76],
    [40.72,76],[43.58,78],[43.87,81],[44.17,86],[50.92,76],[51.22,81]]) {
    key(b,note,.079,.29,.12,.18);
    key(b+.38,note,.017,.24,-.46);
  }
  for (let n = 0; n < length; n++) {
    const gain = Math.min(1, n/400, (length-n)/(rate*.52));
    out[n*2] *= gain;
    out[n*2+1] *= gain;
  }
  return Buffer.from(out.buffer);
};

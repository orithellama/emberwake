import {combatSound} from './combat-audio.js'

// One audio graph per document. The menu and the game load independently.
let ctx, master, effects, music, tone, noise, song, loading
let silent = false, paused = false, realm = 0, inside = false
let lastCrackle = 0, retryAt = 0
let onPlaybackChange
const active = new Set()
const last = new Map()
const sides = []

function updateMusic() {
  const t = ctx.currentTime
  const gain = inside ? .37 : [.58, .50, .58, .45][realm] ?? .54
  const cutoff = inside ? 1700 : [12400, 5400, 15200, 3200][realm] ?? 12000
  music.gain.setTargetAtTime(gain, t, .25)
  tone.frequency.setTargetAtTime(cutoff, t, .35)
}

async function loadMusic() {
  if (ctx.state !== 'running' || song || loading || silent || paused || performance.now() < retryAt) return
  loading = true
  try {
    const response = await fetch(new URL('./emberwake.wav', import.meta.url))
    if (!response.ok) throw Error('Soundtrack unavailable')
    const buffer = await ctx.decodeAudioData(await response.arrayBuffer())
    // The full recording is an exact number of bars. Brief tapers prevent
    // clicks at the join without shortening the beat or scheduling timers.
    const fade = Math.min(Math.floor(buffer.length / 2), Math.round(buffer.sampleRate * .036))
    for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
      const data = buffer.getChannelData(ch)
      for (let i = 0; i < fade; i++) {
        const ramp = .5 - .5 * Math.cos(Math.PI * i / fade)
        data[i] *= ramp
        data[data.length - 1 - i] *= ramp
      }
    }
    song = ctx.createBufferSource()
    song.buffer = buffer
    song.loop = true
    song.connect(tone)
    song.start()
  } catch {
    song = null
    retryAt = performance.now() + 30000
  } finally {
    loading = false
  }
}

export const waitingForSound = () => !silent && !paused && ctx?.state !== 'running'

// Some browsers leave resume() pending until a gesture in this document.
// Retry synchronously on release too, since touch starts may not activate audio.
export function installPlayback(changed) {
  onPlaybackChange = changed
  const activate = event => {
    if (silent || paused || event.repeat || event.target.closest?.('#titleSound,#sound')) return
    if (waitingForSound() || !song && !loading && performance.now() >= retryAt) unlock()
  }
  for (const type of ['pointerdown','pointerup','touchend','keydown','click']) {
    window.addEventListener(type,activate,{capture:true,passive:true})
  }
}

function resume(force = false) {
  // A fast pause/unpause can queue the resume before suspend has resolved.
  if (force || ctx.state !== 'running') ctx.resume().catch(() => {})
  loadMusic()
}

export function unlock() {
  if (silent || paused) return
  if (!ctx) {
    const Audio = window.AudioContext || window.webkitAudioContext
    if (!Audio) return
    try { ctx = new Audio() } catch { return }
    master = ctx.createGain()
    master.gain.value = 1
    master.connect(ctx.destination)
    // Leave headroom when an impact, loot, footsteps and a new shot overlap.
    // The soundtrack stays on its own bus.
    effects = master
    if (ctx.createDynamicsCompressor) {
      effects=ctx.createDynamicsCompressor()
      effects.threshold.value=-10
      effects.knee.value=6
      effects.ratio.value=12
      effects.attack.value=.002
      effects.release.value=.12
      effects.connect(master)
    }
    for (const pan of [-.14,.14]) {
      if (!ctx.createStereoPanner) { sides.push(effects); continue }
      const channel = ctx.createStereoPanner()
      channel.pan.value = pan
      channel.connect(effects)
      sides.push(channel)
    }
    music = ctx.createGain()
    music.connect(master)
    tone = ctx.createBiquadFilter()
    tone.type = 'lowpass'
    tone.Q.value = .45
    tone.connect(music)
    updateMusic()
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const samples = noise.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
    ctx.onstatechange = () => {
      if (ctx.state === 'running') loadMusic()
      onPlaybackChange?.()
    }
  }
  resume()
}

// Each action shapes a transient in real time. Filtered noise gives impacts
// and movement texture, while very short pitch sweeps mark interface events.
function transient(type, start, end, duration, level, delay = 0, attack = .003, bus = effects, q = .7) {
  if (active.size >= 72) return
  const t = ctx.currentTime + delay
  const env = ctx.createGain()
  env.gain.setValueAtTime(0, t)
  env.gain.linearRampToValueAtTime(level, t + attack)
  env.gain.exponentialRampToValueAtTime(.0001, t + duration)
  env.connect(bus)
  let source, pitch
  if (type === 'noise') {
    source = ctx.createBufferSource()
    source.buffer = noise
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.Q.value = q
    pitch = filter.frequency
    source.connect(filter)
    filter.connect(env)
    source.start(t, Math.random() * (1 - duration))
  } else {
    source = ctx.createOscillator()
    source.type = type
    pitch = source.frequency
    source.connect(env)
    source.start(t)
  }
  pitch.setValueAtTime(start, t)
  pitch.exponentialRampToValueAtTime(end, t + duration)
  active.add(source)
  source.onended = () => {
    active.delete(source)
    source.disconnect()
    env.disconnect()
  }
  source.stop(t + duration)
}

// A step starts with the low heel impulse, followed by surface displacement.
export function step(surface, foot = 0, speed = 1, water = '', {mounted,wet,quiet} = {}) {
  if (ctx?.state !== 'running' || silent || paused) return
  const pace = Math.min(1.7, Math.max(.45, speed))
  const volume = (quiet ? .34 : 1) * (.75 + pace * .25) * (.92 + Math.random()*.16)
  const pitch = (.94 + Math.random()*.12) * (foot & 1 ? 1.03 : .97)
  const time = Math.min(1.25, 1 / Math.sqrt(pace))
  const sound = (type, from, to, length, gain, delay = 0, attack = .003, q) =>
    transient(type, from*pitch, to*pitch, length*time, gain*volume, delay*time, attack*time, sides[foot&1], q)
  const grit = (from, to, ...params) => sound('noise', from, to, ...params)
  const body = (from, to, ...params) => sound('sine', from, to, ...params)
  // Several tiny displaced grains break up the contact so repeated strides
  // never land on quite the same crunch.
  const grains = (count, base, span, length, gain) => {
    for (let i=0; i<count; i++) {
      const hz = base + Math.random()*span
      grit(hz, hz*.54, length*(.75+Math.random()*.5), gain*(.6+Math.random()*.4),
        .007 + (i+Math.random())*.023, .001, 1.1 + Math.random())
    }
  }
  if (mounted && !water) {
    // Pair the front and rear hooves. Hard roads ring, soft terrain absorbs
    // the impact and kicks up grit instead.
    const hard = ['stone','wood','crystal','moonstone'].includes(surface)
    for (const delay of [0, .074 + Math.random()*.013]) {
      body(hard ? 355 : 154, hard ? 136 : 64, .097, .108, delay)
      grit(hard ? 2200 : 745, hard ? 670 : 245, .075, .205, delay)
    }
    if (!hard) grains(3, surface==='snow' ? 2300 : 950, 1280, .063, .105)
    return
  }
  if (wet && !water) {
    // Carry a fading little splash onto the bank after leaving the water.
    grit(2130, 470, .098, .035*wet, .019, .008)
    body(414, 970, .058, .006*wet, .072)
  }
  switch (water || surface) {
    case 'grass':
      body(145, 63, .115, .096)
      grit(610, 245, .167, .255, 0, .009)
      grit(3650, 1120, .187, .147, .009, .021)
      grit(1770, 3950, .106, .10, .061, .016)
      break
    case 'sand':
      body(126, 62, .095, .08)
      grit(480, 1050, .158, .217, 0, .012)
      grit(2720, 830, .241, .198, .029, .028)
      grains(4, 1780, 2300, .043, .115)
      break
    case 'gravel':
      body(156, 79, .109, .096)
      grit(1170, 315, .158, .265, 0, .004)
      grains(5, 720, 2050, .066, .247)
      body(490, 395, .037, .046, .078+Math.random()*.023)
      break
    case 'moss':
      body(115, 58, .168, .102, 0, .013)
      grit(414, 120, .25, .237, 0, .019)
      grit(929, 258, .169, .157, .044, .017)
      break
    case 'ash':
      body(117, 52, .127, .082, 0, .009)
      grit(630, 161, .19, .23, 0, .006)
      grit(1390, 3050, .31, .128, .008, .053)
      grains(2, 1460, 790, .037, .09)
      break
    case 'snow':
      body(150, 65, .133, .096)
      grit(780, 1610, .187, .232, .002, .018)
      grit(2920, 1810, .195, .17, .013, .031)
      grit(880, 1650, .172, .255, .035, .031, 5)
      grains(3, 2240, 1900, .054, .112)
      break
    case 'crystal': {
      const glint = 1320 + Math.random()*390
      body(211, 81, .113, .098)
      grit(3610, 1140, .079, .217, 0, .002)
      body(glint, glint*.98, .242, .049, .007)
      body(glint*1.83, glint*1.79, .136, .028, .031)
      grit(1800, 3780, .152, .096, .039, .01, 2)
      break
    }
    case 'stone':
      body(192, 87, .1, .128)
      grit(3150, 530, .082, .29, 0, .001)
      body(655, 622, .097, .04, .005)
      grit(1760, 880, .055, .15, .043)
      break
    case 'puddle':
      // A thin sheet breaks sharply. The heel still hits solid ground.
      body(surface==='stone'?201:151, 76, .084, .109)
      grit(1150, 4090, .072, .28, 0, .005)
      grit(3240, 650, .112, .165, .021, .009)
      body(850, 1390, .036, .029, .065)
      break
    case 'stream':
      // Small, fast splashes with a pair of scattered high droplets.
      body(181, 85, .094, .075)
      grit(815, 2800, .104, .253, 0, .012)
      grit(3510, 1180, .15, .142, .013, .019)
      grains(2, 1900, 2400, .043, .119)
      break
    case 'river':
      body(119, 49, .196, .116)
      grit(295, 1850, .17, .32, 0, .016)
      grit(1710, 360, .315, .261, .037, .052)
      grit(550, 1590, .168, .124, .113, .02, 1.7)
      break
    case 'sea':
      // Deeper impact followed by a long wash of foam.
      body(103, 44, .218, .113)
      grit(316, 860, .274, .325, 0, .019)
      grit(2380, 603, .423, .232, .03, .064)
      grit(4640, 1560, .253, .127, .115, .046)
      break
    case 'lake':
    case 'water':
      body(134, 54, .16, .11)
      grit(385, 2180, .21, .29, 0, .029)
      grit(2850, 530, .26, .21, .03, .04)
      for (let i=0; i<3; i++) {
        const bubble = 355 + Math.random()*690
        body(bubble, bubble*1.82, .057, .055, .06+i*.05+Math.random()*.024)
      }
      break
    case 'moonstone':
      grit(2350, 330, .093, .25, 0, .001)
      body(167, 75, .125, .11)
      body(815, 806, .48, .06, .005)
      body(1775, 1760, .27, .028, .009)
      break
    case 'wood':
      body(163, 106, .19, .145)
      body(322, 267, .131, .074)
      grit(1180, 370, .09, .27, 0, .002)
      grit(420, 360, .15, .158, .047, .003, 2)
      break
    case 'dirt':
    default:
      body(146, 66, .122, .11)
      grit(790, 320, .18, .24, 0, .009)
      grit(1860, 830, .125, .145, .034, .012)
      grains(2, 930, 830, .044, .089)
  }
}

// A close ground strike has a sharp attack. Distant lightning uses only the
// rolling tail, timed by the visible flash in ambience().
function thunderTail(side,level){
  const pitch=.88+Math.random()*.22
  transient('noise',206*pitch,54,.86,.28*level,0,.049,side,.56)
  transient('sine',83*pitch,39,.75,.078*level,.018,.075,side)
  transient('noise',141*pitch,65,.97,.20*level,.29,.19,effects,.46)
  transient('noise',97*pitch,44,.92,.124*level,.66,.21,side,.42)
}

function stormImpact(name,v){
  switch(name){
    case 'stormWarning':
      // Audible over low wind, with a rising second pulse before the hit.
      transient('sine',480,860,.19,.077,0,.022)
      transient('sine',610,1270,.25,.068,.16,.04)
      transient('noise',350,2550,.44,.084,0,.25)
      break
    case 'thunder':
      transient('noise',3920*v,330,.19,.32)
      transient('noise',1770*v,124,.43,.34,.033)
      transient('triangle',158*v,45,.34,.15,.015)
      thunderTail(effects,1)
      break
    case 'solarFlare':
      transient('triangle',1630*v,124,.44,.084)
      transient('noise',680,5690,.5,.20,0,.047)
      transient('sine',158,58,.57,.126,.04)
      transient('noise',2620,330,.77,.13,.085,.09)
      break
    case 'iceStorm':
      transient('noise',4750,1010,.31,.22)
      transient('sine',370*v,98,.22,.09)
      for(let i=0;i<4;i++){
        const hz=(1510+Math.random()*1760)*v
        transient('sine',hz,hz*.89,.23,.044,.016+i*.061,.002,sides[i&1])
      }
      break
    case 'dustStorm':
      transient('noise',740*v,113,.58,.27,0,.012)
      transient('sine',136,49,.2,.105)
      for(let i=0;i<5;i++)
        transient('noise',2380+Math.random()*1580,690,.094,.102,.04+i*.044,.006,sides[i&1],2)
      break
    case 'cinderStorm':
      transient('noise',315*v,75,.64,.29)
      transient('triangle',113*v,43,.43,.12)
      transient('noise',920,3060,.58,.19,.02,.095)
      for(let i=0;i<3;i++)
        transient('noise',3010*v,295,.077,.156,.057+i*.1+Math.random()*.052)
      break
    case 'gale':
      transient('noise',217,1940*v,.55,.225,0,.093,sides[0])
      transient('noise',1060*v,139,.8,.275,.093,.13,sides[1])
      transient('noise',510,320,.67,.117,.08,.20,effects,8)
      break
  }
}

export function play(name) {
  if (ctx?.state !== 'running' || silent || paused) return
  const t = ctx.currentTime
  // A combat cue is a transient snapshot. Store only its small category
  // key so repeated attacks do not leave cast data in the debounce map.
  const cue=name?.combat
  const key=cue?(name.hit?'impact-':'release-')+cue:name
  if (t - (last.get(key) ?? -1) < (name === 'step' ? .16 : .045)) return
  last.set(key, t)
  if(cue){
    const bus=name.side?sides[name.side>0?1:0]:effects
    combatSound(name,(type,start,end,length,gain,delay,attack,q)=>
      transient(type,start,end,length,gain,delay,attack,bus,q))
    return
  }
  const v = .91 + .18 * Math.random()
  const fx = transient
  switch (name) {
    case 'stormWarning':
    case 'thunder':
    case 'solarFlare':
    case 'iceStorm':
    case 'dustStorm':
    case 'cinderStorm':
    case 'gale':
      if(outdoors&&!inside)stormImpact(name,v)
      break
    case 'step':
      step(inside ? 'stone' : 'dirt')
      break
    case 'sonar':
      fx('sine',872,841,.52,.12)
      fx('sine',872,833,.46,.057,.205)
      fx('sine',843,816,.42,.029,.42)
      break
    case 'hatch':
      fx('noise',3400,530,.49,.192,0,.035)
      fx('triangle',244,86,.199,.138,.135)
      fx('noise',2470,231,.179,.32,.14)
      fx('sine',116,46,.35,.159,.147)
      break
    case 'reef':
      fx('sine',460,1520,.196,.072)
      fx('sine',910,2230,.121,.048,.09)
      fx('noise',3370,684,.23,.081,.084)
      fx('sine',1190,1170,.37,.044,.115)
      break
    case 'gun':
      fx('noise', 5100, 480, .1, .31)
      fx('triangle', 1080*v, 96, .16, .175)
      fx('sine', 190, 46, .22, .18)
      fx('sine', 710*v, 145, .105, .072, .057)
      break
    case 'staff':
      fx('sine', 285*v, 1440*v, .32, .109, 0, .042)
      fx('noise', 690, 5140, .39, .245, 0, .062)
      fx('triangle', 1350*v, 195, .41, .105, .084, .012)
      fx('sine', 2350*v, 2160*v, .44, .039, .124, .006)
      break
    case 'ui':
      fx('sine', 640, 1040, .058, .069)
      break
    case 'swipe':
      fx('noise', 400*v, 4100, .18, .38, 0, .048)
      fx('noise', 2900, 550, .12, .15, .057)
      break
    case 'bow':
      fx('triangle', 460*v, 90, .14, .14)
      fx('noise', 5400, 900, .24, .24, .019, .025)
      break
    case 'door':
      fx('noise',1200,410,.18,.24)
      fx('triangle',123,79,.14,.12)
      fx('sine',1280,1260,.37,.075,.09)
      break
    case 'timber':
      for(let i=0;i<5;i++)fx('noise',1400*v+i*350,200,.22,.11,.08*i)
      fx('triangle',147,49,.35,.19,.28)
      fx('noise',110,45,.28,.41,.42)
      break
    case 'defeat':
      fx('noise',1600,164,.28,.2)
      fx('triangle',312*v,44,.31,.12)
      break
    case 'chop':
      fx('noise', 2800*v, 410, .13, .45)
      fx('triangle', 215*v, 67, .15, .18)
      fx('noise', 900, 140, .22, .21, .061)
      break
    case 'mine':
      fx('noise', 5600, 430, .145, .38)
      fx('sine', 1800*v, 1450*v, .31, .092)
      fx('sine', 2460*v, 940*v, .14, .045, .032)
      break
    case 'hurt':
      fx('triangle', 249, 47, .28, .23)
      fx('noise', 1140, 150, .28, .42)
      break
    case 'loot':
      fx('sine', 930*v, 1900*v, .12, .097)
      fx('noise', 6700, 3100, .1, .097)
      break
    case 'heal':
      fx('sine', 312, 1200, .36, .12, 0, .07)
      fx('noise', 1450, 4800, .42, .11, 0, .09)
      break
    case 'level':
      fx('triangle', 300, 1800, .38, .13, 0, .11)
      fx('sine', 1750, 2360, .47, .086, .14, .045)
      fx('noise', 850, 5800, .53, .125, 0, .13)
      break
    case 'warp':
      fx('sine', 76, 630, .7, .145, 0, .31)
      fx('noise', 240, 4600, .86, .32, 0, .38)
      fx('sine', 175, 42, .54, .205, .38)
      break
  }
}

export function mix(muted, stopped, world, interior, nearFire) {
  const wasOff = silent || paused
  const changed = world !== realm || !!interior !== inside
  silent = !!muted
  paused = !!stopped
  realm = world
  inside = !!interior
  if (!ctx) return unlock()
  if (changed) updateMusic()
  if (silent || paused) {
    if (!wasOff) {
      master.gain.cancelScheduledValues(ctx.currentTime)
      master.gain.setValueAtTime(0, ctx.currentTime)
      for (const source of active) source.stop()
      last.clear()
      ctx.suspend().catch(() => {})
    }
    return
  }
  if (wasOff) {
    master.gain.setTargetAtTime(1, ctx.currentTime, .008)
    resume(true)
  }
  if (nearFire && ctx.state === 'running' && ctx.currentTime > lastCrackle) {
    lastCrackle = ctx.currentTime + Math.random() * .28 / nearFire
    transient('noise', 420, 180, .55, .058 * nearFire, 0, .094)
    if (Math.random() < .72 * nearFire) {
      transient('noise', 1400 + Math.random()*2900, 640, .03 + .055*Math.random(), .11 * nearFire, Math.random()*.17)
    }
  }
}

// Cutoff, level, and a layer of high-frequency texture. Reuse the two
// weather loops underground and below the waves, including on mobile.
const beds={
  wind:[550,.115,.004],snow:[310,.105,.007],rain:[700,.1,.036],ash:[140,.19,.012],
  clear:[380,.032,.001],mist:[225,.09,.003],cave:[103,.11,0],off:[240,0,0],
  roots:[185,.14,.001],kiln:[110,.21,.005],shards:[355,.11,.004],void:[82,.16,0],
  sand:[265,.135,.007],reef:[221,.11,.002],
  dive:[213,.205,0],trench:[105,.232,0],sub:[130,.184,0]
}
let weatherNodes, acoustic, nextEcho=0, nextWarning=0
let outdoors=true, lastLightning, nextAccent=0
// Sparse, off-centre sounds rather than a looping sample of identifiable
// events. Deeper shafts have longer reflections and less high end.
function echo(kind,depth,style){
  if(ctx.currentTime<nextEcho)return
  nextEcho=ctx.currentTime+2+Math.random()*3
  const side=Math.random()<.5?0:1, pitch=(.84+.32*Math.random())*(1-depth*.055)
  function call(type,hz,end,length,gain,attack=.006){
    transient(type,hz*pitch,end*pitch,length,gain,0,attack,sides[side])
    transient(type,hz*pitch,end*pitch,length,gain*.38,.145+.046*depth,attack,sides[1-side])
  }
  switch(kind){
    case 'roots':
      if(style?.tree==='bell'){
        call('sine',1468,1456,.68,.027)
        transient('sine',3351*pitch,3349*pitch,.35,.014)
        break
      }
      call('sine',620,1350,.105,.043)
      transient('noise',1900,510,.126,.05)
      break
    case 'kiln':
      call('noise',570,100,.71,.19,.075)
      transient('noise',2990,820,.091,.068,.21)
      transient('sine',131,42,.58,.041,.035,.047)
      if(style?.roof==='engine'){
        transient('triangle',331,144,.32,.038,.53)
        transient('triangle',331,144,.32,.038,.73)
      }
      break
    case 'shards':
      call('sine',2080,1750,.65,.02)
      transient('noise',3700,620,.153,.092)
      break
    case 'sand':
      call('noise',1570,420,.84,.08,.19)
      break
    case 'void':
      call('sine',177,119,.94,.023,.33)
      transient('sine',182*pitch,116*pitch,.95,.022,.04,.28)
      break
    case 'sub':
      call('sine',235,183,.66,.026,.066)
      transient('noise',780,145,.38,.086,.053)
      break
    case 'trench':
      call('sine',285,97,.89,.036,.16)
      break
    case 'dive':
    case 'reef':
      for(let i=0;i<4;i++){
        const f=270+Math.random()*308
        transient('sine',f,f*1.73,.09,.029,i*.079+Math.random()*.046)
      }
      break
  }
}

// Distant wildlife and machinery. These share the existing noise buffer,
// stereo buses and voice limit. No timer or extra looping tracks.
let nextWild=0
function wildSound(zone,state,weather){
  if(ctx.currentTime<nextWild)return
  nextWild=ctx.currentTime+5+Math.random()*6
  const dark=state.minutes%1440<360||state.minutes%1440>=1080
  const side=sides[Math.random()<.5?1:0]
  const pitch=.86+.28*Math.random(),amount=weather==='rain'?.64:1
  const call=(type,a,b,t,v,delay=0,attack=.012,q=1)=>
    transient(type,a*pitch,b*pitch,t,v*amount,delay,attack,side,q)
  if(state.frontier===15){
    // A train whines and rattles past on the city's elevated tracks.
    call('noise',174,1020,.92,.093,0,.34)
    for(let i=0;i<5;i++)call('noise',370,170,.22,.055,.15*i+.21)
    call('sine',330,173,.94,.014,.1,.35)
  }else if([2,11,13].includes(state.frontier)){
    call('noise',177,61,.92,.17)
    call('noise',245,70,.61,.083,.42)
  }else if([7,10].includes(state.frontier)){
    call('noise',2140,174,.93,.062,0,.27,3)
    call('noise',1380,211,.54,.034,.62,.16)
  }else if(zone==='coast'||state.frontier===0||state.frontier===14){
    // Falling gull cry, softened by distance.
    call('triangle',1260,579,.52,.023,.04,.045)
    call('noise',1822,831,.36,.025,0,.08,5)
  }else if(zone==='elfwood'||state.frontier===9||state.frontier===12){
    call('sine',327,239,.63,.039,0,.08)
    call('sine',315,251,.51,.021,.73,.07)
  }else if(zone==='tundra'||zone==='highlands'){
    // Wind through the rock and occasional ice fracture.
    call('noise',590,172,.92,.041,0,.28,7)
    if(zone==='tundra')call('noise',1190,122,.24,.055,.62)
  }else if(zone==='sulfur'||zone==='obsidian'){
    call('noise',231,75,.94,.11,0,.14)
    for(let i=0;i<4;i++)call('noise',2400,870,.08,.045,.53+Math.random()*.4)
  }else if(zone==='desert'||zone==='badlands'){
    for(let i=0;i<6;i++)call('noise',3100,1800,.104,.027,i*.095,.019,4)
  }else if(zone==='wetlands'||zone==='rainforest'){
    for(let i=0;i<3;i++){
      call('triangle',282,123,.19,.023,i*.27,.016)
      call('noise',490,204,.16,.028,i*.27)
    }
  }else if(dark){
    for(let i=0;i<4;i++)call('noise',3420,3910,.106,.025,i*.122,.031,18)
  }else if(zone==='forest'){
    for(let i=0;i<6;i++)call('noise',900,250,.071,.048,.073*i,.004,3)
  }else{
    call('sine',1320,2710,.157,.013)
    call('sine',2600,1500,.182,.011,.158)
  }
}

// Poll the flash's age in game time. A timer on the audio clock could
// deliver thunder after a pause, a trip indoors or a dive.
function distantThunder({id,age,x}){
  if(id===lastLightning)return
  const delay=.61+Math.abs(id%9)*.15
  if(age<delay)return
  lastLightning=id
  if(age<delay+.6)thunderTail(sides[x<.5?0:1],.67-delay*.13)
}

function weatherDetails(t,conditions){
  const {sky:kind,wind,direction,intensity,effect,storm,lightning}=conditions
  if(lightning)distantThunder(lightning)
  // Vary drop position and filter independently of the steady rain bed.
  if(kind==='rain'||kind==='mist'){
    const density=kind==='mist' ? .10 : .17+.72*intensity
    if(Math.random()<density){
      const count=kind==='mist'?1:1+Math.floor(intensity*2)
      for(let i=0;i<count;i++){
        const hz=1840+Math.random()*2640
        transient('noise',hz,hz*.35,.052+.049*Math.random(),
          (kind==='mist' ? .012 : .019+.035*intensity),i*.072+Math.random()*.051,
          .002,sides[Math.random()<.5?0:1],1.22)
      }
    }
  }
  // One sparse, windblown accent at a time, on the same stereo buses
  // used by footsteps. Keep room for melee and incoming attack cues.
  if(ctx.currentTime<nextAccent||active.size>48)return
  const strength=Math.max(wind,intensity)
  nextAccent=ctx.currentTime+(storm?1.14:2.6)+Math.random()*2.6+(1-strength)*1.6
  const lee=direction<0?0:1,amount=.28+.72*strength
  const air=(a,b,d,g,attack,delay=0,q=.8)=>
    transient('noise',a,b,d,g*amount,delay,attack,sides[lee],q)
  if(wind>.56){
    const peak=640+810*wind+120*Math.sin(t*.71)
    transient('noise',235,peak,.75,.082*wind,0,.34,sides[1-lee],1.6)
    air(peak,317,.87,.096,.16,.28,1.6)
  }
  switch(effect){
    case 'dust':
      for(let i=0;i<4;i++)air(2800+Math.random()*1520,1130,.117,.056,.011,.077*i,2.4)
      break
    case 'solar':
      air(520,3270,.86,.082,.35,0,3)
      transient('triangle',372,163,.74,.017*amount,.18,.13,sides[lee])
      break
    case 'electric':
      air(4810,1360,.043,.056,.002)
      air(2950,410,.16,.08,.002,.057)
      air(4200,1270,.077,.058,.003,.17)
      break
    case 'toxic':
      air(1670,2650,.72,.061,.25)
      transient('sine',240,693,.108,.022*amount,.13,.018,sides[lee])
      break
    case 'sea':
      air(163,477,.95,.14,.27)
      air(1990,970,.76,.047,.16,.24)
      break
    case 'frost':
      air(1290,391,.61,.059,.16,0,8)
      air(2170,532,.13,.062,.006,.24)
      break
    case 'ember':
      air(313,88,.63,.085,.09)
      for(let i=0;i<3;i++)air(2830,520,.056,.074,.002,.12+i*.09+Math.random()*.055)
      break
  }
}

export function ambience(kind,t,water='',cavern,diving,zone,state,conditions){
  if(ctx?.state!=='running'||silent||paused)return
  outdoors=kind!=='off'&&kind!=='cave'&&!inside&&!state?.inside&&!diving&&!cavern
  const surface=outdoors&&conditions
  if(surface)kind=surface.sky
  if(kind==='off'){
    if(!weatherNodes)return
    water=''
  }
  if(zone&&state&&outdoors)wildSound(zone,state,kind)
  if(!weatherNodes){
    const sample=ctx.createBuffer(1,ctx.sampleRate*5,ctx.sampleRate)
    const data=sample.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
    weatherNodes=[0,1].map(i=>{
      const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain()
      filter.type=i?'highpass':'bandpass'
      filter.Q.value=i?.2:1.75;gain.gain.value=0
      src.loop=true;src.buffer=sample
      // Only the wind layer pans. The water and precipitation stay wide.
      const pan=!i&&ctx.createStereoPanner?.()
      src.connect(filter);filter.connect(gain);gain.connect(pan||master)
      if(pan)pan.connect(master)
      src.start(0,i*1.77)
      return {gain,filter,pan}
    })
  }
  let depth=0
  if(diving&&kind!=='off'){
    kind=diving.sub?'sub':diving.night?'trench':'dive'
    water=''
    t=diving.clock??t
  }else if(kind==='cave'&&cavern){
    depth=cavern.vault?2:cavern.depth||0
    kind=cavern.motif
  }
  if(kind!==acoustic){
    acoustic=kind
    nextEcho=ctx.currentTime+.65
  }
  const [cutoff,volume,hiss]=beds[kind]||[300,.02,0]
  let low,high,hz
  if(surface){
    // Follow the gust moving the trees and precipitation on screen.
    const {wind,intensity,storm}=surface
    low=volume*(.15+.43*intensity)+wind*(storm ? .105 : .074)
    hz=cutoff*(.55+.37*intensity)+wind*(storm?425:270)
    high=hiss*(.09+.91*intensity)+wind*.005
    weatherDetails(t,surface)
  }else{
    const swell=(.69+.19*Math.sin(t*.73)+.11*Math.sin(t*1.51))*(diving?.paused ? .45 : 1)
    low=volume*swell
    hz=cutoff*(.68+swell*.45-depth*.06)
    high=hiss
  }
  // Shape the existing noise bed into slow surf or a continuous current,
  // with no additional looping sources on mobile.
  const sea=water==='sea',river=water==='river',stream=water==='stream'
  const wash=sea?.019+.012*Math.sin(t*1.4):river?.023:stream?.013:water?.005:0
  const highpass=sea?1060:river?1780:stream?3050:3600
  for(const [i,{gain,filter,pan}] of weatherNodes.entries()){
    gain.gain.setTargetAtTime(i?high+wash:low,ctx.currentTime,.5)
    filter.frequency.setTargetAtTime(i?highpass:hz,ctx.currentTime,.65)
    if(pan)pan.pan.setTargetAtTime(surface?surface.direction*surface.wind*.25:0,ctx.currentTime,.48)
  }
  if(!surface&&kind==='rain'&&Math.random()<.66)transient('noise',3800,1200,.08,.04)
  if(stream&&Math.random()<.29)transient('noise',1550,3400,.112,.063,0,.016)
  if(water==='lake'&&Math.random()<.13)transient('sine',440,860,.105,.026)
  if(!diving?.paused&&(diving||cavern)&&kind!=='off')echo(kind,depth,cavern?.style)
  // A double pressure thump accelerates as the air gauge approaches empty.
  if(kind!=='off'&&!diving?.paused&&diving?.air<=20&&ctx.currentTime>=nextWarning){
    nextWarning=ctx.currentTime+1+diving.air*.12
    transient('sine',164,59,.19,.077)
    transient('sine',136,64,.21,.053,.19)
  }
}

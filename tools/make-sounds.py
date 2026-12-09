# Makes the game's sounds as WAV files (sounds/*.wav) with the Python standard library only.
# The music is a plucked-string (Karplus-Strong) santur in dastgah Shur: D, E half-flat, F, G, A, B-flat, C.
import math, random, struct, wave, os

RATE = 22050
OUT = os.path.join(os.path.dirname(__file__), '..', 'sounds')
os.makedirs(OUT, exist_ok=True)
random.seed(7)

def write(name, samples, gain=1.0):
    peak = max(1e-9, max(abs(s) for s in samples))
    k = 0.89 * gain / peak
    with wave.open(os.path.join(OUT, name + '.wav'), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(RATE)
        w.writeframes(b''.join(struct.pack('<h', int(max(-1, min(1, s * k)) * 32767)) for s in samples))
    print('sounds/' + name + '.wav')

def silence(sec): return [0.0] * int(sec * RATE)

def mix(dst, src, at):
    i0 = int(at * RATE)
    if len(dst) < i0 + len(src): dst.extend([0.0] * (i0 + len(src) - len(dst)))
    for i, s in enumerate(src): dst[i0 + i] += s

def knock(freq, dur, noise=0.5, decay=60.0):
    out, lp = [], 0.0
    for i in range(int(dur * RATE)):
        t = i / RATE
        env = math.exp(-t * decay)
        n = random.uniform(-1, 1); lp = lp * 0.6 + n * 0.4
        out.append(env * (math.sin(2 * math.pi * freq * t) * (1 - noise) + lp * noise + 0.4 * math.sin(2 * math.pi * freq * 2.7 * t) * math.exp(-t * decay * 2)))
    return out

def pluck(freq, dur, bright=0.996, amp=1.0):
    n = max(2, int(RATE / freq))
    buf = [random.uniform(-1, 1) for _ in range(n)]
    out = []
    for i in range(int(dur * RATE)):
        s = buf[i % n]
        nxt = buf[(i + 1) % n]
        buf[i % n] = bright * 0.5 * (s + nxt)
        out.append(s * amp)
    return out

# dice: a handful of bone-on-wood clicks while they tumble, then two settling knocks
dice = silence(0.6)
t = 0.0
for k in range(9):
    mix(dice, knock(random.uniform(1800, 3200), 0.05, noise=0.7, decay=110), t)
    t += random.uniform(0.03, 0.07)
mix(dice, knock(1400, 0.08, noise=0.5, decay=70), t + 0.06)
mix(dice, knock(1600, 0.07, noise=0.5, decay=80), t + 0.14)
write('dice', dice)

# a checker set down: a wooden clack; a hit: a deeper knock under it; the pointer: a soft tick
write('clack', knock(950, 0.12, noise=0.35, decay=55) + silence(0.02))
hit = knock(950, 0.16, noise=0.35, decay=45)
mix(hit, knock(260, 0.22, noise=0.2, decay=22), 0.0)
write('hit', hit)
write('tick', knock(2400, 0.04, noise=0.5, decay=160), gain=0.35)

# Shur on D
D4 = 293.66
def note(semis): return D4 * 2 ** (semis / 12)
SHUR = {'D': 0, 'Ek': 1.5, 'F': 3, 'G': 5, 'A': 7, 'Bb': 8, 'C': 10, 'D5': 12, 'Ek5': 13.5, 'F5': 15, 'G5': 17, 'A3': -5, 'C4': -2}

def santur(phrase, tempo=0.22, tremolo=False):
    out = silence(0.1)
    t = 0.05
    for name, beats in phrase:
        f = note(SHUR[name])
        if tremolo and beats >= 2:
            k = 0
            while k * 0.07 < beats * tempo:
                mix(out, pluck(f, 0.5, 0.995, 0.55 if k else 1.0), t + k * 0.07); k += 1
        else:
            mix(out, pluck(f, 1.2, 0.996), t)
            mix(out, pluck(f * 2, 0.6, 0.993, 0.25), t)
        t += beats * tempo
    mix(out, silence(1.2), t)
    return out

# a win: a rising Shur phrase that settles on the tonic with a tremolo
write('win', santur([('D', 1), ('Ek', 1), ('F', 1), ('G', 1), ('A', 2), ('G', 1), ('F', 1), ('Ek', 1), ('F', 1), ('D', 4)], tempo=0.16, tremolo=True))
# a loss: a short falling phrase
write('lose', santur([('A', 1), ('G', 1), ('F', 1), ('Ek', 2), ('D', 4)], tempo=0.2, tremolo=True))

# background music: a slow, quiet santur improvisation in Shur that loops
phr = []
motifs = [
    [('D', 2), ('Ek', 1), ('F', 1), ('Ek', 1), ('D', 3)],
    [('F', 1), ('G', 1), ('A', 2), ('G', 1), ('F', 1), ('Ek', 2)],
    [('A', 1), ('Bb', 1), ('A', 1), ('G', 1), ('F', 2), ('Ek', 1), ('D', 3)],
    [('D5', 2), ('C', 1), ('Bb', 1), ('A', 2), ('G', 1), ('F', 1), ('Ek', 1), ('D', 3)],
    [('A3', 1), ('C4', 1), ('D', 2), ('F', 1), ('Ek', 1), ('D', 4)],
]
for m in [0, 1, 2, 0, 3, 4, 1, 2]:
    phr += motifs[m] + [('D', 1)]
music = santur(phr, tempo=0.34, tremolo=True)
# a soft drone on D underneath
for i in range(len(music)):
    t = i / RATE
    music[i] = music[i] * 0.8 + 0.05 * math.sin(2 * math.pi * 146.83 * t) * (0.6 + 0.4 * math.sin(2 * math.pi * 0.1 * t))
# fade the ends so the loop has no click
fade = int(0.8 * RATE)
for i in range(fade):
    music[i] *= i / fade
    music[-1 - i] *= i / fade
write('music', music, gain=0.55)

# the music ships as AAC (about 240 KB instead of 1.2 MB) to keep the app under Roku's 4 MB package limit
import subprocess
_wav = os.path.join(OUT, 'music.wav')
if os.path.exists(_wav):
    subprocess.run(['afconvert', '-f', 'm4af', '-d', 'aac', _wav, os.path.join(OUT, 'music.m4a')], check=True)
    os.remove(_wav)
    print('sounds/music.m4a')

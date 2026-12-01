# Reklam için özgün arka plan müziği (kodla sentezlenir; üçüncü taraf eser/örnek kullanılmaz).
# Hafif, neşeli: koparmalı tel arpejleri (Karplus-Strong), yumuşak pad, bas, hafif shaker ve el çırpma.
# Onaylanan çıktı reklam/muzik.flac olarak saklanır; video bunu kullanır, bu betiği yeniden çalıştırmak gerekmez.
# Yeniden üretmek için numpy kurulu bir Python gerekir: python reklam/muzik.py [süre_sn] [çıktı.wav]
import os
import sys
import wave

import numpy as np

SR = 44100
BPM = 104
VURUS = 60 / BPM
SURE = float(sys.argv[1]) if len(sys.argv) > 1 else 40.0
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CIKTI = sys.argv[2] if len(sys.argv) > 2 else os.path.join(KOK, ".tmp", "reklam", "muzik.wav")
rng = np.random.default_rng(3)

def frekans(nota):  # MIDI nota numarası -> Hz
    return 440.0 * 2 ** ((nota - 69) / 12)

def kopar(f, sure, parlaklik=0.996):
    """Karplus-Strong koparmalı tel."""
    n = int(SR * sure)
    p = max(2, int(SR / f))
    tampon = rng.uniform(-1, 1, p)
    cikis = np.zeros(n)
    for i in range(n):
        cikis[i] = tampon[i % p]
        tampon[i % p] = parlaklik * 0.5 * (tampon[i % p] + tampon[(i + 1) % p])
    return cikis

def pad(f, sure):
    t = np.arange(int(SR * sure)) / SR
    s = sum(np.sin(2 * np.pi * f * k * t + k) / k ** 1.6 for k in (1, 2, 3))
    s += 0.5 * np.sin(2 * np.pi * f * 1.003 * t)
    zarf = np.minimum(1, t / 0.6) * np.minimum(1, (sure - t) / 0.6)
    return s * zarf

def bas(f, sure):
    t = np.arange(int(SR * sure)) / SR
    return (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 2.2)

def gurultu_vurus(sure, kesim, sonum):
    t = np.arange(int(SR * sure)) / SR
    g = rng.uniform(-1, 1, t.size)
    if kesim:  # basit yüksek geçiren: fark alma
        g = np.diff(g, prepend=0)
    return g * np.exp(-t * sonum)

def kick(sure=0.35):
    t = np.arange(int(SR * sure)) / SR
    f = 110 * np.exp(-t * 18) + 45
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9)

N = int(SR * SURE)
miks = {k: np.zeros(N + SR * 2) for k in ("tel", "pad", "bas", "ritim")}

def ekle(kanal, sinyal, zaman, kazanc=1.0):
    i = int(zaman * SR)
    j = min(i + sinyal.size, miks[kanal].size)
    if i < miks[kanal].size:
        miks[kanal][i:j] += kazanc * sinyal[: j - i]

# Akorlar (C – G – Am – F), her akor 2 ölçü (8 vuruş)
AKORLAR = [(60, [60, 64, 67, 72]), (55, [59, 62, 67, 71]), (57, [57, 60, 64, 69]), (53, [57, 60, 65, 69])]
OLCU = 4 * VURUS
t = 0.0
k = 0
while t < SURE:
    kok, notalar = AKORLAR[k % 4]
    ak_sure = 2 * OLCU
    for n in notalar:
        ekle("pad", pad(frekans(n), ak_sure + 0.3), t, 0.08)
    for o in range(2):
        b0 = t + o * OLCU
        ekle("bas", bas(frekans(kok - 24), VURUS * 1.8), b0, 0.5)
        ekle("bas", bas(frekans(kok - 24 + 7), VURUS * 0.9), b0 + 2.5 * VURUS, 0.35)
        sira = [notalar[0], notalar[1], notalar[2], notalar[3], notalar[2], notalar[1], notalar[2], notalar[3]]
        for i, n in enumerate(sira):  # sekizlik arpej
            ekle("tel", kopar(frekans(n), VURUS * 1.6), b0 + i * VURUS / 2, 0.34 if i % 2 == 0 else 0.24)
        for v in range(4):
            vz = b0 + v * VURUS
            if v in (0, 2):
                ekle("ritim", kick(), vz, 0.30)
            if v in (1, 3):
                ekle("ritim", gurultu_vurus(0.18, False, 22), vz, 0.11)
            ekle("ritim", gurultu_vurus(0.06, True, 60), vz + VURUS / 2, 0.05)
            ekle("ritim", gurultu_vurus(0.05, True, 70), vz, 0.03)
    t += ak_sure
    k += 1

# Giriş: ilk 2 ölçü yalnız tel + pad, ritim yavaşça girer
ritim_zarf = np.clip((np.arange(miks["ritim"].size) / SR - 2 * OLCU) / OLCU, 0, 1)
toplam = miks["tel"] + miks["pad"] + miks["bas"] + miks["ritim"] * ritim_zarf
toplam = toplam[:N]
# Son 2,5 sn yavaşça kısılır, baş 0,3 sn açılır
zarf = np.ones(N)
s = int(2.5 * SR)
zarf[-s:] = np.linspace(1, 0, s) ** 1.5
zarf[: int(0.3 * SR)] = np.linspace(0, 1, int(0.3 * SR))
toplam *= zarf
# Hafif stereo genişlik: sağ kanal 12 ms gecikmeli tel
sol = toplam
sag = toplam.copy()
gec = int(0.012 * SR)
sag[gec:] = 0.75 * toplam[gec:] + 0.25 * toplam[:-gec]
st = np.stack([sol, sag], axis=1)
st = st / np.max(np.abs(st)) * 0.85
with wave.open(CIKTI, "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((st * 32767).astype(np.int16).tobytes())
print(f"müzik: {CIKTI} ({SURE:.0f} sn)")

"""Narration -> per-sentence ElevenLabs audio + timeline. Key from ~/.config/elevenlabs/key (never in the repo)."""
import json, os, re, wave, urllib.request, pathlib
D = pathlib.Path(__file__).parent; P = D / 'public'; P.mkdir(exist_ok=True)
KEY = open(os.path.expanduser('~/.config/elevenlabs/key')).read().strip()
VOICE = os.environ.get('VOICE', 'EXAVITQu4vr4xnSDxMaL')  # Sarah (free-plan default voice)
SR = 24000
def tts(text):
    body = json.dumps({'text': text, 'model_id': 'eleven_multilingual_v2',
                       'voice_settings': {'stability': 0.5, 'similarity_boost': 0.75, 'style': 0.15}}).encode()
    r = urllib.request.Request(f'https://api.elevenlabs.io/v1/text-to-speech/{VOICE}?output_format=pcm_24000',
                               data=body, headers={'xi-api-key': KEY, 'Content-Type': 'application/json'})
    return urllib.request.urlopen(r, timeout=120).read()
scenes = []
for m in re.finditer(r'^## \d+\. (.+?)\n(.+?)(?=\n## |\Z)', (D / 'narration.md').read_text(), re.S | re.M):
    head, text = m.group(1), ' '.join(m.group(2).split())
    sid = re.sub(r'\W+', '-', head.split('(')[0].strip().lower()).strip('-')
    if 'no voice' in head: scenes.append({'id': sid, 'card': text, 'dur': 4.0, 'sents': []}); continue
    pcm, sents, t = b'', [], 0.0
    for s in re.split(r'(?<=[.!?])\s+', text):
        a = tts(re.sub(r'\bCHI\b', 'Kai', s)) + b'\0\0' * int(SR * 0.3)
        d = len(a) / 2 / SR; sents.append({'text': s, 'start': round(t, 3), 'end': round(t + d - 0.3, 3)}); t += d; pcm += a
    with wave.open(str(P / f'{sid}.wav'), 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm)
    scenes.append({'id': sid, 'audio': f'{sid}.wav', 'dur': round(t + 0.5, 3), 'sents': sents})
    print(sid, round(t, 1))
(P / 'narration.json').write_text(json.dumps(scenes, indent=1))

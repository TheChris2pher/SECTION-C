"""MAHANAGAR voice pack maker.

Turns voices/lines.json into natural-sounding MP3s with Microsoft's free neural voices
(the same voices Edge's "Read aloud" uses): Sagar / Hemkala
for Nepali; British, American, Irish and Indian English voices cast per character, with pitch,
speed and loudness following the emotion of each line. Lines whose voice changed are remade
(voices/manifest.json remembers how each file was made).

Run once from the game folder (needs Python 3.9+ and internet):
    pip install edge-tts
    python make_voices.py
It skips files that already exist, so you can stop and run it again any time.
When it finishes, the game plays these voices automatically (index.html must sit next to
the "voices" folder). Push the voices folder to GitHub and Render plays them too.
"""
import asyncio, json, os, shutil, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = HERE if os.path.exists(os.path.join(HERE, 'voices', 'lines.json')) else os.path.abspath(os.path.join(HERE, '..', '..'))
VOICES = os.path.join(ROOT, 'voices')

MANIFEST_PATH = os.path.join(VOICES, 'manifest.json')
try:
    MANIFEST = json.load(open(MANIFEST_PATH, encoding='utf-8'))
except Exception:
    MANIFEST = {}  # no manifest yet: every line is (re)made with its current voice

try:
    import edge_tts
except ImportError:
    print('edge-tts is not installed. Run:  pip install edge-tts'); sys.exit(1)


async def one(item, sem, stats):
    out = os.path.join(VOICES, item['lang'], item['f'] + '.mp3')
    sig = '|'.join([item['voice'], item['pitch'], item['rate'], item.get('volume', '+0%'), item['text']])
    mk = item['lang'] + '/' + item['f']
    if os.path.exists(out) and os.path.getsize(out) > 500 and MANIFEST.get(mk) == sig:
        stats['skip'] += 1; return
    async with sem:
        for attempt in range(4):
            try:
                c = edge_tts.Communicate(item['text'], item['voice'], rate=item['rate'], pitch=item['pitch'], volume=item.get('volume', '+0%'))
                await c.save(out + '.part')
                os.replace(out + '.part', out); stats['ok'] += 1; MANIFEST[mk] = sig
                return
            except Exception as e:  # network hiccup / rate limit: wait and retry
                err = e; await asyncio.sleep(2 + attempt * 3)
        stats['fail'] += 1; print('  failed:', item['f'], str(err)[:80])


async def main():
    lines = json.load(open(os.path.join(VOICES, 'lines.json'), encoding='utf-8'))
    for lang in ('en', 'ne'): os.makedirs(os.path.join(VOICES, lang), exist_ok=True)
    stats = {'ok': 0, 'skip': 0, 'fail': 0}; sem = asyncio.Semaphore(4); t0 = time.time()
    for rnd in range(3):  # a second and third pass retry any line the voice service dropped
        stats['fail'] = 0; tasks = [one(x, sem, stats) for x in lines]
        for i in range(0, len(tasks), 40):
            await asyncio.gather(*tasks[i:i + 40])
            done = min(i + 40, len(tasks)); print(f'  pass {rnd + 1}: {done}/{len(tasks)} lines  ({int(time.time() - t0)} s)', flush=True)
        if not stats['fail']: break
    json.dump(MANIFEST, open(MANIFEST_PATH, 'w', encoding='utf-8'), ensure_ascii=False)
    # tiny file the game checks to know a voice pack is present: a copy of any finished line
    probe = os.path.join(VOICES, 'probe.mp3')
    if not os.path.exists(probe):
        for x in lines:
            src = os.path.join(VOICES, x['lang'], x['f'] + '.mp3')
            if os.path.exists(src): shutil.copyfile(src, probe); break
    print(f"\nDone: {stats['ok']} made, {stats['skip']} already there, {stats['fail']} failed.")
    if stats['fail']: print('Run this again to retry the failed lines.')
    else: print('Voice pack ready. Open the game and turn on Settings > Audio > Voices.')

if __name__ == '__main__':
    asyncio.run(main())

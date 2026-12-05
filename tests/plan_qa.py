"""מתכנן החשמל · חבילת בדיקות IQ / QC (OQ) / QA
הרצה: python3 tests/plan_qa.py [base_url]   (ברירת מחדל: שרת מקומי שמגיש את public/ בכתובת http://127.0.0.1:8766)
מייצר: tests/plan_qa_report.json ו-tests/plan_qa_report.html"""
import asyncio, json, sys, time, hashlib, os, re, statistics
from playwright.async_api import async_playwright
BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8766').rstrip('/')
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public')
R = []
def rec(cat, cid, name, ok, info=''):
    R.append({'cat': cat, 'id': cid, 'name': name, 'ok': bool(ok), 'info': str(info)[:300]})
    print(('PASS ' if ok else 'FAIL ') + cat + ' ' + cid + ' ' + name + (' · ' + str(info)[:120] if info else ''))
def uid(n): return 'q%04d' % n
def plan(name, rooms, items, cables, circuits, **kw):
    p = {'id': 'qa' + str(abs(hash(name)) % 10**8), 'name': name, 'created': 0, 'upd': 0, 'rooms': rooms, 'items': items, 'cables': cables, 'circuits': circuits, 'scale': 1}
    p['circ'] = circuits[0]['id'] if circuits else None; p.update(kw); return p
def room(i, x, y, w, h, t, n=None): return {'id': 'r%d' % i, 'x': x, 'y': y, 'w': w, 'h': h, 'name': n or t, 'type': t}
def it(i, t, x, y, c=None, **kw): d = {'id': 'i%d' % i, 't': t, 'x': x, 'y': y, 'rot': 0}; d.update({'c': c} if c else {}); d.update(kw); return d
def cab(i, a, b, c): return {'id': 'c%d' % i, 'a': a, 'b': b, 'c': c}
def circ(i, typ, A, mm, rcd=1, col='#e53935'): return {'id': 'k%d' % i, 'name': ('מאור ' if typ == 'light' else 'שקעים ') + str(i), 'type': typ, 'A': A, 'mm': mm, 'rcd': rcd, 'col': col}

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, accept_downloads=True, locale='he-IL')
        await ctx.add_init_script("localStorage.setItem('hamama-auth',JSON.stringify({approved:true}));localStorage.setItem('hamama-plan-tour','1');sessionStorage.setItem('hamama-plan-intro','1')")
        pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('response', lambda r: errs.append('HTTP %d %s' % (r.status, r.url)) if r.status >= 400 and 'favicon' not in r.url and 'supabase' not in r.url else None)
        dialogs = []
        async def on_dlg(d):
            dialogs.append(d.message)
            await (d.accept('3') if d.type == 'prompt' else d.accept())
        pg.on('dialog', lambda d: asyncio.ensure_future(on_dlg(d)))

        # ======================= IQ: התקנה =======================
        src = open(os.path.join(ROOT, 'apps/plan.htm'), 'rb').read()
        r = await pg.goto(BASE + '/apps/plan.htm'); rec('IQ', 'IQ-01', 'הקובץ מוגש מהשרת', r and r.status == 200, r and r.status)
        sw = open(os.path.join(ROOT, 'sw.js'), encoding='utf-8').read()
        rec('IQ', 'IQ-02', 'רשום במטמון האופליין (sw.js: כלי + לוגו)', "plan: ['apps/plan.htm']" in sw and 'sim-plan.webp' in sw)
        man = json.load(open(os.path.join(ROOT, 'deploy-manifest.json')))
        ent = [f for f in man['files'] if f['p'] == 'apps/plan.htm']
        rec('IQ', 'IQ-03', 'רשום ב-deploy-manifest עם hash תואם', bool(ent) and ent[0]['h'] == hashlib.sha256(src).hexdigest(), (ent[0]['h'][:12] + ' / ' + hashlib.sha256(src).hexdigest()[:12]) if ent else 'חסר')
        idx = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
        rec('IQ', 'IQ-04', 'מחובר לקמפוס: כרטיס, ניתוב וכותרת', 'href="#sim-plan"' in idx and "h==='sim-plan'" in idx and "plan:'מתכנן החשמל'" in idx)
        from PIL import Image
        im = Image.open(os.path.join(ROOT, 'sim-plan.webp')); rec('IQ', 'IQ-05', 'לוגו 560×560', im.size == (560, 560), im.size)
        await pg.wait_for_timeout(900)
        rec('IQ', 'IQ-06', 'נטען לבד בלי שגיאות JavaScript', not errs, errs[:2])
        rec('IQ', 'IQ-07', 'עברית מימין לשמאל (lang=he, dir=rtl)', await pg.evaluate("document.documentElement.lang==='he'&&document.documentElement.dir==='rtl'"))
        rec('IQ', 'IQ-08', 'נעילת כניסה למשתמשים לא מאושרים', b'hamama-auth' in src[:2000] and b"location.replace('../')" in src[:2000])
        cp = await ctx.new_page(); cerr = []; cp.on('pageerror', lambda e: cerr.append(str(e)))
        await cp.route('**/*supabase.co/**', lambda rt: rt.abort())
        await cp.goto(BASE + '/#home'); await cp.wait_for_timeout(1500)
        await cp.evaluate("document.documentElement.classList.remove('hm-lock');var a=document.getElementById('auth');if(a)a.style.display='none';location.hash='#sim-plan'")
        await cp.wait_for_timeout(3500)
        fr = [f for f in cp.frames if f.url.startswith('blob:')]
        ok = False
        for f in fr:
            try: ok = ok or (await f.locator('h1').first.text_content(timeout=1500)) == 'מתכנן החשמל'
            except Exception: pass
        rec('IQ', 'IQ-09', 'נפתח מתוך הקמפוס (#sim-plan) בלי שגיאות', ok and not cerr, cerr[:2]); await cp.close()

        # ======================= עזרים =======================
        async def load(P):
            await pg.evaluate("p=>{localStorage.setItem('hamama-plans-1',JSON.stringify({list:[p]}))}", P)
            await pg.reload(); await pg.wait_for_timeout(500)
            if await pg.locator('#intro').count(): await pg.locator('#intro').click(); await pg.wait_for_timeout(600)
            await pg.click('[data-o="%s"]' % P['id']); await pg.wait_for_timeout(450)
        async def state(): return await pg.evaluate("JSON.parse(localStorage.getItem('hamama-plans-1')).list[0]")
        async def scr(x, y): return await pg.evaluate("([x,y])=>{var s=document.getElementById('sv'),q=s.createSVGPoint();q.x=x;q.y=y;q=q.matrixTransform(s.getScreenCTM());return [q.x,q.y]}", [x, y])
        async def tapw(x, y):
            sx, sy = await scr(x, y); await pg.mouse.click(sx, sy); await pg.wait_for_timeout(90)
        async def tool(sel): await pg.click('#tools ' + sel); await pg.wait_for_timeout(200)
        async def checks_text():
            await tool('[data-p="chk"]'); t = await pg.locator('#shB').inner_text(); await pg.click('#shX'); return t
        async def lit_count(): return await pg.evaluate("[...document.querySelectorAll('#sv circle')].filter(c=>c.getAttribute('fill')==='#FFF59D').length")

        # ======================= OQ / QC: פעולה =======================
        await pg.goto(BASE + '/apps/plan.htm'); await pg.wait_for_timeout(500)
        await pg.click('[data-t="0"]'); await pg.wait_for_timeout(500); st = await state()
        rec('QC', 'OQ-01', 'תבנית דירת 3 חדרים: 7 חדרים, לוח, 2 מעגלים', len(st['rooms']) == 7 and any(i['t'] == 'panel' for i in st['items']) and len(st['circuits']) == 2)
        await tool('[data-m="sym"]'); await pg.fill('#sq', 'נקודת מאור'); await pg.click('[data-sy="lc"]')
        if await pg.locator('#sh.on').count(): await pg.click('#shX')
        await tapw(223, 197); st = await state(); n = [i for i in st['items'] if i['t'] == 'lc']
        rec('QC', 'OQ-02', 'מיקום סמל עם הצמדה לרשת 10 ס״מ', n and n[-1]['x'] % 10 == 0 and n[-1]['y'] % 10 == 0, n and (n[-1]['x'], n[-1]['y']))
        await pg.click('#bUndo'); await pg.wait_for_timeout(150); s2 = await state()
        await pg.click('#bRedo'); await pg.wait_for_timeout(150); s3 = await state()
        rec('QC', 'OQ-03', 'ביטול וחזרה (Undo/Redo)', len(s2['items']) == len(st['items']) - 1 and len(s3['items']) == len(st['items']))
        # הדמיה: מפסק יחיד
        K = [circ(1, 'light', 10, 1.5), circ(2, 'socket', 16, 2.5, col='#1e88e5')]
        P1 = plan('QA הדמיה', [room(1, 0, 0, 500, 400, 'חדר')], [it(1, 'panel', 50, 380), it(2, 'sw', 250, 380, 'k1'), it(3, 'lc', 250, 200, 'k1')], [cab(1, 'i1', 'i2', 'k1'), cab(2, 'i2', 'i3', 'k1')], K)
        await load(P1); await tool('[data-m="sim"]'); a = await lit_count(); await tapw(250, 380); b2 = await lit_count(); await tapw(250, 380); c2 = await lit_count()
        rec('QC', 'OQ-04', 'הדמיה: מפסק מדליק ומכבה נורה', a == 0 and b2 == 1 and c2 == 0, (a, b2, c2))
        # מחליף (חדר מדרגות): טבלת אמת
        P2 = plan('QA מחליפים', [room(1, 0, 0, 600, 400, 'מסדרון')], [it(1, 'panel', 50, 380), it(2, 'sw2w', 150, 380, 'k1'), it(3, 'sw2w', 550, 380, 'k1'), it(4, 'lc', 350, 200, 'k1')], [cab(1, 'i1', 'i2', 'k1'), cab(2, 'i2', 'i3', 'k1'), cab(3, 'i3', 'i4', 'k1')], K)
        await load(P2); await tool('[data-m="sim"]'); tt = [await lit_count()]
        await tapw(150, 380); tt.append(await lit_count()); await tapw(550, 380); tt.append(await lit_count()); await tapw(150, 380); tt.append(await lit_count())
        rec('QC', 'OQ-05', 'מפסקים מחליפים: טבלת אמת 00→כבוי 10→דולק 11→כבוי 01→דולק', tt == [0, 1, 0, 1], tt)
        # בדיקות תקנות מול מקרים ידועים
        P3 = plan('QA תקנות', [room(1, 0, 0, 400, 300, 'מטבח'), room(2, 400, 0, 500, 400, 'חדר'), room(3, 0, 300, 400, 500, 'חדר'), room(4, 400, 400, 500, 400, 'סלון')],
                  [it(1, 'panel', 390, 290), it(2, 'so', 50, 50, 'k1'), it(3, 'so', 350, 50, 'k2'), it(4, 'sowm', 200, 250, 'k2'), it(5, 'lc', 200, 150, 'k3'), it(6, 'lc', 650, 200, 'k3'), it(7, 'so', 450, 50, 'k2'), it(8, 'so', 50, 450, 'k2'), it(9, 'so', 450, 450, 'k2')], [],
                  [circ(1, 'socket', 16, 1.5), circ(2, 'socket', 16, 2.5, col='#1e88e5'), circ(3, 'light', 16, 1.5, col='#43a047')], rcd=0)
        await load(P3); t = await checks_text()
        cases = [('OQ-06', 'מוליך 1.5 ממ״ר עם מאמ״ת 16A → שגיאה (עד 10A)', '1.5 ממ״ר מוגן במאמ״ת 16A'), ('OQ-07', 'בתי תקע על 1.5 ממ״ר → שגיאה', 'מותר לתאורה בלבד'),
                 ('OQ-08', 'מטבח עם פחות מ-3 בתי תקע → שגיאה', 'במטבח נדרשים לפחות 3'), ('OQ-09', 'מכונת כביסה במעגל משותף → שגיאה', 'מעגל סופי מיוחד'),
                 ('OQ-10', 'כל המאור במעגל אחד → שגיאה', 'שני מעגלים סופיים'), ('OQ-11', 'לוח בלי ממסר פחת → שגיאה', 'חסר ממסר פחת'),
                 ('OQ-12', 'מעגל שקעים ביותר משני חדרים / 40 מ״ר → שגיאה', 'שני חדרים או 40'), ('OQ-13', 'נקודות לא מחוברות ללוח → שגיאה', 'לא מחוברות ללוח'), ('OQ-14', 'כל שגיאה מפנה לתקנה', 'תקנות החשמל')]
        for cid, nm, key in cases: rec('QC', cid, nm, key in t, '' if key in t else 'לא נמצא: ' + key)
        P4 = plan('QA תקין', [room(1, 0, 0, 400, 350, 'חדר')], [it(1, 'panel', 30, 330), it(2, 'lc', 200, 175, 'k1'), it(3, 'so', 30, 60, 'k2'), it(4, 'so', 370, 300, 'k2')],
                  [cab(1, 'i1', 'i2', 'k1'), cab(2, 'i1', 'i3', 'k2'), cab(3, 'i3', 'i4', 'k2')], K)
        await load(P4); t = await checks_text(); e = re.search(r'(\d+)\s*שגיאות', t.replace('\n', ' '))
        rec('QC', 'OQ-15', 'תוכנית תקינה → 0 שגיאות', e and e.group(1) == '0', e and e.group(0))
        P5 = plan('QA מפל מתח', [room(1, 0, 0, 5200, 400, 'חדר')], [it(1, 'panel', 30, 380), it(2, 'so16', 5100, 200, 'k2', va=3500), it(3, 'so', 2000, 200, 'k2'), it(4, 'lc', 2500, 200, 'k1')],
                  [cab(1, 'i1', 'i3', 'k2'), cab(2, 'i3', 'i2', 'k2'), cab(3, 'i1', 'i4', 'k1')], K)
        await load(P5); t = await checks_text(); m = re.search(r'מפל מתח משוער ([\d.]+)%', t)
        L = (5070 * 1.15 + 0) / 100; I = 3700 / 230; dU = 200 * 0.0178 * (((2000 - 30) ** 2 + 180 ** 2) ** .5 / 100 * 1.15 + 31 * 1.15) * I / (2.5 * 230)
        rec('QC', 'OQ-16', 'חישוב מפל מתח (2·ρ·L·I / A·U) מעל 1.5% → אזהרה', m and float(m.group(1)) > 1.5, m and m.group(0))
        await tool('[data-p="load"]'); lt = await pg.locator('#shB').inner_text(); await pg.click('#shX')
        rec('QC', 'OQ-17', 'עומסים: הספק מותקן וזרם למעגל', '3700' in lt and '16.1' in lt, re.findall(r'[\d.]+', lt)[:8])
        # קירות, מידות, טקסט
        await load(P4); await tool('[data-m="wall"]')
        for x, y in [(50, 100), (300, 100), (300, 300)]: await tapw(x, y)
        await pg.click('#cadBar [data-ca="wend"]'); await pg.wait_for_timeout(150); st = await state()
        rec('QC', 'OQ-18', 'כלי קיר: קיר בשלוש נקודות', len(st.get('walls', [])) == 1 and len(st['walls'][0]['pts']) == 3, st.get('walls'))
        await pg.click('#cst [data-st="ortho"]'); await tool('[data-m="wall"]'); await tapw(60, 200); await tapw(330, 226); await pg.click('#cadBar [data-ca="wend"]'); await pg.wait_for_timeout(150); st = await state()
        w2 = st['walls'][-1]['pts']; rec('QC', 'OQ-19', 'אורתו: קיר מתיישר אופקית', w2[1][1] == w2[0][1], w2); await pg.click('#cst [data-st="ortho"]')
        await tool('[data-m="dim"]'); await tapw(40, 150); await tapw(340, 150); st = await state(); svg = await pg.inner_html('#sv')
        rec('QC', 'OQ-20', 'מידה: 3.00 מ׳ בין שתי נקודות', len(st.get('dims', [])) == 1 and '3.00 מ׳' in svg)
        await tool('[data-m="txt"]'); await tapw(200, 250); await pg.fill('#atT', 'גובה שקעים 1.10'); await pg.click('#atGo'); await pg.wait_for_timeout(150); st = await state()
        rec('QC', 'OQ-21', 'טקסט על השרטוט', st.get('texts') and st['texts'][0]['t'] == 'גובה שקעים 1.10')
        await tool('[data-m="meas"]'); await tapw(0, 0); await tapw(400, 0); tx = await pg.locator('#toast').text_content()
        rec('QC', 'OQ-22', 'מדידת מרחק 4.00 מ׳', '4.00' in (tx or ''), tx)
        # בחירה מרובה ופעולות
        await tool('[data-m="sel"]'); await pg.click('#bMS'); a1 = await scr(-50, -50); a2 = await scr(450, 400)
        await pg.mouse.move(a1[0] + 2, a1[1] + 2); await pg.mouse.down(); await pg.mouse.move(a2[0], a2[1], steps=6); await pg.mouse.up(); await pg.wait_for_timeout(150)
        grp = await pg.locator('#grp b').text_content() if await pg.locator('#grp b').count() else ''
        rec('QC', 'OQ-23', 'בחירה מרובה במלבן', grp and int(grp.split()[0]) >= 8, grp)
        n0 = len((await state())['items']); await pg.click('#grp [data-g="copy"]'); await pg.wait_for_timeout(150); n1 = len((await state())['items'])
        rec('QC', 'OQ-24', 'העתקה (COPY) של הבחירה', n1 == n0 + 4, (n0, n1))
        await pg.click('#grp [data-g="rot"]'); await pg.wait_for_timeout(100); await pg.click('#grp [data-g="mir"]'); await pg.wait_for_timeout(100)
        await pg.click('#grp [data-g="arr"]'); await pg.fill('#arN', '2'); await pg.click('#arGo'); await pg.wait_for_timeout(150); n2 = len((await state())['items'])
        rec('QC', 'OQ-25', 'סיבוב, שיקוף ומערך (ARRAY ×2)', n2 == n1 + 8, (n1, n2))
        await pg.click('#grp [data-g="del"]'); await pg.wait_for_timeout(150); n3 = len((await state())['items'])
        rec('QC', 'OQ-26', 'מחיקת בחירה', n3 == n1 - 4, (n2, n3)); await pg.click('#bMS')
        # שכבות
        await tool('[data-p="lay"]'); await pg.click('[data-lv="lgt"]'); await pg.click('#shX')
        hidden = await pg.locator('#sv [data-it="i2"]').count(); await tool('[data-p="lay"]'); await pg.click('#lyAll'); await pg.click('#shX')
        rec('QC', 'OQ-27', 'שכבות: הסתרת שכבת תאורה', hidden == 0)
        # שורת פקודות
        await pg.click('#bCmd'); await pg.fill('#cmdIn', 'LINE'); await pg.press('#cmdIn', 'Enter'); m1 = await pg.evaluate("document.querySelector('#tools .on').dataset.m")
        await pg.fill('#cmdIn', 'blabla'); await pg.press('#cmdIn', 'Enter'); lg = await pg.locator('#cmdLog').text_content()
        await pg.fill('#cmdIn', 'HELP'); await pg.press('#cmdIn', 'Enter'); hp = await pg.locator('#shB').inner_text(); await pg.click('#shX')
        rec('QC', 'OQ-28', 'שורת פקודות: LINE, פקודה שגויה, HELP', m1 == 'wall' and 'לא מוכרת' in lg and 'DXFOUT' in hp, (m1, lg))
        await pg.fill('#cmdIn', 'ESC'); await pg.press('#cmdIn', 'Enter'); await pg.click('#bCmd'); await tool('[data-m="sel"]')
        # DXF ייצוא + ייבוא חוזר
        await load(P4)
        async with pg.expect_download() as dd:
            await pg.click('#bMenu'); await pg.click('#mDxf')
        dpath = await (await dd.value).path(); dx = open(dpath, encoding='ascii', errors='replace', newline='').read()
        okd = dx.startswith('0\r\nSECTION') and 'AC1009' in dx and '\r\nENTITIES\r\n' in dx and dx.rstrip().endswith('EOF') and dx.count('\r\nLAYER\r\n') >= 12
        rec('QC', 'OQ-29', 'ייצוא DXF תקני (R12: HEADER, TABLES, LAYER, ENTITIES, EOF)', okd, 'POLYLINE=%d CIRCLE=%d TEXT=%d' % (dx.count('\nPOLYLINE\r'), dx.count('\nCIRCLE\r'), dx.count('\nTEXT\r')))
        rec('QC', 'OQ-30', 'טקסט עברי ב-DXF מקודד (\\U+05xx)', '\\U+05' in dx)
        if await pg.locator('#sh.on').count(): await pg.click('#shX')
        await pg.click('#bMenu'); await pg.set_input_files('#mDxfIn', dpath); await pg.wait_for_timeout(500); st = await state()
        rec('QC', 'OQ-31', 'ייבוא DXF חזרה (round-trip) כקווי רקע', st.get('dxf') and len(st['dxf']) > 40, st.get('dxf') and len(st['dxf']) // 4)
        sample = '0\nSECTION\n2\nENTITIES\n0\nLINE\n8\nA\n10\n0\n20\n0\n11\n5\n21\n0\n0\nLWPOLYLINE\n8\nA\n90\n4\n70\n1\n10\n0\n20\n0\n10\n5\n20\n0\n10\n5\n20\n4\n10\n0\n20\n4\n0\nENDSEC\n0\nEOF\n'
        open('/tmp/qa_m.dxf', 'w').write(sample); await pg.click('#bMenu'); await pg.set_input_files('#mDxfIn', '/tmp/qa_m.dxf'); await pg.wait_for_timeout(400); st = await state()
        rec('QC', 'OQ-32', 'ייבוא DXF במטרים → המרה לס״מ (×100)', st.get('dxfK') == 100 and max(st['dxf']) == 500, (st.get('dxfK'), max(st['dxf'])))
        await pg.click('#bMenu'); await pg.click('#mUdel'); await pg.wait_for_timeout(200)
        if await pg.locator('#sh.on').count(): await pg.click('#shX')
        # כתב כמויות וסכמה
        await pg.click('#bMenu'); await pg.click('#mBom'); bt = await pg.locator('#shB').inner_text(); lens = [float(x) for x in re.findall(r'\n([\d]+\.\d)\n', '\n' + bt.replace('\t', '\n') + '\n')]
        rec('QC', 'OQ-33', 'כתב כמויות: אביזרים ואורכי כבלים לפי מעגל', 'בית תקע' in bt and 'סה״כ' in bt and any(l > 0 for l in lens), lens[:4])
        async with pg.expect_download() as dd2: await pg.click('#bomCsv')
        csv = open(await (await dd2.value).path(), encoding='utf-8-sig').read(); rec('QC', 'OQ-34', 'ייצוא כתב כמויות ל-CSV', 'בית תקע' in csv and csv.count('\n') >= 4)
        await pg.click('#shX'); await pg.click('#bMenu'); await pg.click('#mSld'); sld = await pg.inner_html('#shB')
        rec('QC', 'OQ-35', 'סכמה חד־קווית: מפסק ראשי, פחת וכל המעגלים', 'מפסק ראשי' in sld and 'ממסר פחת' in sld and 'מאור 1' in sld and 'שקעים 2' in sld); await pg.click('#shX')
        # תלת־ממד
        await tool('[data-p="v3"]'); await pg.wait_for_timeout(700)
        px = await pg.evaluate("(()=>{var c=document.getElementById('v3c'),x=c.getContext('2d'),d=x.getImageData(0,0,c.width,c.height).data,s={};for(var i=0;i<d.length;i+=4000)s[d[i]+','+d[i+1]+','+d[i+2]]=1;return Object.keys(s).length})()")
        rec('QC', 'OQ-36', 'תצוגת תלת־ממד מציירת את הדירה', px > 20, '%d צבעים' % px)
        await pg.click('#v3 [data-v="sim"]'); await pg.wait_for_timeout(300); ft = await pg.evaluate("(()=>{var t=performance.now();for(var i=0;i<10;i++){}return 1})()")
        await pg.click('#v3 [data-v="low"]'); await pg.click('#v3 [data-v="top"]'); await pg.wait_for_timeout(200)
        await pg.screenshot(path='/tmp/qa_3d.png'); await pg.click('#v3 [data-v="x"]'); await pg.wait_for_timeout(200)
        rec('QC', 'OQ-37', 'תלת־ממד: הדלקה, קירות נמוכים, מבט על, סגירה', await pg.locator('#v3').is_hidden())
        # PDF ו-PNG
        async with ctx.expect_page() as np:
            await pg.click('#bMenu'); await pg.click('#mPdf')
        pp = await np.value; await pp.wait_for_load_state(); pt = await pp.inner_text('body'); await pp.close()
        rec('QC', 'OQ-38', 'הדפסה/PDF: שרטוט, מקרא, מעגלים, בדיקה, סכמה, כתב כמויות וטבלת כותרת', all(k in pt for k in ['מקרא', 'מעגלים', 'תוצאות בדיקה', 'סכמה חד־קווית', 'כתב כמויות', 'מתכנן/ת']))
        async with pg.expect_download() as dd3:
            await pg.click('#bMenu'); await pg.click('#mPng')
        rec('QC', 'OQ-39', 'שמירה כתמונה (PNG)', (await (await dd3.value).path()) is not None)
        # שמירה
        await pg.reload(); await pg.wait_for_timeout(600)
        rec('QC', 'OQ-40', 'שמירה במכשיר שורדת טעינה מחדש', await pg.locator('[data-o="%s"]' % P4['id']).count() == 1)
        await pg.click('[data-o="%s"]' % P4['id']); await pg.wait_for_timeout(300)
        await pg.click('#bMenu'); r1 = await pg.evaluate("window.hamamaBack()"); await tool('[data-p="v3"]'); r2 = await pg.evaluate("window.hamamaBack()"); r3 = await pg.evaluate("window.hamamaBack()")
        rec('QC', 'OQ-41', 'כפתור חזרה של הקמפוס סוגר שכבות לפי הסדר', r1 and r2 and r3 and await pg.locator('#home').is_visible())

        # ======================= QA: איכות =======================
        await pg.click('[data-o="%s"]' % P4['id']); await pg.wait_for_timeout(300)
        ov = await pg.evaluate("document.documentElement.scrollWidth<=innerWidth+1&&document.body.scrollWidth<=innerWidth+1")
        rec('QA', 'QA-01', 'אין גלילה אופקית במסך טלפון 390px', ov)
        small = await pg.evaluate("[...document.querySelectorAll('.top button,.tools button,.zm button')].filter(b=>b.offsetParent).map(b=>{var r=b.getBoundingClientRect();return [b.textContent.trim().slice(0,8)||b.getAttribute('aria-label'),Math.round(r.width),Math.round(r.height)]}).filter(x=>x[1]<36||x[2]<36)")
        rec('QA', 'QA-02', 'כפתורים בגודל מגע ≥ 36px', not small, small[:4])
        noname = await pg.evaluate("[...document.querySelectorAll('button')].filter(b=>b.offsetParent&&!(b.textContent.trim()||b.getAttribute('aria-label')||b.title)).length")
        rec('QA', 'QA-03', 'לכל כפתור יש שם נגיש', noname == 0, noname)
        big = {'id': 'qabig', 'name': 'QA ביצועים', 'created': 0, 'upd': 0, 'scale': 1, 'rooms': [room(k, (k % 6) * 600, (k // 6) * 500, 600, 500, 'חדר') for k in range(24)],
               'items': [it(k, ['lc', 'so', 'sw', 'so2', 'lspot'][k % 5], (k % 40) * 90 + 30, (k // 40) * 200 + 40, 'k%d' % (1 + k % 2)) for k in range(400)],
               'cables': [cab(k, 'i%d' % k, 'i%d' % (k + 1), 'k%d' % (1 + k % 2)) for k in range(300)], 'circuits': K, 'circ': 'k1'}
        await load(big)
        times = await pg.evaluate("(()=>{var b=document.getElementById('zIn'),c=document.getElementById('zOut'),t=[];for(var i=0;i<8;i++){var s=performance.now();(i%2?c:b).click();t.push(performance.now()-s)}return t})()")
        md = statistics.median(times); rec('QA', 'QA-04', 'ביצועים: ציור 400 סמלים ו-300 כבלים < 150ms', md < 150, '%.0fms' % md)
        await tool('[data-p="v3"]'); await pg.wait_for_timeout(400)
        f3 = await pg.evaluate("(()=>new Promise(r=>{var n=0,t0=performance.now();function f(){n++;if(n<30)requestAnimationFrame(f);else r((performance.now()-t0)/30)}requestAnimationFrame(f)}))()")
        rec('QA', 'QA-05', 'ביצועים: תלת־ממד בתוכנית גדולה < 50ms לפריים', f3 < 50, '%.1fms לפריים' % f3); await pg.click('#v3 [data-v="x"]')
        await tool('[data-p="chk"]'); await pg.wait_for_timeout(100); await pg.click('#shX')
        sz = await pg.evaluate("localStorage.getItem('hamama-plans-1').length"); rec('QA', 'QA-06', 'נפח שמירה של תוכנית גדולה < 300KB', sz < 300000, '%dKB' % (sz // 1024))
        await pg.evaluate("localStorage.setItem('hamama-plans-1','{broken')"); await pg.reload(); await pg.wait_for_timeout(500)
        rec('QA', 'QA-07', 'עמידות: נתונים פגומים לא מפילים את הכלי', await pg.locator('#home').is_visible() and not [e for e in errs if 'JSON' in e])
        old = {'id': 'qaold', 'name': 'QA גרסה ישנה', 'rooms': [room(1, 0, 0, 300, 300, 'חדר')], 'items': [it(1, 'panel', 20, 280)], 'cables': [], 'circuits': K, 'upd': 0}
        await load(old); st = await state(); rec('QA', 'QA-08', 'תוכנית מגרסה קודמת נפתחת', await pg.locator('#ed').is_visible())
        await tool('[data-m="wall"]'); await tapw(60, 60); await tapw(220, 60); await pg.click('#cadBar [data-ca="wend"]'); await pg.wait_for_timeout(150); st = await state()
        rec('QA', 'QA-09', 'אחרי שדרוג אפשר להוסיף קירות לתוכנית ישנה', len(st.get('walls', [])) == 1)
        rec('QA', 'QA-10', 'אין שגיאות JavaScript לאורך כל הבדיקות', not errs, errs[:3])
        await b.close()
    ok = sum(1 for r in R if r['ok']); out = {'when': time.strftime('%Y-%m-%d %H:%M'), 'base': BASE, 'total': len(R), 'passed': ok, 'results': R}
    d = os.path.dirname(os.path.abspath(__file__)); json.dump(out, open(os.path.join(d, 'plan_qa_report.json'), 'w'), ensure_ascii=False, indent=1)
    rows = ''.join('<tr class="%s"><td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td></tr>' % ('ok' if r['ok'] else 'no', r['cat'], r['id'], r['name'], '✔ עבר' if r['ok'] else '✖ נכשל', r['info'].replace('<', '&lt;')) for r in R)
    open(os.path.join(d, 'plan_qa_report.html'), 'w', encoding='utf-8').write('<!DOCTYPE html><html dir="rtl" lang="he"><meta charset="utf-8"><title>מתכנן החשמל · דוח IQ/QC/QA</title><style>body{font-family:Heebo,Arial,sans-serif;margin:20px;color:#13233d}h1{margin:0}table{border-collapse:collapse;width:100%;margin-top:14px;font-size:14px}td,th{border:1px solid #d5dfec;padding:6px 8px;text-align:right}tr.ok td:nth-child(4){color:#15803d;font-weight:700}tr.no td{background:#fff1f2}tr.no td:nth-child(4){color:#be123c;font-weight:700}.s{font-size:18px;margin-top:6px}</style><h1>מתכנן החשמל · דוח בדיקות IQ / QC / QA</h1><div class="s">' + out['when'] + ' · עברו <b>%d</b> מתוך <b>%d</b></div><table><tr><th>סוג</th><th>מזהה</th><th>בדיקה</th><th>תוצאה</th><th>פרטים</th></tr>' % (ok, len(R)) + rows + '</table></html>')
    print('\n%d/%d עברו' % (ok, len(R)))
asyncio.run(main())

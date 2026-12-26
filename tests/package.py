import re, sqlite3, zipfile, json
from pathlib import Path
with zipfile.ZipFile("MoneyTrack.apk") as apk:
    assert apk.testzip() is None
    for path in Path("assets").iterdir():
        assert apk.read(path.as_posix()) == path.read_bytes()
    assert apk.read("classes.dex").startswith(b"dex\n")
    assert b"android.permission.INTERNET".decode().encode("utf-16le") not in apk.read("AndroidManifest.xml")
db = sqlite3.connect(":memory:")
def sql(file, prefix):
    return re.search('"('+prefix+'[^"]*)"',Path("src",file+".java").read_text("utf8"))[1]
db.execute(sql('Reminder','CREATE TABLE'))
read = sql('Reminder','WITH RECURSIVE')
write = sql('Main','INSERT OR REPLACE')
assert not db.execute(read).fetchall()
for n in (1,200000,200001,2400000):
    payload=json.dumps({'note': '\u20b1\U0001f331'*(n//2)},ensure_ascii=False)
    db.execute(write,(payload,))
    assert ''.join(x[0] for x in db.execute(read))==payload
print("APK contents and SQLite round trips passed")

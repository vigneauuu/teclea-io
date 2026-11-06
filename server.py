"""Teclario: local-first typing school. Python 3.11+, no third-party dependencies."""
import argparse, hashlib, hmac, json, mimetypes, os, re, secrets, sqlite3, threading, time
from contextlib import contextmanager
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from http.cookies import SimpleCookie, CookieError
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent
DB = Path(os.environ.get('TECLARIO_DB', ROOT / 'data' / 'teclario.sqlite3'))
LESSONS = [
 ('Anclas del teclado', 'Coloca los índices sobre F y J. Nota las marcas de relieve. Mantén las muñecas relajadas.', 'fj fj jf fj jj ff fj jf fj fj', 85),
 ('Fila de descanso', 'Los dedos descansan sobre A S D F y J K L. Cada dedo vuelve a su punto de partida.', 'asdf jkl asdf jkl fad lad sal falda sala', 88),
 ('Ritmo y espacio', 'Pulsa la barra espaciadora con un pulgar. Prioriza la precisión antes que la velocidad.', 'la sala da alas a la falda la sala da alas', 90),
 ('Fila superior', 'Sube un dedo a la vez y vuelve a la fila de descanso.', 'quiero que tu equipo pueda escribir y practicar', 90),
 ('Fila inferior', 'Mueve los dedos sin desplazar toda la mano. Evita mirar el teclado.', 'cada vez comienzo con calma y avanzo muy bien', 90),
 ('Mayúsculas', 'Utiliza Shift con la mano contraria a la letra que vas a escribir.', 'Mi teclado. Mi ritmo. Una nueva forma de aprender.', 92),
 ('Números', 'Busca los números sin tensar las manos. Esta prueba mezcla letras y cifras.', 'Tengo 2 manos, 10 dedos y 15 minutos para practicar.', 92),
 ('Puntuación', 'Presta atención a los espacios y las comas. Respira y conserva un ritmo cómodo.', 'Escribir bien es practicar, corregir y volver a intentar.', 93),
 ('Palabras completas', 'Lee una palabra por delante de tus dedos y evita correr.', 'Aprender algo nuevo requiere paciencia. Cada intento cuenta.', 94),
 ('Prueba de autonomía', 'Mantén la postura, mira la pantalla y encuentra un ritmo que puedas sostener.', 'Hoy escribo con confianza. Mis manos conocen el camino y cada palabra llega con mayor claridad.', 95),
]
RATE = {}; RATE_LOCK = threading.Lock()

@contextmanager
def connect():
    c = sqlite3.connect(DB, timeout=10); c.row_factory = sqlite3.Row
    c.execute('PRAGMA foreign_keys=ON')
    try:
        with c: yield c
    finally: c.close()

def init_db():
    DB.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    if os.name=='posix' and DB.parent==ROOT/'data': DB.parent.chmod(0o700)
    with connect() as c:
        c.executescript('''
        PRAGMA journal_mode=WAL;
        CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, username TEXT NOT NULL UNIQUE COLLATE NOCASE, password TEXT NOT NULL, created INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, csrf TEXT NOT NULL, expires INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS preferences(user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, payload TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS attempts(id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, lesson INTEGER NOT NULL, accuracy REAL NOT NULL, wpm REAL NOT NULL, passed INTEGER NOT NULL, created INTEGER NOT NULL);
        CREATE INDEX IF NOT EXISTS attempts_user ON attempts(user_id,lesson);
        ''')
    if os.name=='posix': DB.chmod(0o600)

def hash_password(password, salt=None):
    salt = salt or secrets.token_hex(16)
    digest = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt), n=2**17, r=8, p=1, maxmem=256*1024*1024).hex()
    return f'scrypt${salt}${digest}'

def check_password(password, encoded):
    try:
        _, salt, _ = encoded.split('$'); return hmac.compare_digest(hash_password(password, salt), encoded)
    except (ValueError, TypeError): return False

def public_lessons():
    return [dict(id=i, title=x[0], instruction=x[1], text=x[2], target=x[3]) for i,x in enumerate(LESSONS)]

class Handler(BaseHTTPRequestHandler):
    server_version = 'Teclario'
    def log_message(self, *_): pass  # no usernames, passwords or cookies in access logs
    def send(self, status, payload, cookie=None):
        raw=json.dumps(payload, ensure_ascii=False).encode()
        self.send_response(status); self.send_header('Content-Type','application/json; charset=utf-8')
        self.send_header('Content-Length',str(len(raw))); self.send_header('Cache-Control','no-store')
        self.send_header('X-Content-Type-Options','nosniff')
        if cookie: self.send_header('Set-Cookie',cookie)
        self.end_headers(); self.wfile.write(raw)
    def cookie(self, token, clear=False):
        secure='; Secure' if os.environ.get('TECLARIO_SECURE_COOKIE')=='1' else ''
        return f'teclario={token}; HttpOnly; SameSite=Lax; Path=/; Max-Age={0 if clear else 604800}{secure}'
    def session(self):
        try:
            cookies=SimpleCookie(self.headers.get('Cookie','')); raw=cookies['teclario'].value
            digest=hashlib.sha256(raw.encode()).hexdigest()
            with connect() as c:
                row=c.execute('SELECT s.*,u.username FROM sessions s JOIN users u ON u.id=s.user_id WHERE token=? AND expires>?',(digest,int(time.time()))).fetchone()
            return row
        except (KeyError, ValueError, CookieError): return None
    def snapshot(self,s):
        with connect() as c:
            attempts=[dict(r) for r in c.execute('SELECT lesson,MAX(passed) AS passed,MAX(accuracy) AS accuracy,MAX(wpm) AS wpm,COUNT(*) AS attempts FROM attempts WHERE user_id=? GROUP BY lesson',(s['user_id'],))]
            row=c.execute('SELECT payload FROM preferences WHERE user_id=?',(s['user_id'],)).fetchone()
        return dict(user=dict(username=s['username']),csrf=s['csrf'],progress=attempts,preferences=json.loads(row[0]) if row else {})
    def allowed_host(self):
        return urlparse('http://'+self.headers.get('Host','')).hostname in ('localhost','127.0.0.1')
    def do_GET(self):
        if not self.allowed_host():return self.send(403,dict(error='Huésped no autorizado.'))
        path=urlparse(self.path).path
        if path=='/api/lessons': return self.send(200,dict(lessons=public_lessons()))
        if path=='/api/session':
            s=self.session(); return self.send(200,self.snapshot(s) if s else dict(user=None))
        if path.startswith('/api/'): return self.send(404,dict(error='Ruta inexistente.'))
        file=(ROOT/'web'/('index.html' if path=='/' else path.lstrip('/'))).resolve()
        if not file.is_relative_to((ROOT/'web').resolve()) or not file.is_file(): return self.send(404,dict(error='Archivo inexistente.'))
        raw=file.read_bytes(); self.send_response(200)
        self.send_header('Content-Type',mimetypes.guess_type(file)[0] or 'application/octet-stream')
        self.send_header('Content-Length',str(len(raw)));self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'")
        self.end_headers();self.wfile.write(raw)
    def do_POST(self):
        try: self.post()
        except (ValueError, TypeError, KeyError, json.JSONDecodeError): self.send(400,dict(error='Los datos no tienen el formato esperado.'))
        except sqlite3.Error: self.send(503,dict(error='No se pudo guardar. Inténtalo de nuevo.'))
    def post(self):
        if not self.allowed_host():return self.send(403,dict(error='Huésped no autorizado.'))
        # Browser requests must originate on this exact host; JSON prevents form POSTs.
        origin=self.headers.get('Origin'); host=self.headers.get('Host','')
        if origin and origin not in (f'http://{host}',f'https://{host}'):
            return self.send(403,dict(error='Origen no autorizado.'))
        if self.headers.get('Content-Type','').split(';')[0]!='application/json': return self.send(415,dict(error='Se requiere JSON.'))
        size=int(self.headers.get('Content-Length','0'))
        if size<2 or size>20000:return self.send(413,dict(error='Solicitud demasiado grande.'))
        body=json.loads(self.rfile.read(size)); path=urlparse(self.path).path
        if not isinstance(body,dict):raise ValueError()
        if path in ('/api/register','/api/login'):
            with RATE_LOCK:
                now=time.time(); key=self.client_address[0]
                recent=[x for x in RATE.get(key,[]) if x>now-60]
                if len(recent)>=12:return self.send(429,dict(error='Demasiados intentos. Espera un minuto.'))
                RATE[key]=recent+[now]
            name=body.get('username',''); password=body.get('password','')
            if not isinstance(name,str) or not isinstance(password,str):raise ValueError()
            name=name.strip().lower()
            if not re.fullmatch('[a-z0-9_]{3,24}',name) or not 10<=len(password)<=128:
                return self.send(400,dict(error='Usuario: 3–24 letras, números o _. Contraseña: 10–128 caracteres.'))
            with connect() as c:
                row=c.execute('SELECT * FROM users WHERE username=?',(name,)).fetchone()
                if path=='/api/register':
                    if row:return self.send(409,dict(error='Ese nombre ya está ocupado. Elige otro.'))
                    try:
                        uid=c.execute('INSERT INTO users(username,password,created) VALUES(?,?,?)',(name,hash_password(password),int(time.time()))).lastrowid
                    except sqlite3.IntegrityError:return self.send(409,dict(error='Ese nombre ya está ocupado.'))
                else:
                    valid=check_password(password,row['password']) if row else check_password(password,'scrypt$'+'00'*16+'$'+'00'*64)
                    if not valid:return self.send(401,dict(error='Usuario o contraseña incorrectos.'))
                    uid=row['id']
                token=secrets.token_urlsafe(32); csrf=secrets.token_urlsafe(32)
                c.execute('DELETE FROM sessions WHERE expires<=?',(int(time.time()),))
                c.execute('INSERT INTO sessions VALUES(?,?,?,?)',(hashlib.sha256(token.encode()).hexdigest(),uid,csrf,int(time.time())+604800))
            return self.send(200,dict(ok=True),self.cookie(token))
        s=self.session()
        if not s:return self.send(401,dict(error='Inicia sesión para guardar tu avance.'))
        if not hmac.compare_digest(self.headers.get('X-CSRF-Token',''),s['csrf']):return self.send(403,dict(error='Sesión desactualizada. Recarga la página.'))
        if path=='/api/logout':
            with connect() as c:c.execute('DELETE FROM sessions WHERE token=?',(s['token'],))
            return self.send(200,dict(ok=True),self.cookie('',True))
        if path=='/api/preferences':
            if len(json.dumps(body))>16000:raise ValueError()
            if 'geometry' in body and body['geometry'] not in ('ansi','iso'):raise ValueError()
            if 'sound' in body and type(body['sound'])!=bool:raise ValueError()
            if not isinstance(body.get('layout',''),str) or not isinstance(body.get('custom',{}),dict):raise ValueError()
            if any(not isinstance(k,str) or not isinstance(v,str) or len(k)>40 or len(v)>8 for k,v in body.get('custom',{}).items()):raise ValueError()
            with connect() as c:c.execute('INSERT INTO preferences VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET payload=excluded.payload',(s['user_id'],json.dumps(body)))
            return self.send(200,dict(ok=True))
        if path=='/api/attempt':
            lesson=body['lesson']; total=body['total']; errors=body['errors']; duration=body['duration']
            if type(lesson)!=int or lesson not in range(len(LESSONS)) or type(total)!=int or total!=len(LESSONS[lesson][2]) or type(errors)!=int or not 0<=errors<=10000 or not isinstance(duration,(int,float)) or not 1<=duration<=86400:raise ValueError()
            with connect() as c:
                if lesson and not c.execute('SELECT 1 FROM attempts WHERE user_id=? AND lesson=? AND passed=1',(s['user_id'],lesson-1)).fetchone():return self.send(403,dict(error='Completa primero la lección anterior.'))
                accuracy=round(100*total/(total+errors),1); wpm=round(total/5/(duration/60),1); passed=accuracy>=LESSONS[lesson][3]
                c.execute('INSERT INTO attempts(user_id,lesson,accuracy,wpm,passed,created) VALUES(?,?,?,?,?,?)',(s['user_id'],lesson,accuracy,wpm,int(passed),int(time.time())))
            return self.send(200,dict(accuracy=accuracy,wpm=wpm,passed=passed))
        return self.send(404,dict(error='Ruta inexistente.'))

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--port',type=int,default=8765);args=parser.parse_args()
    init_db();server=ThreadingHTTPServer(('127.0.0.1',args.port),Handler)
    print(f'Teclario listo: http://127.0.0.1:{args.port}',flush=True)
    try: server.serve_forever()
    except KeyboardInterrupt: pass
    finally: server.server_close()
if __name__=='__main__':main()

"""HTTP integration tests. Temporary database, real cookies, no external dependencies."""
import hashlib
import http.client
import json
from pathlib import Path
import tempfile
import threading
import unittest
import server

class APITest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp=tempfile.TemporaryDirectory()
        server.DB=Path(cls.tmp.name)/'test.sqlite3'
        server.init_db()
        cls.http=server.ThreadingHTTPServer(('127.0.0.1',0),server.Handler)
        cls.thread=threading.Thread(target=cls.http.serve_forever,daemon=True);cls.thread.start()
        cls.port=cls.http.server_port
    @classmethod
    def tearDownClass(cls):
        cls.http.shutdown();cls.http.server_close();cls.thread.join();cls.tmp.cleanup()
    def setUp(self):
        server.RATE.clear()
        with server.connect() as c:
            c.execute('DELETE FROM users')
        self.cookie='';self.csrf=''
    def request(self,path,body=None,headers=None):
        h={'Content-Type':'application/json','Cookie':self.cookie,'X-CSRF-Token':self.csrf}
        h.update(headers or {})
        conn=http.client.HTTPConnection('127.0.0.1',self.port)
        conn.request('POST' if body is not None else 'GET',path,json.dumps(body) if body is not None else None,h)
        r=conn.getresponse();data=r.read();cookie=r.getheader('Set-Cookie')
        if cookie:self.cookie=cookie.split(';')[0]
        status=r.status;conn.close()
        try:decoded=json.loads(data)
        except ValueError:decoded=data.decode()
        return status,decoded,cookie
    def register(self,name='learner'):
        status,_,cookie=self.request('/api/register',{'username':name,'password':'A-testing-password-01'})
        self.assertEqual(status,200)
        self.assertIn('HttpOnly',cookie);self.assertIn('SameSite=Lax',cookie)
        status,data,_=self.request('/api/session');self.assertEqual(status,200)
        self.csrf=data['csrf'];return data
    def attempt(self,lesson=0,errors=0):
        return self.request('/api/attempt',{'lesson':lesson,'total':len(server.LESSONS[lesson][2]),'errors':errors,'duration':30})
    def test_registration_unique_and_password_storage(self):
        self.register()
        self.assertEqual(self.request('/api/register',{'username':'LEARNER','password':'A-testing-password-01'})[0],409)
        with server.connect() as c:
            row=c.execute('SELECT password FROM users').fetchone()
            self.assertTrue(row[0].startswith('scrypt$'));self.assertNotIn('A-testing',row[0])
            token=c.execute('SELECT token FROM sessions').fetchone()[0]
            self.assertEqual(token,hashlib.sha256(self.cookie.split('=',1)[1].encode()).hexdigest())
    def test_login_logout_and_progress_survives(self):
        self.register();self.assertEqual(self.attempt()[0],200)
        old_cookie=self.cookie
        self.assertEqual(self.request('/api/logout',{})[0],200)
        self.cookie=old_cookie
        self.assertIsNone(self.request('/api/session')[1]['user'])
        self.assertEqual(self.request('/api/login',{'username':'LEARNER','password':'A-testing-password-01'})[0],200)
        snap=self.request('/api/session')[1]
        self.assertTrue(snap['progress'][0]['passed'])
    def test_wrong_password_and_invalid_username(self):
        self.register();self.cookie=''
        self.assertEqual(self.request('/api/login',{'username':'learner','password':'wrong-password'})[0],401)
        self.assertEqual(self.request('/api/register',{'username':'<script>','password':'long-enough-password'})[0],400)
    def test_csrf_origin_and_host(self):
        self.register()
        self.assertEqual(self.request('/api/preferences',{'layout':'es'},headers={'X-CSRF-Token':''})[0],403)
        self.assertEqual(self.request('/api/preferences',{'layout':'es'},headers={'Origin':'https://example.org'})[0],403)
        self.assertEqual(self.request('/api/session',headers={'Host':'evil.example'})[0],403)
    def test_user_data_isolation_and_preferences(self):
        self.register('alice');self.assertEqual(self.request('/api/preferences',{'layout':'es','custom':{'Semicolon':'ñ'},'sound':False})[0],200)
        self.attempt();alice_cookie=self.cookie
        self.register('bob')
        snap=self.request('/api/session')[1]
        self.assertEqual(snap['preferences'],{});self.assertEqual(snap['progress'],[])
        self.cookie=alice_cookie;snap=self.request('/api/session')[1]
        self.assertEqual(snap['preferences']['custom']['Semicolon'],'ñ')
        self.assertEqual(len(snap['progress']),1)
    def test_lesson_lock_fail_and_pass(self):
        self.register();self.assertEqual(self.attempt(1)[0],403)
        self.assertFalse(self.attempt(errors=100)[1]['passed'])
        self.assertEqual(self.attempt(1)[0],403)
        result=self.attempt()[1];self.assertTrue(result['passed']);self.assertEqual(result['accuracy'],100)
        self.assertEqual(self.attempt(1)[0],200)
        for lesson in range(2,len(server.LESSONS)):
            self.assertEqual(self.attempt(lesson)[0],200)
        self.assertEqual(len(self.request('/api/session')[1]['progress']),len(server.LESSONS))
    def test_request_validation_and_static_boundary(self):
        self.assertEqual(self.request('/api/attempt',{})[0],401)
        self.assertEqual(self.request('/../server.py')[0],404)
        self.assertEqual(self.request('/data/teclario.sqlite3')[0],404)
        self.register()
        self.assertEqual(self.request('/api/attempt',{'lesson':0,'total':999,'errors':0,'duration':30})[0],400)
        self.assertEqual(self.request('/api/preferences',{'custom':{'KeyA':42}})[0],400)
    def test_rate_limit(self):
        for _ in range(12):
            self.assertEqual(self.request('/api/login',{'username':'','password':''})[0],400)
        self.assertEqual(self.request('/api/login',{'username':'','password':''})[0],429)

if __name__=='__main__':unittest.main()

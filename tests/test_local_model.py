"""Offline contract/security tests; only synthetic strings and loopback stubs."""
import contextlib
import http.client
import importlib.util
import json
import os
import socket
from pathlib import Path
import threading
import time
import unittest
import unittest.mock

spec = importlib.util.spec_from_file_location('local_model', Path(__file__).resolve().parents[1] / 'tools/local_model.py')
local = importlib.util.module_from_spec(spec)
spec.loader.exec_module(local)


@contextlib.contextmanager
def running(server):
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        yield server
    finally:
        server.shutdown()
        server.server_close()
        thread.join()


class LocalModelTests(unittest.TestCase):
    def setUp(self):
        self.calls = []
        self.answer = {'index': 1}
        self.status = 200
        self.delay = 0
        self.raw_response = None
        owner = self

        class Stub(local.BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass

            def do_POST(self):
                owner.calls.append((self.path, json.loads(self.rfile.read(int(self.headers['Content-Length'])))))
                time.sleep(owner.delay)
                self.send_response(owner.status)
                self.send_header('Location', 'http://example.invalid/leak')
                self.end_headers()
                body = json.dumps({'done': True, 'message': {'content': json.dumps(owner.answer)}}).encode()
                if owner.raw_response is not None:
                    body = owner.raw_response
                try:
                    self.wfile.write(body)
                except OSError:
                    pass

        self.stub = self.enterContext(running(local.ThreadingHTTPServer(('127.0.0.1', 0), Stub)))
        self.site = self.enterContext(running(local.make_server('test:small', 0, self.stub.server_port)))
        status, body = self.request('GET', '/')
        self.assertEqual(status, 200)
        self.token = body.decode().split('data-token="')[1].split('"')[0]

    def request(self, method, path, body=None, headers=None):
        connection = http.client.HTTPConnection('127.0.0.1', self.site.server_port, timeout=3)
        try:
            connection.request(method, path, body, headers or {})
            response = connection.getresponse()
            return response.status, response.read()
        finally:
            connection.close()

    def post(self, value=None, **overrides):
        headers = {'Origin': f'http://127.0.0.1:{self.site.server_port}',
                   'X-MR-Token': self.token, 'Content-Type': 'application/json'}
        headers.update(overrides)
        return self.request('POST', '/__mr/rank', json.dumps(value or {'choices': ['候选甲', '候选乙']}), headers)

    def test_valid_and_no_automatic_send(self):
        self.assertEqual(self.calls, [])
        with unittest.mock.patch.dict(os.environ, {'HTTP_PROXY': 'http://127.0.0.1:1', 'ALL_PROXY': 'http://127.0.0.1:1'}):
            status, body = self.post()
        self.assertEqual((status, json.loads(body)), (200, {'index': 1}))
        path, payload = self.calls[0]
        self.assertEqual(path, '/api/chat')
        self.assertFalse(payload['stream'])
        self.assertEqual(payload['format']['properties']['index']['maximum'], 1)
        self.assertEqual(json.loads(payload['messages'][1]['content']), ['候选甲', '候选乙'])
        self.assertEqual(set(payload), {'model', 'stream', 'format', 'messages', 'options'})

    def test_security_and_path_bounds(self):
        for header in ({'Host': 'evil.invalid'}, {'Origin': 'https://evil.invalid'}, {'X-MR-Token': 'wrong'}):
            self.assertEqual(self.post(**header)[0], 403)
        for path in ('/../README.md', '/%2e%2e/README.md', '/%5c../README.md',
                     '/index.html:secret', '/%00index.html', 'http://evil.invalid/', '/missing'):
            self.assertNotEqual(self.request('GET', path)[0], 200)
        self.assertEqual(self.calls, [])

    def test_ipv4_and_static_mime_without_registry(self):
        self.assertEqual(self.site.address_family, socket.AF_INET)
        self.assertEqual(self.site.server_address[0], '127.0.0.1')
        self.assertEqual(self.stub.server_address[0], '127.0.0.1')
        for suffix, expected in local.STATIC_TYPES.items():
            target = next(local.DOCS.rglob('*' + suffix))
            connection = http.client.HTTPConnection('127.0.0.1', self.site.server_port, timeout=3)
            try:
                with unittest.mock.patch.object(local.mimetypes, 'guess_type', return_value=('text/plain', None)):
                    connection.request('GET', '/' + target.relative_to(local.DOCS).as_posix())
                    response = connection.getresponse()
                    self.assertEqual(response.status, 200)
                    self.assertEqual(response.getheader('Content-Type'), expected)
                    self.assertEqual(response.getheader('X-Content-Type-Options'), 'nosniff')
                    response.read()
            finally:
                connection.close()

    def test_reject_inputs(self):
        for value in ({'choices': ['a']}, {'choices': ['a', 'a']}, {'choices': ['a', 'b\n']},
                      {'choices': ['a', 'x' * 97]}, {'choices': ['a', 2]},
                      {'choices': ['a', 'b'], 'url': 'http://evil.invalid'}, {'choices': ['a', '\ud800']}):
            self.assertEqual(self.post(value)[0], 400)
        self.assertEqual(self.post({'choices': ['x' * 5000, 'b']})[0], 413)
        self.assertEqual(self.calls, [])

    def test_invalid_model_outputs_are_generic(self):
        for answer in ({'index': True}, {'index': -1}, {'index': 2}, {'index': 0, 'text': 'SECRET'}, ['SECRET'], 'SECRET'):
            self.answer = answer
            status, body = self.post()
            self.assertEqual(status, 502)
            self.assertEqual(json.loads(body), {'error': 'Request unavailable'})

    def test_redirect_is_not_followed(self):
        self.status = 302
        self.assertEqual(self.post()[0], 502)
        self.assertEqual(len(self.calls), 1)

    def test_timeout(self):
        self.delay = .15
        with self.assertRaises((OSError, TimeoutError, http.client.HTTPException)):
            local.rank('test:small', self.stub.server_port, ['a', 'b'], timeout=.03)

    def test_malformed_and_oversize_upstream(self):
        for raw in (b'[]', b'not json', b'{"done":true}', b'\xff', b'x' * (local.MAX_RESPONSE + 1),
                    b'{"done":true,"message":{"content":"{\\"index\\":0,\\"index\\":1}"}}'):
            self.raw_response = raw
            status, body = self.post()
            self.assertEqual(status, 502)
            self.assertEqual(json.loads(body), {'error': 'Request unavailable'})

    def test_timeout_endpoint_is_generic(self):
        self.delay = .15
        original = local.rank
        with unittest.mock.patch.object(local, 'rank', lambda model, port, choices: original(model, port, choices, .03)):
            status, body = self.post()
        self.assertEqual(status, 502)
        self.assertEqual(json.loads(body), {'error': 'Request unavailable'})

    def test_cloud_names_and_duplicate_json(self):
        for name in ('foo-cloud', 'foo:cloud', 'https://host/model', 'host/model', 'foo:remote', 'ollama.com:foo', '../secret'):
            with self.assertRaises(ValueError):
                local.model_name(name)
        with self.assertRaises(ValueError):
            local.choices_from('{"choices":["a","b"],"choices":["c","d"]}')


if __name__ == '__main__':
    unittest.main()

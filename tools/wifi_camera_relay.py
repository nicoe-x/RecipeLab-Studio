#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Recipe Lab Studio · 电脑浏览器连接索尼相机 Wi-Fi 本地转发助手 (零第三方依赖)
用法：
1. 索尼相机打开 RecipeLab -> MENU -> 传到手机 / 同步配方，电脑 Wi-Fi 连上相机屏幕显示的热点；
2. 双击或在终端运行：py 电脑连相机Wi-Fi助手.py
3. 浏览器会自动打开 http://127.0.0.1:8787 ，在「相机连接」里点「连接真实相机」即可免跨域无线导 RAW 原片与同步配方！
"""
import os
import urllib.request
import urllib.error
import webbrowser
from http.server import HTTPServer, BaseHTTPRequestHandler

CAMERA_BASE = "http://192.168.122.1:8080"
LOCAL_PORT = 8787
HERE = os.path.dirname(os.path.abspath(__file__))
HTML_FILE = os.path.join(HERE, "RecipeLab-Studio.html")


class CameraProxyHandler(BaseHTTPRequestHandler):
    def _send_cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, HEAD, PUT, DELETE, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "*")
        self.send_header("Access-Control-Expose-Headers", "X-Orientation, Content-Length, Content-Range")
        self.send_header("Access-Control-Allow-Private-Network", "true")

    def do_OPTIONS(self):
        self.send_response(204)
        self._send_cors()
        self.end_headers()

    def _proxy(self, method):
        if method == "GET" and self.path in ("/", "/index.html", "/RecipeLab-Studio.html"):
            if os.path.exists(HTML_FILE):
                data = open(HTML_FILE, "rb").read()
                # Point default camHost input automatically to local proxy
                data = data.replace(b'value="http://192.168.122.1:8080"', b'value="http://127.0.0.1:8787"')
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(data)))
                self._send_cors()
                self.end_headers()
                self.wfile.write(data)
                return

        length = int(self.headers.get("Content-Length", "0") or "0")
        body = self.rfile.read(length) if length > 0 else None
        target_url = CAMERA_BASE + self.path
        req = urllib.request.Request(target_url, data=body, method=method)
        if "Range" in self.headers:
            req.add_header("Range", self.headers["Range"])
        try:
            with urllib.request.urlopen(req, timeout=25) as resp:
                self.send_response(resp.status)
                for k, v in resp.getheaders():
                    if k.lower() not in ("connection", "transfer-encoding", "access-control-allow-origin"):
                        self.send_header(k, v)
                self._send_cors()
                self.end_headers()
                while True:
                    chunk = resp.read(65536)
                    if not chunk:
                        break
                    self.wfile.write(chunk)
        except urllib.error.HTTPError as e:
            err_body = e.read()
            self.send_response(e.code)
            self._send_cors()
            self.end_headers()
            if err_body:
                self.wfile.write(err_body)
        except Exception as e:
            msg = ('{"error":"无法连接相机 192.168.122.1:8080，请确认电脑 Wi-Fi 已连上相机热点 (' + str(e) + ')"}').encode("utf-8")
            self.send_response(502)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(msg)))
            self._send_cors()
            self.end_headers()
            self.wfile.write(msg)

    def do_GET(self): self._proxy("GET")
    def do_HEAD(self): self._proxy("HEAD")
    def do_PUT(self): self._proxy("PUT")
    def do_DELETE(self): self._proxy("DELETE")


if __name__ == "__main__":
    url = f"http://127.0.0.1:{LOCAL_PORT}"
    print(f"Recipe Lab Studio 本地相机转发服务已启动: {url} -> {CAMERA_BASE}")
    try:
        webbrowser.open(url)
    except Exception:
        pass
    HTTPServer(("127.0.0.1", LOCAL_PORT), CameraProxyHandler).serve_forever()

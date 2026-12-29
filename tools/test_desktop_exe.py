import os
import sys
import json
import time
import shutil
import struct
import subprocess
import threading
import urllib.request
from http.server import HTTPServer, BaseHTTPRequestHandler

EXE_SRC = r"h:\索尼A6000\RecipeLab-Studio.exe"
TEST_DIR = r"C:\Users\Nicoe\.gemini\antigravity\brain\d8a17603-ad97-489e-9025-ebecf41e883c\scratch\test_exe_sandbox"


def verify_pe_gui_subsystem(exe_path):
    with open(exe_path, "rb") as f:
        data = f.read(4096)
    assert data[:2] == b"MZ", "Not a valid PE MZ executable"
    pe_off = struct.unpack_from("<I", data, 0x3C)[0]
    assert data[pe_off:pe_off + 4] == b"PE\x00\x00", "Missing PE signature"
    # Optional header starts at pe_off + 24; Subsystem is at offset 68 inside PE32+ Optional Header
    opt_off = pe_off + 24
    magic = struct.unpack_from("<H", data, opt_off)[0]
    assert magic == 0x20B, f"Expected PE32+ (x64), got {hex(magic)}"
    subsystem = struct.unpack_from("<H", data, opt_off + 68)[0]
    assert subsystem == 2, f"Expected IMAGE_SUBSYSTEM_WINDOWS_GUI (2), got {subsystem}"
    print(f"1. PE64 header verified: Subsystem=WINDOWS_GUI (no console black box), size={os.path.getsize(exe_path):,} bytes")


class MockCameraHandler(BaseHTTPRequestHandler):
    store = {}
    arw_payload = b"SONY_ARW_RAW_BINARY_" + (b"\x5a\xa5" * 40960)

    def log_message(self, *args):
        pass

    def do_GET(self):
        if self.path == "/api/info":
            body = json.dumps({"app": "recipe-lab", "protocol": 1, "model": "ILCE-6000", "name": "Sony a6000 RealTest"}).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(body)
        elif self.path == "/files/DCIM/100MSDCF/DSC09999.ARW":
            self.send_response(200)
            self.send_header("Content-Type", "application/octet-stream")
            self.send_header("Content-Length", str(len(self.arw_payload)))
            self.end_headers()
            self.wfile.write(self.arw_payload)
        else:
            self.send_response(404)
            self.end_headers()

    def do_PUT(self):
        ln = int(self.headers.get("Content-Length", "0"))
        MockCameraHandler.store[self.path] = self.rfile.read(ln).decode("utf-8")
        body = json.dumps({"ok": True, "path": self.path}).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(body)


def http_req(url, method="GET", body=None, headers=None):
    req = urllib.request.Request(url, data=body, method=method, headers=headers or {})
    with urllib.request.urlopen(req, timeout=10) as r:
        return r.status, r.read()


def main():
    verify_pe_gui_subsystem(EXE_SRC)

    if os.path.exists(TEST_DIR):
        shutil.rmtree(TEST_DIR)
    os.makedirs(TEST_DIR, exist_ok=True)
    sandbox_exe = os.path.join(TEST_DIR, "RecipeLab-Studio.exe")
    shutil.copyfile(EXE_SRC, sandbox_exe)

    # Start Mock Sony A6000 Camera server
    cam_srv = HTTPServer(("127.0.0.1", 0), MockCameraHandler)
    cam_port = cam_srv.server_address[1]
    cam_base = f"http://127.0.0.1:{cam_port}"
    threading.Thread(target=cam_srv.serve_forever, daemon=True).start()

    # Launch RecipeLab-Studio.exe internal engine
    app_port = 18796
    proc = subprocess.Popen([sandbox_exe, "-headless-port", str(app_port)], cwd=TEST_DIR)
    app_base = f"http://127.0.0.1:{app_port}"
    try:
        # Wait for server ready
        for _ in range(30):
            try:
                st, html_bytes = http_req(app_base + "/")
                if st == 200:
                    break
            except Exception:
                time.sleep(0.15)
        else:
            raise RuntimeError("Desktop server did not start in time")

        assert b'window.__RL_DESKTOP__={"version":"2.0"}' in html_bytes, "Desktop injection missing"
        print(f"2. Embedded Studio UI served OK ({len(html_bytes):,} bytes) with __RL_DESKTOP__ injected.")

        # Test net-check against mock camera
        st, nc_bytes = http_req(f"{app_base}/__desktop/net-check?target={cam_base}")
        nc = json.loads(nc_bytes)
        assert nc["cameraReachable"] is True and nc["cameraName"] == "Sony a6000 RealTest", f"Unexpected net-check: {nc}"
        print("3. /__desktop/net-check live camera detection verified:", nc["cameraName"])

        # Test integrated Wi-Fi proxy GET & PUT
        st, info_b = http_req(f"{app_base}/__camera_proxy/api/info", headers={"X-Camera-Base": cam_base})
        assert json.loads(info_b)["model"] == "ILCE-6000"
        yml_sample = "format: 2\nname: Kodak Portra 400\nstyle: portrait\n"
        st, put_b = http_req(
            f"{app_base}/__camera_proxy/files/RECIPES/PORTRA4.YML",
            method="PUT",
            body=yml_sample.encode("utf-8"),
            headers={"X-Camera-Base": cam_base, "Content-Type": "text/yaml"},
        )
        assert MockCameraHandler.store.get("/files/RECIPES/PORTRA4.YML") == yml_sample
        print("4. /__camera_proxy GET & PUT bidirectional Wi-Fi forwarding verified.")

        # Test streaming camera original (.ARW) download
        dl_req = json.dumps({"baseUrl": cam_base, "remotePath": "DCIM/100MSDCF/DSC09999.ARW", "fileName": "DSC09999.ARW"}).encode()
        st, dl_b = http_req(f"{app_base}/__desktop/camera-download", method="POST", body=dl_req, headers={"Content-Type": "application/json"})
        dl_res = json.loads(dl_b)
        assert os.path.exists(dl_res["savedPath"])
        assert open(dl_res["savedPath"], "rb").read() == MockCameraHandler.arw_payload
        print("5. /__desktop/camera-download streaming 80KB ARW verified ->", dl_res["savedPath"])

        # Test native save for .jpg and .cube + auto-backup JSON
        st, sv_b = http_req(f"{app_base}/__desktop/save", method="POST", body=b"\xff\xd8\xff\xd9", headers={"X-File-Name": "Test_PORTRA.jpg"})
        sv_res = json.loads(sv_b)
        assert os.path.exists(sv_res["savedPath"])
        print("6. /__desktop/save photo export verified ->", sv_res["savedPath"])

        bk_payload = json.dumps({"version": 1, "recipes": [{"name": "My Film 1"}]}).encode()
        http_req(f"{app_base}/__desktop/auto-backup", method="POST", body=bk_payload)
        _, bk_read = http_req(f"{app_base}/__desktop/auto-backup")
        assert json.loads(bk_read)["recipes"][0]["name"] == "My Film 1"
        print("7. /__desktop/auto-backup disk JSON mirror verified.")

        # Test direct Sony SD card 8.3 collision-safe writer
        mock_sd = os.path.join(TEST_DIR, "MockSD")
        os.makedirs(mock_sd, exist_ok=True)
        sd_req = json.dumps({
            "drive": mock_sd,
            "items": [
                {"name": "Kodak Portra 160", "stem": "KODAKPOR", "yml": "format: 2\nname: Kodak Portra 160\n"},
                {"name": "Kodak Portra 400", "stem": "KODAKPOR", "yml": "format: 2\nname: Kodak Portra 400 # v1\n"},
                {"name": "Kodak Portra 800", "stem": "KODAKPOR", "yml": "format: 2\nname: Kodak Portra 800\n"},
            ]
        }).encode()
        _, sd_b = http_req(f"{app_base}/__desktop/write-sd-recipes", method="POST", body=sd_req)
        sd_res = json.loads(sd_b)
        assert sd_res["files"] == ["KODAKPOR.YML", "KODAKPO2.YML", "KODAKPO3.YML"], f"Got {sd_res}"
        # Update Kodak Portra 400 in-place
        sd_req2 = json.dumps({
            "drive": mock_sd,
            "items": [{"name": "Kodak Portra 400", "stem": "KODAKPOR", "yml": "format: 2\nname: Kodak Portra 400 # updated\n"}]
        }).encode()
        _, sd_b2 = http_req(f"{app_base}/__desktop/write-sd-recipes", method="POST", body=sd_req2)
        assert json.loads(sd_b2)["files"] == ["KODAKPO2.YML"]
        print("8. /__desktop/write-sd-recipes 8.3 collision & in-place update verified:", sd_res["files"])

    finally:
        proc.terminate()
        try:
            proc.wait(timeout=3)
        except Exception:
            proc.kill()
        cam_srv.shutdown()
        shutil.rmtree(TEST_DIR, ignore_errors=True)

    print("ALL DESKTOP EXE INTEGRATION TESTS PASSED!")


if __name__ == "__main__":
    main()

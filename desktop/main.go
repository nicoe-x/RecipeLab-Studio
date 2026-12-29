package main

import (
	"bytes"
	"context"
	_ "embed"
	"encoding/json"
	"flag"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
	"syscall"
	"time"
	"unsafe"

	"github.com/jchv/go-webview2"
)

//go:embed RecipeLab-Studio.html
var embeddedHTML []byte

var (
	kernel32               = syscall.NewLazyDLL("kernel32.dll")
	procGetDriveTypeW      = kernel32.NewProc("GetDriveTypeW")
	comdlg32               = syscall.NewLazyDLL("comdlg32.dll")
	procGetSaveFileNameW   = comdlg32.NewProc("GetSaveFileNameW")
	dwmapi                 = syscall.NewLazyDLL("dwmapi.dll")
	procDwmSetWindowAttrib = dwmapi.NewProc("DwmSetWindowAttribute")
)

type openFileNameW struct {
	lStructSize       uint32
	hwndOwner          uintptr
	hInstance         uintptr
	lpstrFilter       *uint16
	lpstrCustomFilter *uint16
	nMaxCustFilter    uint32
	nFilterIndex      uint32
	lpstrFile         *uint16
	nMaxFile          uint32
	lpstrFileTitle    *uint16
	nMaxFileTitle     uint32
	lpstrInitialDir   *uint16
	lpstrTitle        *uint16
	flags             uint32
	nFileOffset       uint16
	nFileExtension    uint16
	lpstrDefExt       *uint16
	lCustData         uintptr
	lpfnHook          uintptr
	lpTemplateName    *uint16
	pvReserved        unsafe.Pointer
	dwReserved        uint32
	flagsEx           uint32
}

var mainHWND uintptr
var exportRootDir string

func initExportRootDir() string {
	exePath, err := os.Executable()
	if err == nil {
		exeDir := filepath.Dir(exePath)
		cand := filepath.Join(exeDir, "RecipeLab导出")
		if os.MkdirAll(cand, 0755) == nil {
			testFile := filepath.Join(cand, ".write_test")
			if errW := os.WriteFile(testFile, []byte("ok"), 0644); errW == nil {
				_ = os.Remove(testFile)
				return cand
			}
		}
	}
	home, _ := os.UserHomeDir()
	fallback := filepath.Join(home, "Pictures", "RecipeLab导出")
	_ = os.MkdirAll(fallback, 0755)
	return fallback
}

func enableDarkTitleBar(hwnd uintptr) {
	if hwnd == 0 {
		return
	}
	val := int32(1)
	// Attribute 20 = DWMWA_USE_IMMERSIVE_DARK_MODE (Windows 10 20H1+ & Windows 11)
	_, _, _ = procDwmSetWindowAttrib.Call(hwnd, 20, uintptr(unsafe.Pointer(&val)), 4)
}

func showSaveYmlDialog(defaultDir, defaultName string) (string, bool) {
	_ = os.MkdirAll(defaultDir, 0755)
	buf := make([]uint16, 1024)
	initName, _ := syscall.UTF16FromString(defaultName)
	copy(buf, initName)

	// Null-separated filter pairs terminated by double null
	filterStr := "Sony RecipeLab 配方 (*.YML)\x00*.YML\x00所有文件 (*.*)\x00*.*\x00\x00"
	filterUTF16 := make([]uint16, 0, len(filterStr))
	for _, r := range filterStr {
		filterUTF16 = append(filterUTF16, uint16(r))
	}

	dirPtr, _ := syscall.UTF16PtrFromString(defaultDir)
	titlePtr, _ := syscall.UTF16PtrFromString("保存索尼相机配方 (.YML) — 放入相机 SD 卡根目录 RECIPES 文件夹即可")
	defExtPtr, _ := syscall.UTF16PtrFromString("YML")

	ofn := openFileNameW{
		lStructSize:     uint32(unsafe.Sizeof(openFileNameW{})),
		hwndOwner:       mainHWND,
		lpstrFilter:     &filterUTF16[0],
		nFilterIndex:    1,
		lpstrFile:       &buf[0],
		nMaxFile:        uint32(len(buf)),
		lpstrInitialDir: dirPtr,
		lpstrTitle:      titlePtr,
		// OFN_OVERWRITEPROMPT (0x2) | OFN_PATHMUSTEXIST (0x800) | OFN_EXPLORER (0x80000) | OFN_NOCHANGEDIR (0x8)
		flags:       0x0008080A,
		lpstrDefExt: defExtPtr,
	}

	ret, _, _ := procGetSaveFileNameW.Call(uintptr(unsafe.Pointer(&ofn)))
	if ret == 0 {
		return "", false
	}
	return syscall.UTF16ToString(buf), true
}

// findMatchingLocalIP finds an active IPv4 on the exact same /24 subnet as targetIP (e.g. 192.168.122.x for Sony Wi-Fi Direct).
// This allows a desktop PC to stay plugged into wired Ethernet for internet while routing camera traffic over its Wi-Fi card!
func findMatchingLocalIP(targetHost string) net.IP {
	hostOnly := targetHost
	if h, _, err := net.SplitHostPort(targetHost); err == nil {
		hostOnly = h
	}
	tIP := net.ParseIP(hostOnly)
	if tIP == nil {
		return nil
	}
	t4 := tIP.To4()
	if t4 == nil || t4.IsLoopback() {
		return nil
	}
	ifaces, err := net.Interfaces()
	if err != nil {
		return nil
	}
	for _, ifc := range ifaces {
		if (ifc.Flags&net.FlagUp) == 0 || (ifc.Flags&net.FlagLoopback) != 0 {
			continue
		}
		addrs, err := ifc.Addrs()
		if err != nil {
			continue
		}
		for _, a := range addrs {
			var ip net.IP
			switch v := a.(type) {
			case *net.IPNet:
				ip = v.IP
			case *net.IPAddr:
				ip = v.IP
			}
			ip4 := ip.To4()
			if ip4 != nil && ip4[0] == t4[0] && ip4[1] == t4[1] && ip4[2] == t4[2] {
				return ip4
			}
		}
	}
	return nil
}

func newCameraHTTPClient(targetURL string, timeout time.Duration) *http.Client {
	u, _ := url.Parse(targetURL)
	var localIP net.IP
	if u != nil {
		localIP = findMatchingLocalIP(u.Host)
	}
	tr := &http.Transport{
		Proxy: nil, // Never send local Sony camera 192.168.122.1 traffic through system VPN/HTTP proxies!
		DialContext: func(ctx context.Context, network, addr string) (net.Conn, error) {
			if localIP != nil {
				d := net.Dialer{
					Timeout:   4 * time.Second,
					KeepAlive: 15 * time.Second,
					LocalAddr: &net.TCPAddr{IP: localIP, Port: 0},
				}
				if conn, err := d.DialContext(ctx, network, addr); err == nil {
					return conn, nil
				}
			}
			dFallback := net.Dialer{Timeout: 4 * time.Second, KeepAlive: 15 * time.Second}
			return dFallback.DialContext(ctx, network, addr)
		},
	}
	return &http.Client{Transport: tr, Timeout: timeout}
}

// detectSonySdCards detects removable SD cards (or mounted camera cards containing Sony DCIM / MP_ROOT / PRIVATE\SONY / RECIPES)
func detectSonySdCards() []string {
	var cards []string
	for c := 'D'; c <= 'Z'; c++ {
		root := fmt.Sprintf("%c:\\", c)
		rootPtr, _ := syscall.UTF16PtrFromString(root)
		dtype, _, _ := procGetDriveTypeW.Call(uintptr(unsafe.Pointer(rootPtr)))
		// DRIVE_REMOVABLE = 2, DRIVE_FIXED = 3 (some USB 3.0 card readers report as DRIVE_FIXED)
		if dtype != 2 && dtype != 3 {
			continue
		}
		hasSony := false
		for _, marker := range []string{
			filepath.Join(root, "DCIM", "100MSDCF"),
			filepath.Join(root, "DCIM", "101MSDCF"),
			filepath.Join(root, "PRIVATE", "SONY"),
			filepath.Join(root, "PRIVATE", "M4ROOT"),
			filepath.Join(root, "MP_ROOT"),
		} {
			if st, err := os.Stat(marker); err == nil && st.IsDir() {
				hasSony = true
				break
			}
		}
		if !hasSony && dtype == 2 {
			// Removable SD card with DCIM or RECIPES
			if st, err := os.Stat(filepath.Join(root, "DCIM")); err == nil && st.IsDir() {
				hasSony = true
			} else if st2, err2 := os.Stat(filepath.Join(root, "RECIPES")); err2 == nil && st2.IsDir() {
				hasSony = true
			}
		}
		if hasSony {
			cards = append(cards, root)
		}
	}
	return cards
}

func uniqueDiskPath(dir, fileName string) string {
	_ = os.MkdirAll(dir, 0755)
	clean := filepath.Base(fileName)
	if clean == "" || clean == "." {
		clean = "Export.dat"
	}
	cand := filepath.Join(dir, clean)
	if _, err := os.Stat(cand); os.IsNotExist(err) {
		return cand
	}
	ext := filepath.Ext(clean)
	stem := strings.TrimSuffix(clean, ext)
	for i := 2; i < 10000; i++ {
		cand2 := filepath.Join(dir, fmt.Sprintf("%s_%d%s", stem, i, ext))
		if _, err := os.Stat(cand2); os.IsNotExist(err) {
			return cand2
		}
	}
	return cand
}

var nameLineRe = regexp.MustCompile(`(?im)^\s*name\s*:\s*(.+?)\s*$`)
var nonAlnumRe = regexp.MustCompile(`[^A-Z0-9]`)

func extractYamlRecipeName(yml string) string {
	m := nameLineRe.FindStringSubmatch(yml)
	if len(m) < 2 {
		return ""
	}
	val := m[1]
	if idx := strings.Index(val, " #"); idx >= 0 {
		val = val[:idx]
	}
	return strings.TrimSpace(val)
}

func sanitizeStem8(s string) string {
	u := nonAlnumRe.ReplaceAllString(strings.ToUpper(s), "")
	if u == "" || u == "IDQJPG" {
		u = "RECIPE"
	}
	if len(u) > 8 {
		u = u[:8]
	}
	return u
}

func writeJSON(w http.ResponseWriter, status int, payload interface{}) {
	b, _ := json.Marshal(payload)
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	_, _ = w.Write(b)
}

func buildDesktopMux() *http.ServeMux {
	mux := http.NewServeMux()

	desktopInject := []byte(`<script>window.__RL_DESKTOP__={"version":"2.0"};</script></head>`)
	patchedHTML := bytes.Replace(embeddedHTML, []byte("</head>"), desktopInject, 1)

	// 1. Main Studio UI
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/" && r.URL.Path != "/index.html" && r.URL.Path != "/RecipeLab-Studio.html" {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.Header().Set("Cache-Control", "no-store")
		_, _ = w.Write(patchedHTML)
	})

	// 2. Built-in CORS-Free Multi-NIC Sony Camera Wi-Fi Forwarder
	mux.HandleFunc("/__camera_proxy/", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, HEAD, PUT, DELETE, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "*")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		camBase := strings.TrimRight(strings.TrimSpace(r.Header.Get("X-Camera-Base")), "/")
		if camBase == "" {
			camBase = "http://192.168.122.1:8080"
		}
		subPath := strings.TrimPrefix(r.URL.Path, "/__camera_proxy")
		if !strings.HasPrefix(subPath, "/") {
			subPath = "/" + subPath
		}
		targetURL := camBase + subPath
		if r.URL.RawQuery != "" {
			targetURL += "?" + r.URL.RawQuery
		}

		client := newCameraHTTPClient(targetURL, 45*time.Second)
		outReq, err := http.NewRequest(r.Method, targetURL, r.Body)
		if err != nil {
			writeJSON(w, http.StatusBadGateway, map[string]string{"error": err.Error()})
			return
		}
		if r.ContentLength > 0 {
			outReq.ContentLength = r.ContentLength
		}
		if rng := r.Header.Get("Range"); rng != "" {
			outReq.Header.Set("Range", rng)
		}
		if ct := r.Header.Get("Content-Type"); ct != "" {
			outReq.Header.Set("Content-Type", ct)
		}

		resp, err := client.Do(outReq)
		if err != nil {
			writeJSON(w, http.StatusBadGateway, map[string]string{
				"error": fmt.Sprintf("无法连接相机 %s (%v)", camBase, err),
			})
			return
		}
		defer resp.Body.Close()

		for k, vals := range resp.Header {
			kl := strings.ToLower(k)
			if kl == "connection" || kl == "transfer-encoding" || kl == "access-control-allow-origin" {
				continue
			}
			for _, v := range vals {
				w.Header().Add(k, v)
			}
		}
		w.WriteHeader(resp.StatusCode)
		buf := make([]byte, 64*1024)
		_, _ = io.CopyBuffer(w, resp.Body, buf)
	})

	// 3. Live Wi-Fi Hotspot + Dual-NIC + Sony SD Card Probe
	mux.HandleFunc("/__desktop/net-check", func(w http.ResponseWriter, r *http.Request) {
		target := strings.TrimRight(strings.TrimSpace(r.URL.Query().Get("target")), "/")
		if target == "" {
			target = "http://192.168.122.1:8080"
		}
		var wifiIPStr string
		if u, err := url.Parse(target); err == nil {
			if lip := findMatchingLocalIP(u.Host); lip != nil {
				wifiIPStr = lip.String()
			}
		}
		sdCards := detectSonySdCards()
		camReachable := false
		camName := ""
		camModel := ""

		client := newCameraHTTPClient(target+"/api/info", 950*time.Millisecond)
		if resp, err := client.Get(target + "/api/info"); err == nil {
			defer resp.Body.Close()
			if resp.StatusCode >= 200 && resp.StatusCode < 300 {
				var info struct {
					App   string `json:"app"`
					Model string `json:"model"`
					Name  string `json:"name"`
				}
				if json.NewDecoder(resp.Body).Decode(&info) == nil {
					camReachable = true
					camName = info.Name
					camModel = info.Model
					if camName == "" {
						camName = info.Model
					}
				}
			}
		}

		writeJSON(w, http.StatusOK, map[string]interface{}{
			"wifiIp":          wifiIPStr,
			"cameraReachable": camReachable,
			"cameraName":      camName,
			"cameraModel":     camModel,
			"sdCards":         sdCards,
			"exportDir":       exportRootDir,
		})
	})

	// 4. Native File Save (Save-As Dialog for .YML, Fast Subfolder Save for Photos / LUTs / Backups)
	mux.HandleFunc("/__desktop/save", func(w http.ResponseWriter, r *http.Request) {
		rawName, _ := url.QueryUnescape(r.Header.Get("X-File-Name"))
		if rawName == "" {
			rawName = "Export.dat"
		}
		rawName = filepath.Base(rawName)
		data, err := io.ReadAll(r.Body)
		if err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
			return
		}
		lower := strings.ToLower(rawName)
		var outPath string

		if strings.HasSuffix(lower, ".yml") || strings.HasSuffix(lower, ".yaml") {
			defDir := filepath.Join(exportRootDir, "RECIPES")
			if cards := detectSonySdCards(); len(cards) > 0 {
				defDir = filepath.Join(cards[0], "RECIPES")
			}
			chosen, ok := showSaveYmlDialog(defDir, rawName)
			if !ok {
				writeJSON(w, http.StatusOK, map[string]interface{}{"cancelled": true})
				return
			}
			outPath = chosen
			_ = os.MkdirAll(filepath.Dir(outPath), 0755)
		} else if strings.HasSuffix(lower, ".cube") {
			outPath = uniqueDiskPath(filepath.Join(exportRootDir, "LUT"), rawName)
		} else if strings.HasSuffix(lower, ".json") {
			outPath = uniqueDiskPath(filepath.Join(exportRootDir, "配方库备份"), rawName)
		} else if strings.HasSuffix(lower, ".py") {
			outPath = uniqueDiskPath(exportRootDir, rawName)
		} else {
			outPath = uniqueDiskPath(filepath.Join(exportRootDir, "成片"), rawName)
		}

		if err := os.WriteFile(outPath, data, 0644); err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
			return
		}
		writeJSON(w, http.StatusOK, map[string]interface{}{"savedPath": outPath})
	})

	// 5. Automatic Disk Mirror of Custom Recipe Library
	autoBackupPath := filepath.Join(exportRootDir, "自动备份_我的配方库.json")
	mux.HandleFunc("/__desktop/auto-backup", func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodGet {
			b, err := os.ReadFile(autoBackupPath)
			if err != nil {
				writeJSON(w, http.StatusOK, map[string]interface{}{"recipes": []interface{}{}})
				return
			}
			w.Header().Set("Content-Type", "application/json; charset=utf-8")
			_, _ = w.Write(b)
			return
		}
		if r.Method == http.MethodPost {
			b, err := io.ReadAll(r.Body)
			if err == nil && len(b) > 2 {
				_ = os.MkdirAll(exportRootDir, 0755)
				tmp := autoBackupPath + ".tmp"
				if os.WriteFile(tmp, b, 0644) == nil {
					_ = os.Rename(tmp, autoBackupPath)
				}
			}
			writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
		}
	})

	// 6. One-Click Direct Sony SD Card 8.3 .YML Writer
	mux.HandleFunc("/__desktop/write-sd-recipes", func(w http.ResponseWriter, r *http.Request) {
		var req struct {
			Drive string `json:"drive"`
			Items []struct {
				Name string `json:"name"`
				Stem string `json:"stem"`
				Yml  string `json:"yml"`
			} `json:"items"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
			return
		}
		targetDir := filepath.Join(req.Drive, "RECIPES")
		if err := os.MkdirAll(targetDir, 0755); err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
			return
		}

		// Scan existing RECIPES/*.YML so same recipe name updates in-place & colliding stems get 2..999 suffix
		existingNameToFile := map[string]string{}
		usedStems := map[string]bool{}
		if entries, err := os.ReadDir(targetDir); err == nil {
			for _, ent := range entries {
				if ent.IsDir() {
					continue
				}
				fn := ent.Name()
				if strings.HasSuffix(strings.ToUpper(fn), ".YML") {
					st := strings.ToUpper(strings.TrimSuffix(strings.TrimSuffix(fn, ".YML"), ".yml"))
					usedStems[st] = true
					if content, errR := os.ReadFile(filepath.Join(targetDir, fn)); errR == nil {
						if rnm := extractYamlRecipeName(string(content)); rnm != "" {
							existingNameToFile[strings.ToLower(rnm)] = st + ".YML"
						}
					}
				}
			}
		}

		var written []string
		for _, it := range req.Items {
			key := strings.ToLower(strings.TrimSpace(it.Name))
			fileName := existingNameToFile[key]
			if fileName == "" {
				base := sanitizeStem8(it.Stem)
				cand := base
				if usedStems[cand] {
					for n := 2; n < 1000; n++ {
						suf := fmt.Sprintf("%d", n)
						maxPre := 8 - len(suf)
						if maxPre < 1 {
							maxPre = 1
						}
						pre := base
						if len(pre) > maxPre {
							pre = pre[:maxPre]
						}
						c2 := pre + suf
						if c2 != "IDQJPG" && !usedStems[c2] {
							cand = c2
							break
						}
					}
				}
				usedStems[cand] = true
				fileName = cand + ".YML"
				existingNameToFile[key] = fileName
			}
			fullP := filepath.Join(targetDir, fileName)
			if err := os.WriteFile(fullP, []byte(it.Yml), 0644); err != nil {
				writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
				return
			}
			written = append(written, fileName)
		}

		writeJSON(w, http.StatusOK, map[string]interface{}{
			"targetDir":    targetDir,
			"writtenCount": len(written),
			"files":        written,
		})
	})

	// 7. Streaming Native Camera Original (.ARW / .JPG / .MP4) Downloader
	mux.HandleFunc("/__desktop/camera-download", func(w http.ResponseWriter, r *http.Request) {
		var req struct {
			BaseURL    string `json:"baseUrl"`
			RemotePath string `json:"remotePath"`
			FileName   string `json:"fileName"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
			return
		}
		base := strings.TrimRight(strings.TrimSpace(req.BaseURL), "/")
		if base == "" {
			base = "http://192.168.122.1:8080"
		}
		parts := strings.Split(strings.TrimLeft(req.RemotePath, "/"), "/")
		for i := range parts {
			parts[i] = url.PathEscape(parts[i])
		}
		remoteURL := base + "/files/" + strings.Join(parts, "/")
		client := newCameraHTTPClient(remoteURL, 10*time.Minute)
		resp, err := client.Get(remoteURL)
		if err != nil {
			writeJSON(w, http.StatusBadGateway, map[string]string{"error": err.Error()})
			return
		}
		defer resp.Body.Close()
		if resp.StatusCode < 200 || resp.StatusCode >= 300 {
			writeJSON(w, http.StatusBadGateway, map[string]string{"error": fmt.Sprintf("相机返回 HTTP %d", resp.StatusCode)})
			return
		}

		outDir := filepath.Join(exportRootDir, "相机原片")
		outPath := uniqueDiskPath(outDir, req.FileName)
		outFile, err := os.Create(outPath)
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
			return
		}
		buf := make([]byte, 128*1024)
		written, copyErr := io.CopyBuffer(outFile, resp.Body, buf)
		_ = outFile.Close()
		if copyErr != nil {
			_ = os.Remove(outPath)
			writeJSON(w, http.StatusBadGateway, map[string]string{"error": copyErr.Error()})
			return
		}
		writeJSON(w, http.StatusOK, map[string]interface{}{
			"savedPath":    outPath,
			"bytesWritten": written,
		})
	})

	// 8. Open Export Directory in Windows Explorer
	mux.HandleFunc("/__desktop/open-export-dir", func(w http.ResponseWriter, r *http.Request) {
		_ = os.MkdirAll(exportRootDir, 0755)
		_ = exec.Command("explorer.exe", exportRootDir).Start()
		writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
	})

	return mux
}

func listenDesktopServer(preferredPort int) (net.Listener, string, error) {
	if preferredPort > 0 {
		addr := fmt.Sprintf("127.0.0.1:%d", preferredPort)
		if ln, err := net.Listen("tcp", addr); err == nil {
			return ln, "http://" + ln.Addr().String(), nil
		}
	}
	// Stable preferred port range 18787..18799 so WebView2 IndexedDB origin remains identical across launches!
	for p := 18787; p <= 18799; p++ {
		addr := fmt.Sprintf("127.0.0.1:%d", p)
		if ln, err := net.Listen("tcp", addr); err == nil {
			return ln, "http://" + ln.Addr().String(), nil
		}
	}
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		return nil, "", err
	}
	return ln, "http://" + ln.Addr().String(), nil
}

func launchFallbackAppBrowser(appURL string) {
	candidates := []string{
		filepath.Join(os.Getenv("ProgramFiles(x86)"), `Microsoft\Edge\Application\msedge.exe`),
		filepath.Join(os.Getenv("ProgramFiles"), `Microsoft\Edge\Application\msedge.exe`),
		filepath.Join(os.Getenv("ProgramFiles"), `Google\Chrome\Application\chrome.exe`),
	}
	for _, bin := range candidates {
		if _, err := os.Stat(bin); err == nil {
			cmd := exec.Command(bin, "--app="+appURL, "--window-size=1380,880")
			if cmd.Start() == nil {
				_ = cmd.Wait()
				return
			}
		}
	}
	_ = exec.Command("rundll32", "url.dll,FileProtocolHandler", appURL).Start()
	select {} // Keep background server running
}

func main() {
	headlessPort := flag.Int("headless-port", 0, "Run internal HTTP server only (for automated verification)")
	flag.Parse()

	exportRootDir = initExportRootDir()
	ln, appURL, err := listenDesktopServer(*headlessPort)
	if err != nil {
		os.Exit(1)
	}
	srv := &http.Server{Handler: buildDesktopMux()}
	go func() {
		_ = srv.Serve(ln)
	}()

	if *headlessPort > 0 {
		// Headless automated test mode: print ready URL and serve until killed
		fmt.Println("READY " + appURL)
		select {}
	}

	localAppData := os.Getenv("LOCALAPPDATA")
	if localAppData == "" {
		localAppData = filepath.Join(exportRootDir, ".appdata")
	}
	wvDataPath := filepath.Join(localAppData, "RecipeLabStudio", "WebView2Data")
	_ = os.MkdirAll(wvDataPath, 0755)

	w := webview2.NewWithOptions(webview2.WebViewOptions{
		Debug:     false,
		AutoFocus: true,
		DataPath:  wvDataPath,
		WindowOptions: webview2.WindowOptions{
			Title:             "Recipe Lab Studio",
			Width:  1380,
			Height: 880,
			IconId: 1,
			Center: true,
		},
	})
	if w == nil {
		launchFallbackAppBrowser(appURL)
		return
	}
	defer w.Destroy()

	mainHWND = uintptr(w.Window())
	enableDarkTitleBar(mainHWND)

	w.Navigate(appURL)
	w.Run()
}

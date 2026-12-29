/* Core Module 3: Studio UI Controller, Interactive Curves & Color Wheels, QR Scanner, and Sony Camera Wi-Fi Client */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var RL = window.RL;
  var RLS = window.RLStudio;
  var hasAndroidBridge = !!(window.StudioBridge && typeof window.StudioBridge.httpRequest === 'function');
  var hasDesktopApp = !!(window.__RL_DESKTOP__);
  var detectedSdCards = [];

  if (hasAndroidBridge) {
    $('envBadge').textContent = 'ANDROID APP';
    $('envBadge').style.color = '#6fd1b2';
    $('envBadge').style.borderColor = 'rgba(111,209,178,.45)';
  } else if (hasDesktopApp) {
    $('envBadge').textContent = 'DESKTOP APP';
    $('envBadge').style.color = '#f0b657';
    $('envBadge').style.borderColor = 'rgba(240,182,87,.5)';
    if ($('topOpenDirBtn')) {
      $('topOpenDirBtn').style.display = 'inline-flex';
      $('topOpenDirBtn').addEventListener('click', function () {
        fetch('/__desktop/open-export-dir', { method: 'POST' }).catch(function () {});
      });
    }
  }

  function toast(msg, ms) {
    var el = $('toast');
    el.textContent = msg;
    el.classList.add('on');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.classList.remove('on'); }, ms || 2000);
  }

  function cloneJson(obj) { return JSON.parse(JSON.stringify(obj)); }

  // ---- IndexedDB + LocalStorage Library, Favorites & Unbacked Change Protection ----
  var STORAGE_RECIPES = 'rl_studio_my_recipes_v1';
  var STORAGE_FAVS = 'rl_studio_fav_names_v1';
  var STORAGE_LUTS = 'rl_studio_custom_luts_v1';
  var STORAGE_UNBACKED = 'rl_studio_unbacked_cnt_v1';
  var STORAGE_ONBOARD_HIDE = 'rl_studio_hide_onboard_v1';

  var _idbPromise = null;
  function openStudioIdb() {
    if (_idbPromise) return _idbPromise;
    _idbPromise = new Promise(function (resolve) {
      if (!window.indexedDB) { resolve(null); return; }
      try {
        var req = window.indexedDB.open('RecipeLabStudioDB', 1);
        req.onupgradeneeded = function (e) {
          var db = e.target.result;
          if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
        };
        req.onsuccess = function (e) { resolve(e.target.result); };
        req.onerror = function () { resolve(null); };
      } catch (err) { resolve(null); }
    });
    return _idbPromise;
  }
  function idbGet(key) {
    return openStudioIdb().then(function (db) {
      if (!db) return undefined;
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction('kv', 'readonly');
          var req = tx.objectStore('kv').get(key);
          req.onsuccess = function () { resolve(req.result); };
          req.onerror = function () { resolve(undefined); };
        } catch (e) { resolve(undefined); }
      });
    });
  }
  function idbSet(key, val) {
    return openStudioIdb().then(function (db) {
      if (!db) return false;
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction('kv', 'readwrite');
          tx.objectStore('kv').put(val, key);
          tx.oncomplete = function () { resolve(true); };
          tx.onerror = function () { resolve(false); };
        } catch (e) { resolve(false); }
      });
    });
  }

  function serializeLutList(list) {
    return list.slice(0, 40).map(function (obj) {
      var f32 = obj.lut32;
      var u8 = new Uint8Array(f32.length);
      for (var i = 0; i < f32.length; i++) u8[i] = Math.max(0, Math.min(255, Math.round(f32[i] * 255)));
      return { id: obj.id, name: obj.name, sub: obj.sub || '外部 .CUBE', u8: u8 };
    });
  }
  function deserializeLutItem(item) {
    if (!item || !item.id) return null;
    var f32;
    if (item.u8 && item.u8.length === 32 * 32 * 32 * 3) {
      f32 = new Float32Array(item.u8.length);
      for (var j = 0; j < item.u8.length; j++) f32[j] = item.u8[j] / 255;
    } else if (item.b64) {
      var bin = atob(item.b64);
      if (bin.length !== 32 * 32 * 32 * 3) return null;
      f32 = new Float32Array(bin.length);
      for (var i = 0; i < bin.length; i++) f32[i] = bin.charCodeAt(i) / 255;
    } else return null;
    return { id: item.id, name: item.name, sub: item.sub || '外部 .CUBE', lut32: f32 };
  }

  function loadCustomLuts() {
    try {
      var arr = JSON.parse(localStorage.getItem(STORAGE_LUTS) || '[]');
      if (!Array.isArray(arr)) return [];
      var out = [];
      arr.forEach(function (item) {
        var obj = deserializeLutItem(item);
        if (!obj) return;
        RLS.registerCustomLut(obj);
        out.push(obj);
      });
      return out;
    } catch (e) { return []; }
  }
  function saveCustomLuts(list) {
    idbSet('custom_luts', serializeLutList(list));
    try {
      var ser = list.slice(0, 12).map(function (obj) {
        var f32 = obj.lut32;
        var chars = [];
        for (var i = 0; i < f32.length; i++) {
          chars.push(String.fromCharCode(Math.max(0, Math.min(255, Math.round(f32[i] * 255)))));
        }
        return { id: obj.id, name: obj.name, sub: obj.sub, b64: btoa(chars.join('')) };
      });
      localStorage.setItem(STORAGE_LUTS, JSON.stringify(ser));
    } catch (e) {}
  }

  function loadMyRecipes() {
    try {
      var arr = JSON.parse(localStorage.getItem(STORAGE_RECIPES) || '[]');
      return Array.isArray(arr) ? arr.map(RL.normalize) : [];
    } catch (e) { return []; }
  }
  function syncDesktopAutoBackup() {
    if (!hasDesktopApp) return;
    fetch('/__desktop/auto-backup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), recipes: myRecipes, favs: favMap }, null, 2)
    }).then(function (r) {
      if (r.ok) markLibraryBackedUp();
    }).catch(function () {});
  }
  function saveMyRecipes(list) {
    list = list.map(RL.normalize);
    idbSet('my_recipes', cloneJson(list));
    try { localStorage.setItem(STORAGE_RECIPES, JSON.stringify(list)); } catch (e) {}
    syncDesktopAutoBackup();
  }
  function loadFavs() {
    try {
      var obj = JSON.parse(localStorage.getItem(STORAGE_FAVS) || '{}');
      return obj && typeof obj === 'object' ? obj : {};
    } catch (e) { return {}; }
  }
  function saveFavs(favs) {
    idbSet('fav_map', cloneJson(favs));
    try { localStorage.setItem(STORAGE_FAVS, JSON.stringify(favs)); } catch (e) {}
    syncDesktopAutoBackup();
  }

  var myRecipes = loadMyRecipes();
  var favMap = loadFavs();
  var customLuts = loadCustomLuts();
  var unbackedCount = parseInt(localStorage.getItem(STORAGE_UNBACKED) || '0', 10) || 0;

  function updateBackupStatusUI() {
    var dot = $('unbackedDot');
    if (dot) dot.style.display = (unbackedCount > 0 && !hasDesktopApp) ? 'inline' : 'none';
    var pill = $('backupStatusPill');
    if (!pill) return;
    if (hasDesktopApp) {
      pill.textContent = '✓ 已自动镜像至本地磁盘 JSON';
      pill.className = 'pill hi';
    } else if (unbackedCount > 0) {
      pill.textContent = '⚠️ 有 ' + unbackedCount + ' 项改动未导出备份';
      pill.className = 'pill hi';
    } else if (myRecipes.length > 0) {
      pill.textContent = '✓ 已备份 · IndexedDB 保护中';
      pill.className = 'pill';
    } else {
      pill.textContent = '本地 IndexedDB 已就绪';
      pill.className = 'pill';
    }
  }
  function markLibraryDirty() {
    unbackedCount++;
    try { localStorage.setItem(STORAGE_UNBACKED, String(unbackedCount)); } catch (e) {}
    updateBackupStatusUI();
  }
  function markLibraryBackedUp() {
    unbackedCount = 0;
    try { localStorage.setItem(STORAGE_UNBACKED, '0'); } catch (e) {}
    updateBackupStatusUI();
  }
  window.addEventListener('beforeunload', function (e) {
    if (unbackedCount > 0 && !hasAndroidBridge && !hasDesktopApp) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

  // Hydrate larger IndexedDB stores asynchronously (migrating localStorage if needed)
  (function hydrateFromIndexedDB() {
    idbGet('my_recipes').then(function (idbRecs) {
      if (Array.isArray(idbRecs) && idbRecs.length > myRecipes.length) {
        myRecipes = idbRecs.map(RL.normalize);
        renderStudioPresets({ preserveScroll: true });
        if ($('view-library').classList.contains('active')) renderLibrary();
      } else if (myRecipes.length && !Array.isArray(idbRecs)) {
        idbSet('my_recipes', cloneJson(myRecipes));
      } else if (hasDesktopApp && !myRecipes.length) {
        fetch('/__desktop/auto-backup').then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
          if (d && Array.isArray(d.recipes) && d.recipes.length && !myRecipes.length) {
            myRecipes = d.recipes.map(RL.normalize);
            if (d.favs && typeof d.favs === 'object') Object.assign(favMap, d.favs);
            idbSet('my_recipes', cloneJson(myRecipes));
            idbSet('fav_map', cloneJson(favMap));
            renderStudioPresets({ preserveScroll: true });
            if ($('view-library').classList.contains('active')) renderLibrary();
          }
        }).catch(function () {});
      }
      updateBackupStatusUI();
    });
    idbGet('fav_map').then(function (idbFavs) {
      if (idbFavs && typeof idbFavs === 'object') {
        Object.assign(favMap, idbFavs);
        renderStudioPresets({ preserveScroll: true });
      } else if (Object.keys(favMap).length) {
        idbSet('fav_map', cloneJson(favMap));
      }
    });
    idbGet('custom_luts').then(function (idbLuts) {
      if (Array.isArray(idbLuts) && idbLuts.length > customLuts.length) {
        var existing = {};
        customLuts.forEach(function (x) { existing[x.id] = true; });
        idbLuts.forEach(function (raw) {
          if (!raw || existing[raw.id]) return;
          var obj = deserializeLutItem(raw);
          if (obj) { RLS.registerCustomLut(obj); customLuts.push(obj); }
        });
        renderStudioPresets({ preserveScroll: true });
      } else if (customLuts.length && !Array.isArray(idbLuts)) {
        idbSet('custom_luts', serializeLutList(customLuts));
      }
    });
  })();

  // ---- Unified Save / Download Helper (Windows Desktop Native Bridge + Android Native Bridge + Web Blob Download) ----
  function saveBlobAsync(fileName, mimeType, blob) {
    if (hasDesktopApp) {
      return fetch('/__desktop/save', {
        method: 'POST',
        headers: {
          'X-File-Name': encodeURIComponent(fileName),
          'Content-Type': mimeType || 'application/octet-stream'
        },
        body: blob
      }).then(function (r) { return r.json(); });
    }
    return new Promise(function (resolve) {
      saveBlobOrDataUrl(fileName, mimeType, blob);
      setTimeout(function () { resolve({ ok: true, savedPath: fileName }); }, 220);
    });
  }

  function saveBlobOrDataUrl(fileName, mimeType, blobOrDataUrl) {
    if (hasDesktopApp) {
      var toBlobPromise;
      if (blobOrDataUrl instanceof Blob) {
        toBlobPromise = Promise.resolve(blobOrDataUrl);
      } else if (typeof blobOrDataUrl === 'string' && blobOrDataUrl.indexOf('base64,') >= 0) {
        var binStr = atob(blobOrDataUrl.split('base64,')[1]);
        var u8 = new Uint8Array(binStr.length);
        for (var bi = 0; bi < binStr.length; bi++) u8[bi] = binStr.charCodeAt(bi);
        toBlobPromise = Promise.resolve(new Blob([u8], { type: mimeType }));
      } else {
        toBlobPromise = fetch(blobOrDataUrl).then(function (r) { return r.blob(); });
      }
      toBlobPromise.then(function (b) {
        return fetch('/__desktop/save', {
          method: 'POST',
          headers: {
            'X-File-Name': encodeURIComponent(fileName),
            'Content-Type': mimeType || 'application/octet-stream'
          },
          body: b
        });
      }).then(function (r) { return r.json(); }).then(function (res) {
        if (res && res.cancelled) return;
        if (res && res.error) toast('保存失败：' + res.error, 2800);
        else toast('已保存至：' + ((res && res.savedPath) || fileName), 3000);
      }).catch(function (err) {
        toast('保存出错：' + err.message, 2800);
      });
      return;
    }
    if (hasAndroidBridge && window.StudioBridge.saveBase64File) {
      if (typeof blobOrDataUrl === 'string' && blobOrDataUrl.indexOf('base64,') >= 0) {
        var b64 = blobOrDataUrl.split('base64,')[1];
        var saved = window.StudioBridge.saveBase64File(fileName, mimeType, b64);
        toast(saved ? ('已保存：' + saved) : ('保存成功：' + fileName), 2600);
        return;
      } else if (blobOrDataUrl instanceof Blob) {
        var fr = new FileReader();
        fr.onload = function () {
          var s = String(fr.result || '');
          var idx = s.indexOf('base64,');
          var rawB64 = idx >= 0 ? s.slice(idx + 7) : btoa(s);
          var res = window.StudioBridge.saveBase64File(fileName, mimeType, rawB64);
          toast(res ? ('已保存：' + res) : ('保存成功：' + fileName), 2600);
        };
        fr.readAsDataURL(blobOrDataUrl);
        return;
      }
    }
    var url = (typeof blobOrDataUrl === 'string') ? blobOrDataUrl : URL.createObjectURL(blobOrDataUrl);
    var a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    if (typeof blobOrDataUrl !== 'string') setTimeout(function () { URL.revokeObjectURL(url); }, 6000);
    toast('已导出 ' + fileName);
  }

  function saveTextFile(fileName, mimeType, text) {
    saveBlobOrDataUrl(fileName, mimeType, new Blob([text], { type: mimeType }));
  }

  $('toggleLookCategories').addEventListener('click', function () {
    var expanded = document.querySelector('.looks-sticky').classList.toggle('categories-expanded');
    this.setAttribute('aria-expanded', String(expanded));
    this.textContent = expanded ? '收起分类 −' : '展开分类 ＋';
  });
  $('phoneMenuToggle').addEventListener('click', function(e) {
    e.stopPropagation();
    $('phoneAppMenu').hidden = !$('phoneAppMenu').hidden;
    this.setAttribute('aria-expanded', String(!$('phoneAppMenu').hidden));
  });
  document.addEventListener('click', function(e) {
    var m = $('phoneAppMenu');
    if (!m || m.hidden) return;
    if (m.contains(e.target) || $('phoneMenuToggle').contains(e.target)) return;
    m.hidden = true;
    $('phoneMenuToggle').setAttribute('aria-expanded', 'false');
    e.stopPropagation();
    e.preventDefault();
  }, true);
  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape' && $('phoneAppMenu') && !$('phoneAppMenu').hidden) {
      $('phoneAppMenu').hidden = true;
      $('phoneMenuToggle').setAttribute('aria-expanded', 'false');
    }
  });
  $('phoneOriginal').addEventListener('pointerdown', function(e) {e.stopPropagation(); this.setPointerCapture(e.pointerId); setHold(true);});
  ['pointerup','pointercancel','lostpointercapture'].forEach(function(name) { $('phoneOriginal').addEventListener(name, function(e) {e.stopPropagation(); setHold(false);}); });
  $('phoneOriginal').addEventListener('keydown', function(e) {if(e.key === ' ' || e.key === 'Enter') {e.preventDefault();setHold(true);}});
  $('phoneOriginal').addEventListener('keyup', function() {setHold(false);});
  $('phoneOriginal').addEventListener('blur', function() {setHold(false);});
  $('phoneUndo').addEventListener('click', function() { $('btnUndo').click(); });
  new MutationObserver(function() { $('phoneUndo').disabled = $('btnUndo').disabled; }).observe($('btnUndo'), {attributes:true, attributeFilter:['disabled']});
  $('phoneUndo').disabled = $('btnUndo').disabled;
  $('phoneAppMenu').addEventListener('click', function(e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.appView) switchMainTab(b.dataset.appView);
    else if (b.dataset.phoneAction) $(b.dataset.phoneAction).click();
    this.hidden = true; $('phoneMenuToggle').setAttribute('aria-expanded', 'false');
  });
  function phoneRecipeMode(settings) {
    $('pane-looks').classList.toggle('phone-recipe-settings', settings);
    $('phoneBrowse').classList.toggle('active', !settings);
    $('phoneSettings').classList.toggle('active', settings);
  }
  $('phoneBrowse').addEventListener('click', function() {phoneRecipeMode(false);});
  $('phoneSettings').addEventListener('click', function() {phoneRecipeMode(true);});
  var wheelSection = document.querySelector('.wheels-row').parentElement;
  var wheelHome = wheelSection.parentElement;
  var gradingPane = document.createElement('div'); gradingPane.id = 'pane-grading'; gradingPane.className = 'sub-pane';
  document.querySelector('.panel-scroll').appendChild(gradingPane);
  var segments = document.createElement('div'); segments.className = 'phone-wheel-tabs reference-only';
  ['阴影','中间调','高光'].forEach(function(label, i) {
    var b = document.createElement('button'); b.textContent = label; b.className = i === 0 ? 'active' : '';
    b.addEventListener('click', function() {
      segments.querySelectorAll('button').forEach(function(x) {x.classList.toggle('active', x === b);});
      wheelSection.querySelectorAll('.wheel-box').forEach(function(x, j) {x.classList.toggle('phone-wheel-active', i === j);});
      drawAllWheels();
    }); segments.appendChild(b);
  });
  wheelSection.insertBefore(segments, wheelSection.querySelector('.wheels-row'));
  wheelSection.querySelector('.wheel-box').classList.add('phone-wheel-active');
  wheelSection.querySelectorAll('.wheel-box').forEach(function(box) {
    var label = document.createElement('label'); label.textContent = '明度'; label.className = 'reference-only phone-wheel-label';
    label.htmlFor = box.querySelector('input').id; box.insertBefore(label, box.querySelector('input'));
  });
  function syncPhoneWheels() {
    var phone = window.matchMedia('(max-width: 860px)').matches;
    (phone ? gradingPane : wheelHome).appendChild(wheelSection);
    if (!phone && gradingPane.classList.contains('active')) activateSubTab('pane-color');
  }
  syncPhoneWheels(); window.addEventListener('resize', syncPhoneWheels);

  $('mobileToolsToggle').addEventListener('click', function () {
    var open = document.querySelector('.controls-col').classList.toggle('mobile-tools-open');
    this.setAttribute('aria-expanded', String(open));
    this.textContent = open ? '完成 ✓' : '筛选与工具';
    document.querySelector('.looks-sticky').scrollTop = 0;
  });
  $('previewFocusBtn').addEventListener('click', function () {
    var focused = $('view-studio').classList.toggle('preview-focused');
    this.setAttribute('aria-pressed', String(focused));
    this.textContent = focused ? '↙ 返回调色' : '⛶ 放大看图';
    requestAnimationFrame(fitCanvasToStage);
  });
  var previewDrag = null;
  function resizePhonePreview(height) {
    var body = document.querySelector('.studio-body');
    var max = Math.max(100, body.clientHeight - 320);
    var next = Math.max(100, Math.min(max, height));
    $('view-studio').style.setProperty('--phone-preview-size', next + 'px');
    $('previewResizer').setAttribute('aria-valuenow', Math.round(next));
  }
  $('previewResizer').addEventListener('pointerdown', function(e) {
    previewDrag = { y: e.clientY, height: document.querySelector('.viewport-col').getBoundingClientRect().height };
    this.setPointerCapture(e.pointerId);
  });
  $('previewResizer').addEventListener('pointermove', function(e) {
    if (previewDrag) resizePhonePreview(previewDrag.height + e.clientY - previewDrag.y);
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function(name) {
    $('previewResizer').addEventListener(name, function() { previewDrag = null; });
  });
  $('previewResizer').addEventListener('keydown', function(e) {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault(); resizePhonePreview(document.querySelector('.viewport-col').offsetHeight + (e.key === 'ArrowUp' ? -20 : 20));
    }
  });
  window.addEventListener('resize', function() { $('view-studio').style.removeProperty('--phone-preview-size'); });
  $('mobilePreviewToggle').addEventListener('click', function () {
    $('view-studio').classList.remove('preview-focused');
    $('previewFocusBtn').setAttribute('aria-pressed', 'false');
    $('previewFocusBtn').textContent = '⛶ 放大看图';
    var collapsed = $('view-studio').classList.toggle('preview-collapsed');
    this.setAttribute('aria-expanded', String(!collapsed));
    this.textContent = collapsed ? '展开预览' : '收起预览';
    requestAnimationFrame(fitCanvasToStage);
  });
  // Compact mobile tools retain all desktop actions.
  $('mobileMore').addEventListener('click', function () {
    var expanded = document.querySelector('.studio-toolbar').classList.toggle('mobile-expanded');
    this.setAttribute('aria-expanded', String(expanded));
    this.textContent = expanded ? '收起' : '更多';
  });
  // ---- Navigation Tabs ----
  function switchMainTab(tabName) {
    document.querySelector('.app').classList.toggle('mobile-editing', tabName === 'studio');
    $('phoneAppMenu').hidden = true; $('phoneMenuToggle').setAttribute('aria-expanded', 'false');
    document.querySelectorAll('.nav-tab, .bot-nav button').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-tab') === tabName);
    });
    document.querySelectorAll('.view').forEach(function (v) {
      v.classList.toggle('active', v.id === 'view-' + tabName);
    });
    if (tabName === 'studio') { requestRender(true); requestAnimationFrame(function () { if ($('pane-looks').classList.contains('active')) scrollToActivePresetCard(false); }); }
    else if (tabName === 'workshop') { renderWorkshop(); if (hasDesktopApp) probeDesktopStatus(true); }
    else if (tabName === 'library') renderLibrary();
    else if (tabName === 'watermark') { renderWmQueue(); renderWmPreview(); }
    else if (tabName === 'camera' && hasDesktopApp) probeDesktopStatus(false);
  }

  document.querySelectorAll('.nav-tab, .bot-nav button').forEach(function (btn) {
    btn.addEventListener('click', function () {
      switchMainTab(btn.getAttribute('data-tab'));
    });
  });

  $('topImportBtn').addEventListener('click', function () {
    switchMainTab('studio');
    $('mediaInput').click();
  });
  $('topExportBtn').addEventListener('click', function () {
    switchMainTab('studio');
    activateSubTab('pane-frame');
  });

  // Beginner Onboarding Banner & Help / Shortcuts Modal
  if (localStorage.getItem(STORAGE_ONBOARD_HIDE) === '1') {
    $('onboardBar').style.display = 'none';
  }
  $('btnDismissOnboard').addEventListener('click', function () {
    $('onboardBar').style.display = 'none';
    try { localStorage.setItem(STORAGE_ONBOARD_HIDE, '1'); } catch (e) {}
  });
  $('btnReopenOnboard').addEventListener('click', function () {
    $('onboardBar').style.display = 'flex';
    try { localStorage.removeItem(STORAGE_ONBOARD_HIDE); } catch (e) {}
    $('helpModal').classList.remove('on');
    switchMainTab('studio');
  });
  $('btnHelpModal').addEventListener('click', function () { $('helpModal').classList.add('on'); });
  $('helpModalClose').addEventListener('click', function () { $('helpModal').classList.remove('on'); });
  $('helpModal').addEventListener('click', function (e) { if (e.target === $('helpModal')) $('helpModal').classList.remove('on'); });

  // Studio Sub-tabs
  function activateSubTab(target) {
    document.querySelector('.controls-col').classList.remove('mobile-tools-open');
    $('mobileToolsToggle').setAttribute('aria-expanded', 'false');
    $('mobileToolsToggle').textContent = '筛选与工具';
    if (window.matchMedia('(max-width: 860px)').matches) document.querySelector('.panel-scroll').scrollTop = 0;
    document.querySelectorAll('.sub-tab').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-pane') === target); });
    document.querySelectorAll('.sub-pane').forEach(function (p) { p.classList.toggle('active', p.id === target); });
    if (target === 'pane-looks') scrollToActivePresetCard(false);
    if (target === 'pane-light') drawCurveEditor();
    if (target === 'pane-color' || target === 'pane-grading') drawAllWheels();
  }
  document.querySelectorAll('.sub-tab').forEach(function (btn) {
    btn.addEventListener('click', function () {
      activateSubTab(btn.getAttribute('data-pane'));
    });
  });

  // ================= TAB 1: DARKROOM STUDIO ENGINE =================
  var glCanvas = $('glCanvas');
  var renderer = new RLS.StudioRenderer(glCanvas);
  var sampleCanvas = RLS.createSamplePhotoCanvas(640, 426);

  var startupPref = { mode: 'last', lastFolder: 'reference', lastPhotoId: '', defaultSampleId: 'sample-0' };
  var userTouchedPhoto = false;
  try {
    var _sp = JSON.parse(localStorage.getItem('rl_startup_pref_v1') || 'null');
    if (_sp && typeof _sp === 'object') {
      if (_sp.mode === 'reference' || _sp.mode === 'last') startupPref.mode = _sp.mode;
      if (typeof _sp.lastFolder === 'string') startupPref.lastFolder = _sp.lastFolder;
      if (typeof _sp.lastPhotoId === 'string') startupPref.lastPhotoId = _sp.lastPhotoId;
      if (typeof _sp.defaultSampleId === 'string') startupPref.defaultSampleId = _sp.defaultSampleId;
    }
  } catch (e) {}
  function saveStartupPref() {
    try { localStorage.setItem('rl_startup_pref_v1', JSON.stringify(startupPref)); } catch (e) {}
  }
  function recordLastViewedPhoto() {
    if (!mediaItems.length) return;
    var it = mediaItems[activeIdx] || mediaItems[0];
    startupPref.lastFolder = photoFolders.active || 'reference';
    if (it && it.id) startupPref.lastPhotoId = it.id;
    saveStartupPref();
  }
  function applyStartupPhotoSelection() {
    if (userTouchedPhoto || !mediaItems.length) return;
    var targetIdx = -1;
    if (startupPref.mode === 'reference') {
      photoFolders.active = 'reference';
      targetIdx = mediaItems.findIndex(function (it) { return it.id === startupPref.defaultSampleId; });
      if (targetIdx < 0) targetIdx = mediaItems.findIndex(function (it) { return isReferencePhoto(it); });
    } else {
      var wantFolder = startupPref.lastFolder || photoFolders.active || 'reference';
      if (wantFolder !== 'reference' && !photoFolders.folders.some(function (f) { return f.id === wantFolder; })) {
        wantFolder = 'reference';
      }
      photoFolders.active = wantFolder;
      if (startupPref.lastPhotoId) {
        targetIdx = mediaItems.findIndex(function (it) { return it.id === startupPref.lastPhotoId; });
        if (targetIdx >= 0) photoFolders.active = folderOf(mediaItems[targetIdx]);
      }
      if (targetIdx < 0) {
        targetIdx = mediaItems.findIndex(function (it) { return folderOf(it) === photoFolders.active; });
      }
      if (targetIdx < 0) {
        targetIdx = mediaItems.findIndex(function (it) { return isReferencePhoto(it); });
      }
    }
    if (targetIdx < 0) targetIdx = 0;
    activeIdx = targetIdx;
    syncControlsFromState();
    renderFilmstrip();
    requestRender(true);
  }
  function renderStartupPrefMenu() {
    var optLast = $('startupOptLast'), optRef = $('startupOptRef');
    if (optLast) optLast.classList.toggle('active', startupPref.mode === 'last');
    if (optRef) optRef.classList.toggle('active', startupPref.mode === 'reference');
    var wrap = $('startupSampleWrap');
    if (wrap) wrap.classList.toggle('muted', startupPref.mode !== 'reference');
    var listEl = $('startupSampleList');
    if (!listEl) return;
    var samples = mediaItems.filter(function (it) { return isReferencePhoto(it); });
    listEl.innerHTML = samples.map(function (sp) {
      var act = sp.id === startupPref.defaultSampleId ? ' active' : '';
      var label = sp.tag || sp.name || sp.id;
      return '<button type="button" class="startup-sample-btn' + act + '" data-sample-id="' + safeFolderText(sp.id) + '">' +
        '<img src="' + sp.thumbUrl + '" alt=""><span>' + safeFolderText(label) + '</span></button>';
    }).join('');
    listEl.querySelectorAll('.startup-sample-btn').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var sid = btn.getAttribute('data-sample-id');
        startupPref.defaultSampleId = sid;
        startupPref.mode = 'reference';
        saveStartupPref();
        renderStartupPrefMenu();
        var sp = mediaItems.find(function (it) { return it.id === sid; });
        toast('启动默认：参考预设 · ' + (sp ? (sp.tag || sp.name) : sid));
      });
    });
  }
  function closeStartupPrefMenu() {
    var menu = $('startupPrefMenu'), btn = $('startupPrefBtn');
    if (menu) menu.hidden = true;
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }
  function toggleStartupPrefMenu() {
    var menu = $('startupPrefMenu'), btn = $('startupPrefBtn');
    if (!menu || !btn) return;
    if (!menu.hidden) { closeStartupPrefMenu(); return; }
    renderStartupPrefMenu();
    menu.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    var r = btn.getBoundingClientRect();
    var mw = menu.offsetWidth || 276;
    var mh = menu.offsetHeight || 260;
    var left = Math.max(8, Math.min(window.innerWidth - mw - 8, r.right - mw));
    var top = r.top - mh - 8;
    if (top < 8) top = Math.min(window.innerHeight - mh - 8, r.bottom + 8);
    menu.style.left = left + 'px';
    menu.style.top = top + 'px';
  }
  function initializeStartupPrefUI() {
    var btn = $('startupPrefBtn');
    if (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        toggleStartupPrefMenu();
      });
    }
    var optLast = $('startupOptLast');
    if (optLast) {
      optLast.addEventListener('click', function (e) {
        e.stopPropagation();
        startupPref.mode = 'last';
        recordLastViewedPhoto();
        renderStartupPrefMenu();
        toast('已设为启动时恢复上次的文件夹和图片');
      });
    }
    var optRef = $('startupOptRef');
    if (optRef) {
      optRef.addEventListener('click', function (e) {
        e.stopPropagation();
        startupPref.mode = 'reference';
        saveStartupPref();
        renderStartupPrefMenu();
        var sp = mediaItems.find(function (it) { return it.id === startupPref.defaultSampleId; });
        toast('已设为启动进入参考预设 · ' + (sp ? (sp.tag || sp.name) : '默认图'));
      });
    }
    document.addEventListener('click', function (e) {
      var menu = $('startupPrefMenu');
      if (!menu || menu.hidden) return;
      if (menu.contains(e.target) || (btn && btn.contains(e.target))) return;
      closeStartupPrefMenu();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeStartupPrefMenu();
    });
  }

  var photoFolders = {folders:[{id:'inbox',name:'未分类'}], assignments:{}, active:'reference'};
  try {
    var storedFolders = JSON.parse(localStorage.getItem('rl_photo_folders_v1') || 'null');
    if (storedFolders && Array.isArray(storedFolders.folders) && storedFolders.assignments) photoFolders = storedFolders;
  } catch(e) {}
  if (!photoFolders.folders.some(function(f){return f.id === 'inbox';})) photoFolders.folders.unshift({id:'inbox',name:'未分类'});
  if (photoFolders.active !== 'reference' && !photoFolders.folders.some(function(f){return f.id === photoFolders.active;})) photoFolders.active='inbox';
  function savePhotoFolders() {
    try {localStorage.setItem('rl_photo_folders_v1',JSON.stringify(photoFolders));} catch(e) {toast('文件夹信息保存失败，请检查存储空间');}
  }
  function isReferencePhoto(item) {return item.isSample || /^sample-/.test(item.id);}
  function folderOf(item) {return isReferencePhoto(item) ? 'reference' : (photoFolders.assignments[item.id] || 'inbox');}
  function assignImportedPhoto(item) {
    photoFolders.active = photoFolders.active === 'reference' ? 'inbox' : photoFolders.active;
    photoFolders.assignments[item.id] = photoFolders.active; savePhotoFolders();
  }
  function safeFolderText(s) {return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
  function renderPhotoFolders() {
    var select = $('photoFolderSelect'); if(!select) return;
    var folders = [{id:'reference',name:'参考预设'}].concat(photoFolders.folders);
    select.innerHTML = folders.map(function(f){return '<option value="'+safeFolderText(f.id)+'">'+safeFolderText(f.name)+' · '+mediaItems.filter(function(it){return folderOf(it)===f.id;}).length+'</option>';}).join('');
    select.value = photoFolders.active;
    $('renamePhotoFolder').disabled = photoFolders.active==='reference' || photoFolders.active==='inbox';
    $('deletePhotoFolder').disabled = $('renamePhotoFolder').disabled;
    $('movePhotoToFolder').disabled = !curItem() || isReferencePhoto(curItem());
  }
  var folderDialogAction = '';
  function openPhotoFolderDialog(action) {
    folderDialogAction=action; $('photoFolderError').textContent='';
    var moving=action==='move', deleting=action==='delete';
    $('photoFolderTitle').textContent = ({create:'新建文件夹',rename:'重命名文件夹',move:'移动当前照片',delete:'删除文件夹'})[action];
    $('photoFolderName').hidden=moving||deleting; $('photoFolderTarget').hidden=!moving;
    $('photoFolderNote').textContent=deleting?'文件夹中的照片会移入“未分类”，不会删除照片。':moving?'仅移动当前正在预览的照片。':'文件夹名称最多 30 个字符。';
    $('photoFolderName').value=action==='rename'?photoFolders.folders.find(function(f){return f.id===photoFolders.active;}).name:'';
    $('photoFolderTarget').innerHTML=photoFolders.folders.map(function(f){return '<option value="'+safeFolderText(f.id)+'">'+safeFolderText(f.name)+'</option>';}).join('');
    $('photoFolderModal').classList.add('on'); if(!moving&&!deleting) setTimeout(function(){$('photoFolderName').focus();},30);
  }
  function initializePhotoFolderUI() {
    $('photoFolderSelect').addEventListener('change',function(){
      userTouchedPhoto = true;
      photoFolders.active=this.value; savePhotoFolders();
      var idx=mediaItems.findIndex(function(it){return folderOf(it)===photoFolders.active;});
      if(idx>=0) switchActivePhoto(idx);
      recordLastViewedPhoto();
      renderFilmstrip();
    });
    [['newPhotoFolder','create'],['renamePhotoFolder','rename'],['deletePhotoFolder','delete'],['movePhotoToFolder','move']].forEach(function(pair){$(pair[0]).addEventListener('click',function(){openPhotoFolderDialog(pair[1]);});});
    $('photoFolderCancel').addEventListener('click',function(){$('photoFolderModal').classList.remove('on');});
    $('photoFolderForm').addEventListener('submit',function(e){
      e.preventDefault(); var name=$('photoFolderName').value.trim();
      if(folderDialogAction==='create'||folderDialogAction==='rename') {
        if(!name||name.length>30) {$('photoFolderError').textContent='请输入 1～30 个字符的名称';return;}
        if(name==='参考预设'||photoFolders.folders.some(function(f){return f.name===name && (folderDialogAction==='create'||f.id!==photoFolders.active);})) {$('photoFolderError').textContent='已有同名文件夹';return;}
        if(folderDialogAction==='create') {var id='folder-'+Date.now()+'-'+Math.random().toString(36).slice(2,7); photoFolders.folders.push({id:id,name:name}); photoFolders.active=id;}
        else photoFolders.folders.find(function(f){return f.id===photoFolders.active;}).name=name;
      } else if(folderDialogAction==='delete') {
        var removed=photoFolders.active;
        Object.keys(photoFolders.assignments).forEach(function(id){if(photoFolders.assignments[id]===removed)photoFolders.assignments[id]='inbox';});
        photoFolders.folders=photoFolders.folders.filter(function(f){return f.id!==removed;});photoFolders.active='inbox';
      } else if(folderDialogAction==='move') {
        if(!curItem()||isReferencePhoto(curItem()))return;
        photoFolders.assignments[curItem().id]=$('photoFolderTarget').value;photoFolders.active=$('photoFolderTarget').value;
      }
      savePhotoFolders();persistSavedUserPhotos();renderFilmstrip();$('photoFolderModal').classList.remove('on');
    });
    $('phonePhotoFolders').addEventListener('click',function(){switchMainTab('studio');$('view-studio').classList.toggle('phone-folders-open');});
  }

  var mediaItems = [];
  (function initSamplePhotos() {
    var list = window.RL_SAMPLE_PHOTOS || [];
    if (!list.length) {
      var st0 = RLS.defaultEditState();
      st0.presetIdx = 12;
      mediaItems.push({
        id: 'sample-0', name: '示例样片.ARW', tag: 'SAMPLE', isVideo: false,
        source: sampleCanvas, thumbUrl: sampleCanvas.toDataURL('image/jpeg', 0.6),
        meta: { model: 'ILCE-6000', focal: '35mm', fNumber: 'f/1.8', shutter: '1/250s', iso: 'ISO 100', isRaw: true },
        edit: st0
      });
      return;
    }
    list.forEach(function (sp, idx) {
      var img = new Image();
      var st = RLS.defaultEditState();
      st.presetIdx = sp.defaultPresetIdx !== undefined ? sp.defaultPresetIdx : 12;
      var item = {
        id: 'sample-' + idx,
        isSample: true,
        name: sp.name,
        tag: sp.tag || 'SAMPLE',
        isVideo: false,
        source: sampleCanvas,
        thumbUrl: sp.dataUrl,
        dataUrl: sp.dataUrl,
        meta: sp.meta || { model: 'ILCE-6000', isRaw: true },
        edit: st
      };
      mediaItems.push(item);
      img.onload = function () {
        item.source = img;
        item.thumbUrl = makeThumbUrl(img);
        if (_thumbCacheKey.indexOf(item.id + '|') === 0) { _thumbCacheKey = ''; _thumbSrcPixels = null; }
        renderFilmstrip();
        if (activeIdx === idx) {
          renderStudioPresets({ preserveScroll: true });
          requestRender(true);
        }
        if ($('view-workshop').classList.contains('active')) renderWorkshop();
      };
      img.src = sp.dataUrl;
    });

    // Restore user's saved custom reference photos (from IndexedDB first, falling back to localStorage)
    function restoreUserPhotosList(savedUser) {
      if (!Array.isArray(savedUser)) return;
      var existingIds = {};
      mediaItems.forEach(function (m) { existingIds[m.id] = true; });
      savedUser.forEach(function (up, uidx) {
        if (!up || !up.dataUrl) return;
        var uid = up.id || ('saved-user-' + uidx);
        if (existingIds[uid]) return;
        existingIds[uid] = true;
        var uImg = new Image();
        var uEdit = Object.assign(RLS.defaultEditState(), up.edit && typeof up.edit === 'object' ? up.edit : { presetIdx: 12 });
        var uItem = {
          id: uid,
          isSavedUser: true,
          name: up.name || '我的图片.JPG',
          tag: up.tag || '我的图片',
          isVideo: false,
          source: sampleCanvas,
          thumbUrl: up.dataUrl,
          savedDataUrl: up.dataUrl,
          meta: up.meta || {},
          edit: uEdit
        };
        mediaItems.unshift(uItem);
        uImg.onload = function () {
          uItem.source = uImg;
          uItem.thumbUrl = makeThumbUrl(uImg);
          if (_thumbCacheKey.indexOf(uItem.id + '|') === 0) { _thumbCacheKey = ''; _thumbSrcPixels = null; }
          renderFilmstrip();
          if (curItem() === uItem) {
            renderStudioPresets({ preserveScroll: true });
            requestRender(true);
          }
        };
        uImg.src = up.dataUrl;
      });
    }
    try {
      var lsPhotos = JSON.parse(localStorage.getItem('rl_studio_user_photos_v1') || '[]');
      restoreUserPhotosList(lsPhotos);
    } catch (e) {}
    idbGet('user_photos').then(function (idbPhotos) {
      if (Array.isArray(idbPhotos) && idbPhotos.length) restoreUserPhotosList(idbPhotos);
      applyStartupPhotoSelection();
    });
  })();

  initializePhotoFolderUI();
  initializeStartupPrefUI();
  var activeIdx = 0;
  var clipboardEdit = null;
  var splitActive = false;
  var splitPos = 0.5;
  var holdOrig = false;
  var showHist = true;
  var zoomLevel = 1;
  var panX = 0, panY = 0;
  var rafId = 0;

  function curItem() { return mediaItems[activeIdx] || mediaItems[0]; }
  function curEdit() { return curItem().edit; }

  // ---- Per-Photo 50-Step Undo / Redo History Stack ----
  var MAX_HISTORY_STEPS = 50;
  function ensureHistory(it) {
    if (!it) return;
    if (!Array.isArray(it.history) || !it.history.length) {
      it.history = [JSON.stringify(it.edit)];
      it.histIdx = 0;
    }
  }
  function updateHistoryButtons() {
    var it = curItem();
    ensureHistory(it);
    var uBtn = $('btnUndo'), rBtn = $('btnRedo');
    if (uBtn) uBtn.disabled = !it || it.histIdx <= 0;
    if (rBtn) rBtn.disabled = !it || it.histIdx >= it.history.length - 1;
  }
  function commitHistory() {
    var it = curItem();
    if (!it) return;
    ensureHistory(it);
    var snap = JSON.stringify(it.edit);
    if (snap === it.history[it.histIdx]) {
      updateHistoryButtons();
      return;
    }
    it.history = it.history.slice(0, it.histIdx + 1);
    it.history.push(snap);
    if (it.history.length > MAX_HISTORY_STEPS) it.history.shift();
    it.histIdx = it.history.length - 1;
    updateHistoryButtons();
  }
  function undoEdit() {
    var it = curItem();
    if (!it) return;
    ensureHistory(it);
    if (it.histIdx <= 0) { toast('已是最早一步'); return; }
    it.histIdx--;
    it.edit = JSON.parse(it.history[it.histIdx]);
    syncControlsFromState();
    requestRender(true);
    toast('↶ 已撤销 (' + it.histIdx + '/' + (it.history.length - 1) + ')', 1300);
  }
  function redoEdit() {
    var it = curItem();
    if (!it) return;
    ensureHistory(it);
    if (it.histIdx >= it.history.length - 1) { toast('已是最新一步'); return; }
    it.histIdx++;
    it.edit = JSON.parse(it.history[it.histIdx]);
    syncControlsFromState();
    requestRender(true);
    toast('↷ 已重做 (' + it.histIdx + '/' + (it.history.length - 1) + ')', 1300);
  }
  $('btnUndo').addEventListener('click', undoEdit);
  $('btnRedo').addEventListener('click', redoEdit);

  function activeRecipeFor(st) {
    if (st.customRecipe) return st.customRecipe;
    if (st.presetIdx >= 0 && st.presetIdx < RLS.PRESETS.length) return RLS.PRESETS[st.presetIdx];
    return null;
  }
  function activeLutFor(st) {
    return st && st.lutId ? RLS.getLutById(st.lutId) : null;
  }
  function formatPresetDisplay(p) {
    return p.cn ? (p.cn + ' · ' + p.name) : p.name;
  }

  function updateExifHud() {
    $('mobilePhotoName').textContent = curItem().name || '当前照片';
    var it = curItem();
    var m = it.meta || {};
    var parts = [it.name];
    if (m.width && m.height) parts.push(m.width + '×' + m.height);
    if (m.isRaw) parts.push('RAW 预览解码');
    if (m.model) parts.push(m.model.replace('ILCE-', 'Sony α'));
    if (m.focal) parts.push(m.focal);
    if (m.fNumber) parts.push(m.fNumber);
    if (m.shutter) parts.push(m.shutter);
    if (m.iso) parts.push(m.iso);
    var lut = activeLutFor(it.edit);
    var rec = activeRecipeFor(it.edit);
    if (lut) parts.push('🎬 ' + (lut.cn || lut.name));
    else if (rec) parts.push('🎞 ' + (rec.cn || rec.name));
    $('exifHud').textContent = parts.join('  ·  ');
  }

  function drawHistogram() {
    if (!showHist) return;
    var hc = $('histCanvas');
    var hctx = hc.getContext('2d');
    var w = hc.width, h = hc.height;
    hctx.clearRect(0, 0, w, h);

    // Downsample rendered glCanvas into small 128x85 scratch buffer for ultra-fast histogram
    if (!drawHistogram._tmp) {
      drawHistogram._tmp = document.createElement('canvas');
      drawHistogram._tmp.width = 120; drawHistogram._tmp.height = 80;
    }
    var tc = drawHistogram._tmp, tctx = tc.getContext('2d');
    tctx.drawImage(glCanvas, 0, 0, tc.width, tc.height);
    var d = tctx.getImageData(0, 0, tc.width, tc.height).data;

    var rBins = new Uint32Array(64), gBins = new Uint32Array(64), bBins = new Uint32Array(64);
    for (var i = 0; i < d.length; i += 4) {
      rBins[d[i] >> 2]++;
      gBins[d[i + 1] >> 2]++;
      bBins[d[i + 2] >> 2]++;
    }
    var peak = 1;
    for (var j = 1; j < 63; j++) {
      if (rBins[j] > peak) peak = rBins[j];
      if (gBins[j] > peak) peak = gBins[j];
      if (bBins[j] > peak) peak = bBins[j];
    }

    hctx.globalCompositeOperation = 'screen';
    function plot(bins, fill) {
      hctx.fillStyle = fill;
      hctx.beginPath();
      hctx.moveTo(0, h);
      for (var k = 0; k < 64; k++) {
        var x = (k / 63) * w;
        var y = h - Math.min(1, bins[k] / peak) * (h - 4);
        hctx.lineTo(x, y);
      }
      hctx.lineTo(w, h);
      hctx.closePath();
      hctx.fill();
    }
    plot(rBins, 'rgba(245, 95, 85, 0.58)');
    plot(gBins, 'rgba(95, 225, 130, 0.52)');
    plot(bBins, 'rgba(90, 165, 250, 0.58)');
    hctx.globalCompositeOperation = 'source-over';
  }

  // Aspect-locked viewport fitting: ensures 100% of any landscape, portrait, or panoramic photo is visible in #stage with ZERO cropping!
  function fitCanvasToStage() {
    var stg = $('stage');
    if (!stg || !glCanvas) return;
    var cw = glCanvas.width || 1200;
    var ch = glCanvas.height || 800;
    var canvasInset = window.matchMedia('(max-width: 860px)').matches ? 8 : 20;
    var availW = Math.max(1, stg.clientWidth - canvasInset);
    var availH = Math.max(1, stg.clientHeight - canvasInset);
    var s = Math.min(availW / cw, availH / ch);
    glCanvas.style.width = Math.max(2, Math.floor(cw * s)) + 'px';
    glCanvas.style.height = Math.max(2, Math.floor(ch * s)) + 'px';
  }
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(function () { fitCanvasToStage(); }).observe($('stage'));
  }
  window.addEventListener('resize', fitCanvasToStage);

  var _renderPending = false;
  var _lutDirty = true;
  function requestRender(lutDirty) {
    if (lutDirty) _lutDirty = true;
    if (_renderPending) return;
    _renderPending = true;
    requestAnimationFrame(function () {
      _renderPending = false;
      var it = curItem();
      if (!it || !it.source) return;
      var st = it.edit;
      var rec = activeRecipeFor(st);
      renderer.render(it.source, st, rec, {
        maxDim: 1440,
        lutDirty: _lutDirty,
        split: splitActive ? splitPos : -1,
        holdOrig: holdOrig
      });
      fitCanvasToStage();
      _lutDirty = false;
      drawHistogram();
      updateExifHud();
    });
  }

  // Continuous video grading loop when active media item is an MP4/WebM video!
  function syncVideoLoop() {
    syncVideoTools();
    cancelAnimationFrame(rafId);
    var it = curItem();
    $('videoBar').style.display = (it && it.isVideo) ? 'flex' : 'none';
    if (!it || !it.isVideo) return;
    function tick() {
      if (!curItem().isVideo) return;
      var v = curItem().source;
      if (!v.paused && !v.ended && v.readyState >= 2) {
        renderer.render(v, curEdit(), activeRecipeFor(curEdit()), {
          maxDim: 1280, lutDirty: false, split: splitActive ? splitPos : -1, holdOrig: holdOrig
        });
        fitCanvasToStage();
        if (!$('videoSeek').matches(':active')) $('videoSeek').value = v.currentTime;
        if (it.videoSettings && v.currentTime >= it.videoSettings.end) { v.pause(); $('btnVidPlay').textContent = '▶ 播放'; }
        var sec = Math.floor(v.currentTime || 0);
        $('vidTime').textContent = String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
      }
      rafId = requestAnimationFrame(tick);
    }
    rafId = requestAnimationFrame(tick);
  }

  $('btnVidPlay').addEventListener('click', function () {
    var it = curItem();
    if (!it.isVideo) return;
    var v = it.source;
    if (v.paused) { if (it.videoSettings && (v.currentTime >= it.videoSettings.end || v.currentTime < it.videoSettings.start)) v.currentTime=it.videoSettings.start; v.play(); $('btnVidPlay').textContent = '⏸ 暂停'; }
    else { v.pause(); $('btnVidPlay').textContent = '▶ 播放'; }
  });
  $('btnVidMute').addEventListener('click', function () {
    var it = curItem();
    if (!it.isVideo) return;
    it.source.muted = !it.source.muted;
    $('btnVidMute').textContent = it.source.muted ? '🔇 静音' : '🔊 原声';
  });

  function persistSavedUserPhotos() {
    var list = mediaItems.filter(function (x) { return !x.isSample && !x.isVideo && x.savedDataUrl; }).map(function (x) {
      return { id: x.id, name: x.name, tag: x.tag, meta: x.meta, dataUrl: x.savedDataUrl, edit: x.edit };
    });
    idbSet('user_photos', list);
    try {
      localStorage.setItem('rl_studio_user_photos_v1', JSON.stringify(list.slice(0, 2)));
    } catch (e) {}
  }

  function switchActivePhoto(nextIdx) {
    if (!mediaItems.length) return;
    nextIdx = ((nextIdx % mediaItems.length) + mediaItems.length) % mediaItems.length;
    if (nextIdx === activeIdx) return;
    var prev = curItem();
    var prevEdit = prev ? prev.edit : null;
    if (prev && prev.isVideo && prev.source.pause) prev.source.pause();
    var nextItem = mediaItems[nextIdx];
    // When switching between built-in reference sample photos, carry over active filter/LUT so comparing a filter across scenes is 1-click!
    if (nextItem && nextItem.isSample && prevEdit) {
      nextItem.edit.presetIdx = prevEdit.presetIdx;
      nextItem.edit.customRecipe = prevEdit.customRecipe ? cloneJson(prevEdit.customRecipe) : null;
      nextItem.edit.lutId = prevEdit.lutId || '';
      nextItem.edit.strength = prevEdit.strength;
      ensureHistory(nextItem);
    }
    userTouchedPhoto = true;
    activeIdx = nextIdx;
    recordLastViewedPhoto();
    syncControlsFromState();
    renderFilmstrip();
    if (curItem().isVideo) { curItem().source.play(); $('btnVidPlay').textContent = '⏸ 暂停'; }
    syncVideoLoop();
    requestRender(true);
  }

  function makePersistedPreviewUrl(el) {
    try {
      var sw = el.naturalWidth || el.width || 800;
      var sh = el.naturalHeight || el.height || 600;
      var scale = Math.min(1, 1080 / Math.max(sw, sh));
      var c = document.createElement('canvas');
      c.width = Math.max(2, Math.round(sw * scale));
      c.height = Math.max(2, Math.round(sh * scale));
      c.getContext('2d').drawImage(el, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', 0.78);
    } catch (e) { return ''; }
  }

  // Filmstrip rendering (with prominent Upload tile + scene tags + remove button)
  function renderFilmstrip() {
    var box = $('filmstrip');
    var canDel = mediaItems.length > 1;
    var uploadTile = '<button type="button" class="upload-tile" id="stripUploadBtn" title="上传你自己的照片 / .ARW RAW / 视频（支持直接拖拽进画面或 Ctrl+V 粘贴）">' +
      '<span style="font-size:15px;line-height:1">＋</span><span>上传底图</span></button>';

    renderPhotoFolders();
    box.innerHTML = uploadTile + mediaItems.map(function (it, idx) {
      if (folderOf(it) !== photoFolders.active) return '';
      return '<div class="thumb-item' + (idx === activeIdx ? ' active' : '') + '" data-idx="' + idx + '" title="' + it.name + '">' +
        '<img src="' + it.thumbUrl + '" alt="">' +
        '<span class="thumb-tag">' + it.tag + '</span>' +
        (canDel && !isReferencePhoto(it) ? '<button type="button" class="thumb-del" data-del-idx="' + idx + '" title="移除此图">✕</button>' : '') +
      '</div>';
    }).join('');

    if (!mediaItems.some(function(it){return folderOf(it)===photoFolders.active;})) box.insertAdjacentHTML('beforeend','<span class="hint">此文件夹暂无照片，可上传照片；当前预览保持不变。</span>');
    var upBtn = box.querySelector('.upload-tile');
    if (upBtn) upBtn.addEventListener('click', function () { $('mediaInput').click(); });

    box.querySelectorAll('.thumb-del').forEach(function (db) {
      db.addEventListener('click', function (e) {
        e.stopPropagation();
        if (mediaItems.length <= 1) return;
        var didx = parseInt(db.getAttribute('data-del-idx'), 10);
        var removed = mediaItems.splice(didx, 1)[0];
        if (removed && removed.isVideo && removed.source.pause) removed.source.pause();
        if (activeIdx >= mediaItems.length) activeIdx = mediaItems.length - 1;
        else if (didx < activeIdx) activeIdx--;
        persistSavedUserPhotos();
        syncControlsFromState();
        renderFilmstrip();
        syncVideoLoop();
        requestRender(true);
      });
    });

    box.querySelectorAll('.thumb-item').forEach(function (el) {
      el.addEventListener('click', function () {
        switchActivePhoto(parseInt(el.getAttribute('data-idx'), 10) || 0);
      });
    });
  }

  // Import Photos / Sony .ARW RAW / Videos
  function loadImageElementFromBlob(blob, orientation) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(blob);
      var img = new Image();
      img.onload = function () {
        URL.revokeObjectURL(url);
        if (!orientation || orientation === 1) { resolve(img); return; }
        // Apply EXIF orientation for extracted RAW embedded JPEGs if needed
        var w = img.naturalWidth, h = img.naturalHeight;
        var c = document.createElement('canvas');
        var swap = orientation >= 5 && orientation <= 8;
        c.width = swap ? h : w; c.height = swap ? w : h;
        var ctx = c.getContext('2d');
        ctx.save();
        switch (orientation) {
          case 2: ctx.transform(-1, 0, 0, 1, w, 0); break;
          case 3: ctx.transform(-1, 0, 0, -1, w, h); break;
          case 4: ctx.transform(1, 0, 0, -1, 0, h); break;
          case 5: ctx.transform(0, 1, 1, 0, 0, 0); break;
          case 6: ctx.transform(0, 1, -1, 0, h, 0); break;
          case 7: ctx.transform(0, -1, -1, 0, h, w); break;
          case 8: ctx.transform(0, -1, 1, 0, 0, w); break;
        }
        ctx.drawImage(img, 0, 0);
        ctx.restore();
        resolve(c);
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('图片解码失败')); };
      img.src = url;
    });
  }

  function makeThumbUrl(el) {
    var sw = el.videoWidth || el.naturalWidth || el.width || 120;
    var sh = el.videoHeight || el.naturalHeight || el.height || 80;
    var c = document.createElement('canvas');
    c.width = 216; c.height = 160;
    var ctx = c.getContext('2d');
    var scale = Math.max(c.width / sw, c.height / sh);
    var dw = sw * scale, dh = sh * scale;
    ctx.drawImage(el, (c.width - dw) / 2, (c.height - dh) / 2, dw, dh);
    return c.toDataURL('image/jpeg', 0.92);
  }

  // Downsample high-res (e.g. 24MP 6000x4000 A6000) photos once to <=1600px for 60fps interactive preview,
  // while keeping origBlob for full-resolution on-demand export!
  function makePreviewCanvas(srcEl, maxSide) {
    var sw = srcEl.naturalWidth || srcEl.width || 1200;
    var sh = srcEl.naturalHeight || srcEl.height || 800;
    if (Math.max(sw, sh) <= maxSide) return srcEl;
    var scale = maxSide / Math.max(sw, sh);
    var c = document.createElement('canvas');
    c.width = Math.max(2, Math.round(sw * scale));
    c.height = Math.max(2, Math.round(sh * scale));
    var ctx = c.getContext('2d');
    if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(srcEl, 0, 0, c.width, c.height);
    return c;
  }

  async function importFileObject(file, customName, forcedOrientation) {
    var fname = customName || file.name || 'Photo.jpg';
    var lower = fname.toLowerCase();
    if (/\.(mp4|mov|m4v|webm)$/i.test(lower) || (file.type && file.type.startsWith('video/'))) {
      var vUrl = URL.createObjectURL(/\.(mov|m4v)$/i.test(lower) ? new Blob([file],{type:'video/mp4'}) : file);
      var vid = document.createElement('video');
      vid.src = vUrl; vid.loop = false; vid.muted = true; vid.playsInline = true;
      await new Promise(function (res, rej) {
        var timer=setTimeout(function(){vid.removeAttribute('src');vid.load();URL.revokeObjectURL(vUrl);rej(new Error('视频加载超时，可能是设备不支持该编码'));},30000);
        vid.onloadeddata = function(){clearTimeout(timer);res();};
        vid.onerror = function () {clearTimeout(timer);URL.revokeObjectURL(vUrl);rej(new Error('无法解码此视频：MOV/MP4 是容器，当前设备可能不支持其中的编码，请转换为 H.264 + AAC 的 MP4 后导入'));};
      });
      var itemV = {
        id: 'vid-' + Date.now() + Math.random(),
        name: fname, tag: (lower.match(/\.(mp4|mov|m4v|webm)$/i)||['','VIDEO'])[1].toUpperCase(), isVideo: true, source: vid,
        thumbUrl: makeThumbUrl(vid),
        meta: { model: 'Video Clip', width: vid.videoWidth, height: vid.videoHeight },
        edit: RLS.defaultEditState()
      };
      if (curItem()) itemV.edit = cloneJson(curItem().edit);
      itemV.edit.effectPixels = Math.max(vid.videoWidth, vid.videoHeight);
      itemV.edit.stabilization=null;
      var inputInfo;try {inputInfo=await RLVideo.inspect(file);}catch(e){inputInfo={gamma:null,gamut:null};}
      applyVideoMetadata(itemV,inputInfo,'视频元数据');
      vid.addEventListener('seeked', function(){if(curItem()===itemV&&!videoExportBusy){requestRender(true);$('videoSeek').value=vid.currentTime;}});
      ensureHistory(itemV);
      assignImportedPhoto(itemV);
      mediaItems.unshift(itemV);
      return itemV;
    }

    var RAW_EXT_RE = /\.(arw|srf|sr2|dng|nef|nrw|cr2|cr3|raf|orf|rw2|pef|srw|3fr|fff|iiq|raw)$/i;
    var ab = await file.arrayBuffer();
    var u8 = new Uint8Array(ab);
    var meta = RL.parseExifAndArw(ab);
    var srcEl, origBlob, origOrientation = 1;
    // Note: check meta.isRaw (actual RAW container bytes), NOT filename alone, because wireless /api/preview?size=large
    // already returns the camera's extracted full 3:2 1616x1080 JPEG while keeping the DSC0xxxx.ARW display name!
    if (meta.isRaw) {
      if (!meta.previewBlob) throw new Error('未能从该 RAW 文件中提取可显示的图像数据');
      origBlob = meta.previewBlob;
      origOrientation = meta.previewOrientation || 1;
      srcEl = await loadImageElementFromBlob(origBlob, origOrientation);
    } else {
      if (RAW_EXT_RE.test(lower)) meta.isRaw = true;
      origBlob = new Blob([ab], { type: file.type || 'image/jpeg' });
      var innerOri = RL.peekJpegOrientation ? RL.peekJpegOrientation(u8) : 0;
      origOrientation = (innerOri > 1) ? 1 : (forcedOrientation || 1);
      srcEl = await loadImageElementFromBlob(origBlob, origOrientation);
    }
    meta.width = srcEl.naturalWidth || srcEl.width || 0;
    meta.height = srcEl.naturalHeight || srcEl.height || 0;
    var previewEl = makePreviewCanvas(srcEl, 1600);
    srcEl = null; // allow 24MP decoded bitmap GC right away

    var initEdit = RLS.defaultEditState();
    initEdit.effectPixels = Math.max(meta.width || 0, meta.height || 0);
    // Inherit currently selected filter/LUT onto newly uploaded photo so the user immediately sees their active filter on their own photo!
    if (curItem() && curItem().edit) {
      initEdit.presetIdx = curItem().edit.presetIdx;
      initEdit.customRecipe = curItem().edit.customRecipe ? cloneJson(curItem().edit.customRecipe) : null;
      initEdit.lutId = curItem().edit.lutId || '';
      initEdit.strength = curItem().edit.strength;
    }
    var item = {
      id: 'img-' + Date.now() + Math.random(),
      name: fname,
      tag: meta.isRaw ? '我的RAW' : '我的照片',
      isVideo: false,
      source: previewEl,
      origBlob: origBlob,
      origOrientation: origOrientation,
      thumbUrl: makeThumbUrl(previewEl),
      savedDataUrl: makePersistedPreviewUrl(previewEl),
      meta: meta,
      edit: initEdit
    };
    ensureHistory(item);
    assignImportedPhoto(item);
    mediaItems.unshift(item);
    persistSavedUserPhotos();
    return item;
  }

  async function handleIncomingFiles(fileList) {
    var files = Array.from(fileList || []);
    if (!files.length) return;
    // Also support dropping .cube LUT files directly!
    var lutFiles = files.filter(function (f) { return f.name && f.name.toLowerCase().endsWith('.cube'); });
    var mediaFiles = files.filter(function (f) { return !f.name || !f.name.toLowerCase().endsWith('.cube'); });
    if (lutFiles.length) {
      var okL = 0, lastLid = '';
      for (var li = 0; li < lutFiles.length; li++) {
        var ltxt = await lutFiles[li].text();
        var lres = RLS.parseCubeLutText(ltxt, lutFiles[li].name);
        if (!lres.error) {
          RLS.registerCustomLut(lres.lut);
          customLuts.unshift(lres.lut);
          lastLid = lres.lut.id;
          okL++;
        }
      }
      if (okL > 0) {
        saveCustomLuts(customLuts);
        curEdit().lutId = lastLid; curEdit().presetIdx = -1; curEdit().customRecipe = null;
        commitHistory();
        renderStudioPresets({ autoLocate: true });
        requestRender(true);
        toast('已拖入并启用 ' + okL + ' 个 .CUBE LUT！');
      }
    }
    if (!mediaFiles.length) return;
    toast('正在载入 ' + mediaFiles.length + ' 个文件…');
    var added = 0;
    for (var i = 0; i < mediaFiles.length; i++) {
      try {
        await importFileObject(mediaFiles[i]);
        added++;
      } catch (e) {
        toast('导入失败：' + e.message, 2800);
      }
    }
    if (added > 0) {
      userTouchedPhoto = true;
      activeIdx = 0; // unshifted to front of filmstrip!
      recordLastViewedPhoto();
      syncControlsFromState();
      renderFilmstrip();
      if (curItem().isVideo) curItem().source.play();
      syncVideoLoop();
      requestRender(true);
      toast('已切换为你上传的图片，右侧全部滤镜小图已同步更新！');
    }
  }

  $('btnAddMedia').addEventListener('click', function () { $('mediaInput').click(); });
  $('btnQuickPhoto').addEventListener('click', function () { $('mediaInput').click(); });
  $('mediaInput').addEventListener('change', async function () {
    await handleIncomingFiles($('mediaInput').files);
    $('mediaInput').value = '';
  });

  // Drag-and-Drop onto Viewport & Window + Ctrl+V Clipboard Image Paste
  (function () {
    var stg = $('stage');
    var dragDepth = 0;
    window.addEventListener('dragenter', function (e) {
      if (e.dataTransfer && Array.from(e.dataTransfer.types || []).indexOf('Files') >= 0) {
        e.preventDefault();
        dragDepth++;
        stg.classList.add('dragging');
      }
    });
    window.addEventListener('dragover', function (e) {
      if (e.dataTransfer && Array.from(e.dataTransfer.types || []).indexOf('Files') >= 0) {
        e.preventDefault();
      }
    });
    window.addEventListener('dragleave', function () {
      dragDepth = Math.max(0, dragDepth - 1);
      if (dragDepth === 0) stg.classList.remove('dragging');
    });
    window.addEventListener('drop', function (e) {
      dragDepth = 0;
      stg.classList.remove('dragging');
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
        e.preventDefault();
        switchMainTab('studio');
        handleIncomingFiles(e.dataTransfer.files);
      }
    });
    window.addEventListener('paste', function (e) {
      if (['INPUT', 'TEXTAREA'].indexOf((e.target && e.target.tagName) || '') >= 0) return;
      var items = (e.clipboardData && e.clipboardData.items) || [];
      var imgs = [];
      for (var i = 0; i < items.length; i++) {
        if (items[i].type && items[i].type.indexOf('image/') === 0) {
          var blob = items[i].getAsFile();
          if (blob) imgs.push(blob);
        }
      }
      if (imgs.length) {
        e.preventDefault();
        switchMainTab('studio');
        handleIncomingFiles(imgs);
      }
    });
  })();

  // ---- Live Graded Thumbnail Generator + Redesigned Studio Preset & 3D LUT Grid ----
  var STUDIO_CATS = ['全部', '★ 收藏', 'LUT大师', '网红神卷', '日系港风', '外部LUT', '我的配方', 'Fujifilm', 'Kodak', 'Sony', '电影', 'PP电影', 'Ricoh GR', 'Leica & 经典', '黑白'];
  var curStudioCat = '全部';
  var curSceneKey = '';
  var _thumbCacheKey = '';
  var _thumbCache = {};
  var _thumbSrcPixels = null;
  var _thumbQueueId = 0;
  var _thumbRenderer = null, _thumbBaseCanvas = null;

  function ensureThumbBase() {
    var it = curItem();
    if (!it || !it.source) return false;
    var card = document.querySelector('.p-thumb-wrap');
    var cardWidth = card ? Math.max(card.getBoundingClientRect().width, card.getBoundingClientRect().height * 1.5) : (window.matchMedia('(max-width:860px)').matches ? 112 : Math.max(160,document.querySelector('.controls-col').clientWidth/2-24));
    var tw = Math.max(192, Math.min(768, Math.ceil(cardWidth * (window.devicePixelRatio || 1))));
    var th = Math.round(tw * 2 / 3);
    var key = it.id + '|' + JSON.stringify([it.edit.inputGamma,it.edit.inputGamut,it.edit.inputRange,tw,th]);
    if (_thumbCacheKey === key && _thumbSrcPixels) return true;
    _thumbCacheKey = key;
    _thumbCache = {};
    var sw = it.source.videoWidth || it.source.naturalWidth || it.source.width || 120;
    var sh = it.source.videoHeight || it.source.naturalHeight || it.source.height || 80;

    var c = document.createElement('canvas');
    c.width = tw; c.height = th;
    var ctx = c.getContext('2d');
    var scale = Math.max(tw / sw, th / sh);
    var dw = sw * scale, dh = sh * scale;
    ctx.imageSmoothingEnabled = true;ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(it.source, (tw - dw) / 2, (th - dh) / 2, dw, dh);
    _thumbBaseCanvas = c;
    _thumbSrcPixels = ctx.getImageData(0, 0, tw, th);
    return true;
  }

  function buildThumbForJob(job) {
    if (!ensureThumbBase()) return '';
    if (_thumbCache[job.cacheId]) return _thumbCache[job.cacheId];
    var src = _thumbSrcPixels;
    var tw = src.width, th = src.height;
    var c = document.createElement('canvas');
    c.width = tw; c.height = th;
    var ctx = c.getContext('2d');
    var out = ctx.createImageData(tw, th);
    var sd = src.data, od = out.data;
    var look = RLS.recipeToShaderLook(job.recipe || null);
    var defSt = RLS.defaultEditState();
    defSt.inputGamma=curEdit().inputGamma;defSt.inputGamut=curEdit().inputGamut;defSt.inputRange=curEdit().inputRange;
    if (job.lutId) defSt.lutId = job.lutId;
    if (!_thumbRenderer) _thumbRenderer = new RLS.StudioRenderer(document.createElement('canvas'));
    if (_thumbRenderer.gl && !_thumbRenderer.gl.isContextLost()) {
      _thumbRenderer.render(_thumbBaseCanvas,defSt,job.recipe||null,{maxDim:tw,lutDirty:true,split:-1,holdOrig:false});
      var sharpUrl=_thumbRenderer.canvas.toDataURL('image/jpeg',0.94);
      _thumbCache[job.cacheId]=sharpUrl;return sharpUrl;
    }
    for (var i = 0; i < sd.length; i += 4) {
      var rgb = RLS.evalColorPoint(sd[i] / 255, sd[i + 1] / 255, sd[i + 2] / 255, defSt, look, null);
      od[i] = rgb[0] * 255;
      od[i + 1] = rgb[1] * 255;
      od[i + 2] = rgb[2] * 255;
      od[i + 3] = 255;
    }
    ctx.putImageData(out, 0, 0);
    var url = c.toDataURL('image/jpeg', 0.94);
    _thumbCache[job.cacheId] = url;
    return url;
  }

  var thumbResizeTimer;
  window.addEventListener('resize',function(){clearTimeout(thumbResizeTimer);thumbResizeTimer=setTimeout(function(){if(curItem()&&$('view-studio').classList.contains('active'))renderStudioPresets({preserveScroll:true});},180);});
  function schedulePresetThumbs(jobs) {
    var qid = ++_thumbQueueId;
    var ptr = 0;
    function step() {
      if (qid !== _thumbQueueId) return;
      var end = Math.min(jobs.length, ptr + 1);
      for (; ptr < end; ptr++) {
        var j = jobs[ptr];
        var imgEl = document.getElementById(j.domId);
        if (imgEl) imgEl.src = buildThumbForJob(j);
      }
      if (ptr < jobs.length) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function updateActiveLookHeader() {
    var st = curEdit();
    var lut = activeLutFor(st);
    var rec = activeRecipeFor(st);
    if (lut) {
      $('curLookTitle').textContent = (lut.cn ? (lut.cn + ' · ' + lut.name) : lut.name);
      $('curLookSub').textContent = '[3D LUT 暗房/视频] ' + (lut.sub || '3D LUT 色彩映射');
      $('btnEditInWs').disabled = true;
    } else if (rec) {
      var srcTag = rec.src ? ('[' + rec.src + '] ') : (st.customRecipe ? '[我的自定] ' : '');
      $('curLookTitle').textContent = formatPresetDisplay(rec);
      $('curLookSub').textContent = srcTag + RL.summary(rec);
      $('btnEditInWs').disabled = false;
    } else {
      $('curLookTitle').textContent = '原片无胶片预设';
      $('curLookSub').textContent = '点击下方胶片卡、场景推荐或导入外部 .CUBE LUT';
      $('btnEditInWs').disabled = true;
    }
  }

  var _visiblePresetEntries = [];

  function scrollToActivePresetCard(smooth) {
    var box = document.querySelector('.panel-scroll');
    var act = $('studioPresetGrid').querySelector('.p-card.active');
    var phoneLayout = window.matchMedia('(max-width: 860px)').matches;
    if (phoneLayout) box = document.querySelector('.panel-scroll');
    if (!smooth) return !!act;
    if (phoneLayout && act) {
      var strip = $('looksScrollBox');
      strip.scrollTo({left: Math.max(0, act.offsetLeft - 8), behavior:'smooth'});
      return true;
    }
    if (!box) return false;
    if (!act) {
      box.scrollTop = 0;
      return false;
    }
    function doScroll() {
      var targetTop = Math.max(0, box.scrollTop + act.getBoundingClientRect().top - box.getBoundingClientRect().top - 12);
      if (smooth && box.scrollTo) {
        box.scrollTo({ top: targetTop, behavior: 'smooth' });
      } else {
        box.scrollTop = targetTop;
      }
      act.classList.remove('pulse');
      void act.offsetWidth;
      act.classList.add('pulse');
    }
    if (box.clientHeight === 0) requestAnimationFrame(doScroll);
    else doScroll();
    return true;
  }

  // Scene Recommendation Quick Entry Buttons (Portrait -> Portra/Astia, Landscape -> Velvia/Ektar, etc.)
  function syncScenePickBar() {
    $('scenePickBar').querySelectorAll('[data-scene]').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-scene') === curSceneKey);
    });
  }
  $('scenePickBar').querySelectorAll('[data-scene]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var sk = btn.getAttribute('data-scene');
      if (curSceneKey === sk) {
        curSceneKey = '';
      } else {
        curSceneKey = sk;
        curStudioCat = '全部';
        $('presetSearch').value = '';
      }
      renderStudioPresets({ autoLocate: false });
      var box = $('looksScrollBox');
      if (box) box.scrollTop = 0;
    });
  });

  function renderStudioPresets(opts) {
    opts = opts || {};
    var box = $('looksScrollBox');
    var prevScroll = box ? box.scrollTop : 0;

    updateActiveLookHeader();
    syncScenePickBar();
    var favCnt = Object.keys(favMap).filter(function (k) { return favMap[k]; }).length;
    var activeScene = curSceneKey && RLS.SCENE_PICKS && RLS.SCENE_PICKS[curSceneKey] ? RLS.SCENE_PICKS[curSceneKey] : null;
    var sceneLutMap = null, sceneNameMap = null;
    if (activeScene) {
      sceneLutMap = {}; (activeScene.luts || []).forEach(function (id) { sceneLutMap[id] = true; });
      sceneNameMap = {}; (activeScene.names || []).forEach(function (nm) { sceneNameMap[nm] = true; });
    }

    $('studioCatChips').innerHTML = STUDIO_CATS.map(function (c) {
      var label = c;
      if (c === '我的配方' && myRecipes.length) label += ' ' + myRecipes.length;
      if (c === '外部LUT' && customLuts.length) label += ' ' + customLuts.length;
      if (c === '★ 收藏' && favCnt) label += ' ' + favCnt;
      return '<button class="chip' + (!activeScene && c === curStudioCat ? ' active' : '') + '" data-sc="' + c + '">' + label + '</button>';
    }).join('');
    $('studioCatChips').querySelectorAll('.chip').forEach(function (b) {
      b.addEventListener('click', function () {
        curSceneKey = '';
        curStudioCat = b.getAttribute('data-sc');
        renderStudioPresets({ autoLocate: true });
      });
    });

    var q = ($('presetSearch').value || '').trim().toLowerCase();
    $('btnClearSearch').style.display = q ? 'block' : 'none';
    var st = curEdit();
    var cards = [];
    var thumbJobs = [];
    var activeCardIdx = -1;
    _visiblePresetEntries = [];
    ensureThumbBase();
    var fallbackThumb = curItem() ? curItem().thumbUrl : '';

    // 1. User-Imported External .CUBE 3D LUTs
    if (!activeScene && (curStudioCat === '全部' || curStudioCat === '外部LUT' || curStudioCat === '★ 收藏')) {
      customLuts.forEach(function (cl, idx) {
        if (curStudioCat === '★ 收藏' && !favMap[cl.id]) return;
        if (q && cl.name.toLowerCase().indexOf(q) < 0 && 'lut cube'.indexOf(q) < 0) return;
        var isAct = st.lutId === cl.id;
        var isFav = !!favMap[cl.id];
        var domId = 'pth_cl_' + idx;
        var cId = 'cl_' + cl.id;
        var cached = _thumbCache[cId];
        var cPos = cards.length;
        if (isAct) activeCardIdx = cPos;
        if (!cached) thumbJobs.push({ domId: domId, cacheId: cId, lutId: cl.id, cardIdx: cPos });
        _visiblePresetEntries.push({ kind: 'lut', lutId: cl.id });
        cards.push(
          '<div class="p-card' + (isAct ? ' active' : '') + '" data-lut="' + cl.id + '">' +
            '<div class="p-thumb-wrap">' +
              '<img id="' + domId + '" src="' + (cached || fallbackThumb) + '" alt="">' +
              '<span class="p-cat-tag" style="color:var(--teal)">外部 LUT</span>' +
              '<button class="p-fav-btn' + (isFav ? ' on' : '') + '" data-fav="' + cl.id + '" title="收藏">' + (isFav ? '★' : '☆') + '</button>' +
            '</div>' +
            '<div class="p-body">' +
              '<div class="p-card-name" title="' + cl.name + '">' + cl.name + '</div>' +
              '<div class="p-card-meta" style="display:flex;justify-content:space-between;align-items:center"><span>' + cl.sub + '</span><span data-del-lut="' + cl.id + '" style="color:var(--bad);padding:0 3px" title="删除此 LUT">✕</span></div>' +
            '</div>' +
          '</div>'
        );
      });
    }

    // 2. Built-in 20 Master Cinema & Photography 3D LUTs
    if (activeScene || curStudioCat === '全部' || curStudioCat === 'LUT大师' || curStudioCat === '★ 收藏') {
      RLS.MASTER_LUTS.forEach(function (ml, idx) {
        if (activeScene && !sceneLutMap[ml.id]) return;
        if (!activeScene && curStudioCat === '★ 收藏' && !favMap[ml.id]) return;
        var hay = (ml.name + ' ' + (ml.cn || '') + ' ' + ml.sub + ' lut').toLowerCase();
        if (q && hay.indexOf(q) < 0) return;
        var isAct = st.lutId === ml.id;
        var isFav = !!favMap[ml.id];
        var domId = 'pth_ml_' + idx;
        var cId = 'ml_' + ml.id;
        var cached = _thumbCache[cId];
        var cPos = cards.length;
        if (isAct) activeCardIdx = cPos;
        if (!cached) thumbJobs.push({ domId: domId, cacheId: cId, lutId: ml.id, cardIdx: cPos });
        _visiblePresetEntries.push({ kind: 'lut', lutId: ml.id });
        var titleTxt = ml.cn || ml.name;
        cards.push(
          '<div class="p-card' + (isAct ? ' active' : '') + '" data-lut="' + ml.id + '">' +
            '<div class="p-thumb-wrap">' +
              '<img id="' + domId + '" src="' + (cached || fallbackThumb) + '" alt="">' +
              '<span class="p-src-tag pp" title="暗房修图与导出视频 .CUBE 专用">仅暗房</span>' +
              '<span class="p-cat-tag" style="color:var(--accent)">3D LUT</span>' +
              '<button class="p-fav-btn' + (isFav ? ' on' : '') + '" data-fav="' + ml.id + '" title="收藏">' + (isFav ? '★' : '☆') + '</button>' +
            '</div>' +
            '<div class="p-body">' +
              '<div class="p-card-name" title="' + ml.name + '">' + titleTxt + '</div>' +
              '<div class="p-card-meta" title="' + ml.sub + '">' + ml.name + '</div>' +
            '</div>' +
          '</div>'
        );
      });
    }

    // 3. User Saved Custom Camera Recipes
    if (!activeScene && (curStudioCat === '全部' || curStudioCat === '我的配方' || curStudioCat === '★ 收藏')) {
      myRecipes.forEach(function (mr, idx) {
        if (curStudioCat === '★ 收藏' && !favMap[mr.name]) return;
        var sum = RL.summary(mr);
        var hayMy = (mr.name + ' ' + (mr.cn || '') + ' ' + sum).toLowerCase();
        if (q && hayMy.indexOf(q) < 0) return;
        var isAct = !st.lutId && st.customRecipe && st.customRecipe.name === mr.name;
        var isFav = !!favMap[mr.name];
        var domId = 'pth_my_' + idx;
        var cId = 'my_' + mr.name + '_' + sum;
        var cached = _thumbCache[cId];
        var cPos = cards.length;
        if (isAct) activeCardIdx = cPos;
        if (!cached) thumbJobs.push({ domId: domId, cacheId: cId, recipe: mr, cardIdx: cPos });
        _visiblePresetEntries.push({ kind: 'my', idx: idx });
        var myTitle = mr.cn || mr.name;
        var mySub = mr.cn ? (mr.name + ' · ' + sum) : sum;
        cards.push(
          '<div class="p-card' + (isAct ? ' active' : '') + '" data-my="' + idx + '">' +
            '<div class="p-thumb-wrap">' +
              '<img id="' + domId + '" src="' + (cached || fallbackThumb) + '" alt="">' +
              '<span class="p-src-tag">自定</span>' +
              '<span class="p-cat-tag">我的配方</span>' +
              '<button class="p-fav-btn' + (isFav ? ' on' : '') + '" data-fav="' + mr.name.replace(/"/g, '&quot;') + '" title="收藏">' + (isFav ? '★' : '☆') + '</button>' +
            '</div>' +
            '<div class="p-body">' +
              '<div class="p-card-name" title="' + formatPresetDisplay(mr) + '">' + myTitle + '</div>' +
              '<div class="p-card-meta" title="' + mySub + '">' + mySub + '</div>' +
            '</div>' +
          '</div>'
        );
      });
    }

    // 4. Built-in 113 Camera-Compatible Film Recipes (76 Official + 1 Factory + 30 Community + 6 PP)
    if (activeScene || ['我的配方', 'LUT大师', '外部LUT'].indexOf(curStudioCat) < 0) {
      var presetOrder = [];
      if (activeScene) {
        (activeScene.names || []).forEach(function (nm) {
          var fi = RLS.PRESETS.findIndex(function (x) { return x.name === nm; });
          if (fi >= 0) presetOrder.push(fi);
        });
      } else {
        for (var pi = 0; pi < RLS.PRESETS.length; pi++) presetOrder.push(pi);
      }
      presetOrder.forEach(function (idx) {
        var p = RLS.PRESETS[idx];
        if (!activeScene) {
          if (curStudioCat === '★ 收藏' && !favMap[p.name]) return;
          if (curStudioCat !== '全部' && curStudioCat !== '★ 收藏' && p.cat !== curStudioCat) return;
        }
        var sum = RL.summary(p);
        var hay = (p.name + ' ' + (p.cn || '') + ' ' + sum + ' ' + p.cat + ' ' + (p.src || '')).toLowerCase();
        if (q && hay.indexOf(q) < 0) return;
        var isAct = !st.lutId && !st.customRecipe && st.presetIdx === idx;
        var isFav = !!favMap[p.name];
        var domId = 'pth_p_' + idx;
        var cId = 'p_' + idx;
        var cached = _thumbCache[cId];
        var cPos = cards.length;
        if (isAct) activeCardIdx = cPos;
        if (!cached) thumbJobs.push({ domId: domId, cacheId: cId, recipe: p, cardIdx: cPos });
        _visiblePresetEntries.push({ kind: 'preset', idx: idx });
        var dispTitle = p.cn ? p.cn : p.name;
        var dispSub = p.cn ? (p.name + ' · ' + sum) : sum;
        var srcBadge = p.src === '社区精选'
          ? '<span class="p-src-tag comm" title="社区精选扩展配方（非相机默认内置76款，可扫码或导出.YML拷卡使用）">社区</span>'
          : p.src === 'PP扩展'
            ? '<span class="p-src-tag pp" title="Format 3 图片配置文件（仅支持带PP菜单的A6300+/A7，A6000不支持）">PP扩展</span>'
            : '<span class="p-src-tag" title="相机端 RecipeLab 官方内置预设">官方</span>';
        cards.push(
          '<div class="p-card' + (isAct ? ' active' : '') + '" data-pidx="' + idx + '">' +
            '<div class="p-thumb-wrap">' +
              '<img id="' + domId + '" src="' + (cached || fallbackThumb) + '" alt="">' +
              srcBadge +
              '<span class="p-cat-tag">' + p.cat + '</span>' +
              '<button class="p-fav-btn' + (isFav ? ' on' : '') + '" data-fav="' + p.name.replace(/"/g, '&quot;') + '" title="收藏">' + (isFav ? '★' : '☆') + '</button>' +
            '</div>' +
            '<div class="p-body">' +
              '<div class="p-card-name" title="' + formatPresetDisplay(p) + ' [' + (p.src || '官方内置') + ']">' + dispTitle + '</div>' +
              '<div class="p-card-meta" title="' + dispSub + '">' + dispSub + '</div>' +
            '</div>' +
          '</div>'
        );
      });
    }

    var emptyMsg = curStudioCat === '外部LUT'
      ? '尚未导入外部 .CUBE 滤镜，点击上方「＋导LUT」即可批量载入你下载的 .cube 调色包'
      : '没有找到匹配的胶片或 LUT';
    $('studioPresetGrid').innerHTML = cards.length ? cards.join('') : '<div class="hint" style="grid-column:1/-1;text-align:center;padding:24px 10px">' + emptyMsg + '</div>';

    $('studioPresetGrid').querySelectorAll('.p-fav-btn').forEach(function (fb) {
      fb.addEventListener('click', function (e) {
        e.stopPropagation();
        var nm = fb.getAttribute('data-fav');
        favMap[nm] = !favMap[nm];
        saveFavs(favMap);
        renderStudioPresets({ preserveScroll: true });
      });
    });

    $('studioPresetGrid').querySelectorAll('[data-del-lut]').forEach(function (db) {
      db.addEventListener('click', function (e) {
        e.stopPropagation();
        var lid = db.getAttribute('data-del-lut');
        RLS.unregisterCustomLut(lid);
        customLuts = customLuts.filter(function (x) { return x.id !== lid; });
        saveCustomLuts(customLuts);
        if (curEdit().lutId === lid) curEdit().lutId = '';
        renderStudioPresets({ preserveScroll: true });
        requestRender(true);
        toast('已移除外部 LUT');
      });
    });

    $('studioPresetGrid').querySelectorAll('.p-card').forEach(function (el) {
      el.addEventListener('click', function () {
        var st2 = curEdit();
        if (el.hasAttribute('data-lut')) {
          st2.lutId = el.getAttribute('data-lut');
          st2.customRecipe = null;
          st2.presetIdx = -1;
        } else if (el.hasAttribute('data-my')) {
          st2.lutId = '';
          st2.customRecipe = cloneJson(myRecipes[parseInt(el.getAttribute('data-my'), 10)]);
          st2.presetIdx = -1;
        } else {
          st2.lutId = '';
          st2.customRecipe = null;
          st2.presetIdx = parseInt(el.getAttribute('data-pidx'), 10);
        }
        $('studioPresetGrid').querySelectorAll('.p-card').forEach(function (c) { c.classList.toggle('active', c === el); });
        commitHistory();
        updateActiveLookHeader();
        requestRender(true);
      });
    });

    // Position scroll: preserveScroll keeps exact offset; autoLocate (default on category/photo switch) jumps to active filter if present!
    if (opts.preserveScroll && box) {
      box.scrollTop = prevScroll;
    } else if (opts.autoLocate !== false) {
      scrollToActivePresetCard(!!opts.smooth);
    }

    if (thumbJobs.length) {
      if (activeCardIdx >= 0) {
        thumbJobs.sort(function (a, b) {
          return Math.abs(a.cardIdx - activeCardIdx) - Math.abs(b.cardIdx - activeCardIdx);
        });
      }
      schedulePresetThumbs(thumbJobs);
    }
  }

  $('activeLookJump').addEventListener('click', function () {
    var st = curEdit();
    if (!st.lutId && !st.customRecipe && st.presetIdx < 0) return;
    if (!scrollToActivePresetCard(true)) {
      // Currently hidden by category, scene pick, or search filter -> switch to '全部' and jump straight to it!
      curSceneKey = '';
      curStudioCat = '全部';
      $('presetSearch').value = '';
      renderStudioPresets({ autoLocate: true, smooth: true });
    }
  });

  $('btnImportLut').addEventListener('click', function () { $('lutFileInput').click(); });
  $('lutFileInput').addEventListener('change', async function () {
    var files = Array.from($('lutFileInput').files || []);
    $('lutFileInput').value = '';
    if (!files.length) return;
    var okCnt = 0, lastId = '';
    for (var i = 0; i < files.length; i++) {
      var txt = await files[i].text();
      var res = RLS.parseCubeLutText(txt, files[i].name);
      if (res.error) {
        toast(files[i].name + ': ' + res.error, 2800);
      } else {
        RLS.registerCustomLut(res.lut);
        customLuts.unshift(res.lut);
        lastId = res.lut.id;
        okCnt++;
      }
    }
    if (okCnt > 0) {
      saveCustomLuts(customLuts);
      curEdit().lutId = lastId;
      curEdit().presetIdx = -1;
      curEdit().customRecipe = null;
      curSceneKey = '';
      curStudioCat = '外部LUT';
      commitHistory();
      renderStudioPresets();
      requestRender(true);
      toast('成功载入 ' + okCnt + ' 个 .CUBE 3D LUT！');
    }
  });

  $('presetSearch').addEventListener('input', function () { renderStudioPresets({ autoLocate: true }); });
  $('btnClearSearch').addEventListener('click', function () {
    $('presetSearch').value = '';
    renderStudioPresets({ autoLocate: true });
  });

  // Unified Darkroom Keyboard Shortcuts: Undo/Redo, Space hold original, [/] & Arrows photo switch, R reset, C split, H hist, F fav, 1-6 subtabs, ? help
  var SUB_PANE_IDS = ['pane-looks', 'pane-light', 'pane-color', 'pane-fx', 'pane-crop', 'pane-frame'];
  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      $('helpModal').classList.remove('on');
      $('qrModal').classList.remove('on');
      if ($('scanModal').classList.contains('on')) stopCameraScan();
      return;
    }
    var tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    // Undo / Redo: Ctrl+Z, Ctrl+Shift+Z, Ctrl+Y
    if ((e.ctrlKey || e.metaKey) && !e.altKey) {
      var lk = e.key.toLowerCase();
      if (lk === 'z') {
        e.preventDefault();
        if (e.shiftKey) redoEdit(); else undoEdit();
        return;
      }
      if (lk === 'y') {
        e.preventDefault();
        redoEdit();
        return;
      }
      return;
    }
    if (e.altKey) return;

    if (e.key === '?') {
      e.preventDefault();
      $('helpModal').classList.toggle('on');
      return;
    }

    if (!$('view-studio').classList.contains('active')) return;

    // Hold Space to view original
    if (e.code === 'Space' || e.key === ' ') {
      e.preventDefault();
      if (!holdOrig) setHold(true);
      return;
    }

    // [ and ] always switch previous / next photo
    if (e.key === '[') { e.preventDefault(); switchActivePhoto(activeIdx - 1); return; }
    if (e.key === ']') { e.preventDefault(); switchActivePhoto(activeIdx + 1); return; }

    // 1..6 switch right-hand adjustment sub-panels
    if (e.key >= '1' && e.key <= '6') {
      var pid = SUB_PANE_IDS[parseInt(e.key, 10) - 1];
      if (pid) { e.preventDefault(); activateSubTab(pid); }
      return;
    }

    var kl = e.key.toLowerCase();
    if (kl === 'r') {
      e.preventDefault();
      $('btnResetEdit').click();
      return;
    }
    if (kl === 'c' || e.key === '\\') {
      e.preventDefault();
      $('btnSplit').click();
      return;
    }
    if (kl === 'h') {
      e.preventDefault();
      $('btnHistToggle').click();
      return;
    }
    if (kl === 'f') {
      e.preventDefault();
      var stF = curEdit();
      var favKey = stF.lutId ? stF.lutId : (activeRecipeFor(stF) ? activeRecipeFor(stF).name : '');
      if (!favKey) { toast('请先选中一款胶片或 LUT'); return; }
      favMap[favKey] = !favMap[favKey];
      saveFavs(favMap);
      renderStudioPresets({ preserveScroll: true });
      toast(favMap[favKey] ? ('★ 已收藏：' + favKey) : ('已取消收藏：' + favKey), 1500);
      return;
    }

    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.key) >= 0) {
      // Outside Looks pane, Left/Right switches previous/next photo!
      if (!$('pane-looks').classList.contains('active')) {
        if (e.key === 'ArrowLeft') { e.preventDefault(); switchActivePhoto(activeIdx - 1); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); switchActivePhoto(activeIdx + 1); }
        return;
      }
      if (!_visiblePresetEntries.length) return;
      e.preventDefault();
      var st = curEdit();
      var curPos = _visiblePresetEntries.findIndex(function (x) {
        if (x.kind === 'lut') return st.lutId === x.lutId;
        if (x.kind === 'my') return !st.lutId && st.customRecipe && myRecipes[x.idx] && st.customRecipe.name === myRecipes[x.idx].name;
        return !st.lutId && !st.customRecipe && st.presetIdx === x.idx;
      });
      var step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowDown' ? 2 : -2;
      var nextPos = curPos < 0 ? 0 : Math.max(0, Math.min(_visiblePresetEntries.length - 1, curPos + step));
      var pick = _visiblePresetEntries[nextPos];
      if (pick.kind === 'lut') { st.lutId = pick.lutId; st.customRecipe = null; st.presetIdx = -1; }
      else if (pick.kind === 'my') { st.lutId = ''; st.customRecipe = cloneJson(myRecipes[pick.idx]); st.presetIdx = -1; }
      else { st.lutId = ''; st.customRecipe = null; st.presetIdx = pick.idx; }
      var cards = $('studioPresetGrid').querySelectorAll('.p-card');
      cards.forEach(function (c, i) {
        c.classList.toggle('active', i === nextPos);
        if (i === nextPos) c.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      });
      commitHistory();
      updateActiveLookHeader();
      requestRender(true);
    }
  });
  window.addEventListener('keyup', function (e) {
    if ((e.code === 'Space' || e.key === ' ') && holdOrig) setHold(false);
  });
  window.addEventListener('blur', function () {
    if (holdOrig) setHold(false);
  });

  $('btnClearPreset').addEventListener('click', function () {
    curEdit().presetIdx = -1;
    curEdit().customRecipe = null;
    curEdit().lutId = '';
    commitHistory();
    renderStudioPresets();
    requestRender(true);
  });
  $('btnEditInWs').addEventListener('click', function () {
    var rec = activeRecipeFor(curEdit());
    if (!rec) { toast('请先选中一款胶片配方'); return; }
    fillWorkshopForm(rec);
    switchMainTab('workshop');
    toast('已载入「' + rec.name + '」到配方工坊');
  });

  // ---- Sliders Binding & Double-click Label Reset ----
  var SLIDER_KEYS = [
    'strength', 'exposure', 'contrast', 'highlights', 'shadows', 'whites', 'blacks',
    'temp', 'tint', 'vibrance', 'saturation',
    'grain', 'grainSize', 'grainRough', 'mist', 'mistThresh', 'mistRadius', 'texture', 'halation',
    'clarity', 'dehaze', 'sharpen', 'vignette', 'vigFeather',
    'skinProtect', 'skinTone', 'skinSmooth',
    'maskEv', 'maskTemp', 'maskRadius', 'straighten'
  ];

  function formatSliderVal(k, v) {
    if (k === 'strength') return v + '%';
    if (k === 'straighten') return v + '°';
    return v > 0 && ['grain','grainSize','grainRough','mist','mistThresh','mistRadius','halation','sharpen','vigFeather','skinProtect','skinSmooth','maskRadius'].indexOf(k) < 0 ? ('+' + v) : String(v);
  }

  function getSliderDefault(k) {
    var lbl = document.querySelector('label[data-reset="' + k + '"]');
    return lbl ? parseFloat(lbl.getAttribute('data-def') || '0') : 0;
  }

  function updateSliderBadge(k, val) {
    var span = $('ed_' + k + '_v');
    if (!span) return;
    span.textContent = formatSliderVal(k, val);
    span.classList.toggle('changed', Math.abs(val - getSliderDefault(k)) > 1e-4);
  }

  SLIDER_KEYS.forEach(function (k) {
    var inp = $('ed_' + k);
    if (!inp) return;
    inp.addEventListener('input', function () {
      var val = k === 'straighten' ? parseFloat(inp.value) : parseInt(inp.value, 10);
      curEdit()[k] = val;
      updateSliderBadge(k, val);
      var needsLut = ['strength','exposure','contrast','highlights','shadows','whites','blacks','temp','tint','vibrance','saturation','dehaze','skinProtect','skinTone'].indexOf(k) >= 0;
      requestRender(needsLut);
    });
    inp.addEventListener('change', commitHistory);
    var vSpan = $('ed_' + k + '_v');
    if (vSpan) {
      vSpan.addEventListener('click', function () {
        var def = getSliderDefault(k);
        curEdit()[k] = def;
        inp.value = def;
        updateSliderBadge(k, def);
        commitHistory();
        requestRender(true);
      });
    }
  });

  document.querySelectorAll('label[data-reset]').forEach(function (lbl) {
    lbl.addEventListener('dblclick', function () {
      var k = lbl.getAttribute('data-reset');
      var def = parseFloat(lbl.getAttribute('data-def') || '0');
      curEdit()[k] = def;
      $('ed_' + k).value = def;
      updateSliderBadge(k, def);
      commitHistory();
      requestRender(true);
    });
  });

  var pickingMaskCenter = false;
  function syncMaskPinUI() {
    var st = curEdit();
    var isRad = (st.maskMode === 'radial');
    var tools = $('radialMaskTools');
    if (tools) tools.style.display = isRad ? 'block' : 'none';
    var pin = $('maskPin');
    var mx = st.maskX === undefined ? 0.5 : st.maskX;
    var my = st.maskY === undefined ? 0.5 : st.maskY;
    if (pin) {
      pin.style.display = (isRad && !holdOrig) ? 'block' : 'none';
      pin.style.left = (mx * 100).toFixed(2) + '%';
      pin.style.top = (my * 100).toFixed(2) + '%';
    }
    var lbl = $('maskPosLabel');
    if (lbl) lbl.textContent = Math.round(mx * 100) + '%, ' + Math.round(my * 100) + '%';
    if (!isRad && pickingMaskCenter) {
      pickingMaskCenter = false;
      $('canvasWrap').classList.remove('picking-mask');
      if ($('btnPickMaskCenter')) $('btnPickMaskCenter').classList.remove('primary');
    }
  }
  function setMaskCenterFromEvent(ev) {
    var rect = glCanvas.getBoundingClientRect();
    var pt = ev.touches ? ev.touches[0] : ev;
    var nx = Math.max(0.02, Math.min(0.98, (pt.clientX - rect.left) / Math.max(1, rect.width)));
    var ny = Math.max(0.02, Math.min(0.98, (pt.clientY - rect.top) / Math.max(1, rect.height)));
    curEdit().maskX = +nx.toFixed(4);
    curEdit().maskY = +ny.toFixed(4);
    syncMaskPinUI();
    requestRender(false);
  }
  $('ed_maskMode').addEventListener('change', function () {
    curEdit().maskMode = $('ed_maskMode').value;
    syncMaskPinUI();
    commitHistory();
    requestRender(false);
  });
  (function () {
    var pin = $('maskPin');
    var draggingPin = false;
    if (pin) {
      pin.addEventListener('mousedown', function (e) { e.stopPropagation(); e.preventDefault(); draggingPin = true; });
      window.addEventListener('mousemove', function (e) { if (draggingPin) { e.preventDefault(); setMaskCenterFromEvent(e); } });
      window.addEventListener('mouseup', function () { if (draggingPin) { draggingPin = false; commitHistory(); } });
      pin.addEventListener('touchstart', function (e) { e.stopPropagation(); e.preventDefault(); draggingPin = true; }, { passive: false });
      window.addEventListener('touchmove', function (e) { if (draggingPin) { e.preventDefault(); setMaskCenterFromEvent(e); } }, { passive: false });
      window.addEventListener('touchend', function () { if (draggingPin) { draggingPin = false; commitHistory(); } });
    }
    var btnPick = $('btnPickMaskCenter');
    if (btnPick) {
      btnPick.addEventListener('click', function () {
        if (curEdit().maskMode !== 'radial') {
          curEdit().maskMode = 'radial';
          $('ed_maskMode').value = 'radial';
        }
        pickingMaskCenter = !pickingMaskCenter;
        $('canvasWrap').classList.toggle('picking-mask', pickingMaskCenter);
        btnPick.classList.toggle('primary', pickingMaskCenter);
        syncMaskPinUI();
        if (pickingMaskCenter) toast('点击照片上的人脸位置即可定位提亮中心');
      });
    }
    var btnReset = $('btnResetMaskCenter');
    if (btnReset) {
      btnReset.addEventListener('click', function () {
        curEdit().maskX = 0.5;
        curEdit().maskY = 0.5;
        syncMaskPinUI();
        commitHistory();
        requestRender(false);
      });
    }
    var btnFaceLight = $('btnPortraitFaceLight');
    if (btnFaceLight) {
      btnFaceLight.addEventListener('click', function () {
        var st = curEdit();
        st.maskMode = 'radial';
        if (!st.maskEv || Math.abs(st.maskEv) < 5) st.maskEv = 22;
        if (!st.maskRadius) st.maskRadius = 50;
        $('ed_maskMode').value = 'radial';
        if ($('ed_maskEv')) { $('ed_maskEv').value = st.maskEv; updateSliderBadge('maskEv', st.maskEv); }
        if ($('ed_maskRadius')) { $('ed_maskRadius').value = st.maskRadius; updateSliderBadge('maskRadius', st.maskRadius); }
        pickingMaskCenter = true;
        $('canvasWrap').classList.add('picking-mask');
        if (btnPick) btnPick.classList.add('primary');
        syncMaskPinUI();
        commitHistory();
        requestRender(false);
        toast('已开启面部提亮（+22），请点击照片上的人脸位置');
      });
    }
    var btnFaceOff = $('btnPortraitFaceOff');
    if (btnFaceOff) {
      btnFaceOff.addEventListener('click', function () {
        curEdit().maskMode = 'off';
        $('ed_maskMode').value = 'off';
        syncMaskPinUI();
        commitHistory();
        requestRender(false);
        toast('已关闭面部径向补光');
      });
    }
    $('canvasWrap').addEventListener('click', function (e) {
      if (!pickingMaskCenter || curEdit().maskMode !== 'radial') return;
      if (e.target && e.target.id === 'maskPin') return;
      e.stopPropagation();
      setMaskCenterFromEvent(e);
      pickingMaskCenter = false;
      $('canvasWrap').classList.remove('picking-mask');
      if (btnPick) btnPick.classList.remove('primary');
      commitHistory();
    });
  })();

  // ---- Interactive Spline Tone Curve Canvas ----
  var curCurveCh = 'rgb';
  var curveCanvas = $('curveCanvas');
  var dragPtIdx = -1;

  document.querySelectorAll('[data-ch]').forEach(function (b) {
    b.addEventListener('click', function () {
      curCurveCh = b.getAttribute('data-ch');
      document.querySelectorAll('[data-ch]').forEach(function (x) { x.classList.toggle('active', x === b); });
      drawCurveEditor();
    });
  });

  $('btnResetCurve').addEventListener('click', function () {
    curEdit().curves = { rgb: [[0,0],[1,1]], r: [[0,0],[1,1]], g: [[0,0],[1,1]], b: [[0,0],[1,1]] };
    commitHistory();
    drawCurveEditor();
    requestRender(true);
  });
  document.querySelectorAll('[data-cpreset]').forEach(function (b) {
    b.addEventListener('click', function () {
      var kind = b.getAttribute('data-cpreset');
      if (kind === 'filmS') {
        curEdit().curves[curCurveCh] = [[0, 0.02], [0.25, 0.20], [0.75, 0.81], [1, 0.98]];
      } else if (kind === 'matte') {
        curEdit().curves[curCurveCh] = [[0, 0.09], [0.28, 0.25], [0.75, 0.78], [1, 0.94]];
      }
      commitHistory();
      drawCurveEditor();
      requestRender(true);
    });
  });

  function drawCurveEditor() {
    var ctx = curveCanvas.getContext('2d');
    var W = curveCanvas.width, H = curveCanvas.height;
    ctx.clearRect(0, 0, W, H);

    // 4x4 grid + diagonal
    ctx.strokeStyle = '#222834';
    ctx.lineWidth = 1;
    for (var i = 1; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo((W * i) / 4, 0); ctx.lineTo((W * i) / 4, H); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, (H * i) / 4); ctx.lineTo(W, (H * i) / 4); ctx.stroke();
    }
    ctx.strokeStyle = '#2d3545';
    ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(W, 0); ctx.stroke();

    var colors = { rgb: '#eceae4', r: '#ff7b72', g: '#7ee787', b: '#79c0ff' };
    ['r', 'g', 'b', 'rgb'].forEach(function (ch) {
      var pts = curEdit().curves[ch];
      var lut = RLS.evalCurvePoints(pts);
      ctx.strokeStyle = colors[ch];
      ctx.globalAlpha = ch === curCurveCh ? 1.0 : 0.28;
      ctx.lineWidth = ch === curCurveCh ? 2.2 : 1.2;
      ctx.beginPath();
      for (var x = 0; x < 256; x++) {
        var px = (x / 255) * W;
        var py = H - (lut[x] / 255) * H;
        if (x === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
    });
    ctx.globalAlpha = 1;

    // Control points of active channel
    var actPts = curEdit().curves[curCurveCh];
    actPts.forEach(function (pt) {
      var px = pt[0] * W, py = (1 - pt[1]) * H;
      ctx.fillStyle = colors[curCurveCh];
      ctx.beginPath(); ctx.arc(px, py, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#0c0e13'; ctx.lineWidth = 2; ctx.stroke();
    });
  }

  function curvePos(ev) {
    var rect = curveCanvas.getBoundingClientRect();
    var cx = (ev.touches ? ev.touches[0].clientX : ev.clientX) - rect.left;
    var cy = (ev.touches ? ev.touches[0].clientY : ev.clientY) - rect.top;
    return [
      Math.max(0, Math.min(1, cx / rect.width)),
      Math.max(0, Math.min(1, 1 - cy / rect.height))
    ];
  }

  function onCurveDown(ev) {
    ev.preventDefault();
    var p = curvePos(ev);
    var pts = curEdit().curves[curCurveCh];
    var best = -1, bestD = 0.08;
    for (var i = 0; i < pts.length; i++) {
      var d = Math.hypot(pts[i][0] - p[0], pts[i][1] - p[1]);
      if (d < bestD) { bestD = d; best = i; }
    }
    if (best >= 0) {
      dragPtIdx = best;
    } else if (pts.length < 8) {
      pts.push([p[0], p[1]]);
      pts.sort(function (a, b) { return a[0] - b[0]; });
      for (var j = 0; j < pts.length; j++) if (Math.abs(pts[j][0] - p[0]) < 1e-4) dragPtIdx = j;
      drawCurveEditor();
      requestRender(true);
    }
  }
  function onCurveMove(ev) {
    if (dragPtIdx < 0) return;
    ev.preventDefault();
    var p = curvePos(ev);
    var pts = curEdit().curves[curCurveCh];
    if (dragPtIdx === 0) p[0] = 0;
    else if (dragPtIdx === pts.length - 1) p[0] = 1;
    else p[0] = Math.max(pts[dragPtIdx - 1][0] + 0.02, Math.min(pts[dragPtIdx + 1][0] - 0.02, p[0]));
    pts[dragPtIdx] = p;
    drawCurveEditor();
    requestRender(true);
  }
  function onCurveUp() {
    if (dragPtIdx >= 0) {
      dragPtIdx = -1;
      commitHistory();
    }
  }

  curveCanvas.addEventListener('mousedown', onCurveDown);
  window.addEventListener('mousemove', onCurveMove);
  window.addEventListener('mouseup', onCurveUp);
  curveCanvas.addEventListener('touchstart', onCurveDown, { passive: false });
  curveCanvas.addEventListener('touchmove', onCurveMove, { passive: false });
  curveCanvas.addEventListener('touchend', onCurveUp);
  curveCanvas.addEventListener('dblclick', function (ev) {
    var p = curvePos(ev);
    var pts = curEdit().curves[curCurveCh];
    for (var i = 1; i < pts.length - 1; i++) {
      if (Math.hypot(pts[i][0] - p[0], pts[i][1] - p[1]) < 0.09) {
        pts.splice(i, 1);
        commitHistory();
        drawCurveEditor();
        requestRender(true);
        break;
      }
    }
  });

  // ---- 8-Channel HSL Mixer ----
  var HSL_INFO = [
    { name: '红 Red', hex: '#e5484d' },
    { name: '橙 Orange', hex: '#f76b15' },
    { name: '黄 Yellow', hex: '#f5d90a' },
    { name: '绿 Green', hex: '#46a758' },
    { name: '青 Aqua', hex: '#00b5ad' },
    { name: '蓝 Blue', hex: '#3e63dd' },
    { name: '紫 Purple', hex: '#8e4ec6' },
    { name: '洋红 Magenta', hex: '#e93d82' }
  ];
  var curHslIdx = 0;

  function renderHslDots() {
    $('hslDots').innerHTML = HSL_INFO.map(function (c, idx) {
      return '<button class="hsl-dot' + (idx === curHslIdx ? ' active' : '') + '" data-hi="' + idx + '" style="background:' + c.hex + '" title="' + c.name + '"></button>';
    }).join('');
    $('hslDots').querySelectorAll('.hsl-dot').forEach(function (b) {
      b.addEventListener('click', function () {
        curHslIdx = parseInt(b.getAttribute('data-hi'), 10);
        syncHslSliders();
        renderHslDots();
      });
    });
  }
  function syncHslSliders() {
    var st = curEdit();
    $('hslChLabel').textContent = HSL_INFO[curHslIdx].name;
    ['H', 'S', 'L'].forEach(function (axis) {
      var v = st['hsl' + axis][curHslIdx] || 0;
      $('ed_hsl' + axis).value = v;
      $('ed_hsl' + axis + '_v').textContent = v > 0 ? '+' + v : v;
    });
  }
  ['H', 'S', 'L'].forEach(function (axis) {
    $('ed_hsl' + axis).addEventListener('input', function () {
      var v = parseInt($('ed_hsl' + axis).value, 10);
      curEdit()['hsl' + axis][curHslIdx] = v;
      $('ed_hsl' + axis + '_v').textContent = v > 0 ? '+' + v : v;
      requestRender(true);
    });
    $('ed_hsl' + axis).addEventListener('change', commitHistory);
    $('ed_hsl' + axis + '_v').addEventListener('click', function () {
      curEdit()['hsl' + axis][curHslIdx] = 0;
      $('ed_hsl' + axis).value = 0;
      $('ed_hsl' + axis + '_v').textContent = '0';
      commitHistory();
      requestRender(true);
    });
  });
  $('btnResetHsl').addEventListener('click', function () {
    var st = curEdit();
    st.hslH = [0,0,0,0,0,0,0,0]; st.hslS = [0,0,0,0,0,0,0,0]; st.hslL = [0,0,0,0,0,0,0,0];
    commitHistory();
    syncHslSliders();
    requestRender(true);
  });

  // ---- 3-Way Color Grading Wheels ----
  var WHEEL_KEYS = ['shadows', 'midtones', 'highlights'];
  function drawWheel(key) {
    var cv = $('wheel_' + key);
    var ctx = cv.getContext('2d');
    var W = cv.width, R = W / 2 - 4, cx = W / 2, cy = W / 2;
    ctx.clearRect(0, 0, W, W);

    // Draw hue ring background once to cache
    if (!drawWheel._bg) {
      var bg = document.createElement('canvas');
      bg.width = W; bg.height = W;
      var bctx = bg.getContext('2d');
      var img = bctx.createImageData(W, W);
      for (var y = 0; y < W; y++) {
        for (var x = 0; x < W; x++) {
          var dx = x - cx, dy = y - cy;
          var dist = Math.hypot(dx, dy);
          var p = (y * W + x) * 4;
          if (dist <= R) {
            var sat = dist / R;
            var ang = Math.atan2(dy, dx);
            var rr = 0.5 + 0.5 * sat * Math.cos(ang);
            var gg = 0.5 + 0.5 * sat * Math.cos(ang - 2.094395);
            var bb = 0.5 + 0.5 * sat * Math.cos(ang + 2.094395);
            img.data[p] = Math.round(rr * 225);
            img.data[p + 1] = Math.round(gg * 225);
            img.data[p + 2] = Math.round(bb * 225);
            img.data[p + 3] = 235;
          }
        }
      }
      bctx.putImageData(img, 0, 0);
      drawWheel._bg = bg;
    }
    ctx.drawImage(drawWheel._bg, 0, 0);

    var wObj = curEdit().wheels[key];
    var px = cx + wObj.x * R, py = cy + wObj.y * R;
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(px, py); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#000'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  function drawAllWheels() { WHEEL_KEYS.forEach(drawWheel); }

  WHEEL_KEYS.forEach(function (key) {
    var cv = $('wheel_' + key);
    var dragging = false;
    function setFromEv(ev) {
      ev.preventDefault();
      var rect = cv.getBoundingClientRect();
      var x = ((ev.touches ? ev.touches[0].clientX : ev.clientX) - rect.left) / rect.width * 2 - 1;
      var y = ((ev.touches ? ev.touches[0].clientY : ev.clientY) - rect.top) / rect.height * 2 - 1;
      var mag = Math.hypot(x, y);
      if (mag > 1) { x /= mag; y /= mag; }
      curEdit().wheels[key].x = x;
      curEdit().wheels[key].y = y;
      drawWheel(key);
      requestRender(true);
    }
    cv.addEventListener('mousedown', function (e) { dragging = true; setFromEv(e); });
    window.addEventListener('mousemove', function (e) { if (dragging) setFromEv(e); });
    window.addEventListener('mouseup', function () { if (dragging) { dragging = false; commitHistory(); } });
    cv.addEventListener('touchstart', function (e) { dragging = true; setFromEv(e); }, { passive: false });
    cv.addEventListener('touchmove', function (e) { if (dragging) setFromEv(e); }, { passive: false });
    cv.addEventListener('touchend', function () { if (dragging) { dragging = false; commitHistory(); } });
    cv.addEventListener('dblclick', function () {
      curEdit().wheels[key].x = 0; curEdit().wheels[key].y = 0;
      commitHistory();
      drawWheel(key); requestRender(true);
    });
    $('wl_' + key).addEventListener('input', function () {
      curEdit().wheels[key].l = parseInt($('wl_' + key).value, 10);
      requestRender(true);
    });
    $('wl_' + key).addEventListener('change', commitHistory);
  });

  $('btnResetWheels').addEventListener('click', function () {
    curEdit().wheels = { shadows:{x:0,y:0,l:0}, midtones:{x:0,y:0,l:0}, highlights:{x:0,y:0,l:0} };
    WHEEL_KEYS.forEach(function (k) { $('wl_' + k).value = 0; });
    commitHistory();
    drawAllWheels();
    requestRender(true);
  });

  // ---- Crop, Geometry & Card Frame ----
  $('btnRotL').addEventListener('click', function () { curEdit().rot90 = (curEdit().rot90 + 3) % 4; commitHistory(); requestRender(false); });
  $('btnRotR').addEventListener('click', function () { curEdit().rot90 = (curEdit().rot90 + 1) % 4; commitHistory(); requestRender(false); });
  $('btnFlipH').addEventListener('click', function () { curEdit().flipH = !curEdit().flipH; commitHistory(); requestRender(false); });
  $('btnFlipV').addEventListener('click', function () { curEdit().flipV = !curEdit().flipV; commitHistory(); requestRender(false); });

  $('aspectBtns').querySelectorAll('button').forEach(function (b) {
    b.addEventListener('click', function () {
      curEdit().aspect = b.getAttribute('data-asp');
      $('aspectBtns').querySelectorAll('button').forEach(function (x) { x.classList.toggle('active', x === b); });
      commitHistory();
      requestRender(false);
    });
  });

  $('frameBtns').querySelectorAll('button').forEach(function (b) {
    b.addEventListener('click', function () {
      curEdit().frameStyle = b.getAttribute('data-frm');
      $('frameBtns').querySelectorAll('button').forEach(function (x) { x.classList.toggle('active', x === b); });
      commitHistory();
    });
  });
  $('ed_frameTitle').addEventListener('input', function () { curEdit().frameTitle = $('ed_frameTitle').value; });
  $('ed_frameTitle').addEventListener('change', commitHistory);
  $('ed_frameSub').addEventListener('input', function () { curEdit().frameSub = $('ed_frameSub').value; });
  $('ed_frameSub').addEventListener('change', commitHistory);

  // ---- Toolbar Actions: Copy / Paste / Sync All / Reset / Split / Hold / Histogram / Zoom ----
  function syncControlsFromState() {
    var st = curEdit();
    updateHistoryButtons();
    SLIDER_KEYS.forEach(function (k) {
      if ($('ed_' + k)) {
        $('ed_' + k).value = st[k];
        updateSliderBadge(k, st[k]);
      }
    });
    $('ed_maskMode').value = st.maskMode || 'off';
    syncMaskPinUI();
    $('ed_frameTitle').value = st.frameTitle || '';
    $('ed_frameSub').value = st.frameSub || '';
    $('aspectBtns').querySelectorAll('button').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-asp') === (st.aspect || 'free'));
    });
    $('frameBtns').querySelectorAll('button').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-frm') === (st.frameStyle || 'none'));
    });
    WHEEL_KEYS.forEach(function (k) { $('wl_' + k).value = st.wheels[k].l || 0; });
    syncHslSliders();
    renderStudioPresets();
    drawCurveEditor();
    drawAllWheels();
  }

  $('btnCopyEdit').addEventListener('click', function () {
    clipboardEdit = cloneJson(curEdit());
    $('btnPasteEdit').disabled = false;
    toast('已复制当前照片调色参数');
  });
  $('btnPasteEdit').addEventListener('click', function () {
    if (!clipboardEdit) return;
    var keepGeo = { rot90: curEdit().rot90, flipH: curEdit().flipH, flipV: curEdit().flipV };
    curItem().edit = Object.assign(cloneJson(clipboardEdit), keepGeo);
    commitHistory();
    syncControlsFromState();
    requestRender(true);
    toast('已粘贴调色');
  });
  $('btnSyncAll').addEventListener('click', function () {
    var src = cloneJson(curEdit());
    mediaItems.forEach(function (it, idx) {
      if (idx === activeIdx) return;
      ensureHistory(it);
      var keepGeo = { rot90: it.edit.rot90, flipH: it.edit.flipH, flipV: it.edit.flipV };
      it.edit = Object.assign(cloneJson(src), keepGeo);
      var snap = JSON.stringify(it.edit);
      if (snap !== it.history[it.histIdx]) {
        it.history = it.history.slice(0, it.histIdx + 1);
        it.history.push(snap);
        it.histIdx = it.history.length - 1;
      }
    });
    toast('已将当前胶片调色同步到全部 ' + mediaItems.length + ' 个文件');
  });
  $('btnResetEdit').addEventListener('click', function () {
    curItem().edit = RLS.defaultEditState();
    commitHistory();
    syncControlsFromState();
    requestRender(true);
    toast('已重置调色（可按 Ctrl+Z 撤销）');
  });

  // Split comparison
  $('btnSplit').addEventListener('click', function () {
    splitActive = !splitActive;
    $('btnSplit').classList.toggle('active', splitActive);
    $('splitLine').style.display = splitActive ? 'block' : 'none';
    requestRender(false);
  });
  (function () {
    var draggingSplit = false;
    var sl = $('splitLine');
    function moveSplit(ev) {
      if (!draggingSplit) return;
      ev.preventDefault();
      var rect = glCanvas.getBoundingClientRect();
      var cx = (ev.touches ? ev.touches[0].clientX : ev.clientX) - rect.left;
      splitPos = Math.max(0.03, Math.min(0.97, cx / Math.max(1, rect.width)));
      sl.style.left = (splitPos * 100) + '%';
      requestRender(false);
    }
    sl.addEventListener('mousedown', function (e) { e.stopPropagation(); draggingSplit = true; });
    window.addEventListener('mousemove', moveSplit);
    window.addEventListener('mouseup', function () { draggingSplit = false; });
    sl.addEventListener('touchstart', function (e) { e.stopPropagation(); draggingSplit = true; }, { passive: false });
    window.addEventListener('touchmove', moveSplit, { passive: false });
    window.addEventListener('touchend', function () { draggingSplit = false; });
  })();

  // Hold to see original
  function setHold(on) { holdOrig = on; syncMaskPinUI(); requestRender(false); }
  var hb = $('btnHoldOrig');
  hb.addEventListener('mousedown', function () { setHold(true); });
  window.addEventListener('mouseup', function () { if (holdOrig) setHold(false); });
  hb.addEventListener('touchstart', function (e) { e.preventDefault(); setHold(true); }, { passive: false });
  hb.addEventListener('touchend', function () { setHold(false); });

  $('btnHistToggle').addEventListener('click', function () {
    showHist = !showHist;
    $('btnHistToggle').classList.toggle('active', showHist);
    $('histBox').style.display = showHist ? 'block' : 'none';
    if (showHist) drawHistogram();
  });

  // Zoom & Pan in Stage (Mouse Wheel + Mobile Two-Finger Pinch-to-Zoom + Touch Pan + Double-Tap Zoom)
  function applyZoomTransform() {
    if (zoomLevel <= 1.01) { zoomLevel = 1; panX = 0; panY = 0; }
    $('canvasWrap').style.transform = 'translate(' + panX + 'px,' + panY + 'px) scale(' + zoomLevel + ')';
    $('btnZoomToggle').textContent = '🔍 ' + Math.round(zoomLevel * 100) + '%';
  }
  $('btnZoomToggle').addEventListener('click', function () {
    zoomLevel = zoomLevel < 1.9 ? 2 : zoomLevel < 2.9 ? 3 : 1;
    if (zoomLevel === 1) { panX = 0; panY = 0; }
    applyZoomTransform();
  });
  (function () {
    var stg = $('stage');
    var panning = false, sx = 0, sy = 0;
    stg.addEventListener('wheel', function (e) {
      e.preventDefault();
      zoomLevel = Math.max(1, Math.min(5, zoomLevel + (e.deltaY < 0 ? 0.25 : -0.25)));
      applyZoomTransform();
    }, { passive: false });
    stg.addEventListener('dblclick', function (e) {
      if (e.target && e.target.closest && e.target.closest('.split-line, .video-bar, .btn')) return;
      zoomLevel = zoomLevel > 1.05 ? 1 : 2.5;
      if (zoomLevel === 1) { panX = 0; panY = 0; }
      applyZoomTransform();
    });
    stg.addEventListener('mousedown', function (e) {
      if (zoomLevel <= 1) return;
      panning = true; sx = e.clientX - panX; sy = e.clientY - panY;
    });
    window.addEventListener('mousemove', function (e) {
      if (!panning) return;
      panX = e.clientX - sx; panY = e.clientY - sy;
      applyZoomTransform();
    });
    window.addEventListener('mouseup', function () { panning = false; });

    // Mobile Touch: 2-finger pinch-to-zoom (100%-500%), 1-finger pan when zoomed, double-tap toggle
    var pinchStartDist = 0, pinchStartZoom = 1, pinchMidX = 0, pinchMidY = 0, pinchStartPanX = 0, pinchStartPanY = 0;
    var touchPanning = false, tsx = 0, tsy = 0, tapStartX = 0, tapStartY = 0, lastTapAt = 0;
    function getTouchDist(t0, t1) {
      return Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
    }
    stg.addEventListener('touchstart', function (e) {
      if (e.target && e.target.closest && e.target.closest('.split-line, .video-bar, .btn')) return;
      if (e.touches.length === 2) {
        e.preventDefault();
        touchPanning = false;
        pinchStartDist = Math.max(10, getTouchDist(e.touches[0], e.touches[1]));
        pinchStartZoom = zoomLevel;
        pinchMidX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
        pinchMidY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
        pinchStartPanX = panX;
        pinchStartPanY = panY;
      } else if (e.touches.length === 1) {
        tapStartX = e.touches[0].clientX;
        tapStartY = e.touches[0].clientY;
        if (zoomLevel > 1.01) {
          touchPanning = true;
          tsx = e.touches[0].clientX - panX;
          tsy = e.touches[0].clientY - panY;
        }
      }
    }, { passive: false });
    stg.addEventListener('touchmove', function (e) {
      if (e.touches.length === 2 && pinchStartDist > 0) {
        e.preventDefault();
        var d = getTouchDist(e.touches[0], e.touches[1]);
        var mx = (e.touches[0].clientX + e.touches[1].clientX) / 2;
        var my = (e.touches[0].clientY + e.touches[1].clientY) / 2;
        zoomLevel = Math.max(1, Math.min(5, pinchStartZoom * (d / pinchStartDist)));
        panX = pinchStartPanX + (mx - pinchMidX);
        panY = pinchStartPanY + (my - pinchMidY);
        applyZoomTransform();
      } else if (e.touches.length === 1 && touchPanning && zoomLevel > 1.01) {
        e.preventDefault();
        panX = e.touches[0].clientX - tsx;
        panY = e.touches[0].clientY - tsy;
        applyZoomTransform();
      }
    }, { passive: false });
    stg.addEventListener('touchend', function (e) {
      if (e.touches.length < 2) pinchStartDist = 0;
      if (e.touches.length === 0) {
        touchPanning = false;
        var ch = e.changedTouches && e.changedTouches[0];
        if (ch && Math.hypot(ch.clientX - tapStartX, ch.clientY - tapStartY) < 20) {
          var now = Date.now();
          if (now - lastTapAt < 280) {
            zoomLevel = zoomLevel > 1.05 ? 1 : 2.5;
            if (zoomLevel === 1) { panX = 0; panY = 0; }
            applyZoomTransform();
            lastTapAt = 0;
          } else {
            lastTapAt = now;
          }
        }
      }
    });
  })();

  var focusedTap = null;
  $('stage').addEventListener('pointerdown', function(e) {
    if (e.target.closest('button,input,.video-bar,.split-line')) return;
    focusedTap = {x:e.clientX,y:e.clientY,time:Date.now(),valid:e.isPrimary};
  });
  $('stage').addEventListener('pointermove', function(e) {
    if(focusedTap && Math.hypot(e.clientX-focusedTap.x,e.clientY-focusedTap.y)>12) focusedTap.valid=false;
  });
  $('stage').addEventListener('pointercancel', function(){focusedTap=null;});
  $('stage').addEventListener('pointerup', function(e) {
    if (focusedTap && focusedTap.valid && Date.now()-focusedTap.time<450 && $('view-studio').classList.contains('preview-focused')) $('previewFocusBtn').click();
    focusedTap=null;
  });
  function videoSettings(it) {
    if(!it.videoSettings) it.videoSettings={start:0,end:it.source.duration||0,speed:1,sound:true};
    return it.videoSettings;
  }
  function syncVideoTools() {
    var it=curItem(), isVideo=!!(it&&it.isVideo);
    $('videoTools').hidden=!isVideo;
    if(!isVideo)return;
    syncAdvancedVideoTools();
    var s=videoSettings(it),v=it.source;
    $('videoSeek').max=v.duration||0;$('videoSeek').value=v.currentTime||0;
    $('videoStart').max=v.duration||0;$('videoEnd').max=v.duration||0;
    $('videoStart').value=s.start.toFixed(2);$('videoEnd').value=s.end.toFixed(2);
    $('videoSpeed').value=String(s.speed);$('videoSound').checked=s.sound;
    v.playbackRate=s.speed;v.preservesPitch=true;
  }
  $('videoSeek').addEventListener('input',function(){var it=curItem();if(it&&it.isVideo){it.source.currentTime=+this.value;requestRender(true);}});
  ['videoStart','videoEnd','videoSpeed','videoSound'].forEach(function(id){$(id).addEventListener('change',function(){
    var it=curItem();if(!it||!it.isVideo)return;var s=videoSettings(it),v=it.source;
    var start=+$('videoStart').value,end=+$('videoEnd').value;
    if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end>v.duration+0.01||end-start<0.1){toast('请设置有效的起止时间，片段至少 0.1 秒');syncVideoTools();return;}
    if(s.start!==start||Math.abs(s.end-end)>.02){it.edit.stabilization=null;it.motionRaw=null;it.motionStatus='截取范围已改变，请重新分析防抖';syncAdvancedVideoTools();}
    s.start=start;s.end=Math.min(end,v.duration);s.speed=+$('videoSpeed').value;s.sound=$('videoSound').checked;
    v.playbackRate=s.speed;v.preservesPitch=true;v.muted=!s.sound;
    if(v.currentTime<start||v.currentTime>=end)v.currentTime=start;
  });});
  var cancelVideoExport=false,videoExportBusy=false;
  function applyVideoMetadata(it,meta,source){
    it.inputMetadata=meta;
    if(meta.gamma&&meta.gamut){it.edit.inputGamma=meta.gamma;it.edit.inputGamut=meta.gamut;it.edit.inputRange='expanded';it.inputMetadataStatus='已从'+source+'识别 '+meta.gamma.toUpperCase()+' / '+meta.gamut;}
    else {it.edit.inputGamma='none';it.inputMetadataStatus=meta.gamma?'已识别 '+meta.gamma.toUpperCase()+'，色域缺失，请手动选择。':'未发现可靠的 Sony Log 拍摄元数据，请手动选择或载入同名 XML。';}
  }
  function syncAdvancedVideoTools(){var it=curItem();if(!it||!it.isVideo)return;
    $('videoInputGamma').value=it.edit.inputGamma||'none';$('videoInputGamut').value=it.edit.inputGamut||'cine';$('videoInputRange').value=it.edit.inputRange||'expanded';
    $('videoMetadataStatus').textContent=it.inputMetadataStatus||'拍摄元数据未识别';
    $('videoStabilizeEnabled').checked=!!(it.edit.stabilization&&it.edit.stabilization.enabled);
    $('videoStabilizeEnabled').disabled=!it.edit.stabilization;
    $('videoMotionStatus').textContent=it.motionStatus||'尚未分析。基于画面特征匹配，校正平移和小幅旋转；会裁切边缘。';
  }
  ['videoInputGamma','videoInputGamut','videoInputRange'].forEach(function(id){$(id).addEventListener('change',function(){var it=curItem();if(!it||!it.isVideo)return;
    it.edit.inputGamma=$('videoInputGamma').value;it.edit.inputGamut=$('videoInputGamut').value;it.edit.inputRange=$('videoInputRange').value;
    it.inputMetadataStatus='已手动设置输入转换';commitHistory();requestRender(true);syncAdvancedVideoTools();renderStudioPresets({preserveScroll:true});
  });});
  $('videoMetadataFile').addEventListener('change',async function(){var file=this.files[0],it=curItem();this.value='';if(!file||!it||!it.isVideo)return;
    var stem=it.name.replace(/\.[^.]+$/,'').toLowerCase(),xmlStem=file.name.replace(/\.[^.]+$/,'').replace(/m01$/i,'').toLowerCase();
    if(xmlStem!==stem){toast('XML 文件名应与当前视频对应（支持 M01 后缀）',4500);return;}
    if(file.size>4*1024*1024){toast('XML 文件过大');return;}
    applyVideoMetadata(it,RLVideo.metadata(await file.text()),'同名 XML');commitHistory();syncAdvancedVideoTools();requestRender(true);renderStudioPresets({preserveScroll:true});
  });
  function recomputeStabilization(it){if(!it.motionRaw)return;var strength=+$('videoMotionStrength').value,raw=it.motionRaw;
    var track=RLVideo.smoothTrack(raw.samples,raw.w,raw.h,strength);
    if(track.zoom>2){strength/=track.zoom-1;track=RLVideo.smoothTrack(raw.samples,raw.w,raw.h,strength);}
    track.enabled=true;it.edit.stabilization=track;
    it.motionStatus='分析完成 · '+raw.samples.length+' 帧 · 裁切放大 '+track.zoom.toFixed(2)+'× · 有效跟踪 '+Math.round(raw.tracked/Math.max(1,raw.samples.length-1)*100)+'%';
    syncAdvancedVideoTools();commitHistory();requestRender(true);
  }
  $('videoMotionStrength').addEventListener('change',function(){var it=curItem();if(it&&it.isVideo)recomputeStabilization(it);});
  $('videoStabilizeEnabled').addEventListener('change',function(){var it=curItem();if(it&&it.edit.stabilization){it.edit.stabilization.enabled=this.checked;commitHistory();requestRender(true);}});
  $('analyzeVideoMotion').addEventListener('click',async function(){
    var it=curItem();if(!it||!it.isVideo||videoExportBusy)return;
    var originalPaused=it.source.paused;it.source.pause();var settings=Object.assign({},videoSettings(it));
    var probe=document.createElement('video');probe.muted=true;probe.playsInline=true;probe.preload='auto';probe.src=it.source.src;
    var cv=document.createElement('canvas'),w=192,h=Math.max(48,Math.round(192*it.source.videoHeight/it.source.videoWidth));if(h>192){w=Math.max(48,Math.round(192*it.source.videoWidth/it.source.videoHeight));h=192;}
    cv.width=w;cv.height=h;var ctx=cv.getContext('2d',{willReadFrequently:true});
    videoExportBusy=true;cancelVideoExport=false;$('videoExportModal').classList.add('on');$('videoExportProgress').textContent='准备防抖分析…';
    try {
      await new Promise(function(resolve,reject){var timer=setTimeout(function(){reject(new Error('视频加载超时'));},10000);probe.onloadeddata=function(){clearTimeout(timer);resolve();};probe.onerror=function(){clearTimeout(timer);reject(new Error('视频解码失败'));};});
      var samples=[],prev=null,x=0,y=0,angle=0,segment=0,tracked=0,step=Math.max(.1,(settings.end-settings.start)/900);
      for(var t=settings.start;t<settings.end;t+=step){if(cancelVideoExport)break;await seekVideo(probe,Math.min(t,probe.duration-.01));ctx.drawImage(probe,0,0,w,h);var rgba=ctx.getImageData(0,0,w,h).data,gray=new Uint8Array(w*h);
        for(var k=0;k<gray.length;k++)gray[k]=Math.round(.2126*rgba[k*4]+.7152*rgba[k*4+1]+.0722*rgba[k*4+2]);
        if(prev){var m=RLVideo.motion(prev,gray,w,h);if(m.confidence<.15){segment++;x=y=angle=0;}else{x+=m.dx;y+=m.dy;angle+=m.a;tracked++;}}
        samples.push({t:t,x:x,y:y,a:angle,segment:segment});prev=gray;
        $('videoExportProgress').textContent='防抖分析 '+Math.round(100*(t-settings.start)/(settings.end-settings.start))+'% · '+samples.length+' 帧';
        await new Promise(function(r){setTimeout(r,0);});
      }
      if(cancelVideoExport){toast('已取消分析，原设置保留');return;}
      if(samples.length<2)throw new Error('片段太短，无法分析');
      if(tracked<Math.max(1,Math.floor(samples.length*.1)))throw new Error('可跟踪的静态特征不足，请换用纹理更清晰的片段');
      it.motionRaw={samples:samples,w:w,h:h,tracked:tracked};recomputeStabilization(it);toast('防抖分析完成，可开关对比效果',4000);
    }catch(e){toast('防抖分析失败：'+e.message,5000);}
    finally{probe.pause();probe.removeAttribute('src');probe.load();cv.width=cv.height=1;videoExportBusy=false;$('videoExportModal').classList.remove('on');if(!originalPaused)it.source.play().catch(function(){});syncVideoLoop();requestRender(true);}
  });

  $('cancelVideoExport').addEventListener('click',function(){cancelVideoExport=true;});
  $('btnExportVideo').addEventListener('click',exportGradedVideo);
  function seekVideo(v,t) {return new Promise(function(resolve,reject){
    if(Math.abs(v.currentTime-t)<0.001&&v.readyState>=2){resolve();return;}
    var timer=setTimeout(function(){clean();reject(new Error('视频定位超时'));},10000);
    function clean(){clearTimeout(timer);v.removeEventListener('seeked',done);}
    function done(){clean();resolve();}v.addEventListener('seeked',done);v.currentTime=t;
  });}
  async function exportGradedVideo() {
    var it=curItem();if(!it||!it.isVideo||videoExportBusy)return;
    if(!window.MediaRecorder||!HTMLCanvasElement.prototype.captureStream){toast('此设备不支持视频编码，仍可导出当前帧或 CUBE LUT',5000);return;}
    var mime=['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/mp4','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(function(x){return MediaRecorder.isTypeSupported(x);});
    if(!mime){toast('此设备没有可用的视频编码器');return;}
    var v=it.source,s=Object.assign({},videoSettings(it)),st=cloneJson(it.edit),rec=activeRecipeFor(st);
    var restore={time:v.currentTime,rate:v.playbackRate,muted:v.muted,paused:v.paused};
    var canvas=document.createElement('canvas'),renderCanvas=document.createElement('canvas'),er=new RLS.StudioRenderer(renderCanvas),ctx=canvas.getContext('2d');
    var stream=null,recorder=null,chunks=[],audioContext=null,destination=null,frameTimer=null;
    videoExportBusy=true;cancelVideoExport=false;cancelAnimationFrame(rafId);v.pause();
    $('videoExportModal').classList.add('on');$('videoExportProgress').textContent='正在准备编码器…';
    try {
      await seekVideo(v,s.start);v.playbackRate=s.speed;v.preservesPitch=true;
      var first=true;
      function drawFrame(){
        er.render(v,st,rec,{maxDim:+$('videoResolution').value,lutDirty:first,split:-1,holdOrig:false});first=false;
        var framed=RLS.renderFramedExport(renderCanvas,st,rec,it.meta);
        if(canvas.width!==framed.width||canvas.height!==framed.height){canvas.width=framed.width;canvas.height=framed.height;}
        ctx.drawImage(framed,0,0);if(framed!==renderCanvas)framed.width=framed.height=1;
      }
      drawFrame();stream=canvas.captureStream(30);
      if(s.sound){
        var AC=window.AudioContext||window.webkitAudioContext;if(!AC)throw new Error('此设备不能导出声音，请取消“保留声音”后重试');
        if(!it.audioContext){it.audioContext=new AC();it.audioSource=it.audioContext.createMediaElementSource(v);it.audioSource.connect(it.audioContext.destination);}
        audioContext=it.audioContext;await audioContext.resume();destination=audioContext.createMediaStreamDestination();
        it.audioSource.disconnect();it.audioSource.connect(destination);v.muted=false;
        destination.stream.getAudioTracks().forEach(function(t){stream.addTrack(t);});
      }
      recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:8000000});
      var recordingError=null;
      var stopped=new Promise(function(resolve){recorder.onstop=resolve;recorder.onerror=function(e){recordingError=e.error||new Error('编码失败');resolve();};});
      recorder.ondataavailable=function(e){if(e.data.size)chunks.push(e.data);};
      recorder.start(1000);await v.play();
      await new Promise(function(resolve,reject){
        var started=Date.now(),lastTime=v.currentTime,lastChange=Date.now();
        frameTimer=setInterval(function(){try{
          if(v.currentTime!==lastTime){lastTime=v.currentTime;lastChange=Date.now();}
          if(Date.now()-lastChange>15000)throw new Error('视频播放停滞，导出已停止');
          drawFrame();var pct=Math.min(100,Math.round(100*(v.currentTime-s.start)/(s.end-s.start)));
          $('videoExportProgress').textContent='导出 '+pct+'% · 请保持应用在前台';
          if(recordingError)throw recordingError;
          if(cancelVideoExport||v.ended||v.currentTime>=s.end||Date.now()-started>(s.end-s.start)/s.speed*1000+15000){clearInterval(frameTimer);frameTimer=null;resolve();}
        }catch(e){clearInterval(frameTimer);frameTimer=null;reject(e);}},33);
      });
      v.pause();if(recorder.state!=='inactive')recorder.stop();await stopped;
      if(recordingError)throw recordingError;
      if(!cancelVideoExport){var blob=new Blob(chunks,{type:recorder.mimeType||mime});if(!blob.size)throw new Error('未生成有效的视频数据');
        var ext=blob.type.indexOf('mp4')>=0?'mp4':'webm';await saveBlobOrDataUrl(it.name.replace(/\.[^.]+$/,'')+'_graded.'+ext,blob.type,blob);toast('调色视频已导出 · '+ext.toUpperCase(),4000);
      } else toast('已取消视频导出');
    }catch(e){toast('视频导出失败：'+e.message,6000);}
    finally{
      if(frameTimer)clearInterval(frameTimer);v.pause();if(recorder&&recorder.state!=='inactive')recorder.stop();
      if(stream)stream.getTracks().forEach(function(t){t.stop();});
      if(destination&&it.audioSource){it.audioSource.disconnect();it.audioSource.connect(it.audioContext.destination);}
      if(er.destroy)er.destroy();canvas.width=canvas.height=renderCanvas.width=renderCanvas.height=1;
      v.playbackRate=restore.rate;v.muted=restore.muted;try{await seekVideo(v,restore.time);}catch(e){}
      videoExportBusy=false;$('videoExportModal').classList.remove('on');
      if(!restore.paused)v.play().catch(function(){});syncVideoLoop();requestRender(true);
    }
  }

  // ---- Full-Resolution 24MP On-Demand Export (Async toBlob + Immediate WebGL Cleanup) & 33³ .CUBE Export ----
  async function exportCurrentPhoto(mime, ext, quality) {
    var it = curItem();
    var st = it.edit;
    var rec = activeRecipeFor(st);
    var lut = activeLutFor(st);
    var cardMetaRec = rec || (lut ? { name: lut.name, style: 'standard', sat: 0, con: 0, sharp: 0, wb: 'auto', ab: 0, gm: 0, ev: 0, dro: 6, pe: 'off', sub: 0 } : null);
    toast('正在按原图全尺寸高清渲染成品…', 3200);
    await new Promise(function (r) { setTimeout(r, 25); });

    var expCanvas = document.createElement('canvas');
    var expRenderer = new RLS.StudioRenderer(expCanvas);
    var finalCanvas = null;
    try {
      var fullSrc = (!it.isVideo && it.origBlob)
        ? await loadImageElementFromBlob(it.origBlob, it.origOrientation || 1)
        : it.source;
      var maxExportDim = expRenderer.getMaxExportDim ? expRenderer.getMaxExportDim() : 4096;
      expRenderer.render(fullSrc, st, rec, { maxDim: maxExportDim, lutDirty: true, split: -1, holdOrig: false });
      fullSrc = null;
      finalCanvas = RLS.renderFramedExport(expCanvas, st, cardMetaRec, it.meta);
      if (expRenderer.destroy) expRenderer.destroy();
      expCanvas.width = expCanvas.height = 1;

      var tag = rec ? RL.fileNameFor(rec.name) : (lut ? RL.fileNameFor(lut.name) : 'Studio');
      var baseName = it.name.replace(/\.[^.]+$/, '') + '_' + tag + '.' + ext;
      if (finalCanvas.toBlob) {
        finalCanvas.toBlob(function (blob) {
          if (blob) {
            saveBlobOrDataUrl(baseName, mime, blob);
          } else {
            saveBlobOrDataUrl(baseName, mime, finalCanvas.toDataURL(mime, quality));
          }
          finalCanvas.width = finalCanvas.height = 1;
          requestRender(true);
        }, mime, quality);
      } else {
        saveBlobOrDataUrl(baseName, mime, finalCanvas.toDataURL(mime, quality));
        finalCanvas.width = finalCanvas.height = 1;
        requestRender(true);
      }
    } catch (err) {
      if (expRenderer && expRenderer.destroy) expRenderer.destroy();
      toast('导出失败：' + err.message, 3000);
    }
  }

  $('btnExportJpg').addEventListener('click', function () { exportCurrentPhoto('image/jpeg', 'jpg', 0.95); });
  $('btnExportPng').addEventListener('click', function () { exportCurrentPhoto('image/png', 'png', 1.0); });
  $('btnExportLut').addEventListener('click', function () {
    var st = curEdit();
    var rec = activeRecipeFor(st);
    var lut = activeLutFor(st);
    var title = rec ? rec.name : (lut ? lut.name : 'Studio_Grade');
    var cube = RLS.generateCubeLut(st, rec, title);
    var fname = RL.fileNameFor(title) + '_33.cube';
    saveTextFile(fname, 'text/plain;charset=utf-8', cube);
  });

  // ================= TAB 2: RECIPE WORKSHOP (FORMAT 2 & 3 + QR + SCANNER) =================
  var wsPreviewCanvas = $('wsPreviewCanvas');
  var wsRenderer = new RLS.StudioRenderer(wsPreviewCanvas);
  var wsCurrentRecipe = null;
  var wsPortraitRecipe = RLPortraitRecipe.loadPortraitRecipe(null);
  var wsCurrentYml = '';
  var wsCurrentLink = '';

  // Populate Workshop selects
  $('ws_preset').innerHTML = '<option value="">— 从 ' + RLS.PRESETS.length + ' 款相机胶片配方选起点（含官方内置76款+社区精选）—</option>' +
    RLS.PRESETS.map(function (p, i) { return '<option value="' + i + '">[' + (p.src || '官方内置') + ' · ' + p.cat + '] ' + formatPresetDisplay(p) + '</option>'; }).join('');
  $('ws_style').innerHTML = RL.STYLES.map(function (s) { return '<option value="' + s.key + '">' + s.label + '</option>'; }).join('');
  $('ws_pe').innerHTML = RL.EFFECTS.map(function (e) { return '<option value="' + e.key + '">' + e.label + '</option>'; }).join('');
  $('ws_kelvin').innerHTML = RL.KELVINS.map(function (k) { return '<option value="' + k + '">' + k + 'K</option>'; }).join('');
  (function () {
    var opts = [];
    for (var t = -15; t <= 15; t++) opts.push('<option value="' + t + '">' + RL.evLabel(t) + (t === 0 ? ' (0 EV)' : ' EV') + '</option>');
    $('ws_ev').innerHTML = opts.join('');
  })();
  $('ws_gamma').innerHTML = RL.CURVES.map(function (c) { return '<option value="' + c.key + '">' + c.label + '</option>'; }).join('');
  $('ws_colorMode').innerHTML = RL.GAMUTS.map(function (g) { return '<option value="' + g.key + '">' + g.label + '</option>'; }).join('');
  $('ws_bgRange').innerHTML = RL.BG_RANGES.map(function (r) { return '<option value="' + r.key + '">' + r.label + '</option>'; }).join('');
  (function () {
    var kOpts = ['<option value="off">自动 / 关闭 (off)</option>'];
    for (var k = 75; k <= 105; k++) kOpts.push('<option value="' + k + '">' + k + '%</option>');
    $('ws_knee').innerHTML = kOpts.join('');
  })();

  function syncWsEffectSubs(sel) {
    var e = RL.effectByKey($('ws_pe').value);
    var subs = e && e.subs;
    $('ws_subRow').hidden = !subs;
    if (subs) {
      $('ws_sub').innerHTML = subs.map(function (x, i) { return '<option value="' + i + '">' + x[1] + '</option>'; }).join('');
      $('ws_sub').value = sel === undefined ? 0 : sel;
    }
  }

  var wsCamNameManual = false;

  function readWorkshopForm() {
    var wbSel = $('ws_wb').value;
    var gVal = $('ws_gamma').value;
    var rawTitle = ($('ws_name').value || '').trim();
    var isCn = RL.hasNonCameraChars(rawTitle);
    var camAscii = isCn ? (($('ws_camName').value || '').trim() || RL.toCameraAsciiName(rawTitle)) : rawTitle;
    return {
      schema_version: 2,
      portrait: RLPortraitRecipe.serializePortraitRecipe(wsPortraitRecipe),
      rawTitle: rawTitle,
      name: camAscii,
      cn: isCn ? rawTitle : '',
      style: $('ws_style').value,
      sat: +$('ws_sat').value,
      con: +$('ws_con').value,
      sharp: +$('ws_sharp').value,
      wb: wbSel === 'kelvin' ? +$('ws_kelvin').value : wbSel,
      ab: +$('ws_ab').value,
      gm: +$('ws_gm').value,
      ev: +$('ws_ev').value,
      dro: +$('ws_dro').value,
      pe: $('ws_pe').value,
      sub: $('ws_pe').value === 'off' ? 0 : +$('ws_sub').value,
      look: gVal === 'off' ? { gamma: 'off' } : {
        gamma: gVal,
        colorMode: $('ws_colorMode').value,
        blackLevel: +$('ws_blackLevel').value,
        blackGamma: +$('ws_blackGamma').value,
        blackGammaRange: $('ws_bgRange').value,
        knee: $('ws_knee').value === 'off' ? 'off' : +$('ws_knee').value,
        kneeSlope: +$('ws_kneeSlope').value,
        colorSat: +$('ws_colorSat').value,
        colorPhase: +$('ws_colorPhase').value,
        sCurve: +$('ws_sCurve').value
      }
    };
  }

  function fillWorkshopForm(r) {
    var n = RL.normalize(r);
    wsPortraitRecipe = RLPortraitRecipe.loadPortraitRecipe(n);
    wsCamNameManual = false;
    // If loading a user-created Chinese recipe (no official/community `src` tag and has `cn`), populate Chinese title + English camera alias!
    if (n.cn && !r.src) {
      $('ws_name').value = n.cn;
      $('ws_camName').value = n.name;
      $('ws_camNameRow').style.display = 'block';
      wsCamNameManual = true;
    } else {
      $('ws_name').value = n.name;
      $('ws_camName').value = n.name;
      $('ws_camNameRow').style.display = 'none';
    }
    $('ws_style').value = n.style;
    $('ws_sat').value = n.sat; $('ws_con').value = n.con; $('ws_sharp').value = n.sharp;
    if (n.wb === 'auto' || n.wb === 'keep') $('ws_wb').value = n.wb;
    else { $('ws_wb').value = 'kelvin'; $('ws_kelvin').value = n.wb; }
    $('ws_ab').value = n.ab; $('ws_gm').value = n.gm;
    $('ws_ev').value = n.ev; $('ws_dro').value = n.dro;
    $('ws_pe').value = n.pe;
    syncWsEffectSubs(n.sub);

    var lk = n.look;
    $('ws_gamma').value = lk.gamma;
    $('ws_colorMode').value = lk.colorMode;
    $('ws_blackLevel').value = lk.blackLevel;
    $('ws_blackGamma').value = lk.blackGamma;
    $('ws_bgRange').value = lk.blackGammaRange;
    $('ws_knee').value = String(lk.knee);
    $('ws_kneeSlope').value = lk.kneeSlope;
    $('ws_colorSat').value = lk.colorSat;
    $('ws_colorPhase').value = lk.colorPhase;
    $('ws_sCurve').value = lk.sCurve;
    renderWorkshop();
  }

  function drawQrToCanvas(cv, text) {
    var ctx = cv.getContext('2d');
    var W = cv.width;
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, W);
    if (!text) return;
    var m = window.RLQR.create(text, 'M');
    var quiet = 4, total = m.size + quiet * 2;
    var scale = Math.floor(W / total);
    var off = Math.floor((W - total * scale) / 2) + quiet * scale;
    ctx.fillStyle = '#000';
    for (var y = 0; y < m.size; y++) {
      for (var x = 0; x < m.size; x++) {
        if (m.data[y * m.size + x]) ctx.fillRect(off + x * scale, off + y * scale, scale, scale);
      }
    }
  }

  function renderWorkshop() {
    var r = readWorkshopForm();
    $('ws_sat_v').textContent = r.sat > 0 ? '+' + r.sat : r.sat;
    $('ws_con_v').textContent = r.con > 0 ? '+' + r.con : r.con;
    $('ws_sharp_v').textContent = r.sharp > 0 ? '+' + r.sharp : r.sharp;
    $('ws_ab_v').textContent = r.ab === 0 ? '0' : (r.ab > 0 ? 'A' + r.ab : 'B' + (-r.ab));
    $('ws_gm_v').textContent = r.gm === 0 ? '0' : (r.gm > 0 ? 'G' + r.gm : 'M' + (-r.gm));
    $('ws_kelvinRow').hidden = $('ws_wb').value !== 'kelvin';

    var hasPP = r.look && r.look.gamma !== 'off';
    $('ws_ppFields').hidden = !hasPP;
    $('wsFormatBadge').textContent = hasPP ? 'format 3 · link v2 (PP)' : 'format 2 · link v1';
    $('ws_a6000Warn').style.display = hasPP ? 'block' : 'none';
    if (hasPP) {
      ['blackLevel','blackGamma','kneeSlope','colorSat','colorPhase','sCurve'].forEach(function (fk) {
        var v = r.look[fk];
        $('ws_' + fk + '_v').textContent = v > 0 ? '+' + v : v;
      });
    }

    // Provenance check against camera's 76 official built-in presets vs community/PP extensions
    var matchedPreset = RLS.PRESETS.find(function (p) { return p.name.toLowerCase() === (r.name || '').trim().toLowerCase(); });
    var noteEl = $('ws_builtinNote');
    if (matchedPreset) {
      var isSameParams = RL.summary(r) === RL.summary(matchedPreset);
      if (matchedPreset.src === '官方内置' || matchedPreset.src === '官方复位') {
        noteEl.textContent = isSameParams
          ? ('ℹ️ 来源标注：「' + matchedPreset.name + '」属于相机端 RecipeLab 官方内置的 76 款预设之一，相机内已自带；如需微调可改名或直接导出 .YML 另存。')
          : ('✏️ 已基于相机官方内置配方「' + matchedPreset.name + '」修改参数 —— 扫码或将 .YML 拷入存储卡 RECIPES/ 后即可在相机自定义列表中使用。');
      } else {
        noteEl.textContent = 'ℹ️ 来源标注：「' + (matchedPreset.src || '社区精选') + '」扩展配方（非相机默认内置 76 款），需用相机扫下方二维码或下载 .YML 拷入 SD 卡 RECIPES/ 目录后使用。';
      }
      noteEl.style.display = 'block';
    } else {
      noteEl.style.display = 'none';
    }

    // Live visual sample preview using active Darkroom photo (or built-in sample)
    var previewSrc = (curItem() && !curItem().isVideo) ? curItem().source : sampleCanvas;
    wsRenderer.render(previewSrc, RLS.defaultEditState(), r, { maxDim: 540, lutDirty: true, split: -1 });

    var titleErr = RL.studioTitleProblem(r.rawTitle);
    var nameErr = titleErr || RL.nameProblem(r.name);
    $('ws_errName').textContent = nameErr || '';
    $('ws_fname').textContent = RL.fileNameFor(r.name) + '.YML';
    $('ws_summary').textContent = (r.cn ? ('「' + r.cn + '」 (相机显示: ' + r.name + ')  ·  ') : '') + RL.summary(r);

    var enc = nameErr ? { error: nameErr } : RL.encodeLink(r);
    if (enc.error) {
      wsCurrentRecipe = null; wsCurrentLink = ''; wsCurrentYml = '';
      $('ws_link').textContent = '（需先修正名称：' + enc.error + '）';
      drawQrToCanvas($('wsQrCanvas'), '');
      return;
    }
    wsCurrentRecipe = RL.normalize(r);
    wsCurrentLink = enc.link;
    wsCurrentYml = RL.writeYaml(wsCurrentRecipe, 'ILCE-6000');
    $('ws_link').textContent = enc.link;
    drawQrToCanvas($('wsQrCanvas'), enc.link);
  }

  $('ws_name').addEventListener('input', function () {
    var rawT = ($('ws_name').value || '').trim();
    var isCn = RL.hasNonCameraChars(rawT);
    $('ws_camNameRow').style.display = isCn ? 'block' : 'none';
    if (isCn && !wsCamNameManual) {
      $('ws_camName').value = RL.toCameraAsciiName(rawT);
    } else if (!isCn) {
      wsCamNameManual = false;
      $('ws_camName').value = rawT;
    }
    renderWorkshop();
  });
  $('ws_camName').addEventListener('input', function () {
    wsCamNameManual = ($('ws_camName').value || '').trim().length > 0;
    renderWorkshop();
  });
  $('ws_autoCamNameBtn').addEventListener('click', function () {
    wsCamNameManual = false;
    $('ws_camName').value = RL.toCameraAsciiName(($('ws_name').value || '').trim());
    renderWorkshop();
  });

  ['ws_style','ws_sat','ws_con','ws_sharp','ws_wb','ws_kelvin','ws_ab','ws_gm','ws_ev','ws_dro','ws_pe','ws_sub',
   'ws_gamma','ws_colorMode','ws_blackLevel','ws_blackGamma','ws_bgRange','ws_knee','ws_kneeSlope','ws_colorSat','ws_colorPhase','ws_sCurve'
  ].forEach(function (id) {
    $(id).addEventListener('input', function () { if (id === 'ws_pe') syncWsEffectSubs(0); renderWorkshop(); });
    $(id).addEventListener('change', function () { if (id === 'ws_pe') syncWsEffectSubs(0); renderWorkshop(); });
  });

  $('ws_preset').addEventListener('change', function () {
    var v = $('ws_preset').value;
    if (v === '') return;
    var p = RLS.PRESETS[+v];
    fillWorkshopForm(p);
    toast('已载入起点「' + formatPresetDisplay(p) + '」');
    $('ws_preset').value = '';
  });

  $('ws_tryInStudio').addEventListener('click', function () {
    var form = readWorkshopForm();
    var r = RL.normalize(Object.assign({}, form, { name: form.name || 'Workshop Look' }));
    curEdit().lutId = '';
    curEdit().customRecipe = r;
    curEdit().presetIdx = -1;
    commitHistory();
    switchMainTab('studio');
    renderStudioPresets();
    requestRender(true);
    toast('已在暗房套用「' + (r.cn || r.name) + '」');
  });

  $('ws_dlYml').addEventListener('click', function () {
    if (!wsCurrentYml || !wsCurrentRecipe) return;
    saveTextFile(RL.fileNameFor(wsCurrentRecipe.name) + '.YML', 'text/yaml;charset=utf-8', wsCurrentYml);
  });

  async function writeRecipesToDesktopSdCard(recipesList) {
    if (!hasDesktopApp || !detectedSdCards.length) { toast('未检测到已插入的相机 SD 卡'); return; }
    if (!recipesList || !recipesList.length) { toast('没有可写入的配方'); return; }
    var drive = detectedSdCards[0];
    var items = recipesList.map(function (r) {
      return { name: r.name, stem: RL.fileNameFor(r.name), yml: RL.writeYaml(r, camModelName || 'ILCE-6000') };
    });
    try {
      var res = await fetch('/__desktop/write-sd-recipes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ drive: drive, items: items })
      });
      var d = await res.json();
      if (d.error) toast('写入 SD 卡失败：' + d.error, 3000);
      else toast('✓ 已直接写入相机 SD 卡 ' + d.targetDir + ' (' + d.writtenCount + ' 款配方)！', 3200);
    } catch (e) {
      toast('写入 SD 卡出错：' + e.message, 2800);
    }
  }
  $('ws_writeSdBtn').addEventListener('click', function () {
    if (!wsCurrentRecipe) { toast('请先填写合法的配方名'); return; }
    writeRecipesToDesktopSdCard([wsCurrentRecipe]);
  });

  $('ws_copyLink').addEventListener('click', function () {
    if (!wsCurrentLink) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(wsCurrentLink).then(function () { toast('已复制分享链接'); }, function () { fallbackCopy(wsCurrentLink); });
    } else fallbackCopy(wsCurrentLink);
  });
  function fallbackCopy(t) {
    var ta = document.createElement('textarea');
    ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); toast('已复制分享链接'); } catch (e) { toast('请长按链接手动复制'); }
    ta.remove();
  }

  $('ws_saveLib').addEventListener('click', function () {
    if (!wsCurrentRecipe) { toast('请先填写合法的配方名'); return; }
    upsertMyRecipe(wsCurrentRecipe);
    toast('已存入我的配方库：' + formatPresetDisplay(wsCurrentRecipe));
  });

  $('ws_pushCam').addEventListener('click', function () {
    if (!wsCurrentRecipe) { toast('请先填写合法的配方名'); return; }
    pushRecipeToCamera(wsCurrentRecipe);
  });

  // Import text / YML / QR Scanner
  function parseAndApplyImportedText(rawText) {
    var text = (rawText || '').trim();
    $('ws_errImport').textContent = '';
    if (!text) { $('ws_errImport').textContent = '内容为空'; return false; }
    var m = /https?:\/\/(?:www\.)?recipelab\.io\/r#[A-Za-z0-9\-_]+/.exec(text);
    var res = m ? RL.decodeLink(m[0]) : RL.parseYaml(text);
    if (res.error) { $('ws_errImport').textContent = res.error; return false; }
    fillWorkshopForm(res.recipe);
    toast('成功解析配方：' + res.recipe.name);
    return true;
  }

  $('ws_parseBtn').addEventListener('click', function () { parseAndApplyImportedText($('ws_paste').value); });
  $('ws_pickYmlBtn').addEventListener('click', function () { $('ws_ymlFile').click(); });
  $('ws_ymlFile').addEventListener('change', function () {
    var f = $('ws_ymlFile').files && $('ws_ymlFile').files[0];
    if (!f) return;
    var fr = new FileReader();
    fr.onload = function () { $('ws_paste').value = String(fr.result || ''); parseAndApplyImportedText($('ws_paste').value); };
    fr.readAsText(f);
    $('ws_ymlFile').value = '';
  });

  // QR Scanner (Image + Live Camera via BarcodeDetector)
  $('ws_scanImgBtn').addEventListener('click', function () { $('ws_qrImgFile').click(); });
  $('ws_qrImgFile').addEventListener('change', async function () {
    var f = $('ws_qrImgFile').files && $('ws_qrImgFile').files[0];
    $('ws_qrImgFile').value = '';
    if (!f) return;
    if (!('BarcodeDetector' in window)) {
      $('ws_errImport').textContent = '当前浏览器内核未启用 BarcodeDetector 离线识图，建议在安卓手机 Chrome / 本工具 APK 中使用，或直接粘贴分享链接。';
      return;
    }
    try {
      var bmp = await createImageBitmap(f);
      var det = new window.BarcodeDetector({ formats: ['qr_code'] });
      var codes = await det.detect(bmp);
      if (!codes || !codes.length) { $('ws_errImport').textContent = '未在图片中检测到二维码'; return; }
      $('ws_paste').value = codes[0].rawValue;
      parseAndApplyImportedText(codes[0].rawValue);
    } catch (e) {
      $('ws_errImport').textContent = '二维码识别失败：' + e.message;
    }
  });

  var scanStream = null, scanTimer = 0;
  function stopCameraScan() {
    clearInterval(scanTimer);
    if (scanStream) { scanStream.getTracks().forEach(function (t) { t.stop(); }); scanStream = null; }
    $('scanModal').classList.remove('on');
  }
  $('scanStopBtn').addEventListener('click', stopCameraScan);

  $('ws_scanCamBtn').addEventListener('click', async function () {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      $('ws_errImport').textContent = '当前环境不支持调用摄像头（本地网页需 HTTPS 或在安卓 APP 内使用）';
      return;
    }
    if (!('BarcodeDetector' in window)) {
      $('ws_errImport').textContent = '当前内核未内置 BarcodeDetector 扫码组件，请在安卓 APP 或手机 Chrome 中使用';
      return;
    }
    try {
      scanStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      var vid = $('scanVideo');
      vid.srcObject = scanStream;
      $('scanModal').classList.add('on');
      var det = new window.BarcodeDetector({ formats: ['qr_code'] });
      scanTimer = setInterval(async function () {
        if (vid.readyState < 2) return;
        try {
          var codes = await det.detect(vid);
          if (codes && codes.length) {
            var val = codes[0].rawValue;
            stopCameraScan();
            $('ws_paste').value = val;
            parseAndApplyImportedText(val);
          }
        } catch (e) {}
      }, 280);
    } catch (e) {
      $('ws_errImport').textContent = '无法打开摄像头：' + e.message;
    }
  });

  // ================= TAB 3: RECIPE LIBRARY & FAVORITES =================
  var curLibCat = '全部';

  function upsertMyRecipe(rec, skipDirty) {
    var n = RL.normalize(rec);
    var idx = myRecipes.findIndex(function (x) {
      return (x.cn && n.cn && x.cn === n.cn) || x.name.toLowerCase() === n.name.toLowerCase();
    });
    if (idx >= 0) myRecipes[idx] = n; else myRecipes.unshift(n);
    saveMyRecipes(myRecipes);
    if (!skipDirty) markLibraryDirty();
    renderStudioPresets({ preserveScroll: true });
  }

  function showQrModal(rec) {
    var enc = RL.encodeLink(rec);
    if (enc.error) { toast(enc.error); return; }
    $('qrModalTitle').textContent = formatPresetDisplay(rec);
    $('qrModalSub').textContent = (rec.cn ? ('相机端标识: ' + rec.name + ' · ') : '') + RL.summary(rec);
    drawQrToCanvas($('modalQrCanvas'), enc.link);
    $('qrModal').classList.add('on');
  }
  $('qrModalClose').addEventListener('click', function () { $('qrModal').classList.remove('on'); });
  $('qrModal').addEventListener('click', function (e) { if (e.target === $('qrModal')) $('qrModal').classList.remove('on'); });

  function renderLibrary() {
    var libCats = STUDIO_CATS.filter(function (c) { return c !== '外部LUT' || customLuts.length > 0; });
    $('libCatChips').innerHTML = libCats.map(function (c) {
      var cnt = c === '我的配方' ? (' (' + myRecipes.length + ')') : c === 'LUT大师' ? (' (' + RLS.MASTER_LUTS.length + ')') : '';
      return '<button class="chip' + (c === curLibCat ? ' active' : '') + '" data-lc="' + c + '">' + c + cnt + '</button>';
    }).join('');
    $('libCatChips').querySelectorAll('.chip').forEach(function (b) {
      b.addEventListener('click', function () { curLibCat = b.getAttribute('data-lc'); renderLibrary(); });
    });

    var q = ($('libSearch').value || '').trim().toLowerCase();
    var allList = [];
    customLuts.forEach(function (cl) { allList.push({ isLut: true, lut: cl, cat: '外部LUT', favKey: cl.id }); });
    RLS.MASTER_LUTS.forEach(function (ml) { allList.push({ isLut: true, lut: ml, cat: 'LUT大师', favKey: ml.id }); });
    myRecipes.forEach(function (r, idx) { allList.push({ r: r, isMine: true, idx: idx, cat: '我的配方', favKey: r.name }); });
    RLS.PRESETS.forEach(function (r, idx) { allList.push({ r: r, isMine: false, idx: idx, cat: r.cat, favKey: r.name }); });

    var filtered = allList.filter(function (item) {
      if (curLibCat === '我的配方' && !item.isMine) return false;
      if (curLibCat === '★ 收藏' && !favMap[item.favKey]) return false;
      if (curLibCat !== '全部' && curLibCat !== '我的配方' && curLibCat !== '★ 收藏' && item.cat !== curLibCat) return false;
      if (q) {
        var hay = item.isLut
          ? ((item.lut.name + ' ' + (item.lut.cn || '') + ' ' + item.lut.sub + ' lut').toLowerCase())
          : ((item.r.name + ' ' + (item.r.cn || '') + ' ' + item.cat + ' ' + RL.summary(item.r)).toLowerCase());
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });

    $('libGrid').innerHTML = filtered.length ? filtered.map(function (item, k) {
      var starred = !!favMap[item.favKey];
      if (item.isLut) {
        var l = item.lut;
        return '<div class="lib-card" data-k="' + k + '">' +
          '<div class="lib-card-head">' +
            '<div style="min-width:0"><div class="lib-card-title">' + (l.cn ? (l.cn + ' · ' + l.name) : l.name) + '</div>' +
            '<span class="pill hi" style="margin-top:3px">' + item.cat + '</span></div>' +
            '<button class="star-btn' + (starred ? ' on' : '') + '" data-act="star" title="收藏">' + (starred ? '★' : '☆') + '</button>' +
          '</div>' +
          '<div style="font:11.5px/1.4 var(--mono);color:var(--accent)">' + l.sub + '</div>' +
          '<div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:auto;padding-top:4px">' +
            '<button class="btn sm primary" data-act="apply">暗房套用</button>' +
            '<button class="btn sm teal" data-act="dlcube">导出 .CUBE</button>' +
          '</div></div>';
      }
      var r = item.r;
      var srcLabel = item.isMine ? '我的自定' : (r.src || '官方内置');
      return '<div class="lib-card" data-k="' + k + '">' +
        '<div class="lib-card-head">' +
          '<div style="min-width:0"><div class="lib-card-title">' + formatPresetDisplay(r) + '</div>' +
          '<div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:3px">' +
            '<span class="pill' + (srcLabel === '社区精选' || item.isMine ? ' hi' : '') + '">' + srcLabel + '</span>' +
            '<span class="pill">' + item.cat + (RL.hasProfile(r) ? ' · PP(非A6000)' : '') + '</span>' +
          '</div></div>' +
          '<button class="star-btn' + (starred ? ' on' : '') + '" data-act="star" title="收藏">' + (starred ? '★' : '☆') + '</button>' +
        '</div>' +
        '<div style="font:11.5px/1.4 var(--mono);color:var(--teal)">' + RL.summary(r) + '</div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:auto;padding-top:4px">' +
          '<button class="btn sm primary" data-act="apply">暗房套用</button>' +
          '<button class="btn sm" data-act="qr">二维码</button>' +
          '<button class="btn sm" data-act="edit">工坊改</button>' +
          '<button class="btn sm teal" data-act="push">推相机</button>' +
          (item.isMine ? '<button class="btn sm danger" data-act="del">删</button>' : '') +
        '</div></div>';
    }).join('') : '<div class="hint">暂无符合条件的配方或 LUT。</div>';

    $('libGrid').querySelectorAll('.lib-card').forEach(function (card) {
      var item = filtered[parseInt(card.getAttribute('data-k'), 10)];
      card.querySelectorAll('button[data-act]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var act = btn.getAttribute('data-act');
          if (act === 'star') {
            favMap[item.favKey] = !favMap[item.favKey];
            saveFavs(favMap);
            renderLibrary();
            renderStudioPresets();
          } else if (act === 'apply') {
            if (item.isLut) { curEdit().lutId = item.lut.id; curEdit().customRecipe = null; curEdit().presetIdx = -1; }
            else if (item.isMine) { curEdit().lutId = ''; curEdit().customRecipe = cloneJson(item.r); curEdit().presetIdx = -1; }
            else { curEdit().lutId = ''; curEdit().customRecipe = null; curEdit().presetIdx = item.idx; }
            commitHistory();
            switchMainTab('studio');
            renderStudioPresets();
            requestRender(true);
            toast('已套用「' + (item.isLut ? (item.lut.cn || item.lut.name) : formatPresetDisplay(item.r)) + '」');
          } else if (act === 'dlcube' && item.isLut) {
            var tmpSt = RLS.defaultEditState();
            tmpSt.lutId = item.lut.id;
            var cubeStr = RLS.generateCubeLut(tmpSt, null, item.lut.name);
            saveTextFile(RL.fileNameFor(item.lut.name) + '_33.cube', 'text/plain;charset=utf-8', cubeStr);
          } else if (act === 'qr') {
            showQrModal(item.r);
          } else if (act === 'edit') {
            fillWorkshopForm(item.r);
            switchMainTab('workshop');
          } else if (act === 'push') {
            pushRecipeToCamera(item.r);
          } else if (act === 'del' && item.isMine) {
            myRecipes.splice(item.idx, 1);
            saveMyRecipes(myRecipes);
            markLibraryDirty();
            renderLibrary();
            renderStudioPresets({ preserveScroll: true });
            toast('已删除');
          }
        });
      });
    });
  }

  $('libSearch').addEventListener('input', renderLibrary);
  $('libExportJson').addEventListener('click', function () {
    var payload = JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), recipes: myRecipes, favs: favMap }, null, 2);
    markLibraryBackedUp();
    saveTextFile('RecipeLab-Library-Backup.json', 'application/json', payload);
  });
  $('libImportJsonBtn').addEventListener('click', function () { $('libImportFile').click(); });
  $('libImportFile').addEventListener('change', function () {
    var f = $('libImportFile').files && $('libImportFile').files[0];
    $('libImportFile').value = '';
    if (!f) return;
    if (f.size > 8 * 1024 * 1024) { toast('配方备份文件不能超过 8 MB'); return; }
    var fr = new FileReader();
    fr.onload = function () {
      var txt = String(fr.result || '');
      try {
        if (f.name.toLowerCase().endsWith('.json')) {
          var data = JSON.parse(txt);
          if (Array.isArray(data.recipes)) {
            data.recipes.forEach(function (r) { upsertMyRecipe(r, true); });
            if (data.favs) { Object.assign(favMap, data.favs); saveFavs(favMap); }
            markLibraryBackedUp();
            renderLibrary();
            toast('成功恢复 ' + data.recipes.length + ' 款自定配方');
            return;
          }
        }
        var parsed = RL.parseYaml(txt);
        if (parsed.recipe) { upsertMyRecipe(parsed.recipe); renderLibrary(); toast('已导入配方：' + parsed.recipe.name); }
        else toast(parsed.error || '文件格式无法识别');
      } catch (e) { toast('导入失败：' + e.message); }
    };
    fr.readAsText(f);
  });

  // ================= TAB 4: SONY CAMERA WI-FI LINK (192.168.122.1:8080) =================
  var camConnected = false;
  var camDemoMode = false;
  var camModelName = 'ILCE-6000';
  var camFiles = [];
  var camRecipes = [];
  var camFilterType = 'all';
  var camSelectedPaths = {};

  // Configure Camera environment hints & Desktop / Android native Wi-Fi channels
  async function probeDesktopStatus(silent) {
    if (!hasDesktopApp) return;
    try {
      var r = await fetch('/__desktop/net-check?target=' + encodeURIComponent(camBaseUrl()));
      if (!r.ok) return;
      var d = await r.json();
      detectedSdCards = Array.isArray(d.sdCards) ? d.sdCards : [];
      var sdBtn = $('ws_writeSdBtn');
      var sdAllBtn = $('btnDesktopWriteAllSd');
      if (detectedSdCards.length) {
        if (sdBtn) { sdBtn.style.display = 'inline-flex'; sdBtn.textContent = '💾 直写 SD 卡 (' + detectedSdCards[0] + 'RECIPES)'; }
        if (sdAllBtn) { sdAllBtn.style.display = 'inline-flex'; sdAllBtn.textContent = '💾 同步「我的配方」到 SD 卡 (' + detectedSdCards[0] + ')'; }
      } else {
        if (sdBtn) sdBtn.style.display = 'none';
        if (sdAllBtn) sdAllBtn.style.display = 'none';
      }
      var barTxt = $('desktopWifiText');
      if (barTxt) {
        var sdSuffix = detectedSdCards.length ? (' · 💳 已识别相机存储卡 <code>' + detectedSdCards.join(', ') + '</code>') : '';
        if (d.cameraReachable) {
          barTxt.innerHTML = '🟢 <b>已检测到索尼相机在线 (' + (d.cameraName || '192.168.122.1') + ')</b>' +
            (d.wifiIp ? (' · 本机无线网卡 <code>' + d.wifiIp + '</code> 双网直通已绑定') : '') + sdSuffix;
          if (!camConnected && !silent) connectCamera(false);
        } else if (d.wifiIp) {
          barTxt.innerHTML = '🟡 <b>本机无线网卡 (<code>' + d.wifiIp + '</code>) 已连上相机热点网段</b>：请确认相机屏幕已开启 RecipeLab 无线模式，点击「连接相机」' + sdSuffix;
        } else {
          barTxt.innerHTML = '🖥 <b>内置免跨域 Wi-Fi 转发服务已就绪</b>（支持有线宽带 + 无线连相机双网并存）：电脑 Wi-Fi 连上相机热点后点「连接相机」即可' + sdSuffix;
        }
      }
    } catch (e) {}
  }

  if (hasDesktopApp) {
    $('btnCamProxyDl').style.display = 'none';
    $('desktopWifiBar').style.display = 'flex';
    $('camEnvHint').innerHTML = '<b>🖥 当前运行在 Windows 独立桌面客户端（已内置免跨域 Wi-Fi 转发与双网卡自动路由）：</b><br>' +
      '• <b>无线直连相机</b>：索尼相机打开 RecipeLab → 按 <code>MENU</code> 开启「无线传图 / 同步配方」，电脑 Wi-Fi 连上相机屏幕热点后点上方<b>「连接相机」</b>（台式机插着网线上网的同时用无线网卡连相机也能自动精准路由，无需拔网线！）。<br>' +
      '• <b>读卡器一键写卡</b>：把相机 SD 卡插进电脑读卡器，客户端会自动识别存储卡盘符，一键将配方以标准 8.3 大写 <code>.YML</code> 直接写入 <code>SD卡:\\RECIPES\\</code>！';
    $('btnDesktopProbe').addEventListener('click', function () { probeDesktopStatus(false); toast('已刷新网卡热点与 SD 卡状态'); });
    $('btnDesktopWriteAllSd').addEventListener('click', function () {
      if (!myRecipes.length) { toast('「我的配方库」还是空的，先在工坊保存几款吧'); return; }
      writeRecipesToDesktopSdCard(myRecipes);
    });
    setTimeout(function () { probeDesktopStatus(false); }, 350);
  } else if (hasAndroidBridge) {
    $('btnCamProxyDl').style.display = 'none';
    $('camEnvHint').innerHTML = '<b>📱 当前运行在安卓原生版 APP（已内置免跨域 Wi-Fi 直连通道）：</b><br>' +
      '1. 索尼相机打开 RecipeLab → 按 <code>MENU</code> 开启「无线传图 / 同步配方」；<br>' +
      '2. 手机系统 Wi-Fi 连上相机屏幕显示的热点（即使手机开着 5G 流量，本 APP 也会自动强制走相机 Wi-Fi 通道）；<br>' +
      '3. 点击上方<b>「连接相机」</b>即可无线预览/下载 24MP <code>.ARW</code> 原片与双向同步配方！';
  } else if (location.protocol === 'http:' && (location.hostname === '127.0.0.1' || location.hostname === 'localhost')) {
    $('camHost').value = location.origin;
  }

  var LOCAL_PROXY_PY = [
    '#!/usr/bin/env python3',
    '# -*- coding: utf-8 -*-',
    '"""Recipe Lab Studio · 电脑浏览器连接索尼相机 Wi-Fi 本地转发助手 (零第三方依赖)"""',
    'import os, urllib.request, urllib.error, webbrowser',
    'from http.server import HTTPServer, BaseHTTPRequestHandler',
    '',
    'CAMERA_BASE = "http://192.168.122.1:8080"',
    'LOCAL_PORT = 8787',
    'HERE = os.path.dirname(os.path.abspath(__file__))',
    'HTML_FILE = os.path.join(HERE, "RecipeLab-Studio.html")',
    '',
    'class CameraProxyHandler(BaseHTTPRequestHandler):',
    '    def _cors(self):',
    '        self.send_header("Access-Control-Allow-Origin", "*")',
    '        self.send_header("Access-Control-Allow-Methods", "GET, HEAD, PUT, DELETE, OPTIONS")',
    '        self.send_header("Access-Control-Allow-Headers", "*")',
    '        self.send_header("Access-Control-Allow-Private-Network", "true")',
    '    def do_OPTIONS(self):',
    '        self.send_response(204); self._cors(); self.end_headers()',
    '    def _proxy(self, method):',
    '        if method == "GET" and self.path in ("/", "/index.html", "/RecipeLab-Studio.html") and os.path.exists(HTML_FILE):',
    '            data = open(HTML_FILE, "rb").read().replace(b\'value="http://192.168.122.1:8080"\', b\'value="http://127.0.0.1:8787"\')',
    '            self.send_response(200); self.send_header("Content-Type", "text/html; charset=utf-8")',
    '            self.send_header("Content-Length", str(len(data))); self._cors(); self.end_headers(); self.wfile.write(data); return',
    '        ln = int(self.headers.get("Content-Length", "0") or "0")',
    '        req = urllib.request.Request(CAMERA_BASE + self.path, data=(self.rfile.read(ln) if ln > 0 else None), method=method)',
    '        if "Range" in self.headers: req.add_header("Range", self.headers["Range"])',
    '        try:',
    '            with urllib.request.urlopen(req, timeout=25) as r:',
    '                self.send_response(r.status)',
    '                for k, v in r.getheaders():',
    '                    if k.lower() not in ("connection", "transfer-encoding", "access-control-allow-origin"): self.send_header(k, v)',
    '                self._cors(); self.end_headers()',
    '                while True:',
    '                    c = r.read(65536)',
    '                    if not c: break',
    '                    self.wfile.write(c)',
    '        except Exception as e:',
    '            msg = (\'{"error":"无法连接相机 192.168.122.1:8080，请确认电脑 Wi-Fi 已连上相机热点 (\' + str(e) + \')"}\').encode("utf-8")',
    '            self.send_response(502); self.send_header("Content-Type", "application/json; charset=utf-8")',
    '            self.send_header("Content-Length", str(len(msg))); self._cors(); self.end_headers(); self.wfile.write(msg)',
    '    def do_GET(self): self._proxy("GET")',
    '    def do_HEAD(self): self._proxy("HEAD")',
    '    def do_PUT(self): self._proxy("PUT")',
    '    def do_DELETE(self): self._proxy("DELETE")',
    '',
    'if __name__ == "__main__":',
    '    url = f"http://127.0.0.1:{LOCAL_PORT}"',
    '    print(f"Recipe Lab Studio 本地相机转发已启动: {url} -> {CAMERA_BASE}")',
    '    try: webbrowser.open(url)',
    '    except Exception: pass',
    '    HTTPServer(("127.0.0.1", LOCAL_PORT), CameraProxyHandler).serve_forever()',
    ''
  ].join('\n');

  $('btnCamProxyDl').addEventListener('click', function () {
    saveTextFile('电脑连相机Wi-Fi助手.py', 'text/x-python;charset=utf-8', LOCAL_PROXY_PY);
  });

  // Simulated Demo Camera data (so users can test every Wi-Fi workflow offline anytime!)
  var demoRecipesStore = [
    { path: 'RECIPES/PORTRA4.YML', yml: RL.writeYaml(RLS.PRESETS[30], 'ILCE-6000') },
    { path: 'RECIPES/CLASNEG.YML', yml: RL.writeYaml(RLS.PRESETS[12], 'ILCE-6000') },
    { path: 'RECIPES/GOLD200.YML', yml: RL.writeYaml(RLS.PRESETS[32], 'ILCE-6000') }
  ];
  var demoFilesStore = [
    { path: 'DCIM/100MSDCF/DSC01024.ARW', size: 24310272, modified: Date.now() - 3600000, type: 'arw' },
    { path: 'DCIM/100MSDCF/DSC01024.JPG', size: 8421300, modified: Date.now() - 3600000, type: 'jpg' },
    { path: 'DCIM/100MSDCF/DSC01025.ARW', size: 24180120, modified: Date.now() - 1800000, type: 'arw' },
    { path: 'PRIVATE/M4ROOT/CLIP/C0001.MP4', size: 64120800, modified: Date.now() - 600000, type: 'mp4' }
  ];

  function b64ToBytes(b64) {
    var bin = atob(b64);
    var u8 = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return u8;
  }
  function strToB64(str) {
    var u8 = new TextEncoder().encode(str);
    var s = '';
    for (var i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]);
    return btoa(s);
  }

  function camBaseUrl() {
    return ($('camHost').value || 'http://192.168.122.1:8080').trim().replace(/\/+$/, '');
  }

  // Unified Camera HTTP client (Desktop Native Go Proxy / Android StudioBridge / Web fetch)
  async function camHttp(method, pathAndQuery, bodyStr) {
    if (camDemoMode) return demoHttpHandler(method, pathAndQuery, bodyStr);

    if (hasDesktopApp) {
      var dOpts = {
        method: method,
        headers: { 'X-Camera-Base': camBaseUrl() }
      };
      if (bodyStr !== undefined && bodyStr !== null) dOpts.body = bodyStr;
      var dr = await fetch('/__camera_proxy' + pathAndQuery, dOpts);
      var dab = await dr.arrayBuffer();
      var du8 = new Uint8Array(dab);
      if (dr.status === 502) {
        var errMsg = '无法连接相机';
        try { errMsg = JSON.parse(new TextDecoder('utf-8').decode(du8)).error || errMsg; } catch (e) {}
        throw new Error(errMsg);
      }
      return {
        status: dr.status,
        ok: dr.ok,
        orientation: parseInt(dr.headers.get('X-Orientation') || '1', 10) || 1,
        bytes: du8,
        text: function () { return new TextDecoder('utf-8').decode(du8); },
        json: function () { return JSON.parse(new TextDecoder('utf-8').decode(du8)); }
      };
    }

    var url = camBaseUrl() + pathAndQuery;
    if (hasAndroidBridge) {
      var resJson = window.StudioBridge.httpRequest(method, url, bodyStr ? strToB64(bodyStr) : '');
      var res = JSON.parse(resJson);
      if (res.error) throw new Error(res.error);
      var bytes = res.bodyBase64 ? b64ToBytes(res.bodyBase64) : new Uint8Array(0);
      return {
        status: res.status,
        ok: res.status >= 200 && res.status < 300,
        orientation: parseInt(res.xOrientation || '1', 10) || 1,
        bytes: bytes,
        text: function () { return new TextDecoder('utf-8').decode(bytes); },
        json: function () { return JSON.parse(new TextDecoder('utf-8').decode(bytes)); }
      };
    }

    var opts = { method: method };
    if (bodyStr !== undefined && bodyStr !== null) {
      opts.body = bodyStr;
    }
    var r = await fetch(url, opts);
    var ab = await r.arrayBuffer();
    var u8 = new Uint8Array(ab);
    return {
      status: r.status,
      ok: r.ok,
      orientation: parseInt(r.headers.get('X-Orientation') || '1', 10) || 1,
      bytes: u8,
      text: function () { return new TextDecoder('utf-8').decode(u8); },
      json: function () { return JSON.parse(new TextDecoder('utf-8').decode(u8)); }
    };
  }

  function demoHttpHandler(method, pq, bodyStr) {
    if (pq === '/api/info') {
      var j = JSON.stringify({ app: 'recipe-lab', protocol: 1, model: 'ILCE-6000', name: 'Sony α6000 (模拟演示)' });
      var b = new TextEncoder().encode(j);
      return { status: 200, ok: true, bytes: b, text: function () { return j; }, json: function () { return JSON.parse(j); } };
    }
    if (pq === '/api/recipes') {
      var list = demoRecipesStore.map(function (x) { return { path: x.path, size: x.yml.length, modified: Date.now(), type: 'yml' }; });
      var jr = JSON.stringify({ files: list });
      return { status: 200, ok: true, bytes: new TextEncoder().encode(jr), text: function () { return jr; }, json: function () { return JSON.parse(jr); } };
    }
    if (pq === '/api/files') {
      var jf = JSON.stringify({ files: demoFilesStore });
      return { status: 200, ok: true, bytes: new TextEncoder().encode(jf), text: function () { return jf; }, json: function () { return JSON.parse(jf); } };
    }
    if (pq.indexOf('/files/RECIPES/') === 0) {
      var rPath = decodeURIComponent(pq.slice('/files/'.length));
      if (method === 'GET') {
        var hit = demoRecipesStore.find(function (x) { return x.path === rPath; });
        if (!hit) return { status: 404, ok: false, bytes: new Uint8Array(0), text: function () { return 'not found'; } };
        return { status: 200, ok: true, bytes: new TextEncoder().encode(hit.yml), text: function () { return hit.yml; } };
      } else if (method === 'PUT') {
        var idx = demoRecipesStore.findIndex(function (x) { return x.path === rPath; });
        if (idx >= 0) demoRecipesStore[idx].yml = bodyStr;
        else demoRecipesStore.push({ path: rPath, yml: bodyStr });
        var okJ = JSON.stringify({ path: rPath });
        return { status: 200, ok: true, bytes: new TextEncoder().encode(okJ), text: function () { return okJ; }, json: function () { return JSON.parse(okJ); } };
      } else if (method === 'DELETE') {
        demoRecipesStore = demoRecipesStore.filter(function (x) { return x.path !== rPath; });
        return { status: 200, ok: true, bytes: new Uint8Array(0), text: function () { return '{"ok":true}'; } };
      }
    }
    if (pq.indexOf('/api/preview') === 0 || pq.indexOf('/files/') === 0) {
      var spList = window.RL_SAMPLE_PHOTOS || [];
      var useSecond = pq.indexOf('1025') >= 0 && spList.length > 1;
      var dataUrl = spList.length ? spList[useSecond ? 1 : 0].dataUrl : sampleCanvas.toDataURL('image/jpeg', 0.85);
      var bytes = b64ToBytes(dataUrl.split('base64,')[1]);
      return { status: 200, ok: true, bytes: bytes };
    }
    return { status: 404, ok: false, bytes: new Uint8Array(0), text: function () { return 'not found'; } };
  }

  var camConnecting = false;
  async function connectCamera(isDemo) {
    if (camConnecting) {
      toast('正在连接相机中，请稍候…', 1800);
      return;
    }
    camConnecting = true;
    camDemoMode = !!isDemo;
    $('camErr').textContent = '';
    var btnConn = $('btnCamConnect');
    var btnDemo = $('btnCamDemo');
    var origConnTxt = btnConn ? btnConn.textContent : '';
    var origDemoTxt = btnDemo ? btnDemo.textContent : '';
    if (btnConn) { btnConn.disabled = true; btnConn.classList.add('is-loading'); if (!camDemoMode) btnConn.textContent = '⏳ 正在连接相机…'; }
    if (btnDemo) { btnDemo.disabled = true; btnDemo.classList.add('is-loading'); if (camDemoMode) btnDemo.textContent = '⏳ 正在启动模拟…'; }
    $('camStatusPill').textContent = camDemoMode ? '⏳ 正在进入离线沙盒…' : '⏳ 正在连接相机 Wi-Fi，请稍候…';
    $('camStatusPill').className = 'pill';
    toast(camDemoMode ? '正在启动离线模拟相机…' : '正在连接索尼相机 Wi-Fi，请稍候（约 2~5 秒）…', 4500);
    try {
      var infoRes = await camHttp('GET', '/api/info');
      if (!infoRes.ok) throw new Error('HTTP ' + infoRes.status);
      var info = infoRes.json();
      camConnected = true;
      camModelName = info.model || 'ILCE-6000';
      $('camSandboxBanner').style.display = camDemoMode ? 'block' : 'none';
      if (camDemoMode) {
        $('camStatusPill').textContent = '🧪 离线沙盒模拟中 · 正在读取列表…';
        $('camStatusPill').className = 'pill';
      } else {
        $('camStatusPill').textContent = '🟢 已连上 ' + (info.name || info.model || 'Sony') + ' · 正在读取相册…';
        $('camStatusPill').className = 'pill hi';
      }
      await Promise.all([refreshCameraRecipes(), refreshCameraFiles()]);
      if (camDemoMode) {
        $('camStatusPill').textContent = '🧪 离线沙盒模拟中（未连真机）';
        toast('已进入离线沙盒模拟（非真机连接）');
      } else {
        $('camStatusPill').textContent = '🟢 已连接真机 · ' + (info.name || info.model || 'Sony Camera');
        toast('已连接真机 ' + (info.name || info.model) + '，共读取 ' + camFiles.length + ' 个文件');
      }
    } catch (e) {
      camConnected = false;
      $('camSandboxBanner').style.display = 'none';
      $('camStatusPill').textContent = '未连接真机';
      $('camStatusPill').className = 'pill';
      var hint = hasDesktopApp
        ? ('未连上相机 (' + e.message + ')。请确认：① 索尼相机已打开 RecipeLab 并按 MENU 开启无线模式；② 电脑 Wi-Fi 已连上相机屏幕显示的热点名称。')
        : hasAndroidBridge
          ? ('无法连接相机 (' + e.message + ')。请确认相机已打开 RecipeLab 无线模式，且手机 Wi-Fi 已连上相机热点。')
          : ('浏览器直连被拦截或未连上相机热点 (' + e.message + ')。电脑请直接打开同目录独立客户端「RecipeLab-Studio.exe」（内置 Wi-Fi 转发无需配置）；手机请安装 RecipeLab-Studio.apk ；或直接在「配方工坊」扫码 / 下载 .YML 拷进 SD 卡 RECIPES/ 目录！');
      $('camErr').textContent = hint;
    } finally {
      camConnecting = false;
      if (btnConn) { btnConn.disabled = false; btnConn.classList.remove('is-loading'); btnConn.textContent = origConnTxt; }
      if (btnDemo) { btnDemo.disabled = false; btnDemo.classList.remove('is-loading'); btnDemo.textContent = origDemoTxt; }
    }
  }

  $('btnCamConnect').addEventListener('click', function () { connectCamera(false); });
  $('btnCamDemo').addEventListener('click', function () { connectCamera(true); });
  $('btnCamRefreshRecipes').addEventListener('click', function () { if (camConnected) refreshCameraRecipes(); });

  async function refreshCameraRecipes() {
    var box = $('camRecipesList');
    try {
      var res = await camHttp('GET', '/api/recipes');
      var data = res.json();
      camRecipes = (data && data.files) || [];
      if (!camRecipes.length) {
        box.innerHTML = '相机存储卡 <code>RECIPES/</code> 目录目前没有自定义配方。你可以从手机工坊或配方库一键推送过去！';
        return;
      }
      box.innerHTML = '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:8px">' +
        camRecipes.map(function (f, i) {
          var shortName = f.path.split('/').pop();
          return '<div style="background:#10131a;border:1px solid var(--line);border-radius:9px;padding:9px 10px;display:flex;justify-content:space-between;align-items:center;gap:6px">' +
            '<div style="min-width:0"><div style="font:700 13px var(--mono);color:var(--txt)">' + shortName + '</div>' +
            '<div style="font-size:11px;color:var(--dim)">' + f.size + ' B</div></div>' +
            '<div style="display:flex;gap:5px">' +
              '<button class="btn sm teal" data-cr-pull="' + i + '">导入手机</button>' +
              '<button class="btn sm danger" data-cr-del="' + i + '">删</button>' +
            '</div></div>';
        }).join('') + '</div>';

      box.querySelectorAll('[data-cr-pull]').forEach(function (b) {
        b.addEventListener('click', async function () {
          var f = camRecipes[+b.getAttribute('data-cr-pull')];
          try {
            var r = await camHttp('GET', '/files/' + f.path.split('/').map(encodeURIComponent).join('/'));
            var parsed = RL.parseYaml(r.text());
            if (parsed.error) { toast('解析失败：' + parsed.error); return; }
            upsertMyRecipe(parsed.recipe);
            toast('已从相机导入「' + formatPresetDisplay(parsed.recipe) + '」到我的配方库');
          } catch (e) { toast('读取失败：' + e.message); }
        });
      });

      box.querySelectorAll('[data-cr-del]').forEach(function (b) {
        b.addEventListener('click', async function () {
          var f = camRecipes[+b.getAttribute('data-cr-del')];
          try {
            var r = await camHttp('DELETE', '/files/' + f.path.split('/').map(encodeURIComponent).join('/'));
            if (!r.ok) throw new Error('HTTP ' + r.status);
            toast('已从相机删除 ' + f.path);
            refreshCameraRecipes();
          } catch (e) { toast('删除失败：' + e.message); }
        });
      });
    } catch (e) {
      box.textContent = '获取相机配方列表失败：' + e.message;
    }
  }

  async function resolveCameraYmlFileName(recName) {
    // Match camera CustomRecipes->fileName collision rules (max 8 [A-Z0-9] + .YML, updates existing file if same recipe name)
    var targetStem = RL.fileNameFor(recName);
    var usedLower = new Set();
    for (var i = 0; i < camRecipes.length; i++) {
      var p = camRecipes[i].path || '';
      var fn = p.split('/').pop() || '';
      var stem = fn.replace(/\.yml$/i, '');
      if (stem.toUpperCase() === targetStem) {
        try {
          var r = await camHttp('GET', '/files/' + p.split('/').map(encodeURIComponent).join('/'));
          if (r.ok) {
            var parsed = RL.parseYaml(r.text());
            if (parsed.recipe && parsed.recipe.name.toLowerCase() === recName.trim().toLowerCase()) {
              return targetStem + '.YML';
            }
          }
        } catch (e) {}
      }
      usedLower.add(fn.toLowerCase());
    }
    return (RL.uniqueFileNameFor ? RL.uniqueFileNameFor(recName, usedLower) : targetStem) + '.YML';
  }

  async function pushRecipeToCamera(rec) {
    if (!camConnected) {
      switchMainTab('camera');
      toast('请先连接相机（或点「离线沙盒模拟」预览流程，或直接在工坊下载 .YML 拷卡）', 3000);
      return;
    }
    if (RL.hasProfile(rec) && /6000|5100|5000/.test(camModelName || '')) {
      toast('⚠️ 提醒：' + camModelName + ' 无 PP 硬件，format:3 配方在相机端会被跳过', 3400);
    }
    var fname = await resolveCameraYmlFileName(rec.name);
    var yml = RL.writeYaml(rec, camModelName || 'ILCE-6000');
    try {
      var res = await camHttp('PUT', '/files/RECIPES/' + encodeURIComponent(fname), yml);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      toast((camDemoMode ? '[沙盒演示] ' : '已无线写入相机 ') + 'RECIPES/' + fname + '！');
      refreshCameraRecipes();
    } catch (e) {
      toast('推送失败：' + e.message, 2800);
    }
  }

  $('btnCamPushAllMy').addEventListener('click', async function () {
    if (!camConnected) { toast('请先连接相机'); return; }
    if (!myRecipes.length) { toast('「我的配方库」还是空的，先在工坊保存几款吧'); return; }
    var okCnt = 0;
    for (var i = 0; i < myRecipes.length; i++) {
      var r = myRecipes[i];
      var fname = await resolveCameraYmlFileName(r.name);
      var res = await camHttp('PUT', '/files/RECIPES/' + encodeURIComponent(fname), RL.writeYaml(r, camModelName || 'ILCE-6000'));
      if (res.ok) {
        okCnt++;
        camRecipes.push({ path: 'RECIPES/' + fname, size: 200 });
      }
    }
    toast((camDemoMode ? '[沙盒演示] ' : '') + '成功批量同步 ' + okCnt + ' 款配方到相机！');
    refreshCameraRecipes();
  });

  // Camera SD Card Files & Thumbnails & Batch Transfer
  async function refreshCameraFiles() {
    try {
      var res = await camHttp('GET', '/api/files');
      var data = res.json();
      camFiles = ((data && data.files) || []).slice().sort(function (a, b) { return (b.modified || 0) - (a.modified || 0); });
      camSelectedPaths = {};
      renderCameraFiles();
    } catch (e) {
      $('camEmptyHint').textContent = '读取存储卡相册失败：' + e.message;
    }
  }

  function filteredCamFiles() {
    return camFiles.filter(function (f) {
      if (camFilterType === 'all') return true;
      if (camFilterType === 'video') return f.type === 'mp4' || f.type === 'mts';
      return f.type === camFilterType;
    });
  }

  function updateBatchBtn() {
    var cnt = Object.keys(camSelectedPaths).filter(function (k) { return camSelectedPaths[k]; }).length;
    $('btnCamBatchDl').textContent = '⬇ 批量下载选中 (' + cnt + ')';
    $('btnCamBatchDl').disabled = cnt === 0;
  }

  $('camTypeChips').querySelectorAll('.chip').forEach(function (b) {
    b.addEventListener('click', function () {
      camFilterType = b.getAttribute('data-ct');
      $('camTypeChips').querySelectorAll('.chip').forEach(function (x) { x.classList.toggle('active', x === b); });
      renderCameraFiles();
    });
  });

  $('btnCamSelectAll').addEventListener('click', function () {
    var list = filteredCamFiles();
    var allSel = list.length > 0 && list.every(function (f) { return camSelectedPaths[f.path]; });
    list.forEach(function (f) { camSelectedPaths[f.path] = !allSel; });
    renderCameraFiles();
  });

  async function loadCamThumb(imgEl, filePath) {
    try {
      var res = await camHttp('GET', '/api/preview?path=' + encodeURIComponent(filePath) + '&size=small');
      if (!res.ok || !res.bytes.length) return;
      var blob = new Blob([res.bytes], { type: 'image/jpeg' });
      var innerOri = RL.peekJpegOrientation ? RL.peekJpegOrientation(res.bytes) : 0;
      var needOri = (innerOri > 1) ? 1 : (res.orientation || 1);
      if (needOri > 1) {
        var rotEl = await loadImageElementFromBlob(blob, needOri);
        imgEl.src = rotEl.toDataURL ? rotEl.toDataURL('image/jpeg', 0.78) : URL.createObjectURL(blob);
      } else {
        imgEl.src = URL.createObjectURL(blob);
      }
    } catch (e) {}
  }

  function formatBytes(n) {
    if (!n) return '0 B';
    if (n > 1048576) return (n / 1048576).toFixed(1) + ' MB';
    return Math.round(n / 1024) + ' KB';
  }

  function renderCameraFiles() {
    var list = filteredCamFiles();
    $('camEmptyHint').style.display = list.length ? 'none' : 'block';
    if (!list.length && camConnected) $('camEmptyHint').textContent = '该分类下没有找到媒体文件。';

    var grid = $('camFilesGrid');
    grid.innerHTML = list.slice(0, 120).map(function (f, i) {
      var fname = f.path.split('/').pop();
      var sel = !!camSelectedPaths[f.path];
      return '<div class="cam-item' + (sel ? ' sel' : '') + '" data-ci="' + i + '">' +
        '<div class="cam-thumb" data-open="' + i + '">' +
          '<img data-path="' + f.path + '" alt="">' +
          '<input type="checkbox" class="cam-check" ' + (sel ? 'checked' : '') + '>' +
          '<span class="cam-badge">' + (f.type || '').toUpperCase() + '</span>' +
        '</div>' +
        '<div class="cam-meta">' +
          '<div class="cam-name" title="' + f.path + '">' + fname + '</div>' +
          '<div style="color:var(--dim);font-size:10.5px">' + formatBytes(f.size) + '</div>' +
          '<div style="display:flex;gap:4px">' +
            '<button class="btn sm teal" style="flex:1;padding:4px" data-to-studio="' + i + '">修图</button>' +
            '<button class="btn sm" style="flex:1;padding:4px" data-dl-one="' + i + '">原文件</button>' +
          '</div>' +
        '</div></div>';
    }).join('');

    updateBatchBtn();

    grid.querySelectorAll('img[data-path]').forEach(function (img) {
      loadCamThumb(img, img.getAttribute('data-path'));
    });

    grid.querySelectorAll('.cam-item').forEach(function (card) {
      var f = list[+card.getAttribute('data-ci')];
      var chk = card.querySelector('.cam-check');
      chk.addEventListener('click', function (e) { e.stopPropagation(); });
      chk.addEventListener('change', function () {
        camSelectedPaths[f.path] = chk.checked;
        card.classList.toggle('sel', chk.checked);
        updateBatchBtn();
      });
      card.querySelector('.cam-thumb').addEventListener('click', function () {
        chk.checked = !chk.checked;
        camSelectedPaths[f.path] = chk.checked;
        card.classList.toggle('sel', chk.checked);
        updateBatchBtn();
      });
    });

    // Send wireless photo / ARW full-frame 3:2 preview straight into Darkroom Studio (with zero cropping & full EXIF orientation)!
    grid.querySelectorAll('[data-to-studio]').forEach(function (b) {
      b.addEventListener('click', async function (e) {
        e.stopPropagation();
        if (b.disabled) return;
        var f = list[+b.getAttribute('data-to-studio')];
        var fname = f.path.split('/').pop();
        var card = b.closest('.cam-item');
        b.disabled = true;
        b.classList.add('is-loading');
        b.textContent = '⏳ 载入中…';
        if (card) card.classList.add('is-loading');
        toast('⏳ 正在从相机拉取 ' + fname + ' 并载入暗房，请稍候…', 6500);
        try {
          // IMPORTANT: On Sony camera LinkServer, /api/preview for .JPG only returns the 160x120 (4:3 cropped!) EXIF thumbnail!
          // Always pull /files/... for .JPG so 100% full 24MP uncropped image + EXIF are preserved!
          // For .ARW, /api/preview?size=large extracts the camera's full 3:2 (1616x1080) embedded preview + X-Orientation header!
          var fTypeLow = (f.type || '').toLowerCase();
          var fullFileEndpoint = '/files/' + f.path.split('/').map(encodeURIComponent).join('/');
          var endpoint = (fTypeLow === 'jpg' || fTypeLow === 'jpeg')
            ? fullFileEndpoint
            : ('/api/preview?path=' + encodeURIComponent(f.path) + '&size=large');
          var res = await camHttp('GET', endpoint);
          // Automatic fallback: if /api/preview fails on any RAW file, pull full RAW file directly and decode locally!
          if (!res.ok && endpoint !== fullFileEndpoint) {
            toast('正在直接拉取原始 RAW 文件本地解码…');
            res = await camHttp('GET', fullFileEndpoint);
          }
          if (!res.ok) throw new Error('HTTP ' + res.status);
          var isJpgBytes = res.bytes && res.bytes.length > 3 && res.bytes[0] === 0xff && res.bytes[1] === 0xd8;
          var blob = new Blob([res.bytes], { type: isJpgBytes ? 'image/jpeg' : 'application/octet-stream' });
          blob.name = fname;
          await importFileObject(blob, fname, res.orientation || 1);
          activeIdx = 0;
          syncControlsFromState();
          renderFilmstrip();
          switchMainTab('studio');
          requestRender(true);
          toast('已完整载入暗房：' + fname);
        } catch (err) {
          toast('拉取失败：' + err.message, 2800);
        }
        finally { b.disabled = false; b.classList.remove('is-loading'); b.textContent = '修图'; if (card) card.classList.remove('is-loading'); }
      });
    });

    grid.querySelectorAll('[data-dl-one]').forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        var f = list[+b.getAttribute('data-dl-one')];
        downloadCameraOriginals([f]);
      });
    });
  }

  // Native streaming download queue (supports 24MB+ .ARW & 100MB+ .MP4 without OOM in Android WebView!)
  var _bridgeCbs = {};
  window.__onBridgeProgress = function (cbId, loaded, total, done, savedPath, err) {
    var fn = _bridgeCbs[cbId];
    if (fn) fn(loaded, total, done, savedPath, err);
  };

  async function downloadCameraOriginals(filesToDl) {
    if (!filesToDl.length) return;
    var prog = $('camDlProgress');
    prog.style.display = 'block';

    for (var i = 0; i < filesToDl.length; i++) {
      var f = filesToDl[i];
      var fname = f.path.split('/').pop();
      var url = camBaseUrl() + '/files/' + f.path.split('/').map(encodeURIComponent).join('/');
      prog.textContent = '正在下载 (' + (i + 1) + '/' + filesToDl.length + ') ' + fname + ' …';

      if (!camDemoMode && hasDesktopApp) {
        try {
          var dres = await fetch('/__desktop/camera-download', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ baseUrl: camBaseUrl(), remotePath: f.path, fileName: fname })
          });
          var dj = await dres.json();
          if (!dres.ok || dj.error) throw new Error(dj.error || ('HTTP ' + dres.status));
          if (i === filesToDl.length - 1) toast('✓ 已下载原片至：' + dj.savedPath, 3200);
        } catch (e) {
          toast('下载失败 ' + fname + '：' + e.message, 2800);
        }
      } else if (!camDemoMode && hasAndroidBridge && window.StudioBridge.downloadCameraFile) {
        await new Promise(function (resolve) {
          var cbId = 'dl_' + Date.now() + '_' + i;
          _bridgeCbs[cbId] = function (loaded, total, done, savedPath, err) {
            if (total > 0) {
              var pct = Math.round((loaded / total) * 100);
              prog.textContent = '下载中 (' + (i + 1) + '/' + filesToDl.length + ') ' + fname + ' · ' + pct + '% (' + formatBytes(loaded) + ')';
            }
            if (done) {
              delete _bridgeCbs[cbId];
              if (err) toast('下载出错：' + err, 2800);
              else if (i === filesToDl.length - 1) toast('已保存到手机：' + (savedPath || fname), 3000);
              resolve();
            }
          };
          window.StudioBridge.downloadCameraFile(url, fname, cbId);
        });
      } else {
        try {
          var res = await camHttp('GET', '/files/' + f.path.split('/').map(encodeURIComponent).join('/'));
          if (!res.ok) throw new Error('HTTP ' + res.status);
          var mime = f.type === 'mp4' ? 'video/mp4' : f.type === 'jpg' ? 'image/jpeg' : 'application/octet-stream';
          saveBlobOrDataUrl(fname, mime, new Blob([res.bytes], { type: mime }));
        } catch (e) {
          toast('下载失败 ' + fname + '：' + e.message, 2800);
        }
      }
    }
    prog.style.display = 'none';
  }

  $('btnCamBatchDl').addEventListener('click', function () {
    var list = camFiles.filter(function (f) { return camSelectedPaths[f.path]; });
    downloadCameraOriginals(list);
  });

  // ================= TAB 5: SONY WATERMARK BATCH EXPORTER =================
  var wmItems = [];
  var wmActiveIdx = -1;
  var wmStyle = 'sony';
  var wmExporting = false;
  var wmCancelFlag = false;

  function wmActiveItem() { return (wmActiveIdx >= 0 && wmActiveIdx < wmItems.length) ? wmItems[wmActiveIdx] : null; }

  function wmFormatExifSummary(m) {
    if (!m) return '无 EXIF';
    var parts = [];
    if (m.focal) parts.push(m.focal);
    if (m.fNumber) parts.push(m.fNumber);
    if (m.shutter) parts.push(m.shutter);
    if (m.iso) parts.push(/^ISO/i.test(m.iso) ? m.iso : ('ISO ' + m.iso));
    return parts.length ? parts.join(' · ') : (m.model || '未读取到 EXIF');
  }

  function wmSyncCurExifInputs() {
    var it = wmActiveItem();
    var m = it ? (it.meta || {}) : {};
    $('wmCurModel').value = m.model || '';
    $('wmCurLens').value = m.lens || '';
    $('wmCurFocal').value = m.focal || '';
    $('wmCurAperture').value = m.fNumber || '';
    $('wmCurShutter').value = m.shutter || '';
    $('wmCurIso').value = m.iso || '';
    $('wmCurExifCard').style.opacity = it ? '1' : '0.5';
  }

  function wmCurrentOpts(maxDimOverride) {
    return {
      style: wmStyle,
      showAlpha: $('wmShowAlpha').checked,
      showDate: $('wmShowDate').checked,
      barScale: parseInt($('wmBarScale').value, 10) || 105,
      cameraOverride: $('wmGlobalCamera').value.trim(),
      subOverride: $('wmGlobalSub').value.trim(),
      maxDim: maxDimOverride !== undefined ? maxDimOverride : 1400
    };
  }

  function renderWmPreview() {
    var it = wmActiveItem();
    var emptyEl = $('wmEmptyState');
    var cv = $('wmPreviewCanvas');
    if (!it || !it.previewEl) {
      emptyEl.style.display = 'block';
      cv.style.display = 'none';
      return;
    }
    emptyEl.style.display = 'none';
    cv.style.display = 'block';
    var out = RLS.renderSonyWatermark(it.previewEl, it.meta, wmCurrentOpts(1400));
    cv.width = out.width;
    cv.height = out.height;
    cv.getContext('2d').drawImage(out, 0, 0);
  }

  function renderWmQueue() {
    $('wmCountLabel').textContent = '待处理队列 · ' + wmItems.length + ' 张';
    $('btnWmExportAll').textContent = '🚀 一键批量导出全部 (' + wmItems.length + ' 张)';
    $('btnWmExportAll').disabled = wmItems.length === 0 || wmExporting;
    $('btnWmExportOne').disabled = !wmActiveItem() || wmExporting;
    var listEl = $('wmQueueList');
    if (!wmItems.length) {
      listEl.innerHTML = '<span class="hint" style="align-self:center;margin:0 auto">暂无照片，点击「批量添加照片」或直接拖拽图片到上方预览区</span>';
      wmSyncCurExifInputs();
      return;
    }
    listEl.innerHTML = wmItems.map(function (it, idx) {
      var badgeCls = it.exported ? 'wm-item-badge done' : 'wm-item-badge';
      var badgeTxt = it.exported ? '✓ 已导出' : (it.meta && it.meta.isRaw ? 'RAW' : 'EXIF');
      return '<div class="wm-item' + (idx === wmActiveIdx ? ' active' : '') + '" data-wm-idx="' + idx + '">' +
        '<img src="' + it.thumbUrl + '" alt="">' +
        '<span class="' + badgeCls + '">' + badgeTxt + '</span>' +
        '<button type="button" class="wm-item-del" data-wm-del="' + idx + '" title="移除">✕</button>' +
        '<div class="wm-item-name" title="' + safeFolderText(it.name) + '">' + safeFolderText(it.name) + '</div>' +
        '<div class="wm-item-exif">' + safeFolderText(wmFormatExifSummary(it.meta)) + '</div>' +
      '</div>';
    }).join('');
    listEl.querySelectorAll('.wm-item').forEach(function (el) {
      el.addEventListener('click', function () {
        wmActiveIdx = parseInt(el.getAttribute('data-wm-idx'), 10);
        wmSyncCurExifInputs();
        renderWmQueue();
        renderWmPreview();
      });
    });
    listEl.querySelectorAll('.wm-item-del').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var di = parseInt(btn.getAttribute('data-wm-del'), 10);
        wmItems.splice(di, 1);
        if (wmActiveIdx >= wmItems.length) wmActiveIdx = wmItems.length - 1;
        if (wmActiveIdx < 0 && wmItems.length) wmActiveIdx = 0;
        wmSyncCurExifInputs();
        renderWmQueue();
        renderWmPreview();
      });
    });
    wmSyncCurExifInputs();
  }

  async function wmAddFiles(fileList) {
    var files = Array.from(fileList || []);
    if (!files.length) return;
    toast('正在解析 ' + files.length + ' 张照片与 EXIF 参数…', 2600);
    var added = 0;
    for (var i = 0; i < files.length; i++) {
      var file = files[i];
      try {
        var ab = await file.arrayBuffer();
        var meta = RL.parseExifAndArw(ab);
        var blob, orient = 1;
        if (meta.isRaw) {
          if (meta.previewBlob) {
            blob = meta.previewBlob;
            orient = meta.previewOrientation || 1;
          } else {
            throw new Error('未找到内嵌预览图');
          }
        } else {
          blob = file;
          orient = meta.orientation || 1;
        }
        var imgEl = await loadImageElementFromBlob(blob, orient);
        var prevCanvas = document.createElement('canvas');
        var pw = imgEl.naturalWidth || imgEl.width, ph = imgEl.naturalHeight || imgEl.height;
        var psc = Math.min(1, 1400 / Math.max(pw, ph));
        prevCanvas.width = Math.max(1, Math.round(pw * psc));
        prevCanvas.height = Math.max(1, Math.round(ph * psc));
        prevCanvas.getContext('2d').drawImage(imgEl, 0, 0, prevCanvas.width, prevCanvas.height);

        wmItems.push({
          id: 'wm-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
          name: file.name || ('Photo_' + (wmItems.length + 1) + '.jpg'),
          origBlob: blob,
          orient: orient,
          previewEl: prevCanvas,
          thumbUrl: makeThumbUrl(prevCanvas),
          meta: meta,
          exported: false
        });
        added++;
      } catch (e) {
        toast('跳过 ' + (file.name || '文件') + '：' + e.message, 2400);
      }
    }
    if (added > 0) {
      if (wmActiveIdx < 0) wmActiveIdx = 0;
      else wmActiveIdx = wmItems.length - 1;
      renderWmQueue();
      renderWmPreview();
      toast('已导入 ' + added + ' 张照片并自动读取 EXIF！');
    }
  }

  function wmImportFromStudio() {
    var srcList = mediaItems.filter(function (it) { return !it.isVideo; });
    if (!srcList.length) { toast('暗房中暂无照片'); return; }
    var added = 0;
    srcList.forEach(function (it) {
      if (wmItems.some(function (w) { return w.studioId === it.id; })) return;
      wmItems.push({
        id: 'wm-st-' + it.id,
        studioId: it.id,
        name: it.name || 'StudioPhoto.jpg',
        origBlob: it.origBlob || null,
        orient: it.origOrientation || 1,
        sourceEl: it.source,
        previewEl: it.source,
        thumbUrl: it.thumbUrl,
        meta: cloneJson(it.meta || {}),
        exported: false
      });
      added++;
    });
    if (added > 0) {
      if (wmActiveIdx < 0) wmActiveIdx = 0;
      renderWmQueue();
      renderWmPreview();
      toast('已从暗房导入 ' + added + ' 张照片到水印队列！');
    } else {
      toast('暗房中的照片已在水印队列里');
    }
  }

  async function wmExportList(itemsToExport) {
    if (!itemsToExport.length || wmExporting) return;
    wmExporting = true;
    wmCancelFlag = false;
    var fmt = $('wmExportFmt').value;
    var mime = fmt === 'png' ? 'image/png' : 'image/jpeg';
    var ext = fmt === 'png' ? 'png' : 'jpg';
    var qual = fmt === 'png' ? 1.0 : 0.95;
    var maxDim = parseInt($('wmExportSize').value, 10) || 0;
    var opts = wmCurrentOpts(maxDim);

    var progWrap = $('wmProgWrap'), progText = $('wmProgText'), progFill = $('wmProgFill');
    progWrap.style.display = 'flex';
    renderWmQueue();

    var okCount = 0;
    for (var i = 0; i < itemsToExport.length; i++) {
      if (wmCancelFlag) break;
      var it = itemsToExport[i];
      progText.textContent = '正在生成并导出 ' + (i + 1) + ' / ' + itemsToExport.length + '：' + it.name;
      progFill.style.width = Math.round(((i + 0.3) / itemsToExport.length) * 100) + '%';
      await new Promise(function (r) { setTimeout(r, 20); });
      try {
        var fullEl = it.origBlob
          ? await loadImageElementFromBlob(it.origBlob, it.orient || 1)
          : (it.sourceEl || it.previewEl);
        var outCanvas = RLS.renderSonyWatermark(fullEl, it.meta, opts);
        var outName = it.name.replace(/\.[^.]+$/, '') + '_sony_wm.' + ext;
        var blob = await new Promise(function (resolve) {
          if (outCanvas.toBlob) {
            outCanvas.toBlob(function (b) { resolve(b); }, mime, qual);
          } else {
            var durl = outCanvas.toDataURL(mime, qual);
            var bin = atob(durl.split('base64,')[1]);
            var u8 = new Uint8Array(bin.length);
            for (var k = 0; k < bin.length; k++) u8[k] = bin.charCodeAt(k);
            resolve(new Blob([u8], { type: mime }));
          }
        });
        outCanvas.width = outCanvas.height = 1;
        if (blob) {
          var res = await saveBlobAsync(outName, mime, blob);
          if (res && res.error) throw new Error(res.error);
          it.exported = true;
          okCount++;
        }
      } catch (e) {
        toast('导出失败 ' + it.name + '：' + e.message, 2800);
      }
      progFill.style.width = Math.round(((i + 1) / itemsToExport.length) * 100) + '%';
    }

    wmExporting = false;
    progWrap.style.display = 'none';
    renderWmQueue();
    if (wmCancelFlag) toast('已取消导出，已完成 ' + okCount + ' 张');
    else toast('🎉 索尼水印批量导出完成：共 ' + okCount + ' 张' + (hasDesktopApp ? '（已存入 RecipeLab导出/成片/）' : ''), 3600);
  }

  [$('btnWmPickFiles'), $('btnWmPickFilesEmpty')].forEach(function (b) {
    if (b) b.addEventListener('click', function () { $('wmFileInput').click(); });
  });
  [$('btnWmImportFromStudio'), $('btnWmImportFromStudioEmpty')].forEach(function (b) {
    if (b) b.addEventListener('click', wmImportFromStudio);
  });
  $('wmFileInput').addEventListener('change', function () {
    if (this.files && this.files.length) wmAddFiles(this.files);
    this.value = '';
  });
  $('btnWmClearAll').addEventListener('click', function () {
    wmItems = [];
    wmActiveIdx = -1;
    renderWmQueue();
    renderWmPreview();
  });
  $('wmStyleBtns').querySelectorAll('button').forEach(function (b) {
    b.addEventListener('click', function () {
      wmStyle = b.getAttribute('data-wm-style') || 'sony';
      $('wmStyleBtns').querySelectorAll('button').forEach(function (x) { x.classList.toggle('active', x === b); });
      renderWmPreview();
    });
  });
  $('wmBarScale').addEventListener('input', function () {
    $('wmBarScale_v').textContent = this.value + '%';
    renderWmPreview();
  });
  ['wmShowAlpha', 'wmShowDate'].forEach(function (id) {
    $(id).addEventListener('change', renderWmPreview);
  });
  ['wmGlobalCamera', 'wmGlobalSub'].forEach(function (id) {
    $(id).addEventListener('input', renderWmPreview);
  });
  [
    ['wmCurModel', 'model'], ['wmCurLens', 'lens'], ['wmCurFocal', 'focal'],
    ['wmCurAperture', 'fNumber'], ['wmCurShutter', 'shutter'], ['wmCurIso', 'iso']
  ].forEach(function (pair) {
    $(pair[0]).addEventListener('input', function () {
      var it = wmActiveItem();
      if (!it) return;
      if (!it.meta) it.meta = {};
      it.meta[pair[1]] = this.value;
      renderWmQueue();
      renderWmPreview();
    });
  });
  $('btnWmExportAll').addEventListener('click', function () { wmExportList(wmItems); });
  $('btnWmExportOne').addEventListener('click', function () {
    var it = wmActiveItem();
    if (it) wmExportList([it]);
  });
  $('btnWmCancelExport').addEventListener('click', function () { wmCancelFlag = true; });

  (function () {
    var dz = $('wmDropZone');
    ['dragenter', 'dragover'].forEach(function (ev) {
      dz.addEventListener(ev, function (e) { e.preventDefault(); e.stopPropagation(); dz.classList.add('drag-over'); });
    });
    ['dragleave', 'drop'].forEach(function (ev) {
      dz.addEventListener(ev, function (e) { e.preventDefault(); e.stopPropagation(); dz.classList.remove('drag-over'); });
    });
    dz.addEventListener('drop', function (e) {
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) wmAddFiles(e.dataTransfer.files);
    });
  })();

  // ---- Initial Boot ----
  updateBackupStatusUI();
  renderHslDots();
  applyStartupPhotoSelection();
  fillWorkshopForm(RLS.PRESETS[30]); // Kodak Portra 400 default in Workshop
})();

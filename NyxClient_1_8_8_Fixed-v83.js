/**
 * Nyx Client v1.4.9 (v83) — Eaglercraft 1.8.8 Single-File Client (Scaffold Normal/Godbridge GCD Face-Snap, Upper-Face Pre-Aim & Fast Recovery)
 *
 * Features:
 *  - Right Shift (KEY_RSHIFT / ShiftRight) debounced ClickGUI toggle with Pointer Lock management
 *  - Universal edge-triggered Custom Keybind System across all modules (Set Keybind, Backspace clear, Esc cancel)
 *  - Custom Crescent Moon top-crest ClickGUI matching the 3-column dark rounded-card design
 *  - Categories: Combat, Movement, Visuals, Settings + Live Search + Customizable Themes & GUI Scale
 *  - Modules: SilentAura, Triggerbot, Backtrack, Autoclicker, AimAssist, Reach, Auto-Soup, Hover-Soup, AutoSprint, Safewalk, Scaffold, FakeLag, W-Tap, KnockbackDelay, ESP, HUD, FPSBoost, PingOptimizer, PerfHUD
 *  - TeaVM-safe EaglerForge / ModAPI bridge: zero proxy reflection storms, WeakMap + ID entity caching,
 *    re-entrant-safe tick & smooth frame schedulers, hook state caching, and per-module error isolation
 */
(function NyxClientBootstrap() {
  "use strict";

  const CLIENT_NAME = "Nyx Client";
  const CLIENT_VERSION = "1.8.8";
  const STORAGE_KEY = "nyx_client_eagler_1_8_8_cfg_v1";
  const INSTANCE_KEY = "__NYX_CLIENT_1_8_8_SINGLETON__";

  // Clean up any prior injected instance to prevent duplicate listeners, hooks, or timers
  if (window[INSTANCE_KEY] && typeof window[INSTANCE_KEY].destroy === "function") {
    try {
      window[INSTANCE_KEY].destroy();
    } catch (_) {}
  }

  // ============================================================================
  // 1. THEMES, KEYBIND HELPERS & DEFAULT CONFIGURATION
  // ============================================================================
  const VALID_ESP_STYLES = ["2D Box", "Corners", "3D Box"];

  const THEMES = {
    "Nyx Orchid": {
      accent: "#C654DF",
      accentSoft: "rgba(198, 84, 223, 0.22)",
      accentGlow: "rgba(198, 84, 223, 0.45)",
      dotOn: "#DC5CEB"
    },
    "Lunar Cyan": {
      accent: "#38BDF8",
      accentSoft: "rgba(56, 189, 248, 0.22)",
      accentGlow: "rgba(56, 189, 248, 0.42)",
      dotOn: "#38BDF8"
    },
    "Eclipse Violet": {
      accent: "#8B5CF6",
      accentSoft: "rgba(139, 92, 246, 0.24)",
      accentGlow: "rgba(139, 92, 246, 0.45)",
      dotOn: "#A78BFA"
    },
    "Crimson Moon": {
      accent: "#F43F5E",
      accentSoft: "rgba(244, 63, 94, 0.22)",
      accentGlow: "rgba(244, 63, 94, 0.42)",
      dotOn: "#FB7185"
    },
    "Silver Frost": {
      accent: "#E2E8F0",
      accentSoft: "rgba(226, 232, 240, 0.20)",
      accentGlow: "rgba(226, 232, 240, 0.35)",
      dotOn: "#F8FAFC"
    }
  };

  const VALID_CATEGORIES = ["Combat", "Movement", "Visuals", "Settings"];
  const VALID_TARGET_FILTERS = ["Mobs", "Players", "All"];
  const VALID_BACKTRACK_SWITCHING = ["Crosshair Lock", "Closest Target", "Single Target"];
  const VALID_WTAP_CONDITIONS = [
    "Sprinting Only",
    "Every Valid Hit",
    "Combo Hits Only",
    "Ground Hits Only"
  ];

  const KEY_LABEL_MAP = {
    Backquote: "`",
    Minus: "-",
    Equal: "=",
    BracketLeft: "[",
    BracketRight: "]",
    Backslash: "\\",
    Semicolon: ";",
    Quote: "'",
    Comma: ",",
    Period: ".",
    Slash: "/",
    Space: "Space",
    Tab: "Tab",
    CapsLock: "Caps",
    Enter: "Enter",
    NumpadEnter: "NumEnter",
    ShiftLeft: "LShift",
    ShiftRight: "RShift",
    ControlLeft: "LCtrl",
    ControlRight: "RCtrl",
    AltLeft: "LAlt",
    AltRight: "RAlt",
    MetaLeft: "LMeta",
    MetaRight: "RMeta",
    ArrowUp: "Up",
    ArrowDown: "Down",
    ArrowLeft: "Left",
    ArrowRight: "Right",
    Insert: "Ins",
    Delete: "Del",
    Home: "Home",
    End: "End",
    PageUp: "PgUp",
    PageDown: "PgDn",
    NumpadAdd: "Num+",
    NumpadSubtract: "Num-",
    NumpadMultiply: "Num*",
    NumpadDivide: "Num/",
    NumpadDecimal: "Num."
  };

  function normalizeKeyEvent(e) {
    if (!e) return "";
    if (e.code && typeof e.code === "string" && e.code !== "Unidentified") {
      return e.code;
    }
    if (e.key && typeof e.key === "string") {
      if (e.key === "Backspace") return "Backspace";
      if (e.key === "Escape") return "Escape";
      if (e.key === " ") return "Space";
      if (e.key === "Shift") return e.location === 2 ? "ShiftRight" : "ShiftLeft";
      if (e.key === "Control") return e.location === 2 ? "ControlRight" : "ControlLeft";
      if (e.key === "Alt") return e.location === 2 ? "AltRight" : "AltLeft";
      if (e.key.length === 1) {
        const upper = e.key.toUpperCase();
        if (upper >= "A" && upper <= "Z") return "Key" + upper;
        if (upper >= "0" && upper <= "9") return "Digit" + upper;
      }
      return e.key;
    }
    return "";
  }

  function isRightShiftEvent(e, code) {
    return (
      code === "ShiftRight" ||
      (e && ((e.key === "Shift" && e.location === 2) || (e.keyCode === 16 && e.location === 2)))
    );
  }

  function formatKeybindLabel(code) {
    if (!code || typeof code !== "string") return "None";
    if (KEY_LABEL_MAP[code]) return KEY_LABEL_MAP[code];
    if (code.startsWith("Key") && code.length === 4) return code.slice(3).toUpperCase();
    if (code.startsWith("Digit") && code.length === 6) return code.slice(5);
    if (code.startsWith("Numpad") && code.length === 7) return "Num" + code.slice(6);
    return code;
  }

  function isTypingInTextField(e) {
    const targets = [e && e.target, document.activeElement];
    for (let i = 0; i < targets.length; i++) {
      const el = targets[i];
      if (!el || !el.tagName) continue;
      const tag = el.tagName.toUpperCase();
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable) {
        return true;
      }
    }
    return false;
  }

  function clampNumber(val, min, max, fallback) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }

  const DEFAULT_CONFIG = {
    gui: {
      x: null,
      y: null,
      activeCategory: "Combat",
      theme: "Nyx Orchid",
      scale: 1.0,
      opacity: 0.96,
      cornerRadius: 18,
      animations: true,
      showDescriptions: true,
      glowEffects: true
    },
    hud: {
      watermark: true,
      arrayList: true,
      reachIndicator: true,
      backtrackIndicator: true,
      safewalkIndicator: true,
      scaffoldIndicator: true,
      perfIndicator: true
    },
    expandedCards: {
      SilentAura: false,
      Triggerbot: true,
      Backtrack: false,
      Autoclicker: false,
      AimAssist: false,
      Reach: false,
      AutoSoup: false,
      HoverSoup: false,
      AutoSprint: false,
      Safewalk: false,
      Scaffold: false,
      FakeLag: false,
      WTap: false,
      KnockbackDelay: false,
      Jumpreset: false,
      Blockhit: false,
      HUD: false,
      FPSBoost: false,
      ChunkOptimizer: false,
      EntityCuller: false,
      ParticleLimiter: false,
      AdaptiveFPS: false,
      PingOptimizer: false,
      PerfHUD: false,
      ThemeSettings: true,
      InterfaceSettings: true,
      HudSettings: false
    },
    modules: {
      SilentAura: {
        enabled: false,
        keybind: null,
        silentAim: true,
        silentAimMode: "GrimAC",
        targetEntities: "Players",
        fov: 110,
        range: 3.0,
        minCps: 8.0,
        maxCps: 12.0,
        randomizeTiming: true,
        rotationSpeed: 55,
        targetPriority: "Closest Distance",
        autoBlock: false,
        autoBlockMode: "GrimAC",
        swordOnly: true,
        requireVisibility: true,
        respectCooldown: true
      },
      Triggerbot: {
        enabled: false,
        keybind: null,
        targetEntities: "All",
        minCps: 8.0,
        maxCps: 12.0,
        attackDelay: 35,
        randomizeTiming: true,
        range: 3.0,
        weaponFilter: "Any",
        swordOnly: false,
        criticalsOnly: false,
        requireVisibility: true,
        targetSwitching: "Crosshair Lock",
        respectCooldown: true
      },
      Backtrack: {
        enabled: false,
        keybind: null,
        anticheatMode: "GrimAC",
        trackingRange: 3.5,
        historyDuration: 90,
        maxHoldDuration: 120,
        updateInterval: 35,
        targetType: "All",
        targetSwitching: "Crosshair Lock",
        visualIndicator: false,
        positionHistoryDisplay: false,
        maxStoredHistory: 8
      },
      Autoclicker: {
        enabled: false,
        keybind: null,
        minCps: 8.0,
        maxCps: 12.0,
        clickDelay: 0,
        randomizeTiming: true,
        activationCondition: "Always While Held",
        ignoreWhenMining: true
      },
      AimAssist: {
        enabled: false,
        keybind: null,
        targetEntities: "Players",
        silentAim: true,
        silentAimMode: "GrimAC",
        clickAim: true,
        weaponsOnly: true,
        horizontalAssist: true,
        verticalAssist: true,
        horizontalSpeed: 6.5,
        verticalSpeed: 2.8,
        smoothness: 5.5,
        acceleration: 1.15,
        range: 4.0,
        fov: 140,
        maxRotationPerTick: 5.5,
        targetSelection: "Nearest Distance",
        distanceAssist: true,
        stickyTracking: true,
        requireVisibility: true
      },
      Reach: {
        enabled: false,
        keybind: null,
        anticheatMode: "GrimAC",
        minDistance: 3.05,
        maxDistance: 3.15,
        distance: 3.15,
        chance: 80,
        chanceMode: "Advanced",
        verticalCheck: true,
        onlyWhileSprinting: true,
        disableInWater: true,
        movingOnly: true,
        misplace: false,
        serverLimit: 3.50,
        clampToServerLimit: false,
        singleSwingSync: true,
        showDistanceDisplay: true,
        entityFilter: "Players & Mobs",
        playersOnly: false,
        requireVisibility: true,
        distanceIndicators: true
      },
      AutoSoup: {
        enabled: false,
        keybind: null,
        anticheatMode: "GrimAC",
        healthThreshold: 13.0,
        switchDelay: 50,
        consumeDelay: 50,
        returnDelay: 55,
        autoSwitch: true,
        autoReturn: true,
        minSoupCount: 1
      },
      HoverSoup: {
        enabled: false,
        keybind: null,
        anticheatMode: "GrimAC",
        hoverDelay: 65,
        clickCooldown: 75,
        randomizeTiming: true,
        screenFilter: "Inventory Only",
        requireMove: false,
        ncpSafeMode: true
      },
      AutoSprint: {
        enabled: false,
        keybind: null,
        mode: "Auto Toggle",
        directional: "Forward Only",
        sneakBehavior: "Pause While Sneaking",
        itemUseBehavior: "Pause While Using",
        autoRestore: true
      },
      Jumpreset: {
        enabled: false,
        keybind: null,
        anticheatMode: "GrimAC",
        chance: 90,
        accuracy: 92,
        delayMs: 0,
        onlyOnGround: true,
        onlyWhenTargeting: false,
        waterCheck: true,
        jumpBoostCheck: true,
        requireForward: false
      },
      Blockhit: {
        enabled: false,
        keybind: null,
        anticheatMode: "GrimAC",
        mode: "Active",
        chance: 95,
        delayMs: 0,
        blockMs: 75,
        cooldownMs: 40,
        range: 3.5,
        maxHurtTime: 6,
        directionCheck: true,
        unblockBeforeAttack: true,
        requireAttackDown: false,
        recentlyDamaged: false,
        swordOnly: true
      },
      Safewalk: {
        enabled: false,
        keybind: null,
        crouchDistance: 0.25,
        requireForward: false,
        sneakIndicator: true
      },
      Scaffold: {
        enabled: false,
        keybind: null,
        mode: "Legit",
        anticheatMode: "GrimAC",
        rotationMode: "Silent",
        rotationSpeed: 135,
        placeDelayMin: 15,
        placeDelayMax: 45,
        blockPicker: "Current First",
        autoSwitch: true,
        restoreSlot: false,
        towerMode: "None",
        keepY: false,
        sprintMode: "Legit",
        swingMode: "Client",
        blockCounter: true
      },
      FakeLag: {
        enabled: false,
        keybind: null,
        delayMs: 65,
        maxHoldMs: 100,
        combatOnly: true,
        flushOnAttack: true,
        flushOnDamage: true,
        ncpGrimSafe: true
      },
      WTap: {
        enabled: false,
        keybind: null,
        tapDelay: 0,
        releaseDuration: 100,
        reactivationDuration: 100,
        minTiming: 0,
        maxTiming: 0,
        requireForward: true,
        activationCondition: "Every Valid Hit"
      },
      KnockbackDelay: {
        enabled: false,
        keybind: null,
        anticheatMode: "GrimAC",
        velocityMode: "Delayed Velocity + Tx",
        delayMs: 85,
        maxHoldDuration: 115,
        jitterMs: 0,
        minVelocity: 0.04,
        horizontalFactor: 100,
        verticalFactor: 100,
        triggerChance: 90,
        ncpSafeMode: true,
        onlyInCombat: true,
        delayKeepAlive: false
      },
      ESP: {
        enabled: false,
        keybind: null,
        targetEntities: "All",
        boxStyle: "2D Box",
        maxRange: 48,
        glowIntensity: 12,
        fillBox: false,
        showHealth: true,
        showNames: false,
        throughWalls: true
      },
      HUD: {
        enabled: true,
        keybind: null
      },
      FPSBoost: {
        enabled: false,
        keybind: null,
        resolutionScale: 0.80,
        fastGraphics: true,
        disableSmoothLighting: true,
        disableMipmaps: true,
        disableClouds: true,
        disableEntityShadows: true,
        limitParticles: true,
        entityCulling: true,
        cullDistance: 32,
        optimizeRenderDistance: true,
        targetRenderDistance: 5,
        unlockFpsCap: true,
        fpsLimit: 60
      },
      PingOptimizer: {
        enabled: false,
        keybind: null,
        socketBufferGuard: true,
        maxBufferedBytes: 65536,
        packetBurstThrottle: true,
        maxParticlesPerSec: 120,
        entityGcInterval: 4.0,
        cacheCleanup: true,
        keepAlivePriority: true,
        reduceNetJitter: true
      },
      ChunkOptimizer: {
        enabled: false,
        keybind: null,
        dynamicViewDistance: true,
        combatRenderDistance: 4,
        disableWeatherRender: true,
        disableSkyFog: true,
        fastChunkUpdates: true
      },
      EntityCuller: {
        enabled: false,
        keybind: null,
        cullLivingEntities: true,
        livingCullRange: 28,
        cullPassiveMobs: false,
        hideDeadEntities: true,
        tileEntityRange: 24
      },
      ParticleLimiter: {
        enabled: false,
        keybind: null,
        particleLevel: "Minimal",
        suppressCombatParticles: true,
        maxParticlesPerSec: 60,
        disableTerrainAnimations: true
      },
      AdaptiveFPS: {
        enabled: false,
        keybind: null,
        targetFps: 60,
        minResolutionScale: 0.70,
        maxResolutionScale: 1.00,
        autoGcSweep: true,
        lowDprLock: true
      },
      PerfHUD: {
        enabled: false,
        keybind: null,
        showFps: true,
        showPing: true,
        showFrameTime: false,
        compactMode: false
      }
    }
  };

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function mergeDeep(target, source) {
    if (!source || typeof source !== "object") return target;
    for (const key of Object.keys(source)) {
      if (
        source[key] !== null &&
        typeof source[key] === "object" &&
        !Array.isArray(source[key]) &&
        target[key] !== null &&
        typeof target[key] === "object" &&
        !Array.isArray(target[key])
      ) {
        mergeDeep(target[key], source[key]);
      } else if (source[key] !== undefined) {
        target[key] = source[key];
      }
    }
    return target;
  }

  // ---- Nyx hook safety layer: an exception thrown from our code inside a game method would kill the game thread ----
  let __nyxOrigCalls = 0;
  let __nyxOrigThrew = false;
  let __nyxLastRet;
  let __nyxHookFaults = 0;
  function nyxTrack(fn) {
    if (typeof fn !== "function") return fn;
    try {
      return new Proxy(fn, {
        apply(t, th, a) {
          __nyxOrigCalls++;
          __nyxOrigThrew = false;
          try {
            const r = Reflect.apply(t, th, a);
            __nyxLastRet = r;
            return r;
          } catch (e) {
            __nyxOrigThrew = true;
            throw e;
          }
        }
      });
    } catch (_) {
      return fn;
    }
  }
  function nyxSafeHook(orig, fn) {
    if (typeof fn !== "function") return fn;
    const guarded = function (...a) {
      const c0 = __nyxOrigCalls;
      try {
        return fn.apply(this, a);
      } catch (e) {
        if (__nyxOrigCalls !== c0) {
          if (__nyxOrigThrew) throw e; // genuine game exception: leave untouched
          return __nyxLastRet; // game method already ran; only our post-processing failed
        }
        __nyxHookFaults++;
        if (typeof orig === "function") return orig.apply(this, a);
        return undefined;
      }
    };
    try {
      const names = Object.getOwnPropertyNames(fn);
      for (let i = 0; i < names.length; i++) {
        if (names[i].indexOf("__nyx") === 0) guarded[names[i]] = fn[names[i]];
      }
    } catch (_) {}
    return guarded;
  }

  function sanitizeModuleSettings(base) {
    // SilentAura validation
    const sa = base.modules.SilentAura;
    if (sa) {
      sa.silentAim = sa.silentAim !== false;
      const validSaModes = ["Vulcan / NCP", "GrimAC", "Standard"];
      if (!validSaModes.includes(sa.silentAimMode)) {
        sa.silentAimMode = "Vulcan / NCP";
      }
      if (!VALID_TARGET_FILTERS.includes(sa.targetEntities)) {
        sa.targetEntities = "All";
      }
      sa.fov = clampNumber(sa.fov, 15, 360, 360);
      sa.range = clampNumber(sa.range, 1.5, 6.0, 3.0);
      sa.minCps = clampNumber(sa.minCps, 1, 20, 9.0);
      sa.maxCps = clampNumber(sa.maxCps, sa.minCps, 20, Math.max(sa.minCps, 13.0));
      sa.randomizeTiming = sa.randomizeTiming !== false;
      sa.rotationSpeed = clampNumber(sa.rotationSpeed, 10, 180, 65);
      sa.autoBlock = Boolean(sa.autoBlock);
      const validAbModes = ["NCP / Vulcan", "GrimAC", "Vanilla"];
      if (!validAbModes.includes(sa.autoBlockMode)) {
        sa.autoBlockMode = "NCP / Vulcan";
      }
      sa.swordOnly = Boolean(sa.swordOnly);
      sa.requireVisibility = sa.requireVisibility !== false;
      sa.respectCooldown = sa.respectCooldown !== false;
    }

    // Triggerbot validation
    const tb = base.modules.Triggerbot;
    if (!VALID_TARGET_FILTERS.includes(tb.targetEntities)) {
      tb.targetEntities = "All";
    }
    tb.minCps = clampNumber(tb.minCps, 1, 20, 8.0);
    tb.maxCps = clampNumber(tb.maxCps, tb.minCps, 20, Math.max(tb.minCps, 12.0));
    tb.attackDelay = clampNumber(tb.attackDelay, 0, 500, 35);
    tb.range = clampNumber(tb.range, 1.0, 6.0, 3.0);

    // Backtrack validation
    const bt = base.modules.Backtrack;
    bt.trackingRange = clampNumber(bt.trackingRange, 1.5, 8.0, 3.35);
    bt.historyDuration = Math.round(clampNumber(bt.historyDuration, 40, 1000, 100));
    bt.updateInterval = Math.round(clampNumber(bt.updateInterval, 20, 250, 35));
    if (!VALID_TARGET_FILTERS.includes(bt.targetType)) {
      bt.targetType = "All";
    }
    if (!VALID_BACKTRACK_SWITCHING.includes(bt.targetSwitching)) {
      bt.targetSwitching = "Crosshair Lock";
    }
    bt.visualIndicator = Boolean(bt.visualIndicator);
    bt.positionHistoryDisplay = Boolean(bt.positionHistoryDisplay);
    bt.maxStoredHistory = Math.round(clampNumber(bt.maxStoredHistory, 3, 40, 8));

    // Autoclicker validation
    const ac = base.modules.Autoclicker;
    ac.minCps = clampNumber(ac.minCps, 1, 20, 9.0);
    ac.maxCps = clampNumber(ac.maxCps, ac.minCps, 20, Math.max(ac.minCps, 13.0));
    ac.clickDelay = clampNumber(ac.clickDelay, 0, 250, 0);
    const validAcConds = ["Always While Held", "Target in Crosshair", "Weapons Only", "Sword Only"];
    if (!validAcConds.includes(ac.activationCondition)) {
      ac.activationCondition = "Always While Held";
    }

    // AimAssist validation
    const aa = base.modules.AimAssist;
    if (!VALID_TARGET_FILTERS.includes(aa.targetEntities)) {
      aa.targetEntities = "All";
    }
    aa.silentAim = Boolean(aa.silentAim);
    const validAaSilentModes = ["Vulcan / NCP", "GrimAC", "Standard"];
    if (!validAaSilentModes.includes(aa.silentAimMode)) {
      aa.silentAimMode = "Vulcan / NCP";
    }

    // Reach validation (Vape V4 Min/Max Range, Chance, Condition Checks, Misplace & Anticheat ceilings)
    const reach = base.modules.Reach;
    const validReachAcModes = ["Custom", "Vulcan / Grim / NCP", "GrimAC", "Vulcan", "NCP"];
    if (!validReachAcModes.includes(reach.anticheatMode)) {
      reach.anticheatMode = "Custom";
    }
    const maxReachCap =
      reach.anticheatMode === "GrimAC"
        ? 3.15
        : reach.anticheatMode === "Vulcan / Grim / NCP"
        ? 3.18
        : reach.anticheatMode === "NCP"
        ? 3.20
        : reach.anticheatMode === "Vulcan"
        ? 3.25
        : 4.50;
    const legacyDist = clampNumber(reach.distance, 3.0, maxReachCap, Math.min(3.50, maxReachCap));
    reach.minDistance = clampNumber(
      reach.minDistance !== undefined ? reach.minDistance : Math.min(3.15, legacyDist),
      3.0,
      maxReachCap,
      Math.min(3.15, maxReachCap)
    );
    reach.maxDistance = clampNumber(
      reach.maxDistance !== undefined ? reach.maxDistance : legacyDist,
      3.0,
      maxReachCap,
      Math.min(3.50, maxReachCap)
    );
    if (reach.minDistance > reach.maxDistance) {
      const tmpReach = reach.minDistance;
      reach.minDistance = reach.maxDistance;
      reach.maxDistance = tmpReach;
    }
    reach.distance = reach.maxDistance;
    reach.chance = clampNumber(reach.chance, 0, 100, 100);
    if (reach.chanceMode !== "Normal" && reach.chanceMode !== "Advanced") {
      reach.chanceMode = "Normal";
    }
    reach.verticalCheck = reach.verticalCheck !== false;
    reach.onlyWhileSprinting = Boolean(reach.onlyWhileSprinting);
    reach.disableInWater = reach.disableInWater !== false;
    reach.misplace = Boolean(reach.misplace);
    reach.serverLimit = clampNumber(reach.serverLimit, 3.0, maxReachCap, Math.min(3.50, maxReachCap));
    reach.clampToServerLimit = reach.anticheatMode !== "Custom" ? reach.clampToServerLimit !== false : Boolean(reach.clampToServerLimit);
    reach.singleSwingSync = reach.singleSwingSync !== false;
    reach.showDistanceDisplay = Boolean(reach.showDistanceDisplay);
    reach.playersOnly = Boolean(reach.playersOnly);
    reach.requireVisibility = Boolean(reach.requireVisibility);
    reach.distanceIndicators = Boolean(reach.distanceIndicators);
    reach.movingOnly = Boolean(reach.movingOnly);
    if (base.modules.AimAssist) {
      base.modules.AimAssist.clickAim = Boolean(base.modules.AimAssist.clickAim);
      base.modules.AimAssist.weaponsOnly = Boolean(base.modules.AimAssist.weaponsOnly);
    }
    const validReachFilters = ["Players & Mobs", "Hostile Mobs", "All Living"];
    if (!validReachFilters.includes(reach.entityFilter)) {
      reach.entityFilter = "Players & Mobs";
    }

    // Auto-Soup validation (Vulcan / GrimAC / NCP safe tick spacing)
    const validSoupAcModes = ["GrimAC", "Vulcan", "NCP", "Custom"];
    const soup = base.modules.AutoSoup;
    if (!validSoupAcModes.includes(soup.anticheatMode)) {
      soup.anticheatMode = "GrimAC";
    }
    soup.healthThreshold = clampNumber(soup.healthThreshold, 1.0, 19.5, 13.0);
    soup.switchDelay = clampNumber(soup.switchDelay, 0, 250, 50);
    soup.consumeDelay = clampNumber(soup.consumeDelay, 0, 250, 50);
    soup.returnDelay = clampNumber(soup.returnDelay, 0, 250, 55);
    soup.autoSwitch = Boolean(soup.autoSwitch);
    soup.autoReturn = Boolean(soup.autoReturn);
    soup.minSoupCount = Math.round(clampNumber(soup.minSoupCount, 1, 9, 1));

    // Hover-Soup validation (Vulcan / GrimAC / NCP inventory quick-move spacing)
    const hoverSoup = base.modules.HoverSoup;
    if (!validSoupAcModes.includes(hoverSoup.anticheatMode)) {
      hoverSoup.anticheatMode = hoverSoup.ncpSafeMode === false ? "Custom" : "GrimAC";
    }
    hoverSoup.ncpSafeMode = hoverSoup.anticheatMode !== "Custom";
    const minHoverDelay = hoverSoup.anticheatMode === "Vulcan" ? 55 : (hoverSoup.anticheatMode === "NCP" ? 50 : (hoverSoup.anticheatMode === "GrimAC" ? 45 : 0));
    const minClickCd = hoverSoup.anticheatMode === "Vulcan" ? 65 : (hoverSoup.anticheatMode === "NCP" ? 60 : (hoverSoup.anticheatMode === "GrimAC" ? 55 : 20));
    hoverSoup.hoverDelay = Math.round(clampNumber(hoverSoup.hoverDelay, minHoverDelay, 300, 65));
    hoverSoup.clickCooldown = Math.round(clampNumber(hoverSoup.clickCooldown, minClickCd, 350, 75));
    hoverSoup.randomizeTiming = hoverSoup.randomizeTiming !== false;
    const validHoverFilters = ["Inventory Only", "All Containers"];
    if (!validHoverFilters.includes(hoverSoup.screenFilter)) {
      hoverSoup.screenFilter = "Inventory Only";
    }
    hoverSoup.requireMove = Boolean(hoverSoup.requireMove);

    const validCombatAcModes = ["GrimAC", "Vulcan", "NCP"];
    const jr = base.modules.Jumpreset;
    if (jr) {
      if (!validCombatAcModes.includes(jr.anticheatMode)) {
        jr.anticheatMode = "GrimAC";
      }
      jr.chance = Math.round(clampNumber(jr.chance, 0, 100, 90));
      jr.accuracy = Math.round(clampNumber(jr.accuracy, 0, 100, 92));
      jr.delayMs = Math.round(clampNumber(jr.delayMs, 0, 200, 0));
      jr.onlyOnGround = jr.onlyOnGround !== false;
      jr.onlyWhenTargeting = jr.onlyWhenTargeting !== false;
      jr.waterCheck = jr.waterCheck !== false;
      jr.jumpBoostCheck = jr.jumpBoostCheck !== false;
      jr.requireForward = jr.requireForward !== false;
    }
    const bh = base.modules.Blockhit;
    if (bh) {
      if (!validCombatAcModes.includes(bh.anticheatMode)) {
        bh.anticheatMode = "GrimAC";
      }
      const validBhModes = ["Legit", "Predict", "Partial", "Lag", "Manual", "Active"];
      if (!validBhModes.includes(bh.mode)) {
        bh.mode = "Active";
      }
      bh.chance = Math.round(clampNumber(bh.chance, 0, 100, 95));
      bh.delayMs = Math.round(clampNumber(bh.delayMs, 0, 150, 0));
      bh.blockMs = Math.round(clampNumber(bh.blockMs, 10, 200, 75));
      bh.cooldownMs = Math.round(clampNumber(bh.cooldownMs, 0, 500, 40));
      bh.range = clampNumber(bh.range, 1.0, 6.0, 3.5);
      bh.maxHurtTime = Math.round(clampNumber(bh.maxHurtTime, 0, 10, 5));
      bh.directionCheck = bh.directionCheck !== false;
      bh.unblockBeforeAttack = bh.unblockBeforeAttack !== false;
      bh.requireAttackDown = Boolean(bh.requireAttackDown);
      bh.recentlyDamaged = Boolean(bh.recentlyDamaged);
      bh.swordOnly = bh.swordOnly !== false;
    }
    // Safewalk validation
    const sw = base.modules.Safewalk;
    sw.crouchDistance = clampNumber(sw.crouchDistance, 0.05, 0.50, 0.25);
    sw.requireForward = Boolean(sw.requireForward);
    sw.sneakIndicator = sw.sneakIndicator !== false;

    // Scaffold validation
    const sc = base.modules.Scaffold;
    if (!["Normal", "Legit"].includes(sc.mode)) sc.mode = "Legit";
    if (!["GrimAC", "Vulcan", "NCP", "Vulcan / Grim / NCP", "Custom"].includes(sc.anticheatMode)) {
      sc.anticheatMode = "GrimAC";
    }
    if (!["Silent", "Lock View"].includes(sc.rotationMode)) sc.rotationMode = "Silent";
    // One-time migration: a saved "Lock View" (turns the real camera onto each block) from older versions made Scaffold
    // look like silent aim was broken. Reset it once to Silent; choosing Lock View again afterwards is kept.
    if (!sc.rotMigV72) {
      sc.rotationMode = "Silent";
      sc.rotMigV72 = true;
    }
    sc.rotationSpeed = Math.round(clampNumber(sc.rotationSpeed, 20, 180, 135));
    sc.placeDelayMin = Math.round(clampNumber(sc.placeDelayMin, 0, 250, 15));
    sc.placeDelayMax = Math.round(clampNumber(sc.placeDelayMax, sc.placeDelayMin, 250, Math.max(sc.placeDelayMin, 45)));
    if (!["Current First", "Largest Stack", "First Slot"].includes(sc.blockPicker)) {
      sc.blockPicker = "Current First";
    }
    sc.autoSwitch = sc.autoSwitch !== false;
    sc.restoreSlot = Boolean(sc.restoreSlot);
    if (!["None", "Vanilla", "NCP / Vulcan"].includes(sc.towerMode)) sc.towerMode = "None";
    sc.keepY = Boolean(sc.keepY);
    if (!["Allowed", "Legit", "Off"].includes(sc.sprintMode)) sc.sprintMode = "Legit";
    if (!["Client", "Packet"].includes(sc.swingMode)) sc.swingMode = "Client";
    sc.blockCounter = sc.blockCounter !== false;

    // FakeLag validation (GrimAC & NoCheatPlus FIFO bounds)
    const fl = base.modules.FakeLag;
    fl.ncpGrimSafe = fl.ncpGrimSafe !== false;
    const maxFlDelay = fl.ncpGrimSafe ? 95 : 600;
    const maxFlHold = fl.ncpGrimSafe ? 140 : 700;
    fl.delayMs = Math.round(clampNumber(fl.delayMs, 20, maxFlDelay, 80));
    fl.maxHoldMs = Math.round(clampNumber(fl.maxHoldMs, fl.delayMs, maxFlHold, Math.max(fl.delayMs, 120)));
    fl.combatOnly = fl.combatOnly !== false;
    fl.flushOnAttack = fl.flushOnAttack !== false;
    fl.flushOnDamage = fl.flushOnDamage !== false;

    // ESP validation
    const esp = base.modules.ESP;
    if (!VALID_TARGET_FILTERS.includes(esp.targetEntities)) {
      esp.targetEntities = "All";
    }
    if (!VALID_ESP_STYLES.includes(esp.boxStyle)) {
      esp.boxStyle = "2D Box";
    }
    esp.maxRange = Math.round(clampNumber(esp.maxRange, 16, 96, 48));
    esp.glowIntensity = Math.round(clampNumber(esp.glowIntensity, 0, 24, 12));
    esp.fillBox = Boolean(esp.fillBox);
    esp.showHealth = esp.showHealth !== false;
    esp.showNames = Boolean(esp.showNames);
    esp.throughWalls = esp.throughWalls !== false;

    // W-Tap validation (including migration from legacy config keys if present)
    const wt = base.modules.WTap;
    wt.tapDelay = clampNumber(wt.tapDelay, 0, 250, 25);
    wt.releaseDuration = clampNumber(wt.releaseDuration, 25, 350, 100);
    wt.reactivationDuration = clampNumber(wt.reactivationDuration, 25, 400, 100);
    wt.minTiming = clampNumber(wt.minTiming, 0, 80, 5);
    wt.maxTiming = clampNumber(wt.maxTiming, wt.minTiming, 120, Math.max(wt.minTiming, 20));
    if (typeof wt.requireForward !== "boolean") {
      wt.requireForward = wt.movementRequirement !== "Always";
    }
    if (!VALID_WTAP_CONDITIONS.includes(wt.activationCondition)) {
      if (wt.resetCondition === "Combo Only") wt.activationCondition = "Combo Hits Only";
      else if (wt.resetCondition === "Ground Hits Only") wt.activationCondition = "Ground Hits Only";
      else if (wt.movementRequirement === "Sprinting Forward") wt.activationCondition = "Sprinting Only";
      else wt.activationCondition = "Sprinting Only";
    }

    // Knockback-Delay validation (Vulcan, GrimAC & NCP transaction/velocity packet bounds)
    const kd = base.modules.KnockbackDelay;
    const validKdAcModes = ["Vulcan / Grim / NCP", "GrimAC", "Vulcan", "NCP", "Custom"];
    if (!validKdAcModes.includes(kd.anticheatMode)) {
      kd.anticheatMode = kd.ncpSafeMode === false ? "Custom" : "Vulcan / Grim / NCP";
    }
    const validKdModes = ["Delayed Velocity + Tx", "Transaction Only", "Cancel Velocity + Tx"];
    if (!validKdModes.includes(kd.velocityMode)) {
      kd.velocityMode = "Delayed Velocity + Tx";
    }
    kd.ncpSafeMode = kd.anticheatMode !== "Custom";
    const isCustomKd = kd.anticheatMode === "Custom";
    const maxAllowedDelay =
      kd.anticheatMode === "GrimAC"
        ? 130
        : kd.anticheatMode === "Vulcan"
        ? 110
        : kd.anticheatMode === "NCP"
        ? 100
        : kd.anticheatMode === "Vulcan / Grim / NCP"
        ? 105
        : 800;
    const maxAllowedHold =
      kd.anticheatMode === "GrimAC"
        ? 180
        : kd.anticheatMode === "Vulcan"
        ? 160
        : kd.anticheatMode === "NCP"
        ? 150
        : kd.anticheatMode === "Vulcan / Grim / NCP"
        ? 155
        : 1000;
    if (!isCustomKd && kd.velocityMode === "Cancel Velocity + Tx") {
      kd.velocityMode = "Delayed Velocity + Tx";
    }
    kd.delayMs = Math.round(clampNumber(kd.delayMs, 20, maxAllowedDelay, 65));
    kd.maxHoldDuration = Math.round(clampNumber(kd.maxHoldDuration, kd.delayMs, maxAllowedHold, Math.max(kd.delayMs, 120)));
    kd.jitterMs = Math.round(clampNumber(kd.jitterMs, 0, 100, 8));
    kd.minVelocity = clampNumber(kd.minVelocity, 0.0, 0.50, 0.04);
    kd.horizontalFactor = isCustomKd ? Math.round(clampNumber(kd.horizontalFactor, 0, 100, 100)) : 100;
    kd.verticalFactor = isCustomKd ? Math.round(clampNumber(kd.verticalFactor, 0, 100, 100)) : 100;
    kd.triggerChance = Math.round(clampNumber(kd.triggerChance, 10, 100, 100));
    kd.onlyInCombat = Boolean(kd.onlyInCombat);
    kd.delayKeepAlive = (kd.anticheatMode === "GrimAC" || kd.anticheatMode === "Custom") ? Boolean(kd.delayKeepAlive) : false;

    // FPSBoost validation
    const fb = base.modules.FPSBoost;
    fb.resolutionScale = clampNumber(fb.resolutionScale, 0.50, 1.00, 0.85);
    fb.fastGraphics = fb.fastGraphics !== false;
    fb.disableSmoothLighting = fb.disableSmoothLighting !== false;
    fb.disableMipmaps = fb.disableMipmaps !== false;
    fb.disableClouds = fb.disableClouds !== false;
    fb.disableEntityShadows = fb.disableEntityShadows !== false;
    fb.limitParticles = fb.limitParticles !== false;
    fb.entityCulling = fb.entityCulling !== false;
    fb.cullDistance = Math.round(clampNumber(fb.cullDistance, 16, 96, 36));
    fb.optimizeRenderDistance = fb.optimizeRenderDistance !== false;
    fb.targetRenderDistance = Math.round(clampNumber(fb.targetRenderDistance, 2, 16, 6));
    fb.unlockFpsCap = fb.unlockFpsCap !== false;
    fb.fpsLimit = Math.round(clampNumber(fb.fpsLimit, 60, 260, 240));

    // PingOptimizer validation
    const po = base.modules.PingOptimizer;
    po.socketBufferGuard = po.socketBufferGuard !== false;
    po.maxBufferedBytes = Math.round(clampNumber(po.maxBufferedBytes, 16384, 262144, 65536));
    po.packetBurstThrottle = po.packetBurstThrottle !== false;
    po.maxParticlesPerSec = Math.round(clampNumber(po.maxParticlesPerSec, 20, 500, 120));
    po.entityGcInterval = clampNumber(po.entityGcInterval, 1.5, 15.0, 4.0);
    po.cacheCleanup = po.cacheCleanup !== false;
    po.keepAlivePriority = po.keepAlivePriority !== false;
    po.reduceNetJitter = po.reduceNetJitter !== false;

    // ChunkOptimizer validation
    const co = base.modules.ChunkOptimizer;
    if (co) {
      co.dynamicViewDistance = co.dynamicViewDistance !== false;
      co.combatRenderDistance = Math.round(clampNumber(co.combatRenderDistance, 2, 10, 4));
      co.disableWeatherRender = co.disableWeatherRender !== false;
      co.disableSkyFog = co.disableSkyFog !== false;
      co.fastChunkUpdates = co.fastChunkUpdates !== false;
    }

    // EntityCuller validation
    const ec = base.modules.EntityCuller;
    if (ec) {
      ec.cullLivingEntities = ec.cullLivingEntities !== false;
      ec.livingCullRange = Math.round(clampNumber(ec.livingCullRange, 12, 96, 28));
      ec.cullPassiveMobs = Boolean(ec.cullPassiveMobs);
      ec.hideDeadEntities = ec.hideDeadEntities !== false;
      ec.tileEntityRange = Math.round(clampNumber(ec.tileEntityRange, 8, 64, 24));
    }

    // ParticleLimiter validation
    const pl = base.modules.ParticleLimiter;
    if (pl) {
      const validPartLevels = ["Minimal", "Decreased", "Off"];
      if (!validPartLevels.includes(pl.particleLevel)) pl.particleLevel = "Minimal";
      pl.suppressCombatParticles = pl.suppressCombatParticles !== false;
      pl.maxParticlesPerSec = Math.round(clampNumber(pl.maxParticlesPerSec, 0, 300, 60));
      pl.disableTerrainAnimations = pl.disableTerrainAnimations !== false;
    }

    // AdaptiveFPS validation
    const af = base.modules.AdaptiveFPS;
    if (af) {
      af.targetFps = Math.round(clampNumber(af.targetFps, 45, 240, 60));
      af.minResolutionScale = clampNumber(af.minResolutionScale, 0.50, 0.95, 0.70);
      af.maxResolutionScale = clampNumber(af.maxResolutionScale, af.minResolutionScale, 1.00, 1.00);
      af.autoGcSweep = af.autoGcSweep !== false;
      af.lowDprLock = af.lowDprLock !== false;
    }

    // PerfHUD validation
    const ph = base.modules.PerfHUD;
    ph.showFps = ph.showFps !== false;
    ph.showPing = ph.showPing !== false;
    ph.showFrameTime = Boolean(ph.showFrameTime);
    ph.compactMode = Boolean(ph.compactMode);
  }

  function loadConfig(moduleDefs) {
    const base = deepClone(DEFAULT_CONFIG);
    try {
      const raw = window.localStorage ? window.localStorage.getItem(STORAGE_KEY) : null;
      if (raw) {
        const parsed = JSON.parse(raw);
        mergeDeep(base, parsed);
      }
    } catch (_) {}

    if (!VALID_CATEGORIES.includes(base.gui.activeCategory)) {
      base.gui.activeCategory = "Combat";
    }

    sanitizeModuleSettings(base);

    // Ensure every registered module has valid enabled and keybind properties without duplicates
    const seenKeys = new Set();
    if (Array.isArray(moduleDefs)) {
      for (let i = 0; i < moduleDefs.length; i++) {
        const id = moduleDefs[i].id;
        if (!base.modules[id] || typeof base.modules[id] !== "object") {
          base.modules[id] = { enabled: false, keybind: null };
        }
        if (typeof base.modules[id].enabled !== "boolean") {
          base.modules[id].enabled = false;
        }
        const kb = base.modules[id].keybind;
        if (typeof kb === "string" && kb.length > 0 && kb !== "ShiftRight" && !seenKeys.has(kb)) {
          seenKeys.add(kb);
        } else {
          base.modules[id].keybind = null;
        }
      }
    }

    base.hud.arrayList = Boolean(base.modules.HUD && base.modules.HUD.enabled);
    return base;
  }

  function saveConfig(cfg) {
    try {
      if (window.localStorage) {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
      }
    } catch (_) {}
  }

  // ============================================================================
  // 2. TEAVM-SAFE EAGLERCRAFT 1.8.8 RUNTIME & MODAPI BRIDGE
  // ============================================================================
  class EaglerBridge {
    constructor() {
      this._cachedModAPI = null;
      this._requiredComponents = new Set();

      // Hook caching so we never invoke reflection inside the tick loop
      this._hooksInstalled = {};
      this._origMethods = {};
      this._reachHookSupported = null;
      this._reachMethodKey = null;
      this._reachHookActive = false;
      this._lastHookedReach = 3.0;
      this._inCustomAttack = false;

      // Knockback-Delay & Backtrack packet/attack interception state
      this._kdPacketHandler = null;
      this._kdHooksInstalled = false;
      this._kdHookedInstances = new WeakSet();
      this._kdWrappedPrototypes = [];
      this._kdModApiListenerBound = false;
      this._kdBypassSend = false;
      this._kdBypassReceive = false;
      this._kdInVelocityReplay = false;
      this._btAttackHookInstalled = false;
      this._btClickMouseHandler = null;
      this._btEntityPacketCallback = null;
      this._btPacketHandler = null;
      this._btBypassReceive = false;
      this._btSeenPackets = new WeakSet();
      this._btPacketHooksInstalled = false;
      this._btInRewind = false;

      // Property key resolution caches (dual primary/alt slots avoid proxy vs raw thrashing)
      this._resolvedNumKeys = Object.create(null);
      this._resolvedBoolKeys = Object.create(null);

      // Per-cycle performance caches (avoids repeated TeaVM bridge & world queries)
      this._blockSolidCache = new Map();
      this._blockSolidCacheCycle = -1;
      this._canSeeCache = new Map();
      this._canSeeCacheCycle = -1;
      this._entityScanCache = null;
      this._entityScanCacheRadius = 0;
      this._entityScanCacheCycle = -1;

      // FPS Boost & Ping Optimizer runtime state
      this._fpsSavedSettings = null;
      this._fpsAppliedResolutionScale = 1.0;
      this._fpsEntityCullDist = 0;
      this._fpsCulledCount = 0;
      this._lastMeasuredFps = 60;
      this._pingOptimizerCfgGetter = null;
      this._pingHookInstalled = false;
      this._pingLastRttMs = null;
      this._pingKeepAliveSentMap = new Map();
      this._pingParticleWindowStart = 0;
      this._pingParticleCount = 0;
      this._pingDroppedPackets = 0;
      this._pingLastGcAt = 0;

      // Cached Minecraft 1.8.8 math/world constructors, seed instances & enums (zero reflection storms)
      this._blockPosCtor = null;
      this._seedBlockPos = null;
      this._blockPosAddFn = null;
      this._blockPosLastAttemptAt = 0;
      this._vec3Ctor = null;
      this._seedVec3 = null;
      this._vec3AddFn = null;
      this._vec3LastAttemptAt = 0;
      this._enumFacings = null;
      this._enumFacingLastAttemptAt = 0;
      this._keyBindingClass = null;
      this._safewalkForceSneak = false;

      // Entity classification caches (WeakMap + entityId sets to handle wrapper/raw proxy pairs)
      this._entityClassCache = new WeakMap();
      this._playerEntitySet = new WeakSet();
      this._playerEntityIds = new Set();
      this._syncCycle = 0;
      this._lastPlayerSyncCycle = -1;

      this._keyState = {
        w: false,
        a: false,
        s: false,
        d: false,
        shift: false,
        ctrl: false,
        space: false
      };
      this._lastMouseClientX = NaN;
      this._lastMouseClientY = NaN;
      this._lastMouseMoveAt = 0;
      this._silentRotActive = false;
      this._silentYaw = 0;
      this._silentPitch = 0;
      this._silentPrevYaw = 0;
      this._silentPrevPitch = 0;
      this._silentLastSentYaw = NaN;
      this._silentLastSentPitch = NaN;
      this._silentLastSentAt = 0;
      this._silentLastPacketYaw = NaN;
      this._silentLastPacketPitch = NaN;
      this._silentLastPacketAt = 0;
      this._silentLastWalkAt = 0;
      this._silentSawMovementPacket = false;
      this._silentPacketLookApplied = false;
      this._silentSetbackUntil = 0;
      this._silentWalkWrapDepth = 0;
      this._miWrapDepth = 0;
      this._miMoveFixPending = false;
      this._miMoveFixSyncCycle = -1;
      this._miMoveFixYaw = NaN;
      this._miMoveFixAt = 0;
      this._forceUseItemKey = false;
      this._suppressUseItemUntil = 0;
      this._suppressUseItemSyncCycle = -1;
      this._rmbNeedsRestore = false;
      this._allowSameTickSwordBlock = false;
      this._lastUseReleaseSyncCycle = -1;
      this._lastUseReleaseAt = 0;
      this._lastSwordBlockStartSyncCycle = -1;
      this._lastSwordBlockStartAt = 0;
      this._lastAttackPacketSyncCycle = -1;
      this._lastAttackPacketAt = 0;
      this._outboundMoveSeq = 0;
      this._lastOutboundMoveAt = 0;
      this._lastUseReleaseMoveSeq = -1;
      this._lastSwordBlockStartMoveSeq = -1;
      this._lastAttackPacketMoveSeq = -1;
      this._blockSeenPackets = typeof WeakSet !== "undefined" ? new WeakSet() : null;
      this._blockPacketCancelCache = typeof WeakMap !== "undefined" ? new WeakMap() : null;
      this._moveSeenPackets = typeof WeakSet !== "undefined" ? new WeakSet() : null;
      this._flBypassSend = false;
      this._flPacketHandler = null;
      this._flSeenPackets = typeof WeakSet !== "undefined" ? new WeakSet() : null;
      this._sflModApiListenerBound = false;
      this._collectionGuardInstalled = false;
      this._collectionGuardAttempts = 0;
      this._collectionGuardLastScanAt = 0;
      this._bindKeyTracker();
      this._installCollectionIsEmptyGuard();
    }

    // Lightweight, zero-hot-path guard: never wraps Java Collection.isEmpty() (called 100k+/frame in TeaVM)
    _installCollectionIsEmptyGuard() {
      if (this._collectionGuardInstalled || this._collectionGuardAttempts >= 4) {
        return this._collectionGuardInstalled;
      }
      const now = typeof performance !== "undefined" ? performance.now() : Date.now();
      if (this._collectionGuardLastScanAt && now - this._collectionGuardLastScanAt < 2500) {
        return false;
      }
      this._collectionGuardLastScanAt = now;

      const api = this._cachedModAPI || (typeof window !== "undefined" ? window.ModAPI : null);
      if (!api || !api.hooks || !api.hooks.methods) return false;
      this._collectionGuardAttempts++;

      const wrapRenderOverlaySafe = (origFn) => {
        if (typeof origFn !== "function" || origFn.__nyxSafeOverlayWrapped) return origFn;
        const wrapped = function nyxSafeServerNotificationOverlay(...args) {
          try {
            return origFn.apply(this, args);
          } catch (err) {
            if (err && err instanceof TypeError && /\$size|isEmpty|null|undefined/i.test(String(err.message || ""))) {
              return;
            }
            throw err;
          }
        };
        wrapped.__nyxSafeOverlayWrapped = true;
        return wrapped;
      };

      const methods = api.hooks.methods;
      try {
        const keys = Object.getOwnPropertyNames(methods);
        for (let i = 0; i < keys.length; i++) {
          const k = keys[i];
          if (/ServerNotificationRenderer.*renderOverlay/i.test(k) && typeof methods[k] === "function") {
            methods[k] = wrapRenderOverlaySafe(methods[k]);
            this._collectionGuardInstalled = true;
          }
        }
      } catch (_) {}

      if (this._collectionGuardAttempts >= 4) {
        this._collectionGuardInstalled = true;
      }
      return this._collectionGuardInstalled;
    }

    _bindKeyTracker() {
      this._onKeyDownTrack = (e) => {
        if (e.code === "KeyW") this._keyState.w = true;
        else if (e.code === "KeyA") this._keyState.a = true;
        else if (e.code === "KeyS") this._keyState.s = true;
        else if (e.code === "KeyD") this._keyState.d = true;
        else if (e.code === "ShiftLeft") this._keyState.shift = true;
        else if (e.code === "ControlLeft" || e.code === "ControlRight") this._keyState.ctrl = true;
        else if (e.code === "Space") this._keyState.space = true;
      };
      this._onKeyUpTrack = (e) => {
        if (e.code === "KeyW") this._keyState.w = false;
        else if (e.code === "KeyA") this._keyState.a = false;
        else if (e.code === "KeyS") this._keyState.s = false;
        else if (e.code === "KeyD") this._keyState.d = false;
        else if (e.code === "ShiftLeft") this._keyState.shift = false;
        else if (e.code === "ControlLeft" || e.code === "ControlRight") this._keyState.ctrl = false;
        else if (e.code === "Space") this._keyState.space = false;
      };
      this._onMouseDownTrack = (e) => {
        if (!e) return;
        if (e.button === 0) { this._keyState.lmb = true; this._aaLastClickAt = performance.now(); }
        else if (e.button === 2) this._keyState.rmb = true;
      };
      this._onMouseUpTrack = (e) => {
        if (!e) return;
        if (e.button === 0) this._keyState.lmb = false;
        else if (e.button === 2) this._keyState.rmb = false;
      };
      this._onBlurTrack = () => {
        this._keyState.w = false;
        this._keyState.a = false;
        this._keyState.s = false;
        this._keyState.d = false;
        this._keyState.shift = false;
        this._keyState.ctrl = false;
        this._keyState.space = false;
        this._keyState.lmb = false;
        this._keyState.rmb = false;
      };
      this._onMouseMoveTrack = (e) => {
        if (!e) return;
        if (typeof e.clientX === "number" && typeof e.clientY === "number") {
          this._lastMouseClientX = e.clientX;
          this._lastMouseClientY = e.clientY;
          this._lastMouseMoveAt = performance.now();
        }
      };
      window.addEventListener("keydown", this._onKeyDownTrack, true);
      window.addEventListener("keyup", this._onKeyUpTrack, true);
      window.addEventListener("mousedown", this._onMouseDownTrack, true);
      window.addEventListener("mouseup", this._onMouseUpTrack, true);
      window.addEventListener("mousemove", this._onMouseMoveTrack, true);
      window.addEventListener("blur", this._onBlurTrack);
    }

    destroy() {
      window.removeEventListener("keydown", this._onKeyDownTrack, true);
      window.removeEventListener("keyup", this._onKeyUpTrack, true);
      window.removeEventListener("mousedown", this._onMouseDownTrack, true);
      window.removeEventListener("mouseup", this._onMouseUpTrack, true);
      window.removeEventListener("mousemove", this._onMouseMoveTrack, true);
      window.removeEventListener("blur", this._onBlurTrack);
      this.restoreAllHooks();
    }

    advanceSyncCycle() {
      this._syncCycle++;
      this._aabbProbeCount = 0;
      if (this._blockSolidCacheCycle !== this._syncCycle) {
        this._blockSolidCache.clear();
        this._blockSolidCacheCycle = this._syncCycle;
      }
      if (this._canSeeCacheCycle !== this._syncCycle) {
        this._canSeeCache.clear();
        this._canSeeCacheCycle = this._syncCycle;
      }
      if (this._entityScanCacheCycle !== this._syncCycle) {
        this._entityScanCache = null;
        this._entityScanCacheRadius = 0;
        this._entityScanCacheCycle = this._syncCycle;
      }
    }

    getModAPI() {
      if (this._cachedModAPI) return this._cachedModAPI;
      if (typeof window.ModAPI !== "undefined" && window.ModAPI) {
        this._cachedModAPI = window.ModAPI;
        this._ensureComponents();
      }
      return this._cachedModAPI;
    }

    _ensureComponents() {
      const api = this._cachedModAPI;
      if (!api || typeof api.require !== "function") return;
      this._installCollectionIsEmptyGuard();
      const needed = ["player", "world", "settings", "minecraft", "inventory"];
      for (let i = 0; i < needed.length; i++) {
        const comp = needed[i];
        if (!this._requiredComponents.has(comp)) {
          this._requiredComponents.add(comp);
          try {
            api.require(comp);
          } catch (_) {}
        }
      }
    }

    // Prefer ModAPI proxy (api.minecraft) first so MCP field/method names resolve cleanly in TeaVM
    getMinecraft() {
      const api = this.getModAPI();
      if (!api) return null;
      this._ensureComponents();
      try {
        return api.minecraft || api.mcinstance || api.mc || null;
      } catch (_) {
        return null;
      }
    }

    getPlayer() {
      const api = this.getModAPI();
      if (!api) return null;
      this._ensureComponents();
      try {
        if (api.player) return api.player;
        const mc = this.getMinecraft();
        return mc ? (mc.thePlayer || mc.player || null) : null;
      } catch (_) {
        return null;
      }
    }

    getRawMinecraft() {
      return this._unwrapRaw(this.getMinecraft());
    }

    // Resolves the underlying Java EntityPlayerSP instance for TeaVM proxy method calls
    getRawPlayer() {
      const mc = this.getMinecraft();
      try {
        if (mc && mc.thePlayer) {
          const raw = this._unwrapRaw(mc.thePlayer);
          if (raw) return raw;
        }
        if (mc && mc.player) {
          const raw = this._unwrapRaw(mc.player);
          if (raw) return raw;
        }
      } catch (_) {}

      const rawMc = this.getRawMinecraft();
      try {
        if (rawMc && rawMc.$thePlayer) return this._unwrapRaw(rawMc.$thePlayer);
        if (rawMc && rawMc.thePlayer) return this._unwrapRaw(rawMc.thePlayer);
      } catch (_) {}

      return this._unwrapRaw(this.getPlayer());
    }

    _isNullObject(obj) {
      if (obj === null || obj === undefined) return true;
      try {
        if (typeof obj.getRef === "function") {
          const ref = obj.getRef();
          if (ref === null || ref === undefined) return true;
        }
      } catch (_) {}
      return false;
    }

    _unwrapRaw(obj) {
      if (this._isNullObject(obj)) return null;
      try {
        if (typeof obj.getRef === "function") {
          const ref = obj.getRef();
          return ref !== undefined ? ref : null;
        }
        const api = this._cachedModAPI || (typeof window !== "undefined" ? window.ModAPI : null);
        if (api && api.util && typeof api.util.unwrap === "function") {
          const unwrapped = api.util.unwrap(obj);
          if (unwrapped !== undefined && unwrapped !== obj) return unwrapped;
        }
        if (obj._target !== undefined) return obj._target;
        if (obj.obj !== undefined) return obj.obj;
        if (obj.wrapped !== undefined) return obj.wrapped;
        if (obj.ref !== undefined && typeof obj.ref === "object") return obj.ref;
        if (obj.$ref !== undefined && typeof obj.$ref === "object") return obj.$ref;
      } catch (_) {}
      return obj;
    }

    _wrapProxy(obj) {
      if (this._isNullObject(obj)) return null;
      const api = this.getModAPI();
      try {
        if (api && api.util && typeof api.util.wrap === "function") {
          const wrapped = api.util.wrap(obj);
          if (!this._isNullObject(wrapped)) return wrapped;
        }
      } catch (_) {}
      return obj;
    }

    getWorld() {
      const api = this.getModAPI();
      if (!api) return null;
      this._ensureComponents();
      try {
        if (api.world) return api.world;
        const mc = this.getMinecraft();
        return mc ? (mc.theWorld || mc.world || null) : null;
      } catch (_) {
        return null;
      }
    }

    getRawWorld() {
      const mc = this.getMinecraft();
      try {
        if (mc && mc.theWorld) {
          const raw = this._unwrapRaw(mc.theWorld);
          if (raw) return raw;
        }
      } catch (_) {}
      return this._unwrapRaw(this.getWorld());
    }

    getPlayerController() {
      const mc = this.getMinecraft();
      const api = this.getModAPI();
      try {
        if (mc && mc.playerController) return mc.playerController;
        if (api && api.playerController) return api.playerController;
      } catch (_) {}
      return null;
    }

    getRawPlayerController() {
      const direct = this._unwrapRaw(this.getPlayerController());
      if (!this._isNullObject(direct)) return direct;
      const rawMc = this.getRawMinecraft();
      try {
        if (rawMc && !this._isNullObject(rawMc.$playerController)) {
          return this._unwrapRaw(rawMc.$playerController) || rawMc.$playerController;
        }
        if (rawMc && !this._isNullObject(rawMc.playerController)) {
          return this._unwrapRaw(rawMc.playerController) || rawMc.playerController;
        }
      } catch (_) {}
      return null;
    }

    getSettings() {
      const api = this.getModAPI();
      if (!api) return null;
      this._ensureComponents();
      try {
        if (api.settings) return api.settings;
        const mc = this.getMinecraft();
        return mc ? (mc.gameSettings || null) : null;
      } catch (_) {
        return null;
      }
    }

    getCanvas() {
      return (
        document.querySelector("canvas") ||
        document.getElementById("game_frame") ||
        document.body
      );
    }

    isInWorld() {
      return Boolean(this.getPlayer() && this.getWorld());
    }

    isScreenOpen() {
      const mc = this.getMinecraft();
      const rawMc = this.getRawMinecraft();
      try {
        if (mc && !this._isNullObject(mc.currentScreen)) return true;
      } catch (_) {}
      try {
        if (rawMc) {
          if (!this._isNullObject(rawMc.$currentScreen)) return true;
          if (!this._isNullObject(rawMc.currentScreen)) return true;
        }
      } catch (_) {}
      return false;
    }

    getEntityId(entity) {
      if (!entity) return NaN;
      return this.num(entity, ["getEntityId", "entityId"], NaN, "entId");
    }

    isSameEntity(a, b) {
      if (!a || !b) return false;
      if (a === b) return true;
      const idA = this.getEntityId(a);
      const idB = this.getEntityId(b);
      return Number.isFinite(idA) && Number.isFinite(idB) && idA === idB;
    }

    isSelfEntity(entity) {
      if (!entity) return false;
      const player = this.getPlayer();
      const rawPlayer = this.getRawPlayer();
      return (
        entity === player ||
        entity === rawPlayer ||
        this.isSameEntity(entity, player) ||
        this.isSameEntity(entity, rawPlayer)
      );
    }

    // Calls the first matching MCP or TeaVM ($-prefixed) method on obj
    getNetHandler() {
      try {
        const mc = this.getMinecraft();
        if (!mc) return null;
        const r = this._callMethod(mc, ["getNetHandler"], []);
        return (r && r.ok && r.value) || mc.netHandler || mc.sendQueue || null;
      } catch (_) {
        return null;
      }
    }

    _callMethod(obj, methodNames, args = []) {
      if (this._isNullObject(obj)) return { ok: false, value: undefined };
      const rawPeer = args.length === 0 ? this._unwrapRaw(obj) : null;
      const targets = rawPeer && rawPeer !== obj ? [obj, rawPeer] : [obj];
      for (let t = 0; t < targets.length; t++) {
        const target = targets[t];
        if (!target) continue;
        for (let i = 0; i < methodNames.length; i++) {
          const base = methodNames[i];
          const variants = base.startsWith("$") ? [base] : [base, "$" + base];
          for (let j = 0; j < variants.length; j++) {
            const m = variants[j];
            try {
              const fn = target[m];
              if (typeof fn === "function") {
                const value = fn.apply(target, args);
                return { ok: true, value };
              }
            } catch (_) {}
          }
        }
      }
      return { ok: false, value: undefined };
    }

    // Reads the first matching MCP or TeaVM ($-prefixed) property on obj
    _readField(obj, fieldNames) {
      if (this._isNullObject(obj)) return { ok: false, value: undefined };
      for (let i = 0; i < fieldNames.length; i++) {
        const base = fieldNames[i];
        const variants = base.startsWith("$") ? [base] : [base, "$" + base];
        for (let j = 0; j < variants.length; j++) {
          const f = variants[j];
          try {
            const v = obj[f];
            if (v !== undefined) {
              return { ok: true, value: v };
            }
          } catch (_) {}
        }
      }
      return { ok: false, value: undefined };
    }

    // TeaVM-safe numeric field/getter reader with key caching (supports MCP & $-prefixed TeaVM names)
    num(obj, keys, fallback = 0, cacheSlot = "") {
      if (!obj) return fallback;
      if (cacheSlot && this._resolvedNumKeys[cacheSlot]) {
        const pair = this._resolvedNumKeys[cacheSlot];
        for (let c = 0; c < pair.length; c++) {
          const cached = pair[c];
          if (!cached) continue;
          try {
            const raw = obj[cached.key];
            const val = cached.isFn && typeof raw === "function" ? raw.call(obj) : raw;
            if (typeof val === "number" && Number.isFinite(val)) return val;
          } catch (_) {}
        }
      }
      for (let i = 0; i < keys.length; i++) {
        const base = keys[i];
        const variants = base.startsWith("$") ? [base] : [base, "$" + base];
        for (let j = 0; j < variants.length; j++) {
          const k = variants[j];
          try {
            const v = obj[k];
            if (typeof v === "number" && Number.isFinite(v)) {
              if (cacheSlot) {
                const prev = this._resolvedNumKeys[cacheSlot];
                const entry = { key: k, isFn: false };
                this._resolvedNumKeys[cacheSlot] = prev && prev[0] && prev[0].key !== k ? [entry, prev[0]] : [entry];
              }
              return v;
            }
            if (typeof v === "function") {
              const res = v.call(obj);
              if (typeof res === "number" && Number.isFinite(res)) {
                if (cacheSlot) {
                  const prev = this._resolvedNumKeys[cacheSlot];
                  const entry = { key: k, isFn: true };
                  this._resolvedNumKeys[cacheSlot] = prev && prev[0] && prev[0].key !== k ? [entry, prev[0]] : [entry];
                }
                return res;
              }
            }
          } catch (_) {}
        }
      }
      return fallback;
    }

    // TeaVM-safe boolean field/method reader with dual-slot key caching (supports MCP booleans & TeaVM 0/1 numeric booleans)
    bool(obj, keys, fallback = false, cacheSlot = "") {
      if (!obj) return fallback;
      const coerceBool = (val) => {
        if (typeof val === "boolean") return val;
        if (val === 0 || val === 1) return val === 1;
        return null;
      };
      if (cacheSlot && this._resolvedBoolKeys[cacheSlot]) {
        const pair = this._resolvedBoolKeys[cacheSlot];
        for (let c = 0; c < pair.length; c++) {
          const ck = pair[c];
          if (!ck) continue;
          try {
            const raw = obj[ck];
            const direct = coerceBool(raw);
            if (direct !== null) return direct;
            if (typeof raw === "function") {
              const res = coerceBool(raw.call(obj));
              if (res !== null) return res;
            }
          } catch (_) {}
        }
      }
      for (let i = 0; i < keys.length; i++) {
        const base = keys[i];
        const variants = base.startsWith("$") ? [base] : [base, "$" + base];
        for (let j = 0; j < variants.length; j++) {
          const k = variants[j];
          try {
            const raw = obj[k];
            const direct = coerceBool(raw);
            if (direct !== null) {
              if (cacheSlot) {
                const prev = this._resolvedBoolKeys[cacheSlot];
                this._resolvedBoolKeys[cacheSlot] = prev && prev[0] && prev[0] !== k ? [k, prev[0]] : [k];
              }
              return direct;
            }
            if (typeof raw === "function") {
              const res = coerceBool(raw.call(obj));
              if (res !== null) {
                if (cacheSlot) {
                  const prev = this._resolvedBoolKeys[cacheSlot];
                  this._resolvedBoolKeys[cacheSlot] = prev && prev[0] && prev[0] !== k ? [k, prev[0]] : [k];
                }
                return res;
              }
            }
          } catch (_) {}
        }
      }
      return fallback;
    }

    getPlayerHealth(player) {
      const p = player || this.getPlayer();
      if (!p) return 20;
      const hp = this.num(p, ["getHealth", "health"], NaN, "selfHealth");
      if (Number.isFinite(hp)) return hp;
      const rawP = this.getRawPlayer();
      if (rawP && rawP !== p) {
        return this.num(rawP, ["getHealth", "health"], 20, "rawSelfHealth");
      }
      return 20;
    }

    getPlayerMaxHealth(player) {
      const p = player || this.getPlayer();
      if (!p) return 20;
      const maxHp = this.num(p, ["getMaxHealth", "maxHealth"], NaN, "selfMaxHealth");
      if (Number.isFinite(maxHp) && maxHp > 0) return maxHp;
      const rawP = this.getRawPlayer();
      if (rawP && rawP !== p) {
        const rMax = this.num(rawP, ["getMaxHealth", "maxHealth"], 20, "rawSelfMaxHealth");
        if (Number.isFinite(rMax) && rMax > 0) return rMax;
      }
      return 20;
    }

    getPlayerPos(entity, isSelf = false) {
      const e = entity || this.getPlayer();
      if (!e) return null;
      const prefix = isSelf ? "self" : "ent";
      const x = this.num(e, ["posX", "x", "lastTickPosX"], NaN, prefix + "PosX");
      const y = this.num(e, ["posY", "y", "lastTickPosY"], NaN, prefix + "PosY");
      const z = this.num(e, ["posZ", "z", "lastTickPosZ"], NaN, prefix + "PosZ");
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return null;
      const eyeHeight = this.getEyeHeight(e, isSelf);
      return {
        x,
        y,
        z,
        eyeHeight,
        eyeY: y + eyeHeight
      };
    }

    getInterpolatedEntityPos(entity, partialTicks = 1.0, isSelf = false) {
      const e = entity || this.getPlayer();
      if (!e) return null;
      const prefix = isSelf ? "self" : "ent";
      const x = this.num(e, ["posX", "x"], NaN, prefix + "PosX");
      const y = this.num(e, ["posY", "y"], NaN, prefix + "PosY");
      const z = this.num(e, ["posZ", "z"], NaN, prefix + "PosZ");
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return null;

      const lx = this.num(e, ["lastTickPosX", "prevPosX"], x, prefix + "LastPosX");
      const ly = this.num(e, ["lastTickPosY", "prevPosY"], y, prefix + "LastPosY");
      const lz = this.num(e, ["lastTickPosZ", "prevPosZ"], z, prefix + "LastPosZ");
      const pt = Math.max(0, Math.min(1, Number(partialTicks) || 0));
      const interpY = ly + (y - ly) * pt;
      const eyeHeight = this.getEyeHeight(e, isSelf);

      return {
        x: lx + (x - lx) * pt,
        y: interpY,
        z: lz + (z - lz) * pt,
        eyeHeight,
        eyeY: interpY + eyeHeight
      };
    }

    getRenderCameraState(partialTicks = 1.0) {
      const p = this.getPlayer();
      if (!p) return null;
      const pt = Math.max(0, Math.min(1, Number(partialTicks) || 0));
      const pos = this.getInterpolatedEntityPos(p, pt, true);
      if (!pos) return null;

      const curYaw = this.num(p, ["rotationYaw", "yaw"], 0, "yaw");
      const curPitch = this.num(p, ["rotationPitch", "pitch"], 0, "pitch");
      const prevYaw = this.num(p, ["prevRotationYaw"], curYaw, "prevYaw");
      const prevPitch = this.num(p, ["prevRotationPitch"], curPitch, "prevPitch");

      let yawDelta = (curYaw - prevYaw) % 360;
      if (yawDelta > 180) yawDelta -= 360;
      if (yawDelta < -180) yawDelta += 360;

      const yaw = prevYaw + yawDelta * pt;
      const pitch = prevPitch + (curPitch - prevPitch) * pt;

      const settings = this.getSettings();
      const mc = this.getMinecraft();
      let fov = this.num(settings, ["fovSetting"], NaN, "fovSetting");
      if (!Number.isFinite(fov) && mc && mc.gameSettings) {
        fov = this.num(mc.gameSettings, ["fovSetting"], 70, "mcFovSetting");
      }
      if (!Number.isFinite(fov) || fov <= 10) fov = 70;

      let thirdPersonView = 0;
      const tpv = this.num(settings, ["thirdPersonView"], NaN, "thirdPersonView");
      if (Number.isFinite(tpv)) {
        thirdPersonView = Math.floor(tpv);
      } else if (mc && mc.gameSettings) {
        const mcTpv = this.num(mc.gameSettings, ["thirdPersonView"], 0, "mcThirdPersonView");
        if (Number.isFinite(mcTpv)) thirdPersonView = Math.floor(mcTpv);
      }

      return {
        x: pos.x,
        y: pos.y + pos.eyeHeight,
        z: pos.z,
        yaw,
        pitch,
        fov,
        thirdPersonView,
        sprinting: this.isSprinting(p)
      };
    }

    getEyeHeight(entity, isSelf = false) {
      if (!entity) return 1.62;
      const eyeH = this.num(
        entity,
        ["getEyeHeight", "eyeHeight"],
        NaN,
        isSelf ? "selfEyeHeight" : "entEyeHeight"
      );
      if (Number.isFinite(eyeH) && eyeH > 0) return eyeH;
      if (isSelf || this.isSelfEntity(entity)) {
        return this.isSneaking(entity) ? 1.54 : 1.62;
      }
      const height = this.num(entity, ["height"], 1.8, "entHeight");
      return height * 0.85;
    }

    getEntityAABB(entity) {
      if (!entity) return null;
      try {
        let bb = null;
        const bbField = this._readField(entity, ["entityBoundingBox", "boundingBox"]);
        if (bbField.ok && !this._isNullObject(bbField.value)) {
          bb = bbField.value;
        } else {
          const bbMethod = this._callMethod(entity, ["getEntityBoundingBox"], []);
          if (bbMethod.ok && !this._isNullObject(bbMethod.value)) {
            bb = bbMethod.value;
          }
        }
        if (bb) {
          const rawBb = this._unwrapRaw(bb) || bb;
          const minX = this.num(rawBb, ["minX"], NaN, "bbMinX");
          const minY = this.num(rawBb, ["minY"], NaN, "bbMinY");
          const minZ = this.num(rawBb, ["minZ"], NaN, "bbMinZ");
          const maxX = this.num(rawBb, ["maxX"], NaN, "bbMaxX");
          const maxY = this.num(rawBb, ["maxY"], NaN, "bbMaxY");
          const maxZ = this.num(rawBb, ["maxZ"], NaN, "bbMaxZ");
          if (
            Number.isFinite(minX) &&
            Number.isFinite(minY) &&
            Number.isFinite(minZ) &&
            Number.isFinite(maxX) &&
            Number.isFinite(maxY) &&
            Number.isFinite(maxZ) &&
            maxX > minX &&
            maxY > minY &&
            maxZ > minZ
          ) {
            const border = 0.1;
            return {
              minX: minX - border,
              minY: minY - border,
              minZ: minZ - border,
              maxX: maxX + border,
              maxY: maxY + border,
              maxZ: maxZ + border
            };
          }
        }
      } catch (_) {}

      const ePos = this.getPlayerPos(entity, false);
      if (!ePos) return null;
      const halfWidth = this.num(entity, ["width"], 0.6, "entWidth") * 0.5 + 0.1;
      const height = this.num(entity, ["height"], 1.8, "entHeight") + 0.1;
      return {
        minX: ePos.x - halfWidth,
        maxX: ePos.x + halfWidth,
        minY: ePos.y - 0.1,
        maxY: ePos.y + height,
        minZ: ePos.z - halfWidth,
        maxZ: ePos.z + halfWidth
      };
    }

    getRotation(player) {
      const p = player || this.getPlayer();
      if (!p) return { yaw: 0, pitch: 0 };
      return {
        yaw: this.num(p, ["rotationYaw", "yaw"], 0, "yaw"),
        pitch: this.num(p, ["rotationPitch", "pitch"], 0, "pitch")
      };
    }

    setRotation(player, yaw, pitch) {
      if (this._silentRotActive) return;
      if (typeof window !== "undefined" && window[INSTANCE_KEY] && window[INSTANCE_KEY].moduleManager) {
        const mm = window[INSTANCE_KEY].moduleManager;
        if (
          mm._saHasActiveTarget ||
          mm._saSilentYaw !== null ||
          mm._scSilentYaw !== null ||
          mm._aaSilentYaw !== null
        ) {
          return;
        }
      }
      const p = player || this.getPlayer();
      const rawP = this.getRawPlayer();
      if (!p || !Number.isFinite(yaw) || !Number.isFinite(pitch)) return;
      const clampedPitch = Math.max(-90, Math.min(90, pitch));
      const targets = rawP && rawP !== p ? [p, rawP] : [p];
      for (let i = 0; i < targets.length; i++) {
        const ent = targets[i];
        if (!ent) continue;
        try {
          if (typeof ent.rotationYaw === "number") ent.rotationYaw = yaw;
          else if (typeof ent.yaw === "number") ent.yaw = yaw;

          if (typeof ent.rotationPitch === "number") ent.rotationPitch = clampedPitch;
          else if (typeof ent.pitch === "number") ent.pitch = clampedPitch;
        } catch (_) {}
      }
    }

    setSprinting(player, state) {
      const p = player || this.getPlayer();
      const rawP = this.getRawPlayer();
      const flag = Boolean(state);
      const targets = rawP && rawP !== p ? [p, rawP] : [p];

      for (let i = 0; i < targets.length; i++) {
        const ent = targets[i];
        if (!ent) continue;
        try {
          if (typeof ent.setSprinting === "function") {
            ent.setSprinting(flag);
          }
        } catch (_) {}
        try {
          if (typeof ent.sprinting === "boolean") {
            ent.sprinting = flag;
          }
        } catch (_) {}
        try {
          if (!flag && typeof ent.sprintingToggleTimer === "number") {
            ent.sprintingToggleTimer = 0;
          }
        } catch (_) {}
      }

      try {
        const settings = this.getSettings();
        const mc = this.getMinecraft();
        const kb =
          (settings && settings.keyBindSprint) ||
          (mc && mc.gameSettings && mc.gameSettings.keyBindSprint) ||
          null;
        if (kb && typeof kb.pressed === "boolean") {
          kb.pressed = flag ? true : this.isManualSprintHeld();
        }
      } catch (_) {}
    }

    isSprinting(player) {
      const p = player || this.getPlayer();
      if (!p) return false;
      if (this.bool(p, ["isSprinting", "sprinting"], false, "isSprinting")) return true;
      const rawP = this.getRawPlayer();
      if (rawP && rawP !== p) {
        return this.bool(rawP, ["isSprinting", "sprinting"], false, "rawIsSprinting");
      }
      return false;
    }

    _getKeyBindingLwjglCode(kb) {
      if (!kb) return NaN;
      return this.num(kb, ["getKeyCode", "keyCode"], NaN);
    }

    _isLwjglCodeHeldInKeyState(code) {
      if (!Number.isFinite(code)) return null;
      const c = Math.floor(code);
      if (c === 29 || c === 157) return Boolean(this._keyState.ctrl);
      if (c === 42 || c === 54) return Boolean(this._keyState.shift);
      if (c === 57) return Boolean(this._keyState.space);
      if (c === 17) return Boolean(this._keyState.w);
      if (c === 30) return Boolean(this._keyState.a);
      if (c === 31) return Boolean(this._keyState.s);
      if (c === 32) return Boolean(this._keyState.d);
      return null;
    }

    isManualSneakHeld() {
      const settings = this.getSettings();
      const mc = this.getMinecraft();
      const sneakKb =
        (settings && settings.keyBindSneak) ||
        (mc && mc.gameSettings && mc.gameSettings.keyBindSneak) ||
        null;
      const sprintKb =
        (settings && settings.keyBindSprint) ||
        (mc && mc.gameSettings && mc.gameSettings.keyBindSprint) ||
        null;
      const sneakCode = this._getKeyBindingLwjglCode(sneakKb);
      const sprintCode = this._getKeyBindingLwjglCode(sprintKb);
      const boundHeld = this._isLwjglCodeHeldInKeyState(sneakCode);
      if (boundHeld !== null) {
        if (boundHeld) return true;
        // Support Left Ctrl crouch binding even when TeaVM keyCode metadata lags
        if (sprintCode !== 29 && sprintCode !== 157 && this._keyState.ctrl) return true;
        return false;
      }
      return Boolean(this._keyState.ctrl);
    }

    isManualSprintHeld() {
      const settings = this.getSettings();
      const mc = this.getMinecraft();
      const sprintKb =
        (settings && settings.keyBindSprint) ||
        (mc && mc.gameSettings && mc.gameSettings.keyBindSprint) ||
        null;
      const sneakKb =
        (settings && settings.keyBindSneak) ||
        (mc && mc.gameSettings && mc.gameSettings.keyBindSneak) ||
        null;
      const sprintCode = this._getKeyBindingLwjglCode(sprintKb);
      const sneakCode = this._getKeyBindingLwjglCode(sneakKb);
      const boundHeld = this._isLwjglCodeHeldInKeyState(sprintCode);
      if (boundHeld !== null) {
        // Never treat crouch key (Left Ctrl) as a manual sprint hold
        if ((sprintCode === 29 || sprintCode === 157) && (sneakCode === 29 || sneakCode === 157 || !Number.isFinite(sneakCode))) {
          return Boolean(this._keyState.shift);
        }
        return boundHeld;
      }
      return Boolean(this._keyState.shift);
    }

    isSneaking(player) {
      const p = player || this.getPlayer();
      const manualSneak = this.isManualSneakHeld();
      if (!p) return manualSneak;
      if (manualSneak) return true;
      return this.bool(p, ["isSneaking", "sneaking"], false, "isSneaking");
    }

    isPlayerInWater(player) {
      const p = player || this.getPlayer();
      if (!p) return false;
      if (this.bool(p, ["inWater", "isInWater", "handleWaterMovement"], false, "inWater")) return true;
      const rawP = this.getRawPlayer();
      if (rawP && rawP !== p) {
        return this.bool(rawP, ["inWater", "isInWater", "handleWaterMovement"], false, "rawInWater");
      }
      return false;
    }

    isPlayerInLiquidOrWeb(player) {
      const p = player || this.getPlayer();
      if (!p) return false;
      if (this.isPlayerInWater(p)) return true;
      if (this.bool(p, ["inLava", "isInLava", "isInWeb", "isOnLadder"], false, "inLiquidOrWeb")) return true;
      const rawP = this.getRawPlayer();
      if (rawP && rawP !== p) {
        return this.bool(rawP, ["inLava", "isInLava", "isInWeb", "isOnLadder"], false, "rawInLiquidOrWeb");
      }
      return false;
    }

    hasJumpBoostPotion(player) {
      const p = player || this.getPlayer();
      if (!p) return false;
      const targets = [p, this.getRawPlayer()].filter(Boolean);
      for (let i = 0; i < targets.length; i++) {
        const ent = targets[i];
        try {
          const res = this._callMethod(ent, ["isPotionActive"], [8]);
          if (res.ok && Boolean(res.value)) return true;
        } catch (_) {}
        try {
          const map = ent.activePotionsMap || ent.$activePotionsMap;
          if (map) {
            if (typeof map.containsKey === "function" && map.containsKey(8)) return true;
            if (typeof map.get === "function" && map.get(8)) return true;
          }
        } catch (_) {}
      }
      return false;
    }

    // Wraps EntityPlayerSP.onLivingUpdate: the callback may press the jump key for exactly this one tick.
    // A timer-based press arrives after the knockback tick, when the player is already airborne, so it did nothing.
    installJumpresetHook(preTickCb) {
      this._jrPreTickCb = typeof preTickCb === "function" ? preTickCb : null;
      if (this._jrHookInstalled) return true;
      if (this._jrHookTriedAt && performance.now() - this._jrHookTriedAt < 3000) return false;
      this._jrHookTriedAt = performance.now();
      const self = this;
      const makeWrapper = (orig) => {
        const w = function (...args) {
          const cb = self._jrPreTickCb;
          let pressed = false;
          if (cb) {
            try { pressed = cb(this) === true; } catch (_) { pressed = false; }
          }
          try {
            return orig.apply(this, args);
          } finally {
            if (pressed) {
              try { self.releaseJumpInput(); } catch (_) {}
            }
          }
        };
        w.__nyxJrWrapped = true;
        return w;
      };
      const api = this.getModAPI();
      try {
        if (api && api.hooks && api.hooks.methods && api.util && typeof api.util.getMethodFromPackage === "function") {
          const mKey = api.util.getMethodFromPackage("net.minecraft.client.entity.EntityPlayerSP", "onLivingUpdate");
          const origFn = mKey ? nyxTrack(api.hooks.methods[mKey]) : null;
          if (mKey && typeof origFn === "function" && !origFn.__nyxJrWrapped) {
            api.hooks.methods[mKey] = nyxSafeHook(origFn, makeWrapper(origFn));
            this._jrHookInstalled = true;
            return true;
          }
        }
      } catch (_) {}
      // Fallback: wrap onLivingUpdate on the player's prototype chain
      try {
        const roots = [this.getRawPlayer(), this.getPlayer()].filter(Boolean);
        for (let r = 0; r < roots.length && !this._jrHookInstalled; r++) {
          let cur = roots[r];
          let depth = 0;
          while (cur && cur !== Object.prototype && depth < 8 && !this._jrHookInstalled) {
            depth++;
            const names = Object.getOwnPropertyNames(cur);
            for (let k = 0; k < names.length; k++) {
              if (!/^\$?(?:onLivingUpdate|func_70636_d)\d*$/.test(names[k])) continue;
              const orig = cur[names[k]];
              if (typeof orig === "function" && !orig.__nyxJrWrapped) {
                cur[names[k]] = makeWrapper(orig);
                this._jrHookInstalled = true;
                break;
              }
            }
            cur = Object.getPrototypeOf(cur);
          }
        }
      } catch (_) {}
      return Boolean(this._jrHookInstalled);
    }

    triggerJumpInput(player) {
      const p = player || this.getPlayer();
      if (!p) return false;
      let triggered = false;
      try {
        const settings = this.getSettings();
        const mc = this.getMinecraft();
        const rawMc = this.getRawMinecraft();
        const kbList = [
          settings && (settings.keyBindJump || settings.$keyBindJump),
          mc && mc.gameSettings && (mc.gameSettings.keyBindJump || mc.gameSettings.$keyBindJump),
          rawMc && rawMc.gameSettings && (rawMc.gameSettings.keyBindJump || rawMc.gameSettings.$keyBindJump)
        ].filter(Boolean);
        for (let i = 0; i < kbList.length; i++) {
          this._applyKeyBindingState(kbList[i], true);
          triggered = true;
        }
      } catch (_) {}
      // Input-only reinforcement on MovementInput.jump (never invokes player.jump() directly, avoiding GrimAC/Vulcan/NCP physics desync)
      // Ensures jump registers even if a TeaVM keybinding proxy ignores pressed state writes.
      const rawP = this.getRawPlayer();
      const pList = rawP && rawP !== p ? [p, rawP] : [p];
      let touchedMi = false;
      for (let i = 0; i < pList.length; i++) {
        const ent = pList[i];
        const mi = ent && (ent.movementInput || ent.$movementInput);
        if (mi && typeof mi === "object") {
          try {
            if ("jump" in mi) { mi.jump = typeof mi.jump === "number" ? 1 : true; triggered = true; touchedMi = true; }
            if ("$jump" in mi) { mi.$jump = typeof mi.$jump === "number" ? 1 : true; triggered = true; touchedMi = true; }
          } catch (_) {}
        }
      }
      if (touchedMi) {
        this._jrMiActive = true;
      }
      return triggered;
    }

    releaseJumpInput() {
      const holdSpace = Boolean(this._keyState && this._keyState.space);
      try {
        const settings = this.getSettings();
        const mc = this.getMinecraft();
        const rawMc = this.getRawMinecraft();
        const kbList = [
          settings && (settings.keyBindJump || settings.$keyBindJump),
          mc && mc.gameSettings && (mc.gameSettings.keyBindJump || mc.gameSettings.$keyBindJump),
          rawMc && rawMc.gameSettings && (rawMc.gameSettings.keyBindJump || rawMc.gameSettings.$keyBindJump)
        ].filter(Boolean);
        for (let i = 0; i < kbList.length; i++) {
          this._applyKeyBindingState(kbList[i], holdSpace);
        }
      } catch (_) {}
      if (this._jrMiActive) {
        this._jrMiActive = false;
        try {
          const p = this.getPlayer();
          const rawP = this.getRawPlayer();
          const pList = rawP && rawP !== p ? [p, rawP] : [p];
          for (let i = 0; i < pList.length; i++) {
            const ent = pList[i];
            const mi = ent && (ent.movementInput || ent.$movementInput);
            if (mi && typeof mi === "object") {
              if ("jump" in mi) { mi.jump = typeof mi.jump === "number" ? (holdSpace ? 1 : 0) : holdSpace; }
              if ("$jump" in mi) { mi.$jump = typeof mi.$jump === "number" ? (holdSpace ? 1 : 0) : holdSpace; }
            }
          }
        } catch (_) {}
      }
    }

    _isUseItemKeySuppressed() {
      const now = typeof performance !== "undefined" ? performance.now() : Date.now();
      return (
        this._suppressUseItemSyncCycle === this._syncCycle ||
        now < (this._suppressUseItemUntil || 0)
      );
    }

    suppressUseItemKey(durationMs = 55) {
      const now = typeof performance !== "undefined" ? performance.now() : Date.now();
      const dur = Math.max(0, Number(durationMs) || 0);
      this._suppressUseItemSyncCycle = this._syncCycle;
      this._suppressUseItemUntil = Math.max(this._suppressUseItemUntil || 0, now + dur);
      if (this._keyState && this._keyState.rmb) {
        this._rmbNeedsRestore = true;
      }
      this._forceUseItemKey = false;
      const kbs = this._cachedUseItemKbs || this._getUseItemKeyBindings();
      if (kbs && kbs.length > 0) {
        if (!this._useItemKeyHookInstalled) {
          this._ensureUseItemKeyHook();
        }
        for (let i = 0; i < kbs.length; i++) {
          this._applyKeyBindingState(kbs[i], false);
        }
      }
    }

    _hasRecentOutboundMovePacket(maxAgeMs = 250) {
      if (!this._outboundMoveSeq || this._outboundMoveSeq <= 0) return false;
      const now = typeof performance !== "undefined" ? performance.now() : Date.now();
      return Boolean(this._lastOutboundMoveAt && now - this._lastOutboundMoveAt < maxAgeMs);
    }

    getAdaptiveMinGapMs(fallbackMs, liveMoveMs) {
      return this._hasRecentOutboundMovePacket() ? liveMoveMs : fallbackMs;
    }

    _recordOutboundMovePacket(pkt) {
      this._silentSawMovementPacket = true;
      if (pkt && typeof pkt === "object" && this._moveSeenPackets) {
        if (this._moveSeenPackets.has(pkt)) return;
        this._moveSeenPackets.add(pkt);
      }
      this._outboundMoveSeq = (this._outboundMoveSeq || 0) + 1;
      this._lastOutboundMoveAt = typeof performance !== "undefined" ? performance.now() : Date.now();
    }

    syncPhysicalUseItemKeyIfNeeded() {
      if (!this._rmbNeedsRestore) return;
      if (!this._keyState || !this._keyState.rmb || this.isScreenOpen()) {
        this._rmbNeedsRestore = false;
        return;
      }
      const restoreGap = this.getAdaptiveMinGapMs(45, 34);
      if (this._isUseItemKeySuppressed() || !this.canStartSwordBlockSafely(restoreGap)) return;
      this._rmbNeedsRestore = false;
      const kbs = this._cachedUseItemKbs || this._getUseItemKeyBindings();
      for (let i = 0; i < kbs.length; i++) {
        this._applyKeyBindingState(kbs[i], true);
      }
    }

    canDispatchAttackSafely(minUnblockGapMs = 42) {
      if (this._allowSameTickSwordBlock) return true;
      const now = typeof performance !== "undefined" ? performance.now() : Date.now();
      const sc = this._syncCycle || 0;
      if (this._lastUseReleaseSyncCycle === sc) return false;
      if (this._lastSwordBlockStartSyncCycle === sc) return false;
      if (this._hasRecentOutboundMovePacket()) {
        const mSeq = this._outboundMoveSeq;
        if (this._lastUseReleaseMoveSeq === mSeq && (!this._lastUseReleaseAt || now - this._lastUseReleaseAt < 180)) {
          return false;
        }
        if (this._lastSwordBlockStartMoveSeq === mSeq && (!this._lastSwordBlockStartAt || now - this._lastSwordBlockStartAt < 180)) {
          return false;
        }
      }
      const effGap = this.getAdaptiveMinGapMs(minUnblockGapMs, Math.min(minUnblockGapMs, 32));
      if (this._lastUseReleaseAt && now - this._lastUseReleaseAt < effGap) return false;
      if (this._lastSwordBlockStartAt && now - this._lastSwordBlockStartAt < effGap) return false;
      return true;
    }

    canStartSwordBlockSafely(minGapMs = 38) {
      if (this._isUseItemKeySuppressed()) return false;
      const now = typeof performance !== "undefined" ? performance.now() : Date.now();
      const sc = this._syncCycle || 0;
      if (
        this._lastAttackPacketSyncCycle === sc ||
        this._lastAttackSyncCycle === sc ||
        this._lastClickSyncCycle === sc ||
        this._lastUseReleaseSyncCycle === sc
      ) {
        return false;
      }
      if (this._hasRecentOutboundMovePacket()) {
        const mSeq = this._outboundMoveSeq;
        if (this._lastAttackPacketMoveSeq === mSeq && (!this._lastAttackPacketAt || now - this._lastAttackPacketAt < 180)) {
          return false;
        }
        if (this._lastUseReleaseMoveSeq === mSeq && (!this._lastUseReleaseAt || now - this._lastUseReleaseAt < 180)) {
          return false;
        }
      }
      const effGap = this.getAdaptiveMinGapMs(minGapMs, Math.min(minGapMs, 32));
      if (this._lastAttackDispatchAt && now - this._lastAttackDispatchAt < effGap) return false;
      if (this._lastAttackPacketAt && now - this._lastAttackPacketAt < effGap) return false;
      if (this._lastUseReleaseAt && now - this._lastUseReleaseAt < effGap) return false;
      return true;
    }

    isRightMousePhysicallyDown() {
      if (this._keyState && this._keyState.rmb) return true;
      if (this._forceUseItemKey || this._isUseItemKeySuppressed()) return false;
      const kbs = this._getUseItemKeyBindings();
      for (let i = 0; i < kbs.length; i++) {
        const kb = kbs[i];
        if (!kb) continue;
        if (this.bool(kb, ["pressed", "isKeyDown", "getIsKeyPressed"], false)) return true;
      }
      return false;
    }

    getEntityRawCoords(entity) {
      if (!entity || this._isNullObject(entity)) return null;
      const targets = [entity, this._unwrapRaw(entity)].filter(Boolean);
      const primary = targets[0];
      const posX = this.num(primary, ["posX", "x"], NaN);
      const posY = this.num(primary, ["posY", "y"], NaN);
      const posZ = this.num(primary, ["posZ", "z"], NaN);
      if (!Number.isFinite(posX) || !Number.isFinite(posY) || !Number.isFinite(posZ)) return null;
      const lastTickPosX = this.num(primary, ["lastTickPosX"], posX);
      const lastTickPosY = this.num(primary, ["lastTickPosY"], posY);
      const lastTickPosZ = this.num(primary, ["lastTickPosZ"], posZ);
      const prevPosX = this.num(primary, ["prevPosX"], posX);
      const prevPosY = this.num(primary, ["prevPosY"], posY);
      const prevPosZ = this.num(primary, ["prevPosZ"], posZ);
      return {
        posX,
        posY,
        posZ,
        lastTickPosX,
        lastTickPosY,
        lastTickPosZ,
        prevPosX,
        prevPosY,
        prevPosZ
      };
    }

    setEntityRenderCoords(entity, coords) {
      if (!entity || !coords || this._isNullObject(entity)) return false;
      const targets = [entity, this._unwrapRaw(entity)].filter(Boolean);
      let applied = false;
      for (let i = 0; i < targets.length; i++) {
        const obj = targets[i];
        try {
          if (typeof obj.posX === "number") obj.posX = coords.posX;
          if (typeof obj.$posX === "number") obj.$posX = coords.posX;
          if (typeof obj.posZ === "number") obj.posZ = coords.posZ;
          if (typeof obj.$posZ === "number") obj.$posZ = coords.posZ;
          if (typeof obj.lastTickPosX === "number") obj.lastTickPosX = coords.lastTickPosX;
          if (typeof obj.$lastTickPosX === "number") obj.$lastTickPosX = coords.lastTickPosX;
          if (typeof obj.lastTickPosZ === "number") obj.lastTickPosZ = coords.lastTickPosZ;
          if (typeof obj.$lastTickPosZ === "number") obj.$lastTickPosZ = coords.lastTickPosZ;
          if (typeof obj.prevPosX === "number") obj.prevPosX = coords.prevPosX;
          if (typeof obj.$prevPosX === "number") obj.$prevPosX = coords.prevPosX;
          if (typeof obj.prevPosZ === "number") obj.prevPosZ = coords.prevPosZ;
          if (typeof obj.$prevPosZ === "number") obj.$prevPosZ = coords.prevPosZ;
          applied = true;
        } catch (_) {}
      }
      return applied;
    }

    _resolveKeyBindingClass() {
      if (this._keyBindingClass) return this._keyBindingClass;
      const api = this.getModAPI();
      try {
        if (api && api.reflect) {
          const cls =
            (typeof api.reflect.getClassById === "function" && api.reflect.getClassById("KeyBinding")) ||
            (typeof api.reflect.getClassByName === "function" &&
              api.reflect.getClassByName("net.minecraft.client.settings.KeyBinding")) ||
            null;
          if (cls) {
            this._keyBindingClass = cls;
            return cls;
          }
        }
      } catch (_) {}
      return null;
    }

    _getCachedKeyBindingCode(kb) {
      if (!kb || typeof kb !== "object") return NaN;
      if (!this._kbCodeCache && typeof WeakMap === "function") {
        this._kbCodeCache = new WeakMap();
      }
      if (this._kbCodeCache && this._kbCodeCache.has(kb)) {
        return this._kbCodeCache.get(kb);
      }
      const code = this.num(kb, ["getKeyCode", "keyCode"], NaN);
      if (this._kbCodeCache && Number.isFinite(code)) {
        try { this._kbCodeCache.set(kb, code); } catch (_) {}
      }
      return code;
    }

    _applyKeyBindingState(kb, flag) {
      if (this._isNullObject(kb)) return;
      const rawKb = this._unwrapRaw(kb);
      const targets = rawKb && rawKb !== kb ? [kb, rawKb] : [kb];
      const kbClass = this._resolveKeyBindingClass();
      const numFlag = flag ? 1 : 0;
      let resolvedCode = NaN;
      for (let i = 0; i < targets.length; i++) {
        const item = targets[i];
        if (!item) continue;
        try {
          if (typeof item.pressed === "boolean") item.pressed = flag;
          else if (typeof item.pressed === "number") item.pressed = numFlag;
        } catch (_) {}
        try {
          if (typeof item.$pressed === "boolean") item.$pressed = flag;
          else if (typeof item.$pressed === "number") item.$pressed = numFlag;
        } catch (_) {}
        if (!Number.isFinite(resolvedCode)) {
          resolvedCode = this._getCachedKeyBindingCode(item);
        }
      }
      if (Number.isFinite(resolvedCode)) {
        const primary = rawKb || kb;
        if (this._cachedKbSetStateNames === undefined) {
          const holder = kbClass || (primary && primary.constructor) || primary;
          const found = holder ? this._discoverMatchingMethodNames(holder, /^(?:\$)?(?:setKeyBindState|func_74510_a)\d*$/) : [];
          this._cachedKbSetStateNames = found;
        }
        if (this._cachedKbSetStateNames && this._cachedKbSetStateNames.length > 0) {
          if (kbClass) {
            this._callMethod(kbClass, this._cachedKbSetStateNames, [resolvedCode, flag]);
          } else if (primary && primary.constructor) {
            this._callMethod(primary.constructor, this._cachedKbSetStateNames, [resolvedCode, flag]);
          } else if (primary) {
            this._callMethod(primary, this._cachedKbSetStateNames, [resolvedCode, flag]);
          }
        }
      }
    }

    _applyMovementInputSneakClamp(miObj) {
      if (!miObj || typeof miObj !== "object") return;
      try {
        if ("sneak" in miObj) {
          const wasSneak = Boolean(miObj.sneak);
          miObj.sneak = typeof miObj.sneak === "number" ? 1 : true;
          if (!wasSneak) {
            if (typeof miObj.moveStrafe === "number") miObj.moveStrafe *= 0.3;
            if (typeof miObj.moveForward === "number") miObj.moveForward *= 0.3;
          }
        }
        if ("$sneak" in miObj) {
          const wasRawSneak = Boolean(miObj.$sneak);
          miObj.$sneak = typeof miObj.$sneak === "number" ? 1 : true;
          if (!wasRawSneak) {
            if (typeof miObj.$moveStrafe === "number") miObj.$moveStrafe *= 0.3;
            if (typeof miObj.$moveForward === "number") miObj.$moveForward *= 0.3;
            if (typeof miObj.$moveStrafing === "number") miObj.$moveStrafing *= 0.3;
          }
        }
      } catch (_) {}
    }

    _ensureSafewalkInputHook(player) {
      const p = player || this.getPlayer();
      const rawP = this.getRawPlayer();
      const api = this.getModAPI();
      const self = this;

      if (
        !this._swModApiHookInstalled &&
        api &&
        api.hooks &&
        api.hooks.methods &&
        api.util &&
        typeof api.util.getMethodFromPackage === "function"
      ) {
        const miTargets = [
          { pkg: "net.minecraft.util.MovementInputFromOptions", method: "updatePlayerMoveState" },
          { pkg: "net.minecraft.util.MovementInput", method: "updatePlayerMoveState" }
        ];
        let installedAny = false;
        for (let i = 0; i < miTargets.length; i++) {
          let mKey = null;
          try {
            mKey = api.util.getMethodFromPackage(miTargets[i].pkg, miTargets[i].method);
          } catch (_) {
            mKey = null;
          }
          if (!mKey) continue;
          const origFn = nyxTrack(api.hooks.methods[mKey]);
          if (typeof origFn !== "function" || origFn.__nyxSwModApiWrapped) continue;
          const wrappedFn = function nyxModApiUpdatePlayerMoveState(...args) {
            self._miWrapDepth = (self._miWrapDepth || 0) + 1;
            let res;
            try {
              res = origFn.apply(this, args);
            } finally {
              self._miWrapDepth = Math.max(0, (self._miWrapDepth || 1) - 1);
            }
            if (self._miWrapDepth === 0) {
              const targetMi = args && args[0] && typeof args[0] === "object" ? args[0] : this;
              const candidates = [targetMi, self._unwrapRaw(targetMi)].filter(Boolean);
              self._applyPostUpdatePlayerMoveState(candidates);
            }
            return res;
          };
          wrappedFn.__nyxSwModApiWrapped = true;
          api.hooks.methods[mKey] = nyxSafeHook(origFn, wrappedFn);
          installedAny = true;
        }
        if (installedAny) {
          this._swModApiHookInstalled = true;
        }
      }

      const wrapMovementInputObj = (mi) => {
        if (this._isNullObject(mi)) return;
        if (!this._swMiSeen && typeof WeakSet === "function") this._swMiSeen = new WeakSet();
        const miKey = this._unwrapRaw(mi) || mi;
        if (this._swMiSeen && typeof miKey === "object") {
          if (this._swMiSeen.has(miKey)) return;
          this._swMiSeen.add(miKey);
        }
        const rawMi = this._unwrapRaw(mi);
        const roots = rawMi && rawMi !== mi ? [rawMi, mi] : [mi];
        for (let r = 0; r < roots.length; r++) {
          let cur = roots[r];
          let depth = 0;
          while (cur && cur !== Object.prototype && depth < 8) {
            depth++;
            let propNames = [];
            try {
              propNames = Object.getOwnPropertyNames(cur);
            } catch (_) {}
            for (let k = 0; k < propNames.length; k++) {
              const fnName = propNames[k];
              if (!/^\$?updatePlayerMoveState\d*$/.test(fnName)) continue;
              try {
                const orig = cur[fnName];
                if (typeof orig === "function" && !orig.__nyxSwWrapped) {
                  const tOrigUpms = nyxTrack(orig);
                  const wrapped = function nyxUpdatePlayerMoveState() {
                    self._miWrapDepth = (self._miWrapDepth || 0) + 1;
                    let res;
                    try {
                      res = tOrigUpms.apply(this, arguments);
                    } finally {
                      self._miWrapDepth = Math.max(0, (self._miWrapDepth || 1) - 1);
                    }
                    if (self._miWrapDepth === 0 && this) {
                      const rawThis = self._unwrapRaw(this);
                      const candidates = rawThis && rawThis !== this ? [this, rawThis] : [this];
                      self._applyPostUpdatePlayerMoveState(candidates);
                    }
                    return res;
                  };
                  wrapped.__nyxSwWrapped = true;
                  cur[fnName] = nyxSafeHook(orig, wrapped);
                  this._kdWrappedPrototypes.push({ target: cur, prop: fnName, orig });
                }
              } catch (_) {}
            }
            try {
              cur = Object.getPrototypeOf(cur);
            } catch (_) {
              break;
            }
          }
        }
      };

      const nowMs = performance.now();
      const activePlayerRef = rawP || p || null;
      let activeMiRef = null;
      try {
        activeMiRef = activePlayerRef ? (activePlayerRef.movementInput || activePlayerRef.$movementInput || null) : null;
      } catch (_) {}
      const refsChanged = activePlayerRef !== this._swMiLastPlayerRef || activeMiRef !== this._swMiLastInputRef;
      if (!refsChanged && this._swMiLastRun && nowMs - this._swMiLastRun < 2500) return;
      this._swMiLastRun = nowMs;
      this._swMiLastPlayerRef = activePlayerRef;
      this._swMiLastInputRef = activeMiRef;
      const pList = [p, rawP].filter(Boolean);
      for (let i = 0; i < pList.length; i++) {
        const ent = pList[i];
        try { if (ent.movementInput) wrapMovementInputObj(ent.movementInput); } catch (_) {}
        try { if (ent.$movementInput) wrapMovementInputObj(ent.$movementInput); } catch (_) {}
      }
    }

    setSneaking(player, state) {
      const p = player || this.getPlayer();
      const rawP = this.getRawPlayer();
      this._safewalkForceSneak = Boolean(state);
      const flag = this._safewalkForceSneak || this.isManualSneakHeld();
      const numFlag = flag ? 1 : 0;
      if (this._safewalkForceSneak) {
        this._ensureSafewalkInputHook(p);
      }
      const targets = rawP && rawP !== p ? [p, rawP] : [p];

      for (let i = 0; i < targets.length; i++) {
        const ent = targets[i];
        if (!ent) continue;
        this._callMethod(ent, ["setSneaking"], [flag]);
        this._callMethod(ent, ["setFlag"], [1, flag]);
        try {
          if (typeof ent.sneaking === "boolean") ent.sneaking = flag;
          else if (typeof ent.sneaking === "number") ent.sneaking = numFlag;
        } catch (_) {}
        try {
          if (typeof ent.$sneaking === "boolean") ent.$sneaking = flag;
          else if (typeof ent.$sneaking === "number") ent.$sneaking = numFlag;
        } catch (_) {}
        try {
          const mi = ent.movementInput || ent.$movementInput;
          if (mi) {
            const rawMi = this._unwrapRaw(mi) || mi;
            const miList = rawMi !== mi ? [mi, rawMi] : [mi];
            for (let m = 0; m < miList.length; m++) {
              const inp = miList[m];
              if (!inp) continue;
              if (typeof inp.sneak === "boolean") inp.sneak = flag;
              else if (typeof inp.sneak === "number") inp.sneak = numFlag;
              if (typeof inp.$sneak === "boolean") inp.$sneak = flag;
              else if (typeof inp.$sneak === "number") inp.$sneak = numFlag;
            }
          }
        } catch (_) {}
      }

      const settings = this.getSettings();
      const mc = this.getMinecraft();
      const rawMc = this.getRawMinecraft();
      const kbCandidates = [];
      try {
        if (settings && settings.keyBindSneak) kbCandidates.push(settings.keyBindSneak);
      } catch (_) {}
      try {
        if (mc && mc.gameSettings && mc.gameSettings.keyBindSneak) kbCandidates.push(mc.gameSettings.keyBindSneak);
      } catch (_) {}
      try {
        const rGs = rawMc && (rawMc.gameSettings || rawMc.$gameSettings);
        if (rGs && (rGs.keyBindSneak || rGs.$keyBindSneak)) kbCandidates.push(rGs.keyBindSneak || rGs.$keyBindSneak);
      } catch (_) {}

      const kbClass = this._resolveKeyBindingClass();
      for (let i = 0; i < kbCandidates.length; i++) {
        const kb = kbCandidates[i];
        this._applyKeyBindingState(kb, flag);
        if (flag) {
          const code = this.num(kb, ["getKeyCode", "keyCode"], NaN);
          if (Number.isFinite(code)) {
            this._callMethod(kb, ["onTick"], [code]);
            if (kb.constructor) {
              this._callMethod(kb.constructor, ["onTick"], [code]);
            }
            if (kbClass) {
              this._callMethod(kbClass, ["onTick"], [code]);
            }
          }
        }
      }
    }

    getEntityDisplayName(entity) {
      if (!entity) return "Target";
      try {
        if (typeof entity.getCommandSenderName === "function") {
          const n = entity.getCommandSenderName();
          if (typeof n === "string" && n.length > 0) return n;
        }
      } catch (_) {}
      try {
        if (typeof entity.getName === "function") {
          const n = entity.getName();
          if (typeof n === "string" && n.length > 0) return n;
        }
      } catch (_) {}
      try {
        if (typeof entity.username === "string" && entity.username.length > 0) {
          return entity.username;
        }
      } catch (_) {}
      const meta = this.classifyEntity(entity);
      const id = this.getEntityId(entity);
      const prefix = meta.isPlayer ? "Player" : "Mob";
      return Number.isFinite(id) ? `${prefix} #${id}` : prefix;
    }

    isUsingItem(player) {
      const p = player || this.getPlayer();
      if (!p) return false;
      if (this.bool(p, ["isUsingItem", "usingItem"], false, "isUsingItem")) return true;
      const count = this.num(p, ["itemInUseCount", "useItemLeft"], 0, "itemInUseCount");
      if (count > 0) return true;
      const rawP = this.getRawPlayer();
      if (rawP && rawP !== p) {
        if (this.bool(rawP, ["isUsingItem", "usingItem"], false, "rawIsUsingItem")) return true;
        if (this.num(rawP, ["itemInUseCount", "useItemLeft"], 0, "rawItemInUseCount") > 0) return true;
      }
      return false;
    }

    isMiningBlock() {
      const mc = this.getMinecraft();
      const rawMc = this.getRawMinecraft();
      const api = this.getModAPI();
      const pcs = [
        mc && mc.playerController,
        rawMc && (rawMc.playerController || rawMc.$playerController),
        api && api.playerController
      ].filter(Boolean);
      for (let i = 0; i < pcs.length; i++) {
        const pc = pcs[i];
        if (this.bool(pc, ["isHittingBlock", "getIsHittingBlock"], false, "pcHittingBlock")) return true;
      }
      return false;
    }

    getMoveForward(player) {
      const p = player || this.getPlayer();
      if (!p) return this._keyState.w ? 1 : this._keyState.s ? -1 : 0;
      const mf = this.num(p, ["moveForward"], NaN, "moveForward");
      if (Number.isFinite(mf)) return mf;
      try {
        if (p.movementInput && typeof p.movementInput.moveForward === "number") {
          return p.movementInput.moveForward;
        }
      } catch (_) {}
      const rawP = this.getRawPlayer();
      if (rawP && rawP !== p) {
        const rmf = this.num(rawP, ["moveForward"], NaN, "rawMoveForward");
        if (Number.isFinite(rmf)) return rmf;
        try {
          if (rawP.movementInput && typeof rawP.movementInput.moveForward === "number") {
            return rawP.movementInput.moveForward;
          }
        } catch (_) {}
      }
      return this._keyState.w ? 1 : this._keyState.s ? -1 : 0;
    }

    getMoveStrafing(player) {
      const p = player || this.getPlayer();
      if (!p) return this._keyState.a ? 1 : this._keyState.d ? -1 : 0;
      const ms = this.num(p, ["moveStrafing"], NaN, "moveStrafing");
      if (Number.isFinite(ms)) return ms;
      try {
        if (p.movementInput && typeof p.movementInput.moveStrafe === "number") {
          return p.movementInput.moveStrafe;
        }
      } catch (_) {}
      return this._keyState.a ? 1 : this._keyState.d ? -1 : 0;
    }

    isJumpPhysicallyHeld() {
      return Boolean(this._keyState && this._keyState.space);
    }

    isForwardPhysicallyHeld() {
      return Boolean(this._keyState.w);
    }

    // Verified Minecraft 1.8.8 KeyBinding forward state update without corrupting movementInput fields
    setForwardKeyPressed(pressed) {
      const flag = Boolean(pressed);
      const settings = this.getSettings();
      const mc = this.getMinecraft();
      const kbCandidates = [];
      try {
        if (settings && settings.keyBindForward) kbCandidates.push(settings.keyBindForward);
      } catch (_) {}
      try {
        if (mc && mc.gameSettings && mc.gameSettings.keyBindForward) {
          kbCandidates.push(mc.gameSettings.keyBindForward);
        }
      } catch (_) {}

      for (let i = 0; i < kbCandidates.length; i++) {
        const kb = kbCandidates[i];
        try {
          if (typeof kb.pressed === "boolean") {
            kb.pressed = flag;
          }
        } catch (_) {}
        try {
          const code =
            typeof kb.getKeyCode === "function"
              ? kb.getKeyCode()
              : typeof kb.keyCode === "number"
              ? kb.keyCode
              : NaN;
          if (typeof kb.setKeyBindState === "function" && Number.isFinite(code)) {
            kb.setKeyBindState(code, flag);
          }
        } catch (_) {}
      }
    }

    // --------------------------------------------------------------------------
    // HOTBAR INVENTORY, SOUP DETECTION & NORMAL 1.8.8 ITEM-USE HELPERS
    // --------------------------------------------------------------------------
    _getTeaVMBackingArray(arrObj, depth = 0) {
      if (!arrObj || typeof arrObj !== "object" || depth > 4) return null;
      if (Array.isArray(arrObj)) return arrObj;
      const keys = ["data", "$data", "array", "$array", "elementData", "$elementData", "elements", "items"];
      for (let i = 0; i < keys.length; i++) {
        let sub = null;
        try { sub = arrObj[keys[i]]; } catch (_) {}
        if (!sub || sub === arrObj) continue;
        if (Array.isArray(sub)) return sub;
        if (typeof sub === "object") {
          const nested = this._getTeaVMBackingArray(sub, depth + 1);
          if (nested) return nested;
        }
      }
      // Scan TeaVM fields (both $-prefixed and unprefixed wrapper properties) for Java array backing JS Arrays
      try {
        const rawArrObj = this._unwrapRaw(arrObj) || arrObj;
        const targets = rawArrObj !== arrObj ? [rawArrObj, arrObj] : [arrObj];
        let fallbackArr = null;
        for (let t = 0; t < targets.length; t++) {
          const curTarget = targets[t];
          if (!curTarget || typeof curTarget !== "object") continue;
          const propNames = Object.getOwnPropertyNames(curTarget);
          for (let i = 0; i < propNames.length; i++) {
            const pn = propNames[i];
            if (pn === "prototype" || pn === "__proto__" || pn === "constructor") continue;
            let sub = null;
            try { sub = curTarget[pn]; } catch (_) {}
            if (!sub || sub === curTarget) continue;
            if (Array.isArray(sub)) {
              if (sub.length === 36 || sub.length >= 45) return sub;
              if (!fallbackArr && sub.length > 0) fallbackArr = sub;
            } else if (typeof sub === "object" && depth < 3) {
              const nested = this._getTeaVMBackingArray(sub, depth + 1);
              if (nested) {
                if (nested.length === 36 || nested.length >= 45) return nested;
                if (!fallbackArr && nested.length > 0) fallbackArr = nested;
              }
            }
          }
        }
        if (fallbackArr) return fallbackArr;
      } catch (_) {}
      return null;
    }

    _extractJavaArrayElement(arrObj, idx, depth = 0) {
      if (!arrObj || idx < 0 || depth > 4) return null;
      if (Array.isArray(arrObj)) {
        return idx < arrObj.length ? arrObj[idx] : null;
      }
      if (typeof arrObj === "object") {
        const backing = this._getTeaVMBackingArray(arrObj, depth);
        if (backing) {
          return idx < backing.length ? backing[idx] : null;
        }
        const getMethods = this._discoverMatchingMethodNames(arrObj, /^(?:\$)?(?:get|func_152756_b)\d*$/);
        if (getMethods.length > 0) {
          const gRes = this._callMethod(arrObj, getMethods, [idx]);
          if (gRes.ok && gRes.value !== undefined) return gRes.value;
        }
        if (typeof arrObj.get === "function") {
          try {
            return arrObj.get(idx);
          } catch (_) {}
        }
        if (typeof arrObj.$get === "function") {
          try {
            return arrObj.$get(idx);
          } catch (_) {}
        }
        try {
          if (idx in arrObj) return arrObj[idx];
        } catch (_) {}
      }
      return null;
    }

    _findMainInventoryArrayOnObject(invObj) {
      if (this._isNullObject(invObj) || typeof invObj !== "object") return null;
      const rawInv = this._unwrapRaw(invObj) || invObj;
      const targets = rawInv !== invObj ? [rawInv, invObj] : [rawInv];
      for (let t = 0; t < targets.length; t++) {
        const obj = targets[t];
        const mainRes = this._readField(obj, ["mainInventory", "field_70462_a"]);
        if (mainRes.ok && !this._isNullObject(mainRes.value)) {
          const backing = this._getTeaVMBackingArray(mainRes.value);
          if (backing && backing.length >= 36) return backing;
          return mainRes.value;
        }
        try {
          const keys = Object.getOwnPropertyNames(obj);
          for (let k = 0; k < keys.length; k++) {
            let val = null;
            try { val = obj[keys[k]]; } catch (_) {}
            if (this._isNullObject(val) || typeof val !== "object") continue;
            const backing = this._getTeaVMBackingArray(val);
            if (backing && backing.length === 36) {
              return backing;
            }
            // Check one level deeper for TeaVM array wrapper objects
            try {
              const subKeys = Object.getOwnPropertyNames(val);
              for (let sk = 0; sk < subKeys.length; sk++) {
                let subVal = null;
                try { subVal = val[subKeys[sk]]; } catch (_) {}
                if (Array.isArray(subVal) && subVal.length === 36) {
                  return subVal;
                }
              }
            } catch (_) {}
          }
        } catch (_) {}
      }
      return null;
    }

    _getInventoryObjects(player) {
      const p = player || this.getPlayer();
      const rawP = this.getRawPlayer();
      const api = this.getModAPI();
      const list = [];
      const seen = new Set();

      const addInv = (obj) => {
        if (this._isNullObject(obj)) return;
        const w = this._wrapProxy(obj) || obj;
        const r = this._unwrapRaw(obj) || obj;
        if (r && !seen.has(r)) {
          seen.add(r);
          list.push(r);
        }
        if (w && !seen.has(w)) {
          seen.add(w);
          list.push(w);
        }
      };

      const pList = rawP && rawP !== p ? [rawP, p] : [p];
      const nowInvScan = performance.now();
      const allowPlayerPropScan = !this._lastInvPropScanAt || nowInvScan - this._lastInvPropScanAt >= 800;
      for (let i = 0; i < pList.length; i++) {
        const pl = pList[i];
        if (!pl) continue;
        const invRes = this._readField(pl, ["inventory", "field_71071_by"]);
        if (invRes.ok) addInv(invRes.value);
        const getInv = this._callMethod(pl, ["getInventory"], []);
        if (getInv.ok) addInv(getInv.value);
        if (list.length === 0 && allowPlayerPropScan) {
          this._lastInvPropScanAt = nowInvScan;
          try {
            const pKeys = Object.getOwnPropertyNames(pl);
            for (let k = 0; k < pKeys.length; k++) {
              const kn = pKeys[k];
              if (kn.toLowerCase().includes("container")) continue;
              let val = null;
              try { val = pl[kn]; } catch (_) {}
              if (this._isNullObject(val) || typeof val !== "object" || val === pl) continue;
              if (kn.toLowerCase().includes("inventory") || kn.includes("71071")) {
                addInv(val);
              } else if (this._findMainInventoryArrayOnObject(val)) {
                addInv(val);
              }
            }
          } catch (_) {}
        }
      }

      if (api && api.inventory) addInv(api.inventory);
      try {
        if (api && api.player && api.player.inventory) addInv(api.player.inventory);
      } catch (_) {}

      // Reuse cached TeaVM InventoryPlayer across ModAPI Proxy refreshes; only reset on genuine entity change
      const curInvEntId = this.getEntityId(rawP || p);
      const rawOwnerChanged =
        (Number.isFinite(curInvEntId) && Number.isFinite(this._cachedInventoryEntId) && curInvEntId !== this._cachedInventoryEntId) ||
        (rawP && this._cachedInventoryRawOwner && typeof rawP.getRef !== "function" && typeof this._cachedInventoryRawOwner.getRef !== "function" && rawP !== this._cachedInventoryRawOwner);
      if (this._cachedInventoryPlayer && !this._isNullObject(this._cachedInventoryPlayer)) {
        if (!rawOwnerChanged) {
          addInv(this._cachedInventoryPlayer);
        } else {
          this._cachedInventoryPlayer = null;
          this._cachedMainInventoryArray = null;
          this._resolvedInvSlotKey = null;
        }
      }

      // TeaVM structural discovery: locate InventoryPlayer (object owning a 36-element ItemStack[] mainInventory array)
      let hasMainArr = Boolean(this._cachedMainInventoryArray && Array.isArray(this._cachedMainInventoryArray) && this._cachedMainInventoryArray.length >= 36);
      if (!hasMainArr) {
        for (let i = 0; i < list.length; i++) {
          const foundArr = this._findMainInventoryArrayOnObject(list[i]);
          if (foundArr) {
            this._cachedInventoryPlayer = this._unwrapRaw(list[i]) || list[i];
            this._cachedInventoryOwner = rawP || p;
            if (rawP && typeof rawP.getRef !== "function") this._cachedInventoryRawOwner = rawP;
            if (Number.isFinite(curInvEntId)) this._cachedInventoryEntId = curInvEntId;
            this._cachedMainInventoryArray = foundArr;
            hasMainArr = true;
            break;
          }
        }
      }

      const nowInv = performance.now();
      if (!hasMainArr && (!this._lastInvDeepScanAt || nowInv - this._lastInvDeepScanAt >= 1000)) {
        this._lastInvDeepScanAt = nowInv;
        for (let r = 0; r < pList.length && !hasMainArr; r++) {
          const ent = pList[r];
          if (!ent || typeof ent !== "object") continue;
          let keys = [];
          try { keys = Object.getOwnPropertyNames(ent); } catch (_) {}
          for (let k = 0; k < keys.length; k++) {
            let cand = null;
            try { cand = ent[keys[k]]; } catch (_) {}
            if (this._isNullObject(cand) || typeof cand !== "object" || cand === ent) continue;
            const rawCand = this._unwrapRaw(cand) || cand;
            if (!rawCand || typeof rawCand !== "object" || rawCand === ent || rawCand === rawP) continue;
            const foundArr = this._findMainInventoryArrayOnObject(rawCand);
            if (foundArr) {
              addInv(rawCand);
              addInv(cand);
              this._cachedInventoryPlayer = rawCand;
              this._cachedInventoryOwner = rawP || p;
              if (rawP && typeof rawP.getRef !== "function") this._cachedInventoryRawOwner = rawP;
              if (Number.isFinite(curInvEntId)) this._cachedInventoryEntId = curInvEntId;
              this._cachedMainInventoryArray = foundArr;
              hasMainArr = true;
              break;
            }
          }
        }
      }

      return list;
    }

    _resolveInventoryCurrentItemKey(rawInv) {
      if (!rawInv || typeof rawInv !== "object") return null;
      if (this._resolvedInvSlotKey && typeof rawInv[this._resolvedInvSlotKey] === "number") {
        const cachedVal = rawInv[this._resolvedInvSlotKey];
        if (Number.isInteger(cachedVal) && cachedVal >= 0 && cachedVal <= 8) {
          return this._resolvedInvSlotKey;
        }
      }
      const explicitKeys = ["currentItem", "$currentItem", "field_70461_c", "$field_70461_c"];
      for (let i = 0; i < explicitKeys.length; i++) {
        const k = explicitKeys[i];
        try {
          if (typeof rawInv[k] === "number" && Number.isInteger(rawInv[k]) && rawInv[k] >= 0 && rawInv[k] <= 8) {
            this._resolvedInvSlotKey = k;
            return k;
          }
        } catch (_) {}
      }

      // TeaVM minified currentItem discovery on InventoryPlayer (only integer field in 0..8, excluding timesChanged)
      let keys = [];
      try { keys = Object.getOwnPropertyNames(rawInv); } catch (_) {}
      const candidates = [];
      for (let i = 0; i < keys.length; i++) {
        const k = keys[i];
        if (!k.startsWith("$")) continue;
        let v = NaN;
        try { v = rawInv[k]; } catch (_) {}
        if (typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 8) {
          candidates.push({ key: k, val: v });
        }
      }
      if (candidates.length === 1) {
        this._resolvedInvSlotKey = candidates[0].key;
        return candidates[0].key;
      }
      if (candidates.length > 1) {
        // Cross-check against held item in mainInventory[0..8] if available
        const mainArr = this._findMainInventoryArrayOnObject(rawInv);
        const p = this.getPlayer();
        const rawP = this.getRawPlayer();
        let heldRaw = null;
        const pTargets = rawP && rawP !== p ? [rawP, p] : [p];
        for (let t = 0; t < pTargets.length && !heldRaw; t++) {
          if (!pTargets[t]) continue;
          const hRes = this._callMethod(pTargets[t], ["getHeldItem", "func_70694_bm", "getCurrentEquippedItem"], []);
          if (hRes.ok && !this._isNullObject(hRes.value)) {
            heldRaw = this._unwrapRaw(hRes.value) || hRes.value;
          }
        }
        if (heldRaw && mainArr) {
          for (let c = 0; c < candidates.length; c++) {
            const slotIdx = candidates[c].val;
            const stAtSlot = this._extractJavaArrayElement(mainArr, slotIdx);
            const rawAtSlot = this._unwrapRaw(stAtSlot) || stAtSlot;
            if (rawAtSlot && rawAtSlot === heldRaw) {
              this._resolvedInvSlotKey = candidates[c].key;
              return candidates[c].key;
            }
          }
        }
        // Prefer field whose value is > 1 (not a 0/1 TeaVM boolean like inventoryChanged)
        for (let c = 0; c < candidates.length; c++) {
          if (candidates[c].val >= 2 && candidates[c].val <= 8) {
            this._resolvedInvSlotKey = candidates[c].key;
            return candidates[c].key;
          }
        }
        this._resolvedInvSlotKey = candidates[0].key;
        return candidates[0].key;
      }
      return null;
    }

    getCurrentHotbarSlot(player) {
      const invList = this._getInventoryObjects(player);
      for (let i = 0; i < invList.length; i++) {
        const inv = invList[i];
        const slot = this.num(inv, ["currentItem", "field_70461_c"], NaN, "invCurrentItem");
        if (Number.isFinite(slot) && slot >= 0 && slot <= 8) {
          return Math.floor(slot);
        }
        const rawInv = this._unwrapRaw(inv) || inv;
        const slotKey = this._resolveInventoryCurrentItemKey(rawInv);
        if (slotKey && typeof rawInv[slotKey] === "number") {
          const val = rawInv[slotKey];
          if (Number.isFinite(val) && val >= 0 && val <= 8) {
            return Math.floor(val);
          }
        }
      }
      return 0;
    }

    _syncHeldSlotWithController() {
      const pc = this.getRawPlayerController() || this.getPlayerController();
      if (!pc) return;
      if (!this._pcSyncSlotCache && typeof WeakMap === "function") {
        this._pcSyncSlotCache = new WeakMap();
      }
      let proto = null;
      try { proto = Object.getPrototypeOf(pc); } catch (_) {}
      const key = proto && (typeof proto === "object" || typeof proto === "function") ? proto : pc;
      let syncList = this._pcSyncSlotCache && key ? this._pcSyncSlotCache.get(key) : null;
      if (!syncList) {
        const syncNames = this._discoverMatchingMethodNames(pc, /^(?:\$)?(?:syncCurrentPlayItem|func_78750_j)\d*$/);
        syncList = syncNames.length > 0 ? syncNames : ["syncCurrentPlayItem", "func_78750_j"];
        if (this._pcSyncSlotCache && key) this._pcSyncSlotCache.set(key, syncList);
      }
      this._callMethod(pc, syncList, []);
    }

    setHotbarSlot(slot, player) {
      const targetSlot = Math.max(0, Math.min(8, Math.floor(Number(slot) || 0)));
      const invList = this._getInventoryObjects(player);
      const slotFields = ["currentItem", "$currentItem", "field_70461_c", "$field_70461_c"];
      let changed = false;

      for (let i = 0; i < invList.length; i++) {
        const inv = invList[i];
        if (!inv) continue;
        for (let f = 0; f < slotFields.length; f++) {
          const key = slotFields[f];
          try {
            if (typeof inv[key] === "number") {
              inv[key] = targetSlot;
              changed = true;
            }
          } catch (_) {}
        }
        const rawInv = this._unwrapRaw(inv) || inv;
        const resolvedKey = this._resolveInventoryCurrentItemKey(rawInv);
        if (resolvedKey) {
          try {
            if (typeof rawInv[resolvedKey] === "number") {
              rawInv[resolvedKey] = targetSlot;
              changed = true;
            }
          } catch (_) {}
        }
      }

      if (changed) {
        this._lastSyncedControllerSlot = targetSlot;
        this._syncHeldSlotWithController();
      }

      return changed;
    }

    _harvestInventoryFromSlotObject(slotObj) {
      if (this._cachedInventoryPlayer && this._cachedMainInventoryArray) return;
      if (this._isNullObject(slotObj) || typeof slotObj !== "object") return;
      const rSlot = this._unwrapRaw(slotObj) || slotObj;
      try {
        const invRes = this._readField(rSlot, ["inventory", "field_75224_c"]);
        if (invRes.ok && !this._isNullObject(invRes.value) && typeof invRes.value === "object") {
          const foundArr = this._findMainInventoryArrayOnObject(invRes.value);
          if (foundArr) {
            this._cachedInventoryPlayer = this._unwrapRaw(invRes.value) || invRes.value;
            this._cachedMainInventoryArray = foundArr;
            return;
          }
        }
        const keys = Object.getOwnPropertyNames(rSlot);
        for (let k = 0; k < keys.length; k++) {
          let prop = null;
          try { prop = rSlot[keys[k]]; } catch (_) {}
          if (this._isNullObject(prop) || typeof prop !== "object" || prop === rSlot) continue;
          const foundArr = this._findMainInventoryArrayOnObject(prop);
          if (foundArr) {
            this._cachedInventoryPlayer = this._unwrapRaw(prop) || prop;
            this._cachedMainInventoryArray = foundArr;
            return;
          }
        }
      } catch (_) {}
    }

    _extractStackFromSlotObject(slotObj) {
      if (this._isNullObject(slotObj)) return null;
      const rSlot = this._unwrapRaw(slotObj) || slotObj;
      const wSlot = this._wrapProxy(slotObj) || slotObj;
      this._harvestInventoryFromSlotObject(rSlot);
      if (!this._slotAccessorCache && typeof WeakMap === "function") {
        this._slotAccessorCache = new WeakMap();
      }
      const sList = rSlot !== wSlot ? [rSlot, wSlot] : [rSlot];
      for (let i = 0; i < sList.length; i++) {
        const sObj = sList[i];
        if (!sObj || typeof sObj !== "object") continue;
        let proto = null;
        try { proto = Object.getPrototypeOf(sObj); } catch (_) {}
        const cacheKey = proto && (typeof proto === "object" || typeof proto === "function") ? proto : sObj;
        const cachedAcc = this._slotAccessorCache && cacheKey ? this._slotAccessorCache.get(cacheKey) : null;
        if (cachedAcc) {
          if (cachedAcc.type === "method") {
            const res = this._callMethod(sObj, cachedAcc.names, []);
            return res.ok && !this._isNullObject(res.value) ? res.value : null;
          }
          if (cachedAcc.type === "field") {
            const res = this._readField(sObj, cachedAcc.names);
            return res.ok && !this._isNullObject(res.value) ? res.value : null;
          }
          if (cachedAcc.type === "fn") {
            try {
              const ret = sObj[cachedAcc.key]();
              return !this._isNullObject(ret) ? ret : null;
            } catch (_) {
              return null;
            }
          }
          if (cachedAcc.type === "prop") {
            try {
              const ret = sObj[cachedAcc.key];
              return !this._isNullObject(ret) ? ret : null;
            } catch (_) {
              return null;
            }
          }
        }

        const getStMethods = this._discoverMatchingMethodNames(sObj, /^(?:\$)?(?:getStack|func_75211_c)\d*$/);
        const methodNames = getStMethods.length > 0 ? getStMethods : ["getStack", "func_75211_c"];
        const stRes = this._callMethod(sObj, methodNames, []);
        if (stRes.ok) {
          if (this._slotAccessorCache && cacheKey) {
            this._slotAccessorCache.set(cacheKey, { type: "method", names: methodNames });
          }
          if (!this._isNullObject(stRes.value)) return stRes.value;
          continue;
        }
        const fSt = this._readField(sObj, ["stack", "field_75224_c"]);
        if (fSt.ok) {
          if (this._slotAccessorCache && cacheKey) {
            this._slotAccessorCache.set(cacheKey, { type: "field", names: ["stack", "field_75224_c"] });
          }
          if (!this._isNullObject(fSt.value)) return fSt.value;
          continue;
        }
        // Discover 0-arg TeaVM minified Slot.getStack() method returning an ItemStack (rate-limited per Slot prototype)
        if (!this._slotProbedPrototypes && typeof WeakSet === "function") {
          this._slotProbedPrototypes = new WeakSet();
        }
        if (this._slotProbedPrototypes && cacheKey && this._slotProbedPrototypes.has(cacheKey)) {
          continue;
        }
        if (this._slotProbedPrototypes && cacheKey) {
          try { this._slotProbedPrototypes.add(cacheKey); } catch (_) {}
        }
        try {
          const keys = Object.getOwnPropertyNames(sObj);
          for (let k = 0; k < keys.length; k++) {
            const kn = keys[k];
            if (kn === "constructor" || kn === "getRef" || kn === "toString" || kn === "valueOf") continue;
            const knLower = kn.toLowerCase();
            if (knLower.includes("decr") || knLower.includes("put") || knLower.includes("change") || knLower.includes("pickup")) continue;
            let prop = null;
            try { prop = sObj[kn]; } catch (_) {}
            if (typeof prop === "function" && prop.length === 0) {
              try {
                const ret = prop.call(sObj);
                if (!this._isNullObject(ret) && typeof ret === "object" && ret !== sObj) {
                  const rCls = this._getTeaVMJavaClassName(ret).toLowerCase();
                  if (rCls.includes("itemstack") || this._inspectItemStack(ret) !== null) {
                    if (this._slotAccessorCache && cacheKey) {
                      this._slotAccessorCache.set(cacheKey, { type: "fn", key: kn });
                    }
                    return ret;
                  }
                }
              } catch (_) {}
              continue;
            }
            if (this._isNullObject(prop) || typeof prop !== "object" || prop === sObj) continue;
            const cls = this._getTeaVMJavaClassName(prop).toLowerCase();
            if (cls.includes("itemstack") || this._inspectItemStack(prop) !== null) {
              if (this._slotAccessorCache && cacheKey) {
                this._slotAccessorCache.set(cacheKey, { type: "prop", key: kn });
              }
              return prop;
            }
          }
        } catch (_) {}
      }
      return null;
    }

    getHotbarStack(slot, player) {
      const p = player || this.getPlayer();
      const rawP = this.getRawPlayer();
      if (!p && !rawP) return null;
      const idx = Math.max(0, Math.min(8, Math.floor(slot)));
      const curSlot = this.getCurrentHotbarSlot(p || rawP);
      const entId = this.getEntityId(rawP || p);
      const isTrueRawP = Boolean(rawP && typeof rawP.getRef !== "function");
      const containerChanged =
        (Number.isFinite(entId) && Number.isFinite(this._cachedContainerEntId) && entId !== this._cachedContainerEntId) ||
        (isTrueRawP && this._cachedContainerRawPlayer && rawP !== this._cachedContainerRawPlayer);

      if (containerChanged) {
        this._cachedHotbarSlotObjects = new Array(9).fill(null);
        this._cachedPlayerContainer = null;
        this._cachedRawPlayerContainer = null;
        this._cachedInventoryPlayer = null;
        this._cachedMainInventoryArray = null;
        this._resolvedInvSlotKey = null;
        this._lastContainerDeepScanAt = 0;
      }
      if (Number.isFinite(entId)) this._cachedContainerEntId = entId;
      if (isTrueRawP) this._cachedContainerRawPlayer = rawP;
      if (!Array.isArray(this._cachedHotbarSlotObjects)) {
        this._cachedHotbarSlotObjects = new Array(9).fill(null);
      }

      const cacheSlotObj = (hotbarIdx, slotObj) => {
        if (!this._isNullObject(slotObj) && hotbarIdx >= 0 && hotbarIdx <= 8) {
          const rawSlotObj = this._unwrapRaw(slotObj) || slotObj;
          this._cachedHotbarSlotObjects[hotbarIdx] = rawSlotObj;
          this._harvestInventoryFromSlotObject(rawSlotObj);
        }
      };

      const readSlotFromContainer = (containerObj, slotIndex, hotbarIdx = -1, markVerified = false) => {
        if (this._isNullObject(containerObj)) return null;
        const rCont = this._unwrapRaw(containerObj) || containerObj;
        const wCont = this._wrapProxy(containerObj) || containerObj;
        const contList = rCont !== wCont ? [rCont, wCont] : [rCont];
        for (let i = 0; i < contList.length; i++) {
          const cont = contList[i];
          const getSlotMethods = this._discoverMatchingMethodNames(cont, /^(?:\$)?(?:getSlot|func_75139_a)\d*$/);
          const slotRes = this._callMethod(cont, getSlotMethods.length > 0 ? getSlotMethods : ["getSlot", "func_75139_a"], [slotIndex]);
          if (slotRes.ok && !this._isNullObject(slotRes.value)) {
            cacheSlotObj(hotbarIdx, slotRes.value);
            if (markVerified) {
              this._cachedPlayerContainer = wCont;
              this._cachedRawPlayerContainer = rCont;
            }
            const st = this._extractStackFromSlotObject(slotRes.value);
            if (!this._isNullObject(st)) return st;
          }
          const slotsRes = this._readField(cont, ["inventorySlots", "field_75151_b"]);
          if (slotsRes.ok && !this._isNullObject(slotsRes.value)) {
            const slotObj = this._extractJavaArrayElement(slotsRes.value, slotIndex);
            if (!this._isNullObject(slotObj)) {
              cacheSlotObj(hotbarIdx, slotObj);
              if (markVerified) {
                this._cachedPlayerContainer = wCont;
                this._cachedRawPlayerContainer = rCont;
              }
              const st = this._extractStackFromSlotObject(slotObj);
              if (!this._isNullObject(st)) return st;
            }
          }
          // TeaVM minified Container.inventorySlots ArrayList scan (45 slots in ContainerPlayer)
          try {
            const cKeys = Object.getOwnPropertyNames(cont);
            for (let k = 0; k < cKeys.length; k++) {
              let val = null;
              try { val = cont[cKeys[k]]; } catch (_) {}
              if (this._isNullObject(val) || typeof val !== "object") continue;
              const backing = this._getTeaVMBackingArray(val);
              if (backing && backing.length >= 45) {
                const slotObj = backing[slotIndex];
                if (!this._isNullObject(slotObj)) {
                  cacheSlotObj(hotbarIdx, slotObj);
                  if (markVerified) {
                    this._cachedPlayerContainer = wCont;
                    this._cachedRawPlayerContainer = rCont;
                  }
                  const st = this._extractStackFromSlotObject(slotObj);
                  if (!this._isNullObject(st)) return st;
                }
              }
            }
          } catch (_) {}
        }
        return null;
      };

      // 0a. Fast-path cached 36-element InventoryPlayer.mainInventory backing array (always live even after GUI closes)
      if (this._cachedMainInventoryArray && Array.isArray(this._cachedMainInventoryArray) && this._cachedMainInventoryArray.length >= 36) {
        const directArrItem = this._cachedMainInventoryArray[idx];
        if (this._isNullObject(directArrItem)) return null;
        return this._wrapProxy(directArrItem) || directArrItem;
      }

      // 0b. Fast-path cached raw ContainerPlayer Slot object (persists permanently after inventory GUI closes)
      if (this._cachedHotbarSlotObjects[idx]) {
        const cachedSt = this._extractStackFromSlotObject(this._cachedHotbarSlotObjects[idx]);
        if (!this._isNullObject(cachedSt)) return this._wrapProxy(cachedSt) || cachedSt;
      }

      // 1. Query active GuiContainer screen's inventorySlots if open (captures & caches all 9 hotbar Slot objects)
      const screenInfo = this.getOpenContainerScreenInfo(false);
      if (screenInfo && (screenInfo.rawContainer || screenInfo.wrappedContainer)) {
        const targetCont = screenInfo.rawContainer || screenInfo.wrappedContainer;
        if (screenInfo.isPlayerInventory) {
          this._cachedPlayerContainer = screenInfo.wrappedContainer || targetCont;
          this._cachedRawPlayerContainer = screenInfo.rawContainer || targetCont;
        }
        const st = readSlotFromContainer(targetCont, 36 + idx, idx, screenInfo.isPlayerInventory);
        if (!this._isNullObject(st)) return this._wrapProxy(st) || st;
      }

      // 2. Query InventoryPlayer methods & TeaVM 36-element mainInventory arrays
      const invList = this._getInventoryObjects(p || rawP);
      if (this._cachedMainInventoryArray) {
        const directCached = this._extractJavaArrayElement(this._cachedMainInventoryArray, idx);
        if (!this._isNullObject(directCached)) return this._wrapProxy(directCached) || directCached;
      }
      for (let i = 0; i < invList.length; i++) {
        const inv = invList[i];
        const mainArr = this._findMainInventoryArrayOnObject(inv);
        if (mainArr) {
          this._cachedMainInventoryArray = mainArr;
          const item = this._extractJavaArrayElement(mainArr, idx);
          if (!this._isNullObject(item)) return this._wrapProxy(item) || item;
        }
        const stackMethods = this._discoverMatchingMethodNames(inv, /^(?:\$)?(?:getStackInSlot|func_70301_a)\d*$/);
        const stackRes = this._callMethod(inv, stackMethods.length > 0 ? stackMethods : ["getStackInSlot", "func_70301_a"], [idx]);
        if (stackRes.ok && !this._isNullObject(stackRes.value)) {
          return this._wrapProxy(stackRes.value) || stackRes.value;
        }
      }

      // 3. Direct held-item shortcut when querying the active hotbar slot
      if (idx === curSlot) {
        const pList = rawP && rawP !== p ? [rawP, p] : [p];
        for (let i = 0; i < pList.length; i++) {
          if (!pList[i]) continue;
          const heldMethods = this._discoverMatchingMethodNames(pList[i], /^(?:\$)?(?:getHeldItem|func_70694_bm|getCurrentEquippedItem)\d*$/);
          const heldRes = this._callMethod(pList[i], heldMethods.length > 0 ? heldMethods : ["getHeldItem", "func_70694_bm", "getCurrentEquippedItem"], []);
          if (heldRes.ok && !this._isNullObject(heldRes.value)) {
            return this._wrapProxy(heldRes.value) || heldRes.value;
          }
        }
      }

      // 4. Query verified cached ContainerPlayer captured earlier
      if (this._cachedRawPlayerContainer) {
        const st = readSlotFromContainer(this._cachedRawPlayerContainer, 36 + idx, idx, false);
        if (!this._isNullObject(st)) return this._wrapProxy(st) || st;
      }
      if (this._cachedPlayerContainer && this._cachedPlayerContainer !== this._cachedRawPlayerContainer) {
        const st = readSlotFromContainer(this._cachedPlayerContainer, 36 + idx, idx, false);
        if (!this._isNullObject(st)) return this._wrapProxy(st) || st;
      }

      // 5. Discover ContainerPlayer directly on player entity (fast named fields first, rate-limited container reflection)
      const pList = rawP && rawP !== p ? [rawP, p] : [p];
      const nowNamedCont = performance.now();
      if (!this._lastNamedContScanAt || nowNamedCont - this._lastNamedContScanAt >= 250) {
        this._lastNamedContScanAt = nowNamedCont;
        for (let i = 0; i < pList.length; i++) {
          const pl = pList[i];
          if (!pl) continue;
          const contFields = ["inventoryContainer", "field_71069_bz", "openContainer", "field_71070_bA"];
          for (let c = 0; c < contFields.length; c++) {
            const cRes = this._readField(pl, [contFields[c]]);
            if (cRes.ok && !this._isNullObject(cRes.value)) {
              const st = readSlotFromContainer(cRes.value, 36 + idx, idx, true);
              if (!this._isNullObject(st)) return this._wrapProxy(st) || st;
            }
          }
        }
      }

      const nowCont = performance.now();
      if (!this._lastContainerDeepScanAt || nowCont - this._lastContainerDeepScanAt >= 1000) {
        this._lastContainerDeepScanAt = nowCont;
        for (let i = 0; i < pList.length; i++) {
          const pl = pList[i];
          if (!pl) continue;
          try {
            const pKeys = Object.getOwnPropertyNames(pl);
            for (let k = 0; k < pKeys.length; k++) {
              const kn = pKeys[k];
              let val = null;
              try { val = pl[kn]; } catch (_) {}
              if (this._isNullObject(val) || typeof val !== "object" || val === pl) continue;
              const rawVal = this._unwrapRaw(val) || val;
              const cls = this._getTeaVMJavaClassName(rawVal).toLowerCase();
              let has45Slots = false;
              if (
                !kn.toLowerCase().includes("container") &&
                !kn.includes("71069") &&
                !kn.includes("71070") &&
                !cls.includes("containerplayer")
              ) {
                try {
                  const subKeys = Object.getOwnPropertyNames(rawVal);
                  for (let sk = 0; sk < subKeys.length; sk++) {
                    let sv = null;
                    try { sv = rawVal[subKeys[sk]]; } catch (_) {}
                    if (!sv || typeof sv !== "object") continue;
                    const bArr = this._getTeaVMBackingArray(sv, 1);
                    if (bArr && bArr.length >= 45 && bArr.length <= 128) {
                      has45Slots = true;
                      break;
                    }
                  }
                } catch (_) {}
              }
              if (
                has45Slots ||
                kn.toLowerCase().includes("container") ||
                kn.includes("71069") ||
                kn.includes("71070") ||
                cls.includes("containerplayer")
              ) {
                const st = readSlotFromContainer(rawVal, 36 + idx, idx, true);
                if (!this._isNullObject(st)) return this._wrapProxy(st) || st;
              }
            }
          } catch (_) {}
        }
      }

      return null;
    }

    _inspectItemStack(stack) {
      if (this._isNullObject(stack)) return null;
      const wrappedStack = this._wrapProxy(stack) || stack;
      const rawStack = this._unwrapRaw(stack) || stack;
      const stackCandidates = wrappedStack !== rawStack ? [wrappedStack, rawStack] : [wrappedStack];

      let count = NaN;
      if (this._resolvedStackCountKey) {
        for (let i = 0; i < stackCandidates.length; i++) {
          const s = stackCandidates[i];
          if (!s || typeof s !== "object") continue;
          let cv = NaN;
          try { cv = s[this._resolvedStackCountKey]; } catch (_) {}
          if (typeof cv === "number" && Number.isFinite(cv)) {
            count = cv;
            break;
          }
        }
      }
      if (!Number.isFinite(count)) {
        for (let i = 0; i < stackCandidates.length; i++) {
          const s = stackCandidates[i];
          if (!s || typeof s !== "object") continue;
          const directKeys = ["stackSize", "$stackSize", "field_77994_a", "$field_77994_a"];
          for (let dk = 0; dk < directKeys.length; dk++) {
            let dv = NaN;
            try { dv = s[directKeys[dk]]; } catch (_) {}
            if (typeof dv === "number" && Number.isFinite(dv)) {
              count = dv;
              this._resolvedStackCountKey = directKeys[dk];
              break;
            }
          }
          if (Number.isFinite(count)) break;
          const c = this.num(s, ["stackSize", "getStackSize", "field_77994_a"], NaN);
          if (Number.isFinite(c)) {
            count = c;
            break;
          }
        }
      }
      if (!Number.isFinite(count)) {
        for (let i = 0; i < stackCandidates.length; i++) {
          const s = stackCandidates[i];
          if (!s || typeof s !== "object") continue;
          let sKeys = [];
          try { sKeys = Object.getOwnPropertyNames(s); } catch (_) {}
          for (let k = 0; k < sKeys.length; k++) {
            const kName = sKeys[k];
            if (!kName.startsWith("$")) continue;
            let v = NaN;
            try { v = s[kName]; } catch (_) {}
            if (typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 64) {
              count = v;
              this._resolvedStackCountKey = kName;
              this._resolvedNumKeys["stackSize"] = [{ key: kName, isFn: false }];
              break;
            }
          }
          if (Number.isFinite(count)) break;
        }
      }
      if (Number.isFinite(count) && count <= 0) return null;

      let itemObj = null;
      if (this._resolvedStackItemKey) {
        for (let i = 0; i < stackCandidates.length && !itemObj; i++) {
          const s = stackCandidates[i];
          if (!s || typeof s !== "object") continue;
          let iv = null;
          try { iv = s[this._resolvedStackItemKey]; } catch (_) {}
          if (!this._isNullObject(iv) && typeof iv === "object" && iv !== s) {
            itemObj = iv;
          }
        }
      }
      for (let i = 0; i < stackCandidates.length && !itemObj; i++) {
        const s = stackCandidates[i];
        const itemMethods = this._discoverMatchingMethodNames(s, /^(?:\$)?(?:getItem|func_77973_b)\d*$/);
        const res = this._callMethod(s, itemMethods.length > 0 ? itemMethods : ["getItem", "func_77973_b"], []);
        if (res.ok && !this._isNullObject(res.value)) {
          itemObj = res.value;
        }
        if (!itemObj) {
          const fRes = this._readField(s, ["item", "theItem", "field_151002_e"]);
          if (fRes.ok && !this._isNullObject(fRes.value)) {
            itemObj = fRes.value;
          }
        }
        // TeaVM field scan fallback: inspect object properties on ItemStack for Item/ItemBlock/ItemCloth instance
        if (!itemObj && s && typeof s === "object") {
          try {
            const sKeys = Object.getOwnPropertyNames(s);
            for (let k = 0; k < sKeys.length; k++) {
              const kn = sKeys[k];
              const cand = s[kn];
              if (this._isNullObject(cand) || typeof cand !== "object" || cand === s) continue;
              const clsName = this._getTeaVMJavaClassName(cand).toLowerCase();
              const hasItemMethods =
                this._discoverMatchingMethodNames(
                  cand,
                  /^(?:\$)?(?:getUnlocalizedName|getBlock|func_77667_c|func_77658_a|func_150939_a)\d*$/
                ).length > 0;
              if (
                clsName.includes("item") ||
                clsName.includes("block") ||
                hasItemMethods ||
                typeof cand.getUnlocalizedName === "function" ||
                typeof cand.$getUnlocalizedName === "function" ||
                typeof cand.getBlock === "function" ||
                typeof cand.$getBlock === "function"
              ) {
                itemObj = cand;
                if (kn.startsWith("$")) this._resolvedStackItemKey = kn;
                break;
              }
            }
          } catch (_) {}
        }
      }

      if (!Number.isFinite(count)) {
        if (!itemObj) return null;
        count = 1;
      }

      const wrappedItem = itemObj ? this._wrapProxy(itemObj) || itemObj : null;
      const rawItem = itemObj ? this._unwrapRaw(itemObj) || itemObj : null;
      const itemCandidates =
        wrappedItem && rawItem && wrappedItem !== rawItem
          ? [wrappedItem, rawItem]
          : wrappedItem
          ? [wrappedItem]
          : [];

      let unlocName = "";
      for (let i = 0; i < stackCandidates.length && !unlocName; i++) {
        if (!this._cachedStackUnlocNames) {
          const uMethods = this._discoverMatchingMethodNames(stackCandidates[i], /^(?:\$)?(?:getUnlocalizedName|func_77977_a)\d*$/);
          this._cachedStackUnlocNames = uMethods.length > 0 ? uMethods : ["getUnlocalizedName", "func_77977_a"];
        }
        const res = this._callMethod(stackCandidates[i], this._cachedStackUnlocNames, []);
        if (res.ok && typeof res.value === "string" && res.value.length > 0) {
          unlocName = res.value;
        }
      }
      for (let i = 0; i < itemCandidates.length && !unlocName; i++) {
        if (!this._cachedItemUnlocNames) {
          const uMethods = this._discoverMatchingMethodNames(itemCandidates[i], /^(?:\$)?(?:getUnlocalizedName|func_77667_c|func_77658_a)\d*$/);
          this._cachedItemUnlocNames = uMethods.length > 0 ? uMethods : ["getUnlocalizedName", "getUnlocalizedName0", "getUnlocalizedName1", "func_77667_c", "func_77658_a"];
        }
        const searchNames = this._cachedItemUnlocNames;
        const stackArgs = wrappedStack && wrappedStack !== rawStack ? [rawStack, wrappedStack] : [rawStack];
        for (let sa = 0; sa < stackArgs.length && !unlocName; sa++) {
          const res = this._callMethod(itemCandidates[i], searchNames, [stackArgs[sa]]);
          if (res.ok && typeof res.value === "string" && res.value.length > 0) {
            unlocName = res.value;
            break;
          }
        }
        if (unlocName) break;
        const resNoArg = this._callMethod(itemCandidates[i], searchNames, []);
        if (resNoArg.ok && typeof resNoArg.value === "string" && resNoArg.value.length > 0) {
          unlocName = resNoArg.value;
          break;
        }
        const fUnloc = this._readField(itemCandidates[i], ["unlocalizedName", "field_77774_b"]);
        if (fUnloc.ok && typeof fUnloc.value === "string" && fUnloc.value.length > 0) {
          unlocName = fUnloc.value;
          break;
        }
      }
      let displayName = "";
      for (let i = 0; i < stackCandidates.length && !displayName; i++) {
        const s = stackCandidates[i];
        if (!this._cachedStackDisplayNames) {
          const dMethods = this._discoverMatchingMethodNames(s, /^(?:\$)?(?:getDisplayName|func_82833_r)\d*$/);
          this._cachedStackDisplayNames = dMethods.length > 0 ? dMethods : ["getDisplayName", "func_82833_r"];
        }
        const res = this._callMethod(s, this._cachedStackDisplayNames, []);
        if (res.ok && typeof res.value === "string" && res.value.length > 0) {
          displayName = res.value;
        } else {
          const fRes = this._readField(s, ["displayName", "field_82840_q"]);
          if (fRes.ok && typeof fRes.value === "string" && fRes.value.length > 0) {
            displayName = fRes.value;
          }
        }
      }
      if (!unlocName && displayName) unlocName = displayName;

      return {
        count,
        wrappedStack,
        rawStack,
        itemObj: wrappedItem || rawItem,
        itemCandidates,
        unlocName,
        displayName
      };
    }

    isValidSoupStack(stack) {
      const info = this._inspectItemStack(stack);
      if (!info) return false;

      if (!this._soupItemCache && typeof WeakMap === "function") {
        this._soupItemCache = new WeakMap();
      }
      if (!this._soupNameCache) {
        this._soupNameCache = new Map();
      }
      const primaryItem = info.itemCandidates && info.itemCandidates[0];
      const rawItem = primaryItem ? (this._unwrapRaw(primaryItem) || primaryItem) : null;
      if (this._soupItemCache && rawItem && typeof rawItem === "object" && this._soupItemCache.has(rawItem)) {
        return this._soupItemCache.get(rawItem);
      }
      const nameCacheKey = (info.unlocName || "") + "|" + (info.displayName || "");
      if (nameCacheKey.length > 1 && this._soupNameCache.has(nameCacheKey)) {
        return this._soupNameCache.get(nameCacheKey);
      }
      const cacheSoup = (val) => {
        if (this._soupItemCache && rawItem && typeof rawItem === "object") {
          try { this._soupItemCache.set(rawItem, val); } catch (_) {}
        }
        if (nameCacheKey.length > 1) {
          if (this._soupNameCache.size >= 128) this._soupNameCache.clear();
          this._soupNameCache.set(nameCacheKey, val);
        }
        return val;
      };

      const lower = (info.unlocName || "").toLowerCase();
      const dispLower = (info.displayName || "").toLowerCase();
      // Never treat empty bowls (item.bowl / ID 281) as consumable soup
      if (
        (lower.includes("bowl") || dispLower.includes("bowl")) &&
        !lower.includes("stew") &&
        !lower.includes("soup") &&
        !dispLower.includes("stew") &&
        !dispLower.includes("soup")
      ) {
        return cacheSoup(false);
      }

      // Check TeaVM class metadata & numeric ID first (282 = Mushroom Stew, 281 = Empty Bowl)
      let resolvedNumericId = NaN;
      for (let i = 0; i < info.itemCandidates.length; i++) {
        const it = info.itemCandidates[i];
        const itemCls = this._getTeaVMJavaClassName(it).toLowerCase();
        if (itemCls.includes("itemsoup")) return cacheSoup(true);

        if (!this._cachedGetIdFromItemNames) {
          const idMethods = this._discoverMatchingMethodNames(it, /^(?:\$)?(?:getIdFromItem|func_150891_b)\d*$/);
          this._cachedGetIdFromItemNames = idMethods.length > 0 ? idMethods : ["getIdFromItem", "func_150891_b"];
        }
        const idSearch = this._cachedGetIdFromItemNames;
        const idRes = this._callMethod(it, idSearch, [it]);
        if (idRes.ok && typeof idRes.value === "number" && Number.isFinite(idRes.value) && idRes.value > 0) {
          resolvedNumericId = idRes.value;
          return cacheSoup(idRes.value === 282);
        }

        // Walk prototype chain constructors (ItemSoup -> ItemFood -> Item) where static Item.getIdFromItem lives in TeaVM
        let proto = it;
        for (let pDepth = 0; pDepth < 5 && proto; pDepth++) {
          const ctor = proto.constructor;
          if (ctor) {
            const cIdMethods = this._discoverMatchingMethodNames(ctor, /^(?:\$)?(?:getIdFromItem|func_150891_b)\d*$/);
            const cIdRes = this._callMethod(ctor, cIdMethods.length > 0 ? cIdMethods : idSearch, [it]);
            if (cIdRes.ok && typeof cIdRes.value === "number" && Number.isFinite(cIdRes.value) && cIdRes.value > 0) {
              resolvedNumericId = cIdRes.value;
              return cacheSoup(cIdRes.value === 282);
            }
          }
          try { proto = Object.getPrototypeOf(proto); } catch (_) { break; }
        }

        const directId = this.num(it, ["itemID", "id"], NaN, "itemDirectId");
        if (Number.isFinite(directId) && directId > 0) {
          resolvedNumericId = directId;
          return cacheSoup(directId === 282);
        }
      }

      if (Number.isFinite(resolvedNumericId)) {
        return cacheSoup(resolvedNumericId === 282);
      }

      // Fallback unlocalized & display name check ("item.mushroomStew" / "Mushroom Stew") when numeric ID is unavailable
      const combined = lower + " " + dispLower;
      if (
        combined.includes("mushroomstew") ||
        combined.includes("mushroom_stew") ||
        combined.includes("mushroom stew") ||
        (combined.includes("soup") && !combined.includes("selector") && !combined.includes("menu"))
      ) {
        return cacheSoup(true);
      }

      return cacheSoup(false);
    }

    scanHotbarSoups(player) {
      const currentSlot = this.getCurrentHotbarSlot(player);
      let count = 0;
      let firstSlot = -1;
      let currentIsSoup = false;

      if (!this._cachedMainInventoryArray) {
        // Trigger discovery & caching of InventoryPlayer.mainInventory on first scan
        this.getHotbarStack(0, player);
      }

      const mainArr = this._cachedMainInventoryArray;
      if (mainArr && Array.isArray(mainArr) && mainArr.length >= 36) {
        for (let slot = 0; slot <= 8; slot++) {
          const st = mainArr[slot];
          if (!this._isNullObject(st) && this.isValidSoupStack(st)) {
            count++;
            if (firstSlot === -1) firstSlot = slot;
            if (slot === currentSlot) currentIsSoup = true;
          }
        }
        return {
          count,
          firstSlot: currentIsSoup ? currentSlot : firstSlot,
          currentSlot,
          currentIsSoup
        };
      }

      const slot0Stack = this.getHotbarStack(0, player);
      const hasAnyFastAccessor = Boolean(
        (this._cachedMainInventoryArray && this._cachedMainInventoryArray.length >= 36) ||
        (Array.isArray(this._cachedHotbarSlotObjects) && this._cachedHotbarSlotObjects[0]) ||
        this._cachedInventoryPlayer ||
        this._cachedRawPlayerContainer ||
        this._cachedPlayerContainer ||
        slot0Stack
      );
      if (!hasAnyFastAccessor) {
        return { count: 0, firstSlot: -1, currentSlot, currentIsSoup: false };
      }

      for (let slot = 0; slot <= 8; slot++) {
        const stack = slot === 0 ? slot0Stack : this.getHotbarStack(slot, player);
        if (this.isValidSoupStack(stack)) {
          count++;
          if (firstSlot === -1) firstSlot = slot;
          if (slot === currentSlot) currentIsSoup = true;
        }
      }

      return {
        count,
        firstSlot: currentIsSoup ? currentSlot : firstSlot,
        currentSlot,
        currentIsSoup
      };
    }

    hasEmptyHotbarSlot(player) {
      const mainArr = this._cachedMainInventoryArray;
      if (mainArr && Array.isArray(mainArr) && mainArr.length >= 36) {
        for (let slot = 0; slot <= 8; slot++) {
          const st = mainArr[slot];
          if (this._isNullObject(st) || this._inspectItemStack(st) === null) {
            return true;
          }
        }
        return false;
      }
      for (let slot = 0; slot <= 8; slot++) {
        const stack = this.getHotbarStack(slot, player);
        if (!stack || this._inspectItemStack(stack) === null) {
          return true;
        }
      }
      return false;
    }

    hasOpenContainerScreen() {
      return this.getOpenContainerScreenInfo(false) !== null;
    }

    _getContainerSlotsArray(containerObj) {
      if (this._isNullObject(containerObj) || typeof containerObj !== "object") return null;
      const rCont = this._unwrapRaw(containerObj) || containerObj;
      const wCont = this._wrapProxy(containerObj) || containerObj;
      const list = rCont !== wCont ? [rCont, wCont] : [rCont];

      if (this._resolvedContainerSlotsKey) {
        for (let i = 0; i < list.length; i++) {
          let sub = null;
          try { sub = list[i][this._resolvedContainerSlotsKey]; } catch (_) {}
          if (!this._isNullObject(sub)) {
            const backing = this._getTeaVMBackingArray(sub);
            if (backing && backing.length >= 36) return backing;
          }
        }
      }

      for (let i = 0; i < list.length; i++) {
        const c = list[i];
        const fRes = this._readField(c, ["inventorySlots", "field_75151_b"]);
        if (fRes.ok && !this._isNullObject(fRes.value)) {
          const backing = this._getTeaVMBackingArray(fRes.value);
          if (backing && backing.length >= 36) return backing;
        }
        try {
          const keys = Object.getOwnPropertyNames(c);
          for (let k = 0; k < keys.length; k++) {
            const kn = keys[k];
            let val = null;
            try { val = c[kn]; } catch (_) {}
            if (this._isNullObject(val) || typeof val !== "object") continue;
            const backing = this._getTeaVMBackingArray(val);
            if (backing && backing.length >= 36 && backing.length <= 135) {
              if (kn.startsWith("$")) this._resolvedContainerSlotsKey = kn;
              return backing;
            }
          }
        } catch (_) {}
      }
      return null;
    }

    getOpenContainerScreenInfo(inventoryOnly = true) {
      const mc = this.getMinecraft();
      const rawMc = this.getRawMinecraft();
      let scr = null;
      try {
        if (mc && !this._isNullObject(mc.currentScreen)) scr = mc.currentScreen;
      } catch (_) {}
      if (this._isNullObject(scr) && rawMc) {
        try {
          if (!this._isNullObject(rawMc.$currentScreen)) scr = rawMc.$currentScreen;
          else if (!this._isNullObject(rawMc.currentScreen)) scr = rawMc.currentScreen;
        } catch (_) {}
      }
      if (this._isNullObject(scr)) return null;

      const wrappedScr = this._wrapProxy(scr) || scr;
      const rawScr = this._unwrapRaw(scr) || scr;
      const nowScr = performance.now();
      if (
        this._cachedScreenInfo &&
        this._cachedScreenInfo.rawScr === rawScr &&
        nowScr - this._cachedScreenInfoAt < 80
      ) {
        if (inventoryOnly && !this._cachedScreenInfo.isPlayerInventory) {
          return null;
        }
        return this._cachedScreenInfo;
      }
      const scrCandidates = wrappedScr !== rawScr ? [rawScr, wrappedScr] : [rawScr];

      let clsLower = "";
      for (let i = 0; i < scrCandidates.length; i++) {
        const c = this._getTeaVMJavaClassName(scrCandidates[i]).toLowerCase();
        if (c) {
          clsLower = c;
          break;
        }
      }

      if (
        clsLower.includes("guichat") ||
        clsLower.includes("guiingamemenu") ||
        clsLower.includes("guioptions") ||
        clsLower.includes("guimainmenu") ||
        clsLower.includes("guigameover") ||
        clsLower.includes("guicontrols") ||
        clsLower.includes("guivideosettings") ||
        clsLower.includes("guiscreenbook") ||
        clsLower.includes("guicommandblock")
      ) {
        return null;
      }

      let container = null;
      for (let i = 0; i < scrCandidates.length && !container; i++) {
        const fRes = this._readField(scrCandidates[i], ["inventorySlots", "field_147002_h"]);
        if (fRes.ok && !this._isNullObject(fRes.value)) {
          container = fRes.value;
        }
      }

      const isGuiInventoryClass =
        clsLower.includes("guiinventory") || clsLower.includes("guiinventorycreative");

      if (!container) {
        const p = this.getPlayer();
        const rawP = this.getRawPlayer();
        const pList = rawP && rawP !== p ? [rawP, p] : [p];
        for (let i = 0; i < pList.length && !container; i++) {
          if (!pList[i]) continue;
          const openRes = this._readField(pList[i], ["openContainer", "field_71070_bA"]);
          if (openRes.ok && !this._isNullObject(openRes.value)) {
            container = openRes.value;
            break;
          }
          if (isGuiInventoryClass) {
            const cRes = this._readField(pList[i], ["inventoryContainer", "field_71069_bz"]);
            if (cRes.ok && !this._isNullObject(cRes.value)) {
              container = cRes.value;
            }
          }
        }
      }

      // TeaVM minified field scan on GuiContainer for its Container instance (cached per prototype)
      if (!container && rawScr && typeof rawScr === "object") {
        if (!this._guiContainerFieldCache && typeof WeakMap === "function") {
          this._guiContainerFieldCache = new WeakMap();
        }
        let scrProto = null;
        try { scrProto = Object.getPrototypeOf(rawScr); } catch (_) {}
        const scrKey = scrProto && (typeof scrProto === "object" || typeof scrProto === "function") ? scrProto : null;
        if (this._guiContainerFieldCache && scrKey && this._guiContainerFieldCache.has(scrKey)) {
          const cachedKey = this._guiContainerFieldCache.get(scrKey);
          if (cachedKey) {
            try {
              const cv = rawScr[cachedKey];
              if (!this._isNullObject(cv) && typeof cv === "object") container = cv;
            } catch (_) {}
          }
        } else {
          let foundKey = "";
          try {
            const sKeys = Object.getOwnPropertyNames(rawScr);
            for (let k = 0; k < sKeys.length; k++) {
              const kn = sKeys[k];
              if (kn === "mc" || kn === "$mc" || kn === "fontRendererObj" || kn === "itemRender" || kn === "buttonList" || kn === "labelList") continue;
              let val = null;
              try { val = rawScr[kn]; } catch (_) {}
              if (this._isNullObject(val) || typeof val !== "object" || val === rawScr) continue;
              const cCls = this._getTeaVMJavaClassName(val).toLowerCase();
              if (
                cCls.includes("minecraft") ||
                cCls.includes("fontrenderer") ||
                cCls.includes("renderitem") ||
                cCls.includes("texture") ||
                cCls.includes("world") ||
                cCls.includes("entity") ||
                cCls.includes("sound")
              ) {
                continue;
              }
              if (cCls.includes("container") || this._getContainerSlotsArray(val)) {
                container = val;
                foundKey = kn;
                break;
              }
            }
          } catch (_) {}
          if (this._guiContainerFieldCache && scrKey) {
            try { this._guiContainerFieldCache.set(scrKey, foundKey); } catch (_) {}
          }
        }
      }

      if (this._isNullObject(container)) return null;

      const wrappedContainer = this._wrapProxy(container) || container;
      const rawContainer = this._unwrapRaw(container) || container;
      const slotsArray = this._getContainerSlotsArray(rawContainer) || this._getContainerSlotsArray(wrappedContainer);
      const totalSlots = slotsArray ? slotsArray.length : 0;

      let windowId = this.num(rawContainer, ["windowId", "field_75152_c"], NaN, "rawContainerWindowId");
      if (!Number.isFinite(windowId)) {
        windowId = this.num(wrappedContainer, ["windowId", "field_75152_c"], 0, "containerWindowId");
      }
      windowId = Math.floor(windowId);

      let containerCls = this._getTeaVMJavaClassName(rawContainer).toLowerCase();
      if (!containerCls) containerCls = this._getTeaVMJavaClassName(wrappedContainer).toLowerCase();

      const isExplicitExternalGui =
        clsLower.includes("guichest") ||
        clsLower.includes("guicrafting") ||
        clsLower.includes("guifurnace") ||
        clsLower.includes("guihopper") ||
        clsLower.includes("guidispenser") ||
        clsLower.includes("guibrewing") ||
        clsLower.includes("guibeacon") ||
        clsLower.includes("guirepair") ||
        clsLower.includes("guimerchant") ||
        clsLower.includes("guienchantment") ||
        clsLower.includes("guiscreenhorseinventory") ||
        (totalSlots > 45);

      const isPlayerInventory =
        isGuiInventoryClass ||
        containerCls.includes("containerplayer") ||
        (!isExplicitExternalGui && (totalSlots === 45 || windowId === 0));

      const infoObj = {
        wrappedScr,
        rawScr,
        scrCandidates,
        wrappedContainer,
        rawContainer,
        windowId,
        isPlayerInventory,
        slotsArray,
        totalSlots
      };
      this._cachedScreenInfo = infoObj;
      this._cachedScreenInfoAt = performance.now();

      if (inventoryOnly && !isPlayerInventory) {
        return null;
      }

      return infoObj;
    }

    _getScaledGuiDimensions(scrCandidates) {
      let guiW = NaN;
      let guiH = NaN;
      for (let i = 0; i < scrCandidates.length; i++) {
        const s = scrCandidates[i];
        if (!Number.isFinite(guiW)) {
          const w = this.num(s, ["width"], NaN, "guiScreenWidth");
          if (Number.isFinite(w) && w > 0) guiW = w;
        }
        if (!Number.isFinite(guiH)) {
          const h = this.num(s, ["height"], NaN, "guiScreenHeight");
          if (Number.isFinite(h) && h > 0) guiH = h;
        }
      }
      if (Number.isFinite(guiW) && Number.isFinite(guiH) && guiW > 0 && guiH > 0) {
        return { width: guiW, height: guiH };
      }

      // Fallback: compute Minecraft 1.8.8 ScaledResolution from displayWidth/Height & guiScale
      const mc = this.getMinecraft();
      const rawMc = this.getRawMinecraft();
      const mcList = rawMc && rawMc !== mc ? [rawMc, mc] : [mc];
      let dispW = NaN;
      let dispH = NaN;
      for (let i = 0; i < mcList.length; i++) {
        const m = mcList[i];
        if (!m) continue;
        if (!Number.isFinite(dispW)) {
          const w = this.num(m, ["displayWidth"], NaN, "mcDisplayWidth");
          if (Number.isFinite(w) && w > 0) dispW = w;
        }
        if (!Number.isFinite(dispH)) {
          const h = this.num(m, ["displayHeight"], NaN, "mcDisplayHeight");
          if (Number.isFinite(h) && h > 0) dispH = h;
        }
      }
      if (!Number.isFinite(dispW) || !Number.isFinite(dispH) || dispW <= 0 || dispH <= 0) {
        const canvas = this.getCanvas();
        if (canvas && canvas.width > 0 && canvas.height > 0) {
          dispW = canvas.width;
          dispH = canvas.height;
        } else {
          return null;
        }
      }

      const settings = this.getSettings();
      let guiScale = this.num(settings, ["guiScale"], NaN, "guiScale");
      if (!Number.isFinite(guiScale) && mc && mc.gameSettings) {
        guiScale = this.num(mc.gameSettings, ["guiScale"], 0, "mcGuiScale");
      }
      if (!Number.isFinite(guiScale) || guiScale < 0) guiScale = 0;
      const maxScale = guiScale === 0 ? 1000 : Math.floor(guiScale);

      let scaleFactor = 1;
      while (
        scaleFactor < maxScale &&
        dispW / (scaleFactor + 1) >= 320 &&
        dispH / (scaleFactor + 1) >= 240
      ) {
        scaleFactor++;
      }
      const isUni =
        (mc && this.bool(mc, ["isUnicode"], false, "mcIsUnicode")) ||
        (rawMc && this.bool(rawMc, ["isUnicode"], false, "rawMcIsUnicode"));
      if (isUni && scaleFactor % 2 !== 0 && scaleFactor !== 1) {
        scaleFactor--;
      }

      return {
        width: Math.ceil(dispW / scaleFactor),
        height: Math.ceil(dispH / scaleFactor)
      };
    }

    _getScaledGuiMousePos(scrCandidates) {
      if (!Number.isFinite(this._lastMouseClientX) || !Number.isFinite(this._lastMouseClientY)) {
        return null;
      }
      const canvas = this.getCanvas();
      if (!canvas || typeof canvas.getBoundingClientRect !== "function") return null;
      const rect = canvas.getBoundingClientRect();
      if (!rect || rect.width <= 0 || rect.height <= 0) return null;

      const dims = this._getScaledGuiDimensions(scrCandidates);
      if (!dims || dims.width <= 0 || dims.height <= 0) return null;

      const relX = (this._lastMouseClientX - rect.left) / rect.width;
      const relY = (this._lastMouseClientY - rect.top) / rect.height;
      if (relX < 0 || relX > 1 || relY < 0 || relY > 1) return null;

      return {
        x: relX * dims.width,
        y: relY * dims.height,
        guiW: dims.width,
        guiH: dims.height
      };
    }

    _readSlotStack(slotObj) {
      if (this._isNullObject(slotObj)) return null;
      const st = this._extractStackFromSlotObject(slotObj);
      if (!this._isNullObject(st)) {
        return this._wrapProxy(st) || st;
      }
      return null;
    }

    _getVanillaSlotDisplayPos(idx, totalSlots, isPlayerInventory) {
      if (isPlayerInventory || totalSlots === 45) {
        if (idx === 0) return { x: 144, y: 36 };
        if (idx >= 1 && idx <= 4) {
          const ci = idx - 1;
          return { x: 88 + (ci % 2) * 18, y: 26 + Math.floor(ci / 2) * 18 };
        }
        if (idx >= 5 && idx <= 8) {
          return { x: 8, y: 8 + (idx - 5) * 18 };
        }
        if (idx >= 9 && idx <= 35) {
          const pIdx = idx - 9;
          return { x: 8 + (pIdx % 9) * 18, y: 84 + Math.floor(pIdx / 9) * 18 };
        }
        if (idx >= 36 && idx <= 44) {
          return { x: 8 + (idx - 36) * 18, y: 142 };
        }
      }
      if (totalSlots >= 54 && (totalSlots - 36) % 9 === 0) {
        const chestRows = (totalSlots - 36) / 9;
        const chestSlotCount = chestRows * 9;
        const iOffset = (chestRows - 4) * 18;
        if (idx >= 0 && idx < chestSlotCount) {
          return { x: 8 + (idx % 9) * 18, y: 18 + Math.floor(idx / 9) * 18 };
        }
        if (idx >= chestSlotCount && idx < chestSlotCount + 27) {
          const pIdx = idx - chestSlotCount;
          return { x: 8 + (pIdx % 9) * 18, y: 103 + Math.floor(pIdx / 9) * 18 + iOffset };
        }
        if (idx >= chestSlotCount + 27 && idx < totalSlots) {
          const hIdx = idx - (chestSlotCount + 27);
          return { x: 8 + hIdx * 18, y: 161 + iOffset };
        }
      }
      return null;
    }

    getHoveredContainerSlot(screenInfo, player) {
      if (!screenInfo) return null;
      const { scrCandidates, wrappedContainer, rawContainer, windowId, isPlayerInventory, slotsArray, totalSlots } = screenInfo;
      let slotObj = null;
      let fallbackIndex = -1;

      // 1. Primary 1.8.8 path: GuiContainer.theSlot updated every drawScreen frame
      for (let i = 0; i < scrCandidates.length && !slotObj; i++) {
        const res = this._readField(scrCandidates[i], ["theSlot", "$theSlot", "field_147006_u", "$field_147006_u"]);
        if (res.ok && !this._isNullObject(res.value)) {
          slotObj = res.value;
        }
      }

      // 2. Fallback: GuiContainer.getSlotAtPosition(scaledMouseX, scaledMouseY) or slot rect hit-test
      const scaledMouse = !slotObj ? this._getScaledGuiMousePos(scrCandidates) : null;
      if (!slotObj && scaledMouse) {
        for (let i = 0; i < scrCandidates.length && !slotObj; i++) {
          const sapMethods = this._discoverMatchingMethodNames(scrCandidates[i], /^(?:\$)?(?:getSlotAtPosition|func_146975_c)\d*$/);
          const res = this._callMethod(
            scrCandidates[i],
            sapMethods.length > 0 ? sapMethods : ["getSlotAtPosition", "func_146975_c"],
            [Math.floor(scaledMouse.x), Math.floor(scaledMouse.y)]
          );
          if (res.ok && !this._isNullObject(res.value)) {
            slotObj = res.value;
          }
        }
      }

      if (!slotObj && scaledMouse) {
        let guiLeft = NaN;
        let guiTop = NaN;
        let xSize = NaN;
        let ySize = NaN;
        for (let i = 0; i < scrCandidates.length; i++) {
          const s = scrCandidates[i];
          if (!Number.isFinite(guiLeft)) {
            const gl = this.num(s, ["guiLeft", "field_147003_i"], NaN, "guiLeft");
            if (Number.isFinite(gl)) guiLeft = gl;
          }
          if (!Number.isFinite(guiTop)) {
            const gt = this.num(s, ["guiTop", "field_147009_r"], NaN, "guiTop");
            if (Number.isFinite(gt)) guiTop = gt;
          }
          if (!Number.isFinite(xSize)) {
            const xs = this.num(s, ["xSize", "field_146999_f"], NaN, "guiXSize");
            if (Number.isFinite(xs) && xs > 0) xSize = xs;
          }
          if (!Number.isFinite(ySize)) {
            const ys = this.num(s, ["ySize", "field_147000_g"], NaN, "guiYSize");
            if (Number.isFinite(ys) && ys > 0) ySize = ys;
          }
        }

        const resolvedSlots = slotsArray || this._getContainerSlotsArray(rawContainer) || this._getContainerSlotsArray(wrappedContainer);
        if (resolvedSlots && resolvedSlots.length > 0) {
          const len = resolvedSlots.length;
          const chestRows = (!isPlayerInventory && len >= 54 && (len - 36) % 9 === 0) ? (len - 36) / 9 : 0;
          const effXSize = Number.isFinite(xSize) ? xSize : 176;
          const effYSize = Number.isFinite(ySize) ? ySize : (chestRows > 0 ? 114 + chestRows * 18 : 166);
          const effLeft = Number.isFinite(guiLeft)
            ? guiLeft
            : Math.floor((scaledMouse.guiW - effXSize) / 2);
          const effTop = Number.isFinite(guiTop)
            ? guiTop
            : Math.floor((scaledMouse.guiH - effYSize) / 2);

          for (let idx = 0; idx < len && idx < 135; idx++) {
            const candSlot = resolvedSlots[idx];
            if (this._isNullObject(candSlot)) continue;
            const rawCand = this._unwrapRaw(candSlot) || candSlot;
            const wrappedCand = this._wrapProxy(candSlot) || candSlot;
            let xPos = this.num(rawCand, ["xDisplayPosition", "field_75223_e"], NaN, "rawSlotXPos");
            if (!Number.isFinite(xPos)) {
              xPos = this.num(wrappedCand, ["xDisplayPosition", "field_75223_e"], NaN, "slotXPos");
            }
            let yPos = this.num(rawCand, ["yDisplayPosition", "field_75221_f"], NaN, "rawSlotYPos");
            if (!Number.isFinite(yPos)) {
              yPos = this.num(wrappedCand, ["yDisplayPosition", "field_75221_f"], NaN, "slotYPos");
            }
            if (!Number.isFinite(xPos) || !Number.isFinite(yPos)) {
              const vPos = this._getVanillaSlotDisplayPos(idx, len, isPlayerInventory);
              if (vPos) {
                xPos = vPos.x;
                yPos = vPos.y;
              }
            }
            if (Number.isFinite(xPos) && Number.isFinite(yPos)) {
              const left = effLeft + xPos;
              const top = effTop + yPos;
              if (
                scaledMouse.x >= left - 1 &&
                scaledMouse.x < left + 17 &&
                scaledMouse.y >= top - 1 &&
                scaledMouse.y < top + 17
              ) {
                slotObj = candSlot;
                fallbackIndex = idx;
                break;
              }
            }
          }
        }
      }

      if (this._isNullObject(slotObj)) return null;

      const wrappedSlot = this._wrapProxy(slotObj) || slotObj;
      const rawSlot = this._unwrapRaw(slotObj) || slotObj;
      const slotCandidates = wrappedSlot !== rawSlot ? [rawSlot, wrappedSlot] : [rawSlot];

      const stack = this._readSlotStack(slotObj);

      let slotNumber = this.num(rawSlot, ["slotNumber", "field_75222_d"], NaN, "rawSlotNumber");
      if (!Number.isFinite(slotNumber)) {
        slotNumber = this.num(wrappedSlot, ["slotNumber", "field_75222_d"], NaN, "slotNumber");
      }
      if (!Number.isFinite(slotNumber) && fallbackIndex >= 0) {
        slotNumber = fallbackIndex;
      }
      if (!Number.isFinite(slotNumber) && slotsArray) {
        for (let idx = 0; idx < slotsArray.length; idx++) {
          const cand = slotsArray[idx];
          if (cand === rawSlot || cand === wrappedSlot || this._unwrapRaw(cand) === rawSlot) {
            slotNumber = idx;
            break;
          }
        }
      }
      slotNumber = Number.isFinite(slotNumber) ? Math.floor(slotNumber) : -1;

      let slotIndex = this.num(rawSlot, ["getSlotIndex", "slotIndex", "field_75225_a"], NaN, "rawSlotIndex");
      if (!Number.isFinite(slotIndex)) {
        slotIndex = this.num(wrappedSlot, ["getSlotIndex", "slotIndex", "field_75225_a"], -1, "slotIndex");
      }
      slotIndex = Math.floor(slotIndex);

      let slotInv = null;
      for (let i = 0; i < slotCandidates.length && !slotInv; i++) {
        const invRes = this._readField(slotCandidates[i], ["inventory", "field_75224_c"]);
        if (invRes.ok && !this._isNullObject(invRes.value)) {
          slotInv = invRes.value;
        }
      }

      const effTotalSlots = totalSlots > 0 ? totalSlots : (slotsArray ? slotsArray.length : (isPlayerInventory ? 45 : 0));

      let isPlayerInv = false;
      if (slotInv) {
        const invList = this._getInventoryObjects(player);
        const rawSlotInv = this._unwrapRaw(slotInv);
        for (let i = 0; i < invList.length; i++) {
          if (invList[i] === slotInv || (rawSlotInv && invList[i] === rawSlotInv)) {
            isPlayerInv = true;
            break;
          }
        }
        if (!isPlayerInv) {
          const invCls = this._getTeaVMJavaClassName(rawSlotInv || slotInv).toLowerCase();
          if (invCls.includes("inventoryplayer")) {
            isPlayerInv = true;
          }
        }
      } else if (isPlayerInventory || windowId === 0) {
        isPlayerInv = true;
      } else if (effTotalSlots >= 45 && slotNumber >= effTotalSlots - 36) {
        // In every 1.8.8 Container, the final 36 slots are the player's main inventory (27) + hotbar (9)
        isPlayerInv = true;
      }

      let isHotbar = false;
      let isMainInv = false;
      if (isPlayerInv) {
        if (slotIndex >= 0 && slotIndex <= 8) {
          isHotbar = true;
        } else if (slotIndex >= 9 && slotIndex <= 35) {
          isMainInv = true;
        } else if (effTotalSlots >= 45 && slotNumber >= 0) {
          if (slotNumber >= effTotalSlots - 9 && slotNumber < effTotalSlots) {
            isHotbar = true;
          } else if (slotNumber >= effTotalSlots - 36 && slotNumber < effTotalSlots - 9) {
            isMainInv = true;
          }
        } else if (isPlayerInventory || windowId === 0) {
          if (slotNumber >= 36 && slotNumber <= 44) isHotbar = true;
          else if (slotNumber >= 9 && slotNumber <= 35) isMainInv = true;
        }
      }

      return {
        slotObj: wrappedSlot,
        rawSlotObj: rawSlot,
        stack,
        slotNumber,
        slotIndex,
        isPlayerInv,
        isHotbar,
        isMainInv
      };
    }

    // Minecraft 1.8.8 GuiContainer.handleMouseClick / PlayerControllerMP.windowClick(windowId, slotId, 0, 1 [QUICK_MOVE], player)
    shiftLeftClickContainerSlot(windowId, slotNumber, player, screenInfo = null, slotObj = null) {
      const winId = Math.floor(Number(windowId));
      const slotId = Math.floor(Number(slotNumber));
      if (!Number.isFinite(winId) || !Number.isFinite(slotId) || slotId < 0) return false;

      const rawSlot = slotObj ? this._unwrapRaw(slotObj) || slotObj : null;
      const wrappedSlot = slotObj ? this._wrapProxy(slotObj) || slotObj : null;

      const preStack = slotObj ? this._readSlotStack(slotObj) : null;
      const preInfo = preStack ? this._inspectItemStack(preStack) : null;
      const preRawStack = preStack ? (this._unwrapRaw(preStack) || preStack) : null;

      const slotMoved = () => {
        if (!slotObj || !preInfo) return true;
        const afterStack = this._readSlotStack(slotObj);
        if (this._isNullObject(afterStack)) return true;
        const afterInfo = this._inspectItemStack(afterStack);
        if (!afterInfo) return true;
        if (afterInfo.count !== preInfo.count) return true;
        if (afterInfo.unlocName !== preInfo.unlocName) return true;
        const afterRawStack = this._unwrapRaw(afterStack) || afterStack;
        if (preRawStack && afterRawStack !== preRawStack) return true;
        return false;
      };

      // 1. Primary 1.8.8 GUI path: GuiContainer.handleMouseClick(slotIn, slotId, clickedButton=0, clickType=1 [QUICK_MOVE])
      // Uses native mc.playerController & mc.thePlayer inside Java/TeaVM with identical packet order to vanilla shift-click
      if (screenInfo) {
        const scrLayers = [
          { scr: screenInfo.rawScr, sl: rawSlot },
          { scr: screenInfo.wrappedScr, sl: wrappedSlot }
        ];
        for (let i = 0; i < scrLayers.length; i++) {
          const { scr, sl } = scrLayers[i];
          if (!scr) continue;
          if (!this._cachedHmcMethods) {
            const foundHmc = this._discoverMatchingMethodNames(scr, /^(?:\$)?(?:handleMouseClick|func_184098_a|func_73869_a)\d*$/);
            this._cachedHmcMethods = foundHmc.length > 0 ? foundHmc : ["handleMouseClick", "func_184098_a", "func_73869_a"];
          }
          const res = this._callMethod(
            scr,
            this._cachedHmcMethods,
            [sl, slotId, 0, 1]
          );
          if (res.ok && slotMoved()) {
            return true;
          }
        }
      }

      // 2. Direct PlayerControllerMP.windowClick(windowId, slotId, mouseButton=0, mode=1 [QUICK_MOVE], player)
      const p = player || this.getPlayer();
      const rawP = this.getRawPlayer();
      const proxyPc = this.getPlayerController();
      const rawPc = this.getRawPlayerController();

      const layers = [
        { pc: rawPc, user: rawP },
        { pc: proxyPc, user: p }
      ];
      for (let i = 0; i < layers.length; i++) {
        const { pc, user } = layers[i];
        if (!pc || !user) continue;
        if (!this._cachedWcMethods) {
          const foundWc = this._discoverMatchingMethodNames(pc, /^(?:\$)?(?:windowClick|func_78753_a)\d*$/);
          this._cachedWcMethods = foundWc.length > 0 ? foundWc : ["windowClick", "func_78753_a"];
        }
        const res = this._callMethod(
          pc,
          this._cachedWcMethods,
          [winId, slotId, 0, 1, user]
        );
        if (res.ok && slotMoved()) {
          return true;
        }
      }
      return false;
    }

    _getUseItemKeyBindings() {
      const settings = this.getSettings();
      const mc = this.getMinecraft();
      const rawMc = this.getRawMinecraft();
      const kbCandidates = [];
      const pushKb = (kb) => {
        if (this._isNullObject(kb)) return;
        if (!kbCandidates.includes(kb)) kbCandidates.push(kb);
        const rawKb = this._unwrapRaw(kb);
        if (!this._isNullObject(rawKb) && !kbCandidates.includes(rawKb)) kbCandidates.push(rawKb);
      };
      try {
        if (settings && (settings.keyBindUseItem || settings.$keyBindUseItem)) {
          pushKb(settings.keyBindUseItem || settings.$keyBindUseItem);
        }
      } catch (_) {}
      try {
        const gs = mc && (mc.gameSettings || mc.$gameSettings);
        if (gs && (gs.keyBindUseItem || gs.$keyBindUseItem)) {
          pushKb(gs.keyBindUseItem || gs.$keyBindUseItem);
        }
      } catch (_) {}
      try {
        const rGs = rawMc && (rawMc.gameSettings || rawMc.$gameSettings);
        if (rGs && (rGs.keyBindUseItem || rGs.$keyBindUseItem)) {
          pushKb(rGs.keyBindUseItem || rGs.$keyBindUseItem);
        }
      } catch (_) {}
      return kbCandidates;
    }

    _ensureUseItemKeyHook() {
      const now = performance.now();
      if (this._useItemKeyHookInstalled && this._cachedUseItemKbs && now - (this._cachedUseItemKbsAt || 0) < 2000) {
        return this._cachedUseItemKbs;
      }
      const kbs = this._getUseItemKeyBindings();
      if (kbs.length > 0) {
        this._cachedUseItemKbs = kbs;
        this._cachedUseItemKbsAt = now;
      }
      const self = this;
      const isUseItemKeyBindingInstance = (ctx) => {
        if (!ctx) return false;
        const activeKbs = self._cachedUseItemKbs || self._getUseItemKeyBindings();
        for (let idx = 0; idx < activeKbs.length; idx++) {
          if (activeKbs[idx] === ctx) return true;
        }
        const rawCtx = self._unwrapRaw(ctx);
        if (rawCtx && rawCtx !== ctx) {
          for (let idx = 0; idx < activeKbs.length; idx++) {
            if (activeKbs[idx] === rawCtx) return true;
          }
        }
        return false;
      };
      let wrappedAny = false;
      for (let i = 0; i < kbs.length; i++) {
        let cur = kbs[i];
        let depth = 0;
        while (cur && cur !== Object.prototype && depth < 6) {
          depth++;
          if (typeof cur === "object" || typeof cur === "function") {
            const downNames = this._discoverMatchingMethodNames(cur, /^(?:\$)?(?:isKeyDown|getIsKeyPressed)\d*$/);
            for (let d = 0; d < downNames.length; d++) {
              const prop = downNames[d];
              try {
                const orig = cur[prop];
                if (typeof orig !== "function") continue;
                if (orig.__nyxUseKeyWrapped) {
                  wrappedAny = true;
                  continue;
                }
                const wrapped = function (...args) {
                  if (isUseItemKeyBindingInstance(this)) {
                    if (self._isUseItemKeySuppressed()) return false;
                    if (self._forceUseItemKey) return true;
                  }
                  return orig.apply(this, args);
                };
                wrapped.__nyxUseKeyWrapped = true;
                cur[prop] = wrapped;
                this._kdWrappedPrototypes.push({ target: cur, prop, orig });
                wrappedAny = true;
              } catch (_) {}
            }
          }
          try {
            cur = Object.getPrototypeOf(cur);
          } catch (_) {
            break;
          }
        }
      }
      if (wrappedAny) {
        this._useItemKeyHookInstalled = true;
      }
      return kbs;
    }

    setUseItemKeyPressed(pressed, pulseTick = true) {
      const flag = Boolean(pressed);
      if (flag && this._isUseItemKeySuppressed()) return;
      if (!flag && !this._isUseItemKeySuppressed() && this._keyState && this._keyState.rmb) {
        this._rmbNeedsRestore = true;
      }
      const stateChanged = this._forceUseItemKey !== flag;
      this._forceUseItemKey = flag;

      let kbCandidates = this._cachedUseItemKbs;
      if (!kbCandidates || kbCandidates.length === 0) {
        kbCandidates = flag ? this._ensureUseItemKeyHook() : this._getUseItemKeyBindings();
        if (kbCandidates && kbCandidates.length > 0) {
          this._cachedUseItemKbs = kbCandidates;
        }
      } else if (flag && !this._useItemKeyHookInstalled) {
        kbCandidates = this._ensureUseItemKeyHook();
      }

      if (!stateChanged && !pulseTick) {
        for (let i = 0; i < kbCandidates.length; i++) {
          const kb = kbCandidates[i];
          if (!kb) continue;
          try {
            if (typeof kb.pressed === "boolean") kb.pressed = flag;
            else if (typeof kb.pressed === "number") kb.pressed = flag ? 1 : 0;
            if (typeof kb.$pressed === "boolean") kb.$pressed = flag;
            else if (typeof kb.$pressed === "number") kb.$pressed = flag ? 1 : 0;
          } catch (_) {}
        }
        return;
      }

      // KeyBinding.onTick(code) bumps pressTime for the key: pulse ONCE per key code. Pulsing every proxy/raw copy
      // queued several right-clicks per pulse (extra use-item packets + lag).
      const pulsedCodes = new Set();
      for (let i = 0; i < kbCandidates.length; i++) {
        const kb = kbCandidates[i];
        this._applyKeyBindingState(kb, flag);
        if (flag && pulseTick) {
          const code = this._getCachedKeyBindingCode(kb);
          if (Number.isFinite(code) && !pulsedCodes.has(code)) {
            pulsedCodes.add(code);
            const kbClass = this._resolveKeyBindingClass();
            if (this._cachedKbOnTickNames === undefined) {
              const holder = kbClass || (kb && kb.constructor) || kb;
              this._cachedKbOnTickNames = holder ? this._discoverMatchingMethodNames(holder, /^(?:\$)?(?:onTick|func_74507_a)\d*$/) : [];
            }
            if (this._cachedKbOnTickNames && this._cachedKbOnTickNames.length > 0) {
              let ok = false;
              if (kbClass) {
                const r = this._callMethod(kbClass, this._cachedKbOnTickNames, [code]);
                ok = Boolean(r && r.ok);
              }
              if (!ok) this._callMethod(kb, this._cachedKbOnTickNames, [code]);
            }
          }
        }
      }
    }

    stopUsingCurrentItem(player, suppressMs = 55) {
      const p = player || this.getPlayer();
      const rawP = this.getRawPlayer();
      const proxyPc = this.getPlayerController();
      const rawPc = this.getRawPlayerController();

      if (this._forceUseItemKey) {
        this.setUseItemKeyPressed(false, false);
      }

      const activelyUsing = this.isUsingItem(p) || (rawP && rawP !== p && this.isUsingItem(rawP));
      if (!activelyUsing) {
        return false;
      }

      const now = typeof performance !== "undefined" ? performance.now() : Date.now();
      const markStopped = () => {
        this._lastUseReleaseSyncCycle = this._syncCycle;
        this._lastUseReleaseAt = now;
        this._lastUseReleaseMoveSeq = this._outboundMoveSeq || 0;
        if (suppressMs > 0) {
          this.suppressUseItemKey(suppressMs);
        }
      };

      const pairs = [
        { pc: rawPc, user: rawP },
        { pc: proxyPc, user: p }
      ];
      for (let i = 0; i < pairs.length; i++) {
        const { pc, user } = pairs[i];
        if (!pc || !user) continue;
        if (!this._cachedStopPcNames) {
          const found = this._discoverMatchingMethodNames(pc, /^(?:\$)?(?:onStoppedUsingItem|func_78766_c)\d*$/);
          this._cachedStopPcNames = found.length > 0 ? found : ["onStoppedUsingItem", "func_78766_c"];
        }
        if (this._callMethod(pc, this._cachedStopPcNames, [user]).ok) {
          markStopped();
          return true;
        }
        if (!this._cachedStopUserNames) {
          const foundU = this._discoverMatchingMethodNames(user, /^(?:\$)?(?:stopUsingItem|clearItemInUse|func_71034_by|func_71041_bz)\d*$/);
          this._cachedStopUserNames = foundU.length > 0 ? foundU : ["stopUsingItem", "clearItemInUse", "func_71034_by", "func_71041_bz"];
        }
        if (this._callMethod(user, this._cachedStopUserNames, []).ok) {
          markStopped();
          return true;
        }
      }
      if (suppressMs > 0) {
        const heldFallback = this.getHeldItemInfo(p);
        if (heldFallback && heldFallback.isSword) {
          this.suppressUseItemKey(suppressMs);
        }
      }
      return false;
    }

    _isAimingAtInteractiveContainer() {
      const mc = this.getMinecraft();
      const api = this.getModAPI();
      const world = this.getWorld();
      if (!mc || !world) return false;
      try {
        const omo = (mc && mc.objectMouseOver) || (api && api.objectMouseOver) || null;
        if (!omo) return false;
        const bp = typeof omo.getBlockPos === "function" ? omo.getBlockPos() : omo.blockPos;
        if (this._isNullObject(bp)) return false;
        const stateRes = this._callMethod(world, ["getBlockState"], [bp]);
        if (!stateRes.ok || !stateRes.value) return false;
        const blkRes = this._callMethod(stateRes.value, ["getBlock"], []);
        const blk = blkRes.ok ? blkRes.value : stateRes.value.block;
        if (!blk) return false;
        const wrappedBlk = this._wrapProxy(blk) || blk;
        const unlocRes = this._callMethod(wrappedBlk, ["getUnlocalizedName"], []);
        const u = unlocRes.ok ? String(unlocRes.value || "").toLowerCase() : "";
        const containers = [
          "chest", "furnace", "workbench", "crafting", "hopper", "dispenser",
          "dropper", "anvil", "enchant", "beacon", "brewing", "door", "trapdoor",
          "fencegate", "lever", "button", "bed", "jukebox", "noteblock"
        ];
        for (let i = 0; i < containers.length; i++) {
          if (u.includes(containers[i])) return true;
        }
      } catch (_) {}
      return false;
    }

    // Normal Minecraft 1.8.8 held-item right-click / sendUseItem action across ModAPI & TeaVM layers (NCP-safe)
    useCurrentHeldItem(player) {
      const p = player || this.getPlayer();
      const rawP = this.getRawPlayer();
      const world = this.getWorld();
      const rawWorld = this.getRawWorld();
      const mc = this.getMinecraft();
      const rawMc = this.getRawMinecraft();
      if (!p || !world) return false;

      const currentSlot = this.getCurrentHotbarSlot(p);
      const stack = this.getHotbarStack(currentSlot, p);
      if (!stack) return false;

      const proxyStack = this._wrapProxy(stack) || stack;
      const rawStack = this._unwrapRaw(stack) || stack;
      const proxyPc = this.getPlayerController();
      const rawPc = this.getRawPlayerController();

      // Fetch exact raw Java ItemStack from inventory so EntityPlayer.onUpdate() reference check (getCurrentItem() == itemInUse) succeeds
      let rawInvCurrent = null;
      const invList = this._getInventoryObjects(p);
      for (let i = 0; i < invList.length && !rawInvCurrent; i++) {
        const inv = invList[i];
        if (!this._cachedGetCurItemNames) {
          const getCurNames = this._discoverMatchingMethodNames(inv, /^(?:\$)?getCurrentItem\d*$/);
          this._cachedGetCurItemNames = getCurNames.length > 0 ? getCurNames : ["getCurrentItem"];
        }
        const curRes = this._callMethod(inv, this._cachedGetCurItemNames, []);
        if (curRes.ok && !this._isNullObject(curRes.value)) {
          rawInvCurrent = curRes.value;
          break;
        }
        try {
          const main = inv.mainInventory || inv.$mainInventory;
          const direct = this._extractJavaArrayElement(main, currentSlot);
          if (!this._isNullObject(direct)) {
            rawInvCurrent = direct;
            break;
          }
        } catch (_) {}
      }

      const exactRawStack = rawInvCurrent || rawStack;
      const exactProxyStack = this._wrapProxy(exactRawStack) || proxyStack;

      // Run raw TeaVM PlayerControllerMP first so itemInUse stores exact Java reference identity
      const layers = [
        { pc: rawPc, user: rawP, w: rawWorld, st: exactRawStack },
        { pc: proxyPc, user: p, w: world, st: exactProxyStack }
      ];

      const isInstantSoup = this.isValidSoupStack(exactRawStack) || this.isValidSoupStack(exactProxyStack);

      if (isInstantSoup || !this.isUsingItem(p)) {
        try {
          if (mc && typeof mc.rightClickDelayTimer === "number") mc.rightClickDelayTimer = 0;
          if (rawMc && typeof rawMc.rightClickDelayTimer === "number") rawMc.rightClickDelayTimer = 0;
          if (rawMc && typeof rawMc.$rightClickDelayTimer === "number") rawMc.$rightClickDelayTimer = 0;
        } catch (_) {}
      }

      const heldInfo = this.getHeldItemInfo(p);
      const isSwordHeld = Boolean(heldInfo && heldInfo.isSword);
      const markSwordBlockStart = () => {
        if (!isSwordHeld) return;
        const nowUse = typeof performance !== "undefined" ? performance.now() : Date.now();
        this._lastSwordBlockStartSyncCycle = this._syncCycle;
        this._lastSwordBlockStartAt = nowUse;
        this._lastSwordBlockStartMoveSeq = this._outboundMoveSeq || 0;
      };

      // 1. Primary 1.8.8 path: PlayerControllerMP.sendUseItem(thePlayer, theWorld, itemStack)
      // Return immediately on success so instant consumables (e.g., Mushroom Stew) do not fire a duplicate rightClickMouse()
      // Do not force client-side setItemInUse if the game/server did not accept item use (prevents stuck isUsingItem desync)
      for (let i = 0; i < layers.length; i++) {
        const { pc, user, w, st } = layers[i];
        if (!pc || !user || !w || !st) continue;
        if (!this._cachedSendUseNames) {
          const sendUseNames = this._discoverMatchingMethodNames(pc, /^(?:\$)?(?:sendUseItem|func_78769_a)\d*$/);
          this._cachedSendUseNames = sendUseNames.length > 0 ? sendUseNames : ["sendUseItem", "func_78769_a"];
        }
        const res = this._callMethod(pc, this._cachedSendUseNames, [user, w, st]);
        if (res.ok && res.value !== false && res.value !== 0) {
          markSwordBlockStart();
          return true;
        }
      }

      // 2. Vanilla Minecraft.rightClickMouse() fallback when sendUseItem is unavailable
      // Skip if aiming at an interactive container or entity (prevents accidental chest opens or interact C02 packets)
      if (!this._isAimingAtInteractiveContainer() && !(isSwordHeld && this.getObjectMouseOverEntity())) {
        const mcList = [rawMc, mc].filter(Boolean);
        for (let i = 0; i < mcList.length; i++) {
          const mObj = mcList[i];
          if (!this._cachedRcMouseNames) {
            const rcNames = this._discoverMatchingMethodNames(mObj, /^(?:\$)?(?:rightClickMouse|func_147121_ag)\d*$/);
            this._cachedRcMouseNames = rcNames.length > 0 ? rcNames : ["rightClickMouse", "func_147121_ag"];
          }
          if (this._callMethod(mObj, this._cachedRcMouseNames, []).ok) {
            markSwordBlockStart();
            return true;
          }
        }
      }

      return false;
    }

    // --------------------------------------------------------------------------
    // HOTBAR BLOCK DETECTION, WORLD BLOCK QUERIES & 1.8.8 BLOCK PLACEMENT
    // --------------------------------------------------------------------------
    isValidPlaceableBlockStack(stack) {
      const info = this._inspectItemStack(stack);
      if (!info) return false;

      if (!this._itemBlockValidCache && typeof WeakMap === "function") {
        this._itemBlockValidCache = new WeakMap();
      }
      const primaryItem = info.itemCandidates && info.itemCandidates.length > 0 ? info.itemCandidates[0] : null;
      if (this._itemBlockValidCache && primaryItem && typeof primaryItem === "object" && this._itemBlockValidCache.has(primaryItem)) {
        return this._itemBlockValidCache.get(primaryItem);
      }

      const cacheItemResult = (res) => {
        if (this._itemBlockValidCache && primaryItem && typeof primaryItem === "object") {
          try { this._itemBlockValidCache.set(primaryItem, res); } catch (_) {}
        }
        return res;
      };

      let blockObj = null;
      let isItemBlockClass = false;
      let itemId = NaN;

      for (let i = 0; i < info.itemCandidates.length; i++) {
        const it = info.itemCandidates[i];
        if (!blockObj) {
          const getBlkMethods = this._discoverMatchingMethodNames(it, /^(?:\$)?(?:getBlock|func_150939_a)\d*$/);
          const bRes = this._callMethod(it, getBlkMethods.length > 0 ? getBlkMethods : ["getBlock", "func_150939_a"], []);
          if (bRes.ok && !this._isNullObject(bRes.value)) {
            blockObj = bRes.value;
          }
        }
        if (!blockObj) {
          const fRes = this._readField(it, ["block", "theBlock", "field_150939_a"]);
          if (fRes.ok && !this._isNullObject(fRes.value)) {
            blockObj = fRes.value;
          }
        }
        // TeaVM field scan fallback on ItemBlock / ItemCloth / ItemColored for referenced Block instance
        if (!blockObj && it && typeof it === "object") {
          try {
            const itKeys = Object.getOwnPropertyNames(it);
            for (let k = 0; k < itKeys.length; k++) {
              const cand = it[itKeys[k]];
              if (this._isNullObject(cand) || typeof cand !== "object" || cand === it) continue;
              const clsName = this._getTeaVMJavaClassName(cand).toLowerCase();
              const hasBlockMethods =
                this._discoverMatchingMethodNames(
                  cand,
                  /^(?:\$)?(?:isOpaqueCube|isFullCube|isFullBlock|getMaterial|func_149688_o|func_149662_c|func_149686_d)\d*$/
                ).length > 0;
              if (
                clsName.includes("block") ||
                hasBlockMethods ||
                typeof cand.isOpaqueCube === "function" ||
                typeof cand.$isOpaqueCube === "function" ||
                typeof cand.isFullCube === "function" ||
                typeof cand.$isFullCube === "function"
              ) {
                blockObj = cand;
                break;
              }
            }
          } catch (_) {}
        }
        if (!Number.isFinite(itemId)) {
          const idRes = this._callMethod(it, ["getIdFromItem", "func_150891_b"], [it]);
          if (idRes.ok && typeof idRes.value === "number" && Number.isFinite(idRes.value)) {
            itemId = idRes.value;
          } else if (it.constructor) {
            const cIdRes = this._callMethod(it.constructor, ["getIdFromItem", "func_150891_b"], [it]);
            if (cIdRes.ok && typeof cIdRes.value === "number" && Number.isFinite(cIdRes.value)) {
              itemId = cIdRes.value;
            }
          }
        }
        if (!Number.isFinite(itemId)) {
          const directId = this.num(it, ["itemID", "id"], NaN, "itemDirectId");
          if (Number.isFinite(directId)) itemId = directId;
        }
        const itemCls = this._getTeaVMJavaClassName(it).toLowerCase();
        if (
          itemCls.includes("itemblock") ||
          itemCls.includes("itemcloth") ||
          itemCls.includes("itemcolored") ||
          itemCls.includes("itemmultitexture") ||
          itemCls.includes("itemleaves") ||
          itemCls.includes("itemsnow")
        ) {
          isItemBlockClass = true;
        }
      }

      let combinedName = `${info.unlocName || ""} ${info.displayName || ""}`.trim();
      if (blockObj) {
        const wrappedB = this._wrapProxy(blockObj) || blockObj;
        const rawB = this._unwrapRaw(blockObj) || blockObj;
        const bList = wrappedB !== rawB ? [wrappedB, rawB] : [wrappedB];
        for (let i = 0; i < bList.length; i++) {
          const uMethods = this._discoverMatchingMethodNames(bList[i], /^(?:\$)?(?:getUnlocalizedName|func_149739_a)\d*$/);
          const bUnloc = this._callMethod(bList[i], uMethods.length > 0 ? uMethods : ["getUnlocalizedName", "func_149739_a"], []);
          if (bUnloc.ok && typeof bUnloc.value === "string" && bUnloc.value.length > 0) {
            combinedName += ` ${bUnloc.value}`;
            break;
          }
        }
      }

      const lower = combinedName.toLowerCase();
      const isTileUnloc = lower.includes("tile.") && !lower.includes("tile.air");
      const isBlockItemId = Number.isFinite(itemId) && itemId >= 1 && itemId <= 255;

      const commonBlockKeywords = [
        "block of ", "iron block", "gold block", "diamond block", "emerald block",
        "coal block", "redstone block", "lapis", "quartz", "wool", "cloth", "stone",
        "cobblestone", "planks", "wood", "log", "dirt", "grass", "sandstone",
        "bricks", "obsidian", "clay", "terracotta", "glass", "netherrack",
        "end stone", "endstone", "prismarine", "sponge", "hay", "bookshelf",
        "bedrock", "andesite", "granite", "diorite", "mycelium", "podzol",
        "packed ice", "ice", "pumpkin", "melon", "glowstone", "soul sand", "block"
      ];
      let matchesBlockName = false;
      for (let i = 0; i < commonBlockKeywords.length; i++) {
        if (lower.includes(commonBlockKeywords[i])) {
          matchesBlockName = true;
          break;
        }
      }

      if (!blockObj && !isItemBlockClass && !isTileUnloc && !isBlockItemId && !matchesBlockName) {
        return cacheItemResult(false);
      }

      if (lower.includes("tile.air") || lower === "air") return cacheItemResult(false);

      // Exact/suffix exclusions so "sand" never blocks "tile.sandStone" / "sandstone" and "bed" never blocks "tile.bedrock"
      if (
        lower === "tile.sand" ||
        lower.endsWith(".sand") ||
        lower === "sand" ||
        lower === "tile.bed" ||
        lower.endsWith(".bed") ||
        lower.includes("topsnow") ||
        lower.includes("snowlayer") ||
        lower.includes("snow layer")
      ) {
        return cacheItemResult(false);
      }

      // Exclude non-bridging or hazardous blocks (webs, torches, rails, plants, slabs, stairs, gravity/containers)
      const disallowed = [
        "web", "torch", "rail", "sapling", "flower", "tallgrass", "deadbush",
        "button", "lever", "pressure", "tripwire", "carpet", "ladder", "vine",
        "lily", "tnt", "gravel", "anvil", "chest", "furnace",
        "workbench", "crafting", "door", "sign", "banner", "fence",
        "cobblewall", "pane", "bars", "stair", "slab", "cactus", "water", "lava",
        "sword", "pickaxe", "axe", "shovel", "spade", "hoe", "helmet", "chestplate",
        "leggings", "boots", "apple", "stew", "soup", "bowl", "potion", "pearl",
        "rod", "bow", "arrow", "bucket", "shears", "flint", "compass", "clock"
      ];
      for (let i = 0; i < disallowed.length; i++) {
        if (lower.includes(disallowed[i])) return cacheItemResult(false);
      }

      if (blockObj && !matchesBlockName) {
        const wrappedBlock = this._wrapProxy(blockObj) || blockObj;
        const rawBlock = this._unwrapRaw(blockObj) || blockObj;
        const isFullW = this.bool(wrappedBlock, ["isFullCube", "isFullBlock", "isOpaqueCube"], true);
        const isFullR = this.bool(rawBlock, ["isFullCube", "isFullBlock", "isOpaqueCube"], true);
        if (isFullW === false || isFullR === false) return cacheItemResult(false);
      }

      return cacheItemResult(true);
    }

    scanHotbarBlocks(player, searchMode = "Current First") {
      const currentSlot = this.getCurrentHotbarSlot(player);
      let totalBlocks = 0;
      let firstSlot = -1;
      let largestSlot = -1;
      let largestCount = 0;
      let currentIsBlock = false;
      let currentCount = 0;
      let anyNonNullStack = false;

      for (let slot = 0; slot <= 8; slot++) {
        const stack = this.getHotbarStack(slot, player);
        if (!this._isNullObject(stack)) anyNonNullStack = true;
        if (this.isValidPlaceableBlockStack(stack)) {
          const stackInfo = this._inspectItemStack(stack);
          const rawCnt = stackInfo && Number.isFinite(stackInfo.count) && stackInfo.count > 0
            ? stackInfo.count
            : this.num(stack, ["stackSize", "getStackSize", "field_77994_a"], 1, "stackSize");
          const cnt = Math.max(1, Math.floor(rawCnt));
          totalBlocks += cnt;
          if (firstSlot === -1) firstSlot = slot;
          if (cnt > largestCount || (cnt === largestCount && slot === currentSlot)) {
            largestCount = cnt;
            largestSlot = slot;
          }
          if (slot === currentSlot) {
            currentIsBlock = true;
            currentCount = cnt;
          }
        }
      }

      let bestSlot = -1;
      if (searchMode === "Largest Stack") {
        bestSlot = largestSlot;
      } else if (searchMode === "First Slot") {
        bestSlot = firstSlot;
      } else {
        bestSlot = currentIsBlock ? currentSlot : firstSlot;
      }

      const now = performance.now();
      const result = {
        totalBlocks,
        bestSlot,
        currentSlot,
        currentIsBlock,
        currentCount
      };

      if (totalBlocks > 0) {
        this._lastValidHotbarScan = { ...result, at: now };
        return result;
      }

      this._lastEmptyHotbarScanAt = now;

      // If container pointers briefly return null right after closing a screen, preserve last verified scan
      if (!anyNonNullStack && this._lastValidHotbarScan && now - this._lastValidHotbarScan.at < 1200) {
        const cached = this._lastValidHotbarScan;
        return {
          totalBlocks: cached.totalBlocks,
          bestSlot: cached.bestSlot,
          currentSlot,
          currentIsBlock: cached.bestSlot === currentSlot,
          currentCount: cached.bestSlot === currentSlot ? cached.currentCount : 0
        };
      }

      return result;
    }

    _discoverMethodByTest(instance, prefixes, args, verifyFn) {
      if (this._isNullObject(instance)) return null;
      const visited = new Set();
      let cur = instance;
      while (cur && cur !== Object.prototype) {
        let names = [];
        try {
          names = Object.getOwnPropertyNames(cur);
        } catch (_) {}
        for (let i = 0; i < names.length; i++) {
          const name = names[i];
          if (visited.has(name)) continue;
          let matchedPrefix = false;
          for (let p = 0; p < prefixes.length; p++) {
            if (name === prefixes[p] || name.startsWith(prefixes[p])) {
              matchedPrefix = true;
              break;
            }
          }
          if (!matchedPrefix) continue;
          visited.add(name);
          try {
            const fn = instance[name];
            if (typeof fn === "function") {
              const res = fn.apply(instance, args);
              if (verifyFn(res)) return fn;
            }
          } catch (_) {}
        }
        try {
          cur = Object.getPrototypeOf(cur);
        } catch (_) {
          break;
        }
      }
      return null;
    }

    _readBlockPosCoords(obj, expectedNear = null) {
      if (this._isNullObject(obj) || typeof obj !== "object") return null;
      // Reject Vec3 objects (which use xCoord/yCoord/zCoord)
      const hasVecCoord = this.num(obj, ["xCoord", "field_72450_a"], NaN, "vecX");
      if (Number.isFinite(hasVecCoord)) return null;

      const wObj = this._wrapProxy(obj) || obj;
      const rObj = this._unwrapRaw(obj) || obj;
      const pair = wObj !== rObj ? [rObj, wObj] : [rObj];

      const readOne = (target, baseNames, cacheSlot, learnedKey) => {
        if (learnedKey) {
          try {
            const raw = target[learnedKey];
            const v = typeof raw === "function" ? raw.call(target) : raw;
            if (typeof v === "number" && Number.isInteger(v)) return v;
          } catch (_) {}
        }
        const direct = this.num(target, baseNames, NaN, cacheSlot);
        if (Number.isInteger(direct)) return direct;
        return NaN;
      };

      for (let t = 0; t < pair.length; t++) {
        const cand = pair[t];
        const cx = readOne(cand, ["getX", "x", "getX0", "func_177958_n", "field_177962_a"], "bpX", this._bpXKey);
        const cy = readOne(cand, ["getY", "y", "getY0", "func_177956_o", "field_177960_b"], "bpY", this._bpYKey);
        const cz = readOne(cand, ["getZ", "z", "getZ0", "func_177952_p", "field_177961_c"], "bpZ", this._bpZKey);
        if (Number.isInteger(cx) && Number.isInteger(cy) && Number.isInteger(cz)) {
          return { x: cx, y: cy, z: cz, target: cand };
        }
      }

      const isIgnoredKey = (kn) =>
        kn === "constructor" ||
        kn === "prototype" ||
        kn === "__proto__" ||
        /hashCode|serialVersionUID|ordinal|index|frontOffset/i.test(kn);

      const collectIntProps = (cand, ownOnly = false) => {
        const intProps = [];
        const seenProps = new Set();
        let cur = cand;
        let depth = 0;
        let order = 0;
        while (cur && cur !== Object.prototype && depth < (ownOnly ? 1 : 5)) {
          depth++;
          let keys = [];
          try { keys = Object.getOwnPropertyNames(cur); } catch (_) {}
          for (let k = 0; k < keys.length; k++) {
            const kn = keys[k];
            if (seenProps.has(kn)) continue;
            seenProps.add(kn);
            if (isIgnoredKey(kn)) continue;
            try {
              const raw = cand[kn];
              const isFn = typeof raw === "function";
              if (ownOnly && isFn) continue;
              const val = isFn && raw.length === 0 ? raw.call(cand) : raw;
              if (typeof val === "number" && Number.isInteger(val) && Math.abs(val) < 30000000) {
                intProps.push({ key: kn, val, order: order++, isField: !isFn });
              }
            } catch (_) {}
          }
          if (ownOnly) break;
          try { cur = Object.getPrototypeOf(cur); } catch (_) { break; }
        }
        return intProps;
      };

      // TeaVM minified BlockPos/Vec3i discovery using expected integer coordinates (tie-broken by field declaration order)
      if (expectedNear && Number.isInteger(expectedNear.x) && Number.isInteger(expectedNear.y) && Number.isInteger(expectedNear.z)) {
        for (let t = 0; t < pair.length; t++) {
          const cand = pair[t];
          const intProps = collectIntProps(cand, false);
          const pickBest = (targetVal, excluded) => {
            let best = null;
            let bestErr = Infinity;
            for (let i = 0; i < intProps.length; i++) {
              const item = intProps[i];
              if (excluded.has(item)) continue;
              const err = Math.abs(item.val - targetVal);
              if (err <= 2 && (err < bestErr || (err === bestErr && best && !best.isField && item.isField))) {
                best = item;
                bestErr = err;
              }
            }
            return best;
          };
          const used = new Set();
          const ixItem = pickBest(expectedNear.x, used);
          if (ixItem) used.add(ixItem);
          const iyItem = pickBest(expectedNear.y, used);
          if (iyItem) used.add(iyItem);
          const izItem = pickBest(expectedNear.z, used);
          if (ixItem && iyItem && izItem) {
            this._bpXKey = ixItem.key;
            this._bpYKey = iyItem.key;
            this._bpZKey = izItem.key;
            return { x: ixItem.val, y: iyItem.val, z: izItem.val, target: cand };
          }
        }
      }

      // TeaVM minified BlockPos/Vec3i discovery without expectedNear (e.g. objectMouseOver.getBlockPos())
      for (let t = 0; t < pair.length; t++) {
        const cand = pair[t];
        const clsName = this._getTeaVMJavaClassName(cand).toLowerCase();
        const ownInts = collectIntProps(cand, true);
        if (ownInts.length === 3 && (clsName.includes("blockpos") || clsName.includes("vec3i") || !clsName)) {
          this._bpXKey = ownInts[0].key;
          this._bpYKey = ownInts[1].key;
          this._bpZKey = ownInts[2].key;
          return { x: ownInts[0].val, y: ownInts[1].val, z: ownInts[2].val, target: cand };
        }
      }
      return null;
    }

    _obtainSeedBlockPos() {
      if (!this._isNullObject(this._seedBlockPos)) return this._seedBlockPos;
      const now = performance.now();
      if (this._seedBlockPosLastAttemptAt && now - this._seedBlockPosLastAttemptAt < 250) {
        return null;
      }
      this._seedBlockPosLastAttemptAt = now;

      const mc = this.getMinecraft();
      const rawMc = this.getRawMinecraft();
      const api = this.getModAPI();
      const p = this.getPlayer();
      const rawP = this.getRawPlayer();
      const w = this.getWorld();
      const rawW = this.getRawWorld();
      const pPos = this.getPlayerPos(p || rawP, true);
      const expectedPlayerBp = pPos
        ? { x: Math.floor(pPos.x), y: Math.floor(pPos.y), z: Math.floor(pPos.z) }
        : null;

      const trySeed = (candidate, expectedNear = null) => {
        const coords = this._readBlockPosCoords(candidate, expectedNear);
        if (coords) {
          this._seedBlockPos = this._unwrapRaw(candidate) || candidate;
          this._seedBlockPosWrapped = this._wrapProxy(candidate) || candidate;
          return this._seedBlockPos;
        }
        return null;
      };

      try {
        const omoCandidates = [
          mc && mc.objectMouseOver,
          rawMc && rawMc.$objectMouseOver,
          rawMc && rawMc.objectMouseOver,
          api && api.objectMouseOver
        ].filter(Boolean);
        for (let i = 0; i < omoCandidates.length; i++) {
          const omo = omoCandidates[i];
          const bpMethods = this._discoverMatchingMethodNames(omo, /^(?:\$)?(?:getBlockPos|func_178782_a)\d*$/);
          const bpRes = this._callMethod(omo, bpMethods.length > 0 ? bpMethods : ["getBlockPos", "func_178782_a"], []);
          if (bpRes.ok && trySeed(bpRes.value)) return this._seedBlockPos;
          if (trySeed(omo.blockPos || omo.$blockPos || omo.field_178783_e || omo.$field_178783_e)) return this._seedBlockPos;
        }
      } catch (_) {}

      const players = rawP && rawP !== p ? [p, rawP] : [p];
      for (let i = 0; i < players.length; i++) {
        if (!players[i]) continue;
        const posMethods = this._discoverMatchingMethodNames(players[i], /^(?:\$)?(?:getPosition|func_180425_c)\d*$/);
        const res = this._callMethod(players[i], posMethods.length > 0 ? posMethods : ["getPosition", "func_180425_c"], []);
        if (res.ok && trySeed(res.value, expectedPlayerBp)) return this._seedBlockPos;
        const bedMethods = this._discoverMatchingMethodNames(players[i], /^(?:\$)?(?:getBedLocation|func_70997_b)\d*$/);
        const bedRes = this._callMethod(players[i], bedMethods.length > 0 ? bedMethods : ["getBedLocation"], []);
        if (bedRes.ok && trySeed(bedRes.value)) return this._seedBlockPos;
      }

      const worlds = rawW && rawW !== w ? [w, rawW] : [w];
      for (let i = 0; i < worlds.length; i++) {
        if (!worlds[i]) continue;
        const spMethods = this._discoverMatchingMethodNames(worlds[i], /^(?:\$)?(?:getSpawnPoint|func_175694_M)\d*$/);
        const res = this._callMethod(worlds[i], spMethods.length > 0 ? spMethods : ["getSpawnPoint", "func_175694_M"], []);
        if (res.ok && trySeed(res.value)) return this._seedBlockPos;
      }

      // TeaVM 0-arg method scan on player/world returning a BlockPos / Vec3i instance (works even when looking at sky)
      const activeOwnerKey = rawP || p || rawW || w || null;
      if (activeOwnerKey && this._seedBlockPosScannedOwner !== activeOwnerKey) {
        this._seedBlockPosScannedOwner = activeOwnerKey;
        const scanOwners = [rawP, p, rawW, w].filter(Boolean);
        for (let o = 0; o < scanOwners.length; o++) {
          const owner = scanOwners[o];
          let cur = owner;
          let depth = 0;
          while (cur && cur !== Object.prototype && depth < 5) {
            depth++;
            let keys = [];
            try { keys = Object.getOwnPropertyNames(cur); } catch (_) {}
            for (let k = 0; k < keys.length; k++) {
              const kn = keys[k];
              if (kn === "constructor" || kn === "getRef" || kn === "hashCode" || kn === "$hashCode") continue;
              let fn = null;
              try { fn = owner[kn]; } catch (_) {}
              if (typeof fn !== "function" || fn.length !== 0) continue;
              try {
                const ret = fn.call(owner);
                if (ret && typeof ret === "object") {
                  const cName = this._getTeaVMJavaClassName(ret).toLowerCase();
                  if (cName.includes("blockpos") || cName.includes("vec3i")) {
                    if (trySeed(ret, expectedPlayerBp) || trySeed(ret)) {
                      return this._seedBlockPos;
                    }
                  }
                }
              } catch (_) {}
            }
            try { cur = Object.getPrototypeOf(cur); } catch (_) { break; }
          }
        }
      }

      // Direct ModAPI constructor / TeaVM 0-arg allocator check (allocates BlockPos(0,0,0) safely)
      try {
        const bpClsCandidates = [];
        if (api && api.constructors && api.constructors.BlockPos) bpClsCandidates.push(api.constructors.BlockPos);
        if (api && api.reflect) {
          const cls =
            (typeof api.reflect.getClassById === "function" && api.reflect.getClassById("BlockPos")) ||
            (typeof api.reflect.getClassByName === "function" &&
              api.reflect.getClassByName("net.minecraft.util.BlockPos")) ||
            null;
          if (cls) {
            bpClsCandidates.push(cls);
            if (cls.class) bpClsCandidates.push(cls.class);
          }
        }
        for (let c = 0; c < bpClsCandidates.length; c++) {
          const ctor = bpClsCandidates[c];
          if (typeof ctor !== "function") continue;
          try {
            const inst = new ctor(0, 0, 0);
            if (trySeed(inst, { x: 0, y: 0, z: 0 })) return this._seedBlockPos;
          } catch (_) {}
        }
      } catch (_) {}

      return null;
    }

    _resolveBlockPosCtor() {
      if (this._blockPosCtor) return this._blockPosCtor;
      const now = performance.now();
      if (now - this._blockPosLastAttemptAt < 1000) return null;
      this._blockPosLastAttemptAt = now;

      const api = this.getModAPI();
      const tryCandidateCtor = (ctor) => {
        if (typeof ctor !== "function") return false;
        try {
          const testPos = new ctor(1, 64, 1);
          const coords = this._readBlockPosCoords(testPos);
          if (coords && coords.x === 1 && coords.y === 64 && coords.z === 1) {
            this._blockPosCtor = ctor;
            return true;
          }
          const zeroCoords = this._readBlockPosCoords(testPos, { x: 0, y: 0, z: 0 });
          if (zeroCoords && this._isNullObject(this._seedBlockPos)) {
            this._seedBlockPos = this._unwrapRaw(testPos) || testPos;
            this._seedBlockPosWrapped = this._wrapProxy(testPos) || testPos;
          }
        } catch (_) {}
        return false;
      };

      const seed = this._obtainSeedBlockPos();
      if (seed) {
        const rawSeed = this._unwrapRaw(seed);
        if (tryCandidateCtor(seed.constructor)) return this._blockPosCtor;
        if (rawSeed && tryCandidateCtor(rawSeed.constructor)) return this._blockPosCtor;
      }

      try {
        if (api && api.constructors && tryCandidateCtor(api.constructors.BlockPos)) {
          return this._blockPosCtor;
        }
      } catch (_) {}
      try {
        if (api && api.reflect) {
          const cls =
            (typeof api.reflect.getClassById === "function" && api.reflect.getClassById("BlockPos")) ||
            (typeof api.reflect.getClassByName === "function" &&
              api.reflect.getClassByName("net.minecraft.util.BlockPos")) ||
            null;
          if (cls) {
            if (tryCandidateCtor(cls)) return this._blockPosCtor;
            if (cls.class && tryCandidateCtor(cls.class)) return this._blockPosCtor;
          }
        }
      } catch (_) {}

      return null;
    }

    _makeBlockPos(bx, by, bz) {
      const ix = Math.floor(bx);
      const iy = Math.floor(by);
      const iz = Math.floor(bz);

      // 1. Primary TeaVM-safe path: discover & cache the exact overloaded BlockPos.add(int, int, int) method on seed BlockPos
      const seed = this._obtainSeedBlockPos();
      if (seed) {
        const rawBase = this._unwrapRaw(seed) || seed;
        const wrapBase = this._seedBlockPosWrapped || this._wrapProxy(seed) || seed;
        const bases = wrapBase !== rawBase ? [rawBase, wrapBase] : [rawBase];
        for (let b = 0; b < bases.length; b++) {
          const base = bases[b];
          const curCoords = this._readBlockPosCoords(base);
          if (curCoords) {
            const { x: curX, y: curY, z: curZ } = curCoords;
            if ((!this._blockPosAddFn || this._blockPosAddTarget !== base) && (!this._blockPosAddFailedAt || performance.now() - this._blockPosAddFailedAt > 2000)) {
              const checkAddResult = (res) => {
                if (this._isNullObject(res)) return false;
                const outCoords = this._readBlockPosCoords(res);
                return Boolean(
                  outCoords &&
                  outCoords.x === curX + 1 &&
                  outCoords.y === curY + 2 &&
                  outCoords.z === curZ + 3
                );
              };
              let foundAdd = this._discoverMethodByTest(
                base,
                ["add", "$add", "func_177982_a", "$func_177982_a"],
                [1, 2, 3],
                checkAddResult
              );
              if (!foundAdd) {
                let cur = base;
                let depth = 0;
                const tried = new Set();
                while (cur && cur !== Object.prototype && depth < 5 && !foundAdd) {
                  depth++;
                  let keys = [];
                  try { keys = Object.getOwnPropertyNames(cur); } catch (_) {}
                  for (let k = 0; k < keys.length; k++) {
                    const kn = keys[k];
                    if (tried.has(kn)) continue;
                    tried.add(kn);
                    let fn = null;
                    try { fn = base[kn]; } catch (_) {}
                    if (typeof fn !== "function" || fn.length !== 3) continue;
                    try {
                      const testOut = fn.call(base, 1, 2, 3);
                      if (checkAddResult(testOut)) {
                        foundAdd = fn;
                        break;
                      }
                    } catch (_) {}
                  }
                  try { cur = Object.getPrototypeOf(cur); } catch (_) { break; }
                }
              }
              if (foundAdd) {
                this._blockPosAddFn = foundAdd;
                this._blockPosAddTarget = base;
              } else {
                this._blockPosAddFailedAt = performance.now();
              }
            }
            if (this._blockPosAddFn) {
              try {
                const out = this._blockPosAddFn.call(base, ix - curX, iy - curY, iz - curZ);
                if (!this._isNullObject(out)) return out;
              } catch (_) {
                this._blockPosAddFn = null;
                this._blockPosAddTarget = null;
              }
            }
          }
        }
      }

      // 2. Secondary constructor fallback
      const ctor = this._resolveBlockPosCtor();
      if (ctor) {
        try {
          return new ctor(ix, iy, iz);
        } catch (_) {}
      }
      return null;
    }

    _readVec3Coords(obj, expectedNear = null) {
      if (this._isNullObject(obj) || typeof obj !== "object") return null;
      const wObj = this._wrapProxy(obj) || obj;
      const rObj = this._unwrapRaw(obj) || obj;
      const pair = wObj !== rObj ? [rObj, wObj] : [rObj];

      const readOne = (target, baseNames, cacheSlot, learnedKey) => {
        if (learnedKey) {
          try {
            const raw = target[learnedKey];
            const v = typeof raw === "function" ? raw.call(target) : raw;
            if (typeof v === "number" && Number.isFinite(v)) return v;
          } catch (_) {}
        }
        const direct = this.num(target, baseNames, NaN, cacheSlot);
        if (Number.isFinite(direct)) return direct;
        return NaN;
      };

      for (let t = 0; t < pair.length; t++) {
        const cand = pair[t];
        const vx = readOne(cand, ["xCoord", "x", "field_72450_a"], "vecX", this._vecXKey);
        const vy = readOne(cand, ["yCoord", "y", "field_72448_b"], "vecY", this._vecYKey);
        const vz = readOne(cand, ["zCoord", "z", "field_72449_c"], "vecZ", this._vecZKey);
        if (Number.isFinite(vx) && Number.isFinite(vy) && Number.isFinite(vz)) {
          return { x: vx, y: vy, z: vz, target: cand };
        }
      }

      if (expectedNear && Number.isFinite(expectedNear.x) && Number.isFinite(expectedNear.y) && Number.isFinite(expectedNear.z)) {
        const tol = expectedNear.tol || 0.25;
        for (let t = 0; t < pair.length; t++) {
          const cand = pair[t];
          const numProps = [];
          const seen = new Set();
          let cur = cand;
          let depth = 0;
          while (cur && cur !== Object.prototype && depth < 4) {
            depth++;
            let keys = [];
            try { keys = Object.getOwnPropertyNames(cur); } catch (_) {}
            for (let k = 0; k < keys.length; k++) {
              const kn = keys[k];
              if (seen.has(kn) || kn === "constructor" || kn === "hashCode" || kn === "$hashCode") continue;
              seen.add(kn);
              try {
                const raw = cand[kn];
                const val = typeof raw === "function" && raw.length === 0 ? raw.call(cand) : raw;
                if (typeof val === "number" && Number.isFinite(val)) {
                  numProps.push({ key: kn, val });
                }
              } catch (_) {}
            }
            try { cur = Object.getPrototypeOf(cur); } catch (_) { break; }
          }
          const ixItem = numProps.find((p) => Math.abs(p.val - expectedNear.x) <= tol);
          const iyItem = numProps.find((p) => p !== ixItem && Math.abs(p.val - expectedNear.y) <= tol);
          const izItem = numProps.find((p) => p !== ixItem && p !== iyItem && Math.abs(p.val - expectedNear.z) <= tol);
          if (ixItem && iyItem && izItem) {
            this._vecXKey = ixItem.key;
            this._vecYKey = iyItem.key;
            this._vecZKey = izItem.key;
            return { x: ixItem.val, y: iyItem.val, z: izItem.val, target: cand };
          }
        }
      }
      return null;
    }

    _obtainSeedVec3() {
      if (!this._isNullObject(this._seedVec3)) return this._seedVec3;
      const now = performance.now();
      if (this._seedVec3LastAttemptAt && now - this._seedVec3LastAttemptAt < 750) {
        return null;
      }
      this._seedVec3LastAttemptAt = now;

      const mc = this.getMinecraft();
      const rawMc = this.getRawMinecraft();
      const api = this.getModAPI();
      const p = this.getPlayer();
      const rawP = this.getRawPlayer();
      const pPos = this.getPlayerPos(p || rawP, true);
      const expectedEyes = pPos ? { x: pPos.x, y: pPos.eyeY, z: pPos.z, tol: 0.35 } : null;

      const trySeed = (candidate, expectedNear = null) => {
        const coords = this._readVec3Coords(candidate, expectedNear);
        if (coords) {
          this._seedVec3 = this._unwrapRaw(candidate) || candidate;
          return this._seedVec3;
        }
        return null;
      };

      const players = rawP && rawP !== p ? [p, rawP] : [p];
      for (let i = 0; i < players.length; i++) {
        if (!players[i]) continue;
        const lvMethods = this._discoverMatchingMethodNames(players[i], /^(?:\$)?(?:getLookVec|func_70040_Z)\d*$/);
        const lvRes = this._callMethod(players[i], lvMethods.length > 0 ? lvMethods : ["getLookVec", "func_70040_Z"], []);
        if (lvRes.ok && trySeed(lvRes.value)) return this._seedVec3;
        const eyeMethods = this._discoverMatchingMethodNames(players[i], /^(?:\$)?(?:getPositionEyes|func_174824_e)\d*$/);
        const eyeRes = this._callMethod(players[i], eyeMethods.length > 0 ? eyeMethods : ["getPositionEyes", "func_174824_e"], [1.0]);
        if (eyeRes.ok && trySeed(eyeRes.value, expectedEyes)) return this._seedVec3;
      }

      try {
        const omoCandidates = [
          mc && mc.objectMouseOver,
          rawMc && rawMc.$objectMouseOver,
          rawMc && rawMc.objectMouseOver,
          api && api.objectMouseOver
        ].filter(Boolean);
        for (let i = 0; i < omoCandidates.length; i++) {
          const omo = omoCandidates[i];
          if (trySeed(omo.hitVec || omo.$hitVec || omo.field_72307_f || omo.$field_72307_f)) return this._seedVec3;
        }
      } catch (_) {}

      return null;
    }

    _resolveVec3Ctor() {
      if (this._vec3Ctor) return this._vec3Ctor;
      const now = performance.now();
      if (now - this._vec3LastAttemptAt < 1000) return null;
      this._vec3LastAttemptAt = now;

      const api = this.getModAPI();
      const tryCandidateCtor = (ctor) => {
        if (typeof ctor !== "function") return false;
        try {
          const v = new ctor(0.5, 64.5, 0.5);
          const coords = this._readVec3Coords(v);
          if (coords && Math.abs(coords.x - 0.5) < 1e-4 && Math.abs(coords.y - 64.5) < 1e-4) {
            this._vec3Ctor = ctor;
            return true;
          }
          if (coords && Math.abs(coords.x) < 1e-4 && Math.abs(coords.y) < 1e-4 && this._isNullObject(this._seedVec3)) {
            this._seedVec3 = this._unwrapRaw(v) || v;
          }
        } catch (_) {}
        return false;
      };

      const seed = this._obtainSeedVec3();
      if (seed) {
        const rawSeed = this._unwrapRaw(seed);
        if (tryCandidateCtor(seed.constructor)) return this._vec3Ctor;
        if (rawSeed && tryCandidateCtor(rawSeed.constructor)) return this._vec3Ctor;
      }

      try {
        if (api && api.constructors && tryCandidateCtor(api.constructors.Vec3)) {
          return this._vec3Ctor;
        }
      } catch (_) {}
      try {
        if (api && api.reflect) {
          const cls =
            (typeof api.reflect.getClassById === "function" && api.reflect.getClassById("Vec3")) ||
            (typeof api.reflect.getClassByName === "function" &&
              api.reflect.getClassByName("net.minecraft.util.Vec3")) ||
            null;
          if (cls) {
            if (tryCandidateCtor(cls)) return this._vec3Ctor;
            if (cls.class && tryCandidateCtor(cls.class)) return this._vec3Ctor;
          }
        }
      } catch (_) {}

      return null;
    }

    _makeVec3(vx, vy, vz) {
      // 1. Primary TeaVM-safe path: discover & cache exact Vec3.addVector(dx, dy, dz) method on seed Vec3
      const seed = this._obtainSeedVec3();
      if (seed) {
        const base = this._unwrapRaw(seed) || seed;
        const sCoords = this._readVec3Coords(base);
        if (sCoords) {
          const { x: sx, y: sy, z: sz } = sCoords;
          const vec3Backoff = Math.min(30000, 2000 * Math.pow(2, Math.min(4, this._vec3AddFailCount || 0)));
          if (!this._vec3AddFn && (!this._vec3AddFailedAt || performance.now() - this._vec3AddFailedAt > vec3Backoff)) {
            const checkVecAdd = (res) => {
              if (this._isNullObject(res)) return false;
              const o = this._readVec3Coords(res);
              return Boolean(
                o &&
                Math.abs(o.x - (sx + 1.5)) < 1e-4 &&
                Math.abs(o.y - (sy + 2.5)) < 1e-4 &&
                Math.abs(o.z - (sz + 3.5)) < 1e-4
              );
            };
            let foundVecAdd = this._discoverMethodByTest(
              base,
              ["addVector", "$addVector", "func_72441_c", "$func_72441_c"],
              [1.5, 2.5, 3.5],
              checkVecAdd
            );
            if (!foundVecAdd) {
              let cur = base;
              let depth = 0;
              const tried = new Set();
              while (cur && cur !== Object.prototype && depth < 4 && !foundVecAdd) {
                depth++;
                let keys = [];
                try { keys = Object.getOwnPropertyNames(cur); } catch (_) {}
                for (let k = 0; k < keys.length; k++) {
                  const kn = keys[k];
                  if (tried.has(kn)) continue;
                  tried.add(kn);
                  let fn = null;
                  try { fn = base[kn]; } catch (_) {}
                  if (typeof fn !== "function" || fn.length !== 3) continue;
                  try {
                    const testOut = fn.call(base, 1.5, 2.5, 3.5);
                    if (checkVecAdd(testOut)) {
                      foundVecAdd = fn;
                      break;
                    }
                  } catch (_) {}
                }
                try { cur = Object.getPrototypeOf(cur); } catch (_) { break; }
              }
            }
            if (foundVecAdd) {
              this._vec3AddFn = foundVecAdd;
              this._vec3AddFailCount = 0;
              this._vec3AddFailedAt = 0;
            } else {
              this._vec3AddFailCount = (this._vec3AddFailCount || 0) + 1;
              this._vec3AddFailedAt = performance.now();
            }
          }
          if (this._vec3AddFn) {
            try {
              const out = this._vec3AddFn.call(base, vx - sx, vy - sy, vz - sz);
              if (!this._isNullObject(out)) return out;
            } catch (_) {
              this._vec3AddFn = null;
            }
          }
        }
      }

      // 2. Secondary constructor fallback
      const ctor = this._resolveVec3Ctor();
      if (ctor) {
        try {
          return new ctor(vx, vy, vz);
        } catch (_) {}
      }
      return null;
    }

    _readEnumFacingIndex(cand) {
      if (!cand || typeof cand !== "object") return NaN;
      if (this._enumFacingIdxKey) {
        try {
          const raw = cand[this._enumFacingIdxKey];
          const v = typeof raw === "function" ? raw.call(cand) : raw;
          if (typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 5) return v;
        } catch (_) {}
      }
      const fIdx = this.num(cand, ["getIndex", "index", "ordinal", "field_176745_g"], NaN, "faceIdx");
      if (Number.isFinite(fIdx) && fIdx >= 0 && fIdx <= 5) return Math.floor(fIdx);
      return NaN;
    }

    _recordEnumFacingCandidate(cand) {
      if (!cand || typeof cand !== "object") return;
      const fIdx = this._readEnumFacingIndex(cand);
      if (Number.isFinite(fIdx) && fIdx >= 0 && fIdx <= 5) {
        if (!this._enumFacings) this._enumFacings = new Array(6).fill(null);
        const idx = Math.floor(fIdx);
        if (!this._enumFacings[idx]) {
          this._enumFacings[idx] = this._unwrapRaw(cand) || cand;
        }
      }
    }

    _populateEnumFacingsFromClass(enumCls) {
      if (!enumCls) return false;
      const valMethods = this._discoverMatchingMethodNames(enumCls, /^(?:\$)?(?:values|func_176734_values)\d*$/);
      const valRes = this._callMethod(enumCls, valMethods.length > 0 ? valMethods : ["values"], []);
      if (valRes.ok && valRes.value) {
        const vals = this._extractJavaList(valRes.value, 6);
        if (vals.length === 6) {
          this._enumFacings = vals.map((v) => this._unwrapRaw(v) || v);
          return true;
        }
      }
      try {
        const cKeys = Object.getOwnPropertyNames(enumCls);
        for (let k = 0; k < cKeys.length; k++) {
          let prop = null;
          try { prop = enumCls[cKeys[k]]; } catch (_) {}
          if (!prop || typeof prop !== "object") continue;
          const arrCand = Array.isArray(prop)
            ? prop
            : Array.isArray(prop.data)
            ? prop.data
            : Array.isArray(prop.$data)
            ? prop.$data
            : Array.isArray(prop.$array)
            ? prop.$array
            : null;
          if (arrCand && arrCand.length === 6 && arrCand[0] && typeof arrCand[0] === "object") {
            for (let j = 0; j < 6; j++) {
              this._recordEnumFacingCandidate(arrCand[j]);
            }
            if (this._enumFacings && this._enumFacings[0] && this._enumFacings[1]) {
              return true;
            }
            // TeaVM EnumFacing.$VALUES is always declared in exact [DOWN, UP, NORTH, SOUTH, WEST, EAST] (0..5) order
            const firstCls = this._getTeaVMJavaClassName(arrCand[0]).toLowerCase();
            if (firstCls.includes("enumfacing") || firstCls.includes("facing")) {
              this._enumFacings = arrCand.map((v) => this._unwrapRaw(v) || v);
              return true;
            }
          }
        }
      } catch (_) {}
      const frontMethods = this._discoverMatchingMethodNames(enumCls, /^(?:\$)?(?:getFront|func_82600_a)\d*$/);
      const frontSearch = frontMethods.length > 0 ? frontMethods : ["getFront", "func_82600_a"];
      const frontRes = this._callMethod(enumCls, frontSearch, [0]);
      if (frontRes.ok && frontRes.value) {
        const arr = new Array(6);
        for (let i = 0; i < 6; i++) {
          const r = this._callMethod(enumCls, frontSearch, [i]);
          arr[i] = r.ok ? this._unwrapRaw(r.value) || r.value : null;
        }
        if (arr[0] && arr[1]) {
          this._enumFacings = arr;
          return true;
        }
      }
      try {
        const staticKeys = Object.getOwnPropertyNames(enumCls);
        for (let k = 0; k < staticKeys.length; k++) {
          const fn = enumCls[staticKeys[k]];
          if (typeof fn !== "function" || fn.length !== 1) continue;
          const r0 = fn.call(enumCls, 0);
          const r1 = fn.call(enumCls, 1);
          if (r0 && typeof r0 === "object" && r1 && typeof r1 === "object") {
            const idx0 = this._readEnumFacingIndex(r0);
            const idx1 = this._readEnumFacingIndex(r1);
            if (idx0 === 0 && idx1 === 1) {
              for (let j = 0; j < 6; j++) {
                this._recordEnumFacingCandidate(fn.call(enumCls, j));
              }
              if (this._enumFacings && this._enumFacings[0] && this._enumFacings[1]) {
                return true;
              }
            }
          }
        }
      } catch (_) {}
      const names = ["DOWN", "UP", "NORTH", "SOUTH", "WEST", "EAST"];
      const arr = this._enumFacings ? this._enumFacings.slice() : new Array(6).fill(null);
      let foundAny = false;
      for (let i = 0; i < 6; i++) {
        const fRes = this._readField(enumCls, [names[i], "$" + names[i]]);
        if (fRes.ok && !this._isNullObject(fRes.value)) {
          arr[i] = this._unwrapRaw(fRes.value) || fRes.value;
          foundAny = true;
        }
      }
      if (foundAny) {
        this._enumFacings = arr;
        return Boolean(arr[0] && arr[1]);
      }
      return false;
    }

    _getEnumFacing(index) {
      const idx = Math.floor(Number(index));
      if (idx < 0 || idx > 5) return null;

      if (this._enumFacings && this._enumFacings[idx]) {
        return this._enumFacings[idx];
      }

      const now = performance.now();
      if (this._enumFacingLastAttemptAt && now - this._enumFacingLastAttemptAt < 1000) {
        return this._enumFacings ? this._enumFacings[idx] : null;
      }
      this._enumFacingLastAttemptAt = now;

      const mc = this.getMinecraft();
      const api = this.getModAPI();

      try {
        const enumCls =
          (api && api.enums && api.enums.EnumFacing) ||
          (api &&
            api.reflect &&
            ((typeof api.reflect.getClassById === "function" && api.reflect.getClassById("EnumFacing")) ||
              (typeof api.reflect.getClassByName === "function" &&
                api.reflect.getClassByName("net.minecraft.util.EnumFacing")))) ||
          null;
        if (enumCls && this._populateEnumFacingsFromClass(enumCls) && this._enumFacings && this._enumFacings[idx]) {
          return this._enumFacings[idx];
        }
      } catch (_) {}

      // Fast direct harvest from objectMouseOver.sideHit & player.getHorizontalFacing()
      try {
        const omo = (mc && mc.objectMouseOver) || (api && api.objectMouseOver) || null;
        const sh = omo && (omo.sideHit !== undefined ? omo.sideHit : omo.facing !== undefined ? omo.facing : omo.$sideHit);
        const p = this.getPlayer();
        const rawP = this.getRawPlayer();
        const hfMethodsP = p ? this._discoverMatchingMethodNames(p, /^(?:\$)?(?:getHorizontalFacing|func_174811_aO)\d*$/) : [];
        const hfMethodsRaw = rawP ? this._discoverMatchingMethodNames(rawP, /^(?:\$)?(?:getHorizontalFacing|func_174811_aO)\d*$/) : [];
        const hfRes = p ? this._callMethod(p, hfMethodsP.length > 0 ? hfMethodsP : ["getHorizontalFacing", "func_174811_aO"], []) : { ok: false };
        const rawHfRes = rawP ? this._callMethod(rawP, hfMethodsRaw.length > 0 ? hfMethodsRaw : ["getHorizontalFacing", "func_174811_aO"], []) : { ok: false };
        let probedFacing = null;
        if (!sh && (!hfRes.ok || !hfRes.value) && (!rawHfRes.ok || !rawHfRes.value)) {
          const pTargets = rawP && rawP !== p ? [rawP, p] : [p];
          for (let pt = 0; pt < pTargets.length && !probedFacing; pt++) {
            const owner = pTargets[pt];
            if (!owner) continue;
            let cur = owner;
            let depth = 0;
            while (cur && cur !== Object.prototype && depth < 4 && !probedFacing) {
              depth++;
              let mKeys = [];
              try { mKeys = Object.getOwnPropertyNames(cur); } catch (_) {}
              for (let k = 0; k < mKeys.length; k++) {
                const mk = mKeys[k];
                if (mk === "constructor" || mk === "getRef" || !/facing|direction|horiz/i.test(mk)) continue;
                let fn = null;
                try { fn = owner[mk]; } catch (_) {}
                if (typeof fn !== "function" || fn.length !== 0) continue;
                try {
                  const ret = fn.call(owner);
                  if (ret && typeof ret === "object") {
                    const cls = this._getTeaVMJavaClassName(ret).toLowerCase();
                    if (cls.includes("enumfacing")) {
                      probedFacing = ret;
                      break;
                    }
                  }
                } catch (_) {}
              }
              try { cur = Object.getPrototypeOf(cur); } catch (_) { break; }
            }
          }
        }
        const seeds = [sh, hfRes.ok ? hfRes.value : null, rawHfRes.ok ? rawHfRes.value : null, probedFacing];

        for (let s = 0; s < seeds.length; s++) {
          const cand = seeds[s];
          if (!cand || typeof cand !== "object") continue;
          this._recordEnumFacingCandidate(cand);
          const rawCand = this._unwrapRaw(cand) || cand;
          this._recordEnumFacingCandidate(rawCand);

          const oppMethods = this._discoverMatchingMethodNames(rawCand, /^(?:\$)?(?:getOpposite|func_176734_d)\d*$/);
          const oppRes = this._callMethod(rawCand, oppMethods.length > 0 ? oppMethods : ["getOpposite", "func_176734_d"], []);
          if (oppRes.ok && oppRes.value) this._recordEnumFacingCandidate(oppRes.value);
          const rotMethods = this._discoverMatchingMethodNames(rawCand, /^(?:\$)?(?:rotateY|func_176746_e)\d*$/);
          const rotRes = this._callMethod(rawCand, rotMethods.length > 0 ? rotMethods : ["rotateY", "func_176746_e"], []);
          if (rotRes.ok && rotRes.value) {
            this._recordEnumFacingCandidate(rotRes.value);
            const rotOpp = this._callMethod(rotRes.value, oppMethods.length > 0 ? oppMethods : ["getOpposite", "func_176734_d"], []);
            if (rotOpp.ok && rotOpp.value) this._recordEnumFacingCandidate(rotOpp.value);
          }

          if (cand.constructor) this._populateEnumFacingsFromClass(cand.constructor);
          if ((!this._enumFacings || !this._enumFacings[idx]) && rawCand && rawCand.constructor) {
            this._populateEnumFacingsFromClass(rawCand.constructor);
          }
          if (this._enumFacings && this._enumFacings[idx]) {
            return this._enumFacings[idx];
          }
        }
      } catch (_) {}

      return this._enumFacings ? this._enumFacings[idx] : null;
    }

    _classifyBlockSolid(blk) {
      if (this._isNullObject(blk)) return null;
      const wrappedBlk = this._wrapProxy(blk) || blk;
      const rawBlk = this._unwrapRaw(blk) || blk;
      if (!this._blockClassifyCache && typeof WeakMap === "function") {
        this._blockClassifyCache = new WeakMap();
      }
      if (this._blockClassifyCache) {
        if (rawBlk && typeof rawBlk === "object" && this._blockClassifyCache.has(rawBlk)) {
          return this._blockClassifyCache.get(rawBlk);
        }
        if (wrappedBlk && typeof wrappedBlk === "object" && this._blockClassifyCache.has(wrappedBlk)) {
          return this._blockClassifyCache.get(wrappedBlk);
        }
      }
      const cacheBlockResult = (val) => {
        if (this._blockClassifyCache && val !== null) {
          if (rawBlk && typeof rawBlk === "object") this._blockClassifyCache.set(rawBlk, val);
          if (wrappedBlk && typeof wrappedBlk === "object") this._blockClassifyCache.set(wrappedBlk, val);
        }
        return val;
      };
      const candidates = wrappedBlk !== rawBlk ? [wrappedBlk, rawBlk] : [wrappedBlk];

      let sawNonAirHint = false;

      for (let i = 0; i < candidates.length; i++) {
        const b = candidates[i];
        const clsName = this._getTeaVMJavaClassName(b).toLowerCase();
        if (clsName) {
          if (
            clsName.includes("blockair") ||
            clsName.includes("blockliquid") ||
            clsName.includes("blockdynamicliquid") ||
            clsName.includes("blockstaticliquid") ||
            clsName.includes("blockfire") ||
            clsName.includes("blocktallgrass") ||
            clsName.includes("blockdoubleplant") ||
            clsName.includes("blockdeadbush") ||
            clsName.includes("blockbush") ||
            clsName.includes("blockvine") ||
            clsName.includes("blockweb")
          ) {
            return cacheBlockResult(false);
          }
          if (clsName.includes("block")) {
            sawNonAirHint = true;
          }
        }

        const uMethods = this._discoverMatchingMethodNames(b, /^(?:\$)?(?:getUnlocalizedName|func_149739_a)\d*$/);
        const unlocRes = this._callMethod(b, uMethods.length > 0 ? uMethods : ["getUnlocalizedName", "func_149739_a"], []);
        if (unlocRes.ok && typeof unlocRes.value === "string" && unlocRes.value.length > 0) {
          const unloc = unlocRes.value.toLowerCase();
          if (
            unloc.includes("tile.air") ||
            unloc === "air" ||
            unloc.includes("water") ||
            unloc.includes("lava") ||
            unloc.includes("tallgrass") ||
            unloc.includes("fire") ||
            unloc.includes("web") ||
            unloc.includes("vine")
          ) {
            return cacheBlockResult(false);
          }
          sawNonAirHint = true;
        }

        const mMethods = this._discoverMatchingMethodNames(b, /^(?:\$)?(?:getMaterial|func_149688_o)\d*$/);
        const matRes = this._callMethod(b, mMethods.length > 0 ? mMethods : ["getMaterial", "func_149688_o"], []);
        if (matRes.ok && !this._isNullObject(matRes.value)) {
          const mat = matRes.value;
          const repMethods = this._discoverMatchingMethodNames(mat, /^(?:\$)?(?:isReplaceable|func_76222_j)\d*$/);
          const repRes = this._callMethod(mat, repMethods.length > 0 ? repMethods : ["isReplaceable", "func_76222_j"], []);
          if (repRes.ok && (repRes.value === true || repRes.value === 1)) return cacheBlockResult(false);

          const solMethods = this._discoverMatchingMethodNames(mat, /^(?:\$)?(?:isSolid|func_76220_a)\d*$/);
          const solRes = this._callMethod(mat, solMethods.length > 0 ? solMethods : ["isSolid", "func_76220_a"], []);
          if (solRes.ok && (typeof solRes.value === "boolean" || solRes.value === 0 || solRes.value === 1)) {
            return cacheBlockResult(Boolean(solRes.value));
          }
        }
      }
      return cacheBlockResult(sawNonAirHint ? true : null);
    }

    // Returns true if block at (bx, by, bz) is solid/supporting, false if air/replaceable, or null if unavailable
    isBlockSolidAt(bx, by, bz, allowCollisionFallback = true) {
      const world = this.getWorld();
      const rawWorld = this.getRawWorld();
      const worlds = rawWorld && rawWorld !== world ? [world, rawWorld] : [world];
      if (!worlds[0]) return null;

      const ix = Math.floor(bx);
      const iy = Math.floor(by);
      const iz = Math.floor(bz);
      if (iy < 0 || iy > 255) return false;

      const cacheKey = `${ix},${iy},${iz}`;
      if (this._blockSolidCacheCycle === this._syncCycle && this._blockSolidCache.has(cacheKey)) {
        return this._blockSolidCache.get(cacheKey);
      }

      const storeAndReturn = (val) => {
        if (this._blockSolidCache.size >= 2048) {
          let drop = 256;
          for (const oldKey of this._blockSolidCache.keys()) {
            this._blockSolidCache.delete(oldKey);
            if (--drop <= 0) break;
          }
        }
        this._blockSolidCacheCycle = this._syncCycle;
        this._blockSolidCache.set(cacheKey, val);
        return val;
      };

      // Fast check against current objectMouseOver block hit (also harvests BlockPos seed)
      try {
        const mc = this.getMinecraft();
        const rawMc = this.getRawMinecraft();
        const omo = (mc && mc.objectMouseOver) || (rawMc && (rawMc.$objectMouseOver || rawMc.objectMouseOver)) || null;
        if (omo && !omo.entityHit && !omo.entity) {
          const bp = typeof omo.getBlockPos === "function" ? omo.getBlockPos() : (omo.blockPos || omo.$blockPos || null);
          const coords = this._readBlockPosCoords(bp);
          if (coords) {
            if (this._isNullObject(this._seedBlockPos)) {
              this._seedBlockPos = this._unwrapRaw(bp) || bp;
              this._seedBlockPosWrapped = this._wrapProxy(bp) || bp;
            }
            if (coords.x === ix && coords.y === iy && coords.z === iz) {
              return storeAndReturn(true);
            }
          }
        }
      } catch (_) {}

      if (!this._worldMethodCache && typeof WeakMap === "function") this._worldMethodCache = new WeakMap();
      if (!this._stateMethodCache && typeof WeakMap === "function") this._stateMethodCache = new WeakMap();

      const getWorldMethods = (w) => {
        let proto = null;
        try { proto = Object.getPrototypeOf(w); } catch (_) {}
        const key = proto && (typeof proto === "object" || typeof proto === "function") ? proto : w;
        if (this._worldMethodCache && key && this._worldMethodCache.has(key)) {
          return this._worldMethodCache.get(key);
        }
        const airDisc = this._discoverMatchingMethodNames(w, /^(?:\$)?(?:isAirBlock|func_175623_d)\d*$/);
        const gsDisc = this._discoverMatchingMethodNames(w, /^(?:\$)?(?:getBlockState|func_180495_p)\d*$/);
        const entry = {
          air: airDisc.length > 0 ? airDisc : ["isAirBlock", "func_175623_d"],
          gs: gsDisc.length > 0 ? gsDisc : ["getBlockState", "func_180495_p"]
        };
        if (this._worldMethodCache && key) this._worldMethodCache.set(key, entry);
        return entry;
      };

      const getStateBlockMethods = (st) => {
        let proto = null;
        try { proto = Object.getPrototypeOf(st); } catch (_) {}
        const key = proto && (typeof proto === "object" || typeof proto === "function") ? proto : st;
        if (this._stateMethodCache && key && this._stateMethodCache.has(key)) {
          return this._stateMethodCache.get(key);
        }
        const gbDisc = this._discoverMatchingMethodNames(st, /^(?:\$)?(?:getBlock|func_177230_c)\d*$/);
        const list = gbDisc.length > 0 ? gbDisc : ["getBlock", "func_177230_c"];
        if (this._stateMethodCache && key) this._stateMethodCache.set(key, list);
        return list;
      };

      const posObj = this._makeBlockPos(ix, iy, iz);
      const rawPosObj = this._unwrapRaw(posObj);

      if (posObj) {
        for (let i = 0; i < worlds.length; i++) {
          const w = worlds[i];
          const bp = i === 0 ? posObj : rawPosObj || posObj;
          if (!w || !bp) continue;

          const wm = getWorldMethods(w);
          const airRes = this._callMethod(w, wm.air, [bp]);
          if (airRes.ok && (airRes.value === true || airRes.value === 1)) return storeAndReturn(false);

          const stateRes = this._callMethod(w, wm.gs, [bp]);
          if (stateRes.ok && !this._isNullObject(stateRes.value)) {
            const state = stateRes.value;
            const blkRes = this._callMethod(state, getStateBlockMethods(state), []);
            const blk = blkRes.ok ? blkRes.value : (state.block || state.$block || state.field_177239_a || state.$field_177239_a);
            const res = this._classifyBlockSolid(blk);
            if (res !== null) return storeAndReturn(res);
          }
          if (airRes.ok && (airRes.value === false || airRes.value === 0)) {
            return storeAndReturn(true);
          }
        }
      }

      // Direct coordinate fallback if World.getBlock(x, y, z) exists
      for (let i = 0; i < worlds.length; i++) {
        const w = worlds[i];
        if (!w) continue;
        const blkRes = this._callMethod(w, ["getBlock"], [ix, iy, iz]);
        if (blkRes.ok && !this._isNullObject(blkRes.value)) {
          const res = this._classifyBlockSolid(blkRes.value);
          if (res !== null) return storeAndReturn(res);
        }
      }

      return storeAndReturn(null);
    }

    _makeProbeAABB(bb, minX, minY, minZ, maxX, maxY, maxZ, dx, dy, dz) {
      if (this._isNullObject(bb)) return null;
      const rawBb = this._unwrapRaw(bb) || bb;
      const candidates = rawBb !== bb ? [rawBb, bb] : [bb];
      for (let i = 0; i < candidates.length; i++) {
        const box = candidates[i];
        try {
          if (typeof box.constructor === "function" && box.constructor.length === 6) {
            const created = new box.constructor(minX, minY, minZ, maxX, maxY, maxZ);
            if (!this._isNullObject(created)) return created;
          }
        } catch (_) {}
        const fromB = this._callMethod(box, ["fromBounds"], [minX, minY, minZ, maxX, maxY, maxZ]);
        if (fromB.ok && !this._isNullObject(fromB.value)) return fromB.value;
      }
      const baseBox = rawBb || bb;
      const bMinX = this.num(baseBox, ["minX"], NaN, "bbMinX");
      const bMinY = this.num(baseBox, ["minY"], NaN, "bbMinY");
      const bMinZ = this.num(baseBox, ["minZ"], NaN, "bbMinZ");
      if (Number.isFinite(bMinX) && Number.isFinite(bMinY) && Number.isFinite(bMinZ)) {
        if (this._aabbOffsetFn === undefined) {
          const foundOff = this._discoverMethodByTest(
            baseBox,
            ["offset", "$offset"],
            [0.25, -0.5, 0.75],
            (res) => {
              if (this._isNullObject(res)) return false;
              return (
                Math.abs(this.num(res, ["minX"], NaN, "bbMinX") - (bMinX + 0.25)) < 1e-4 &&
                Math.abs(this.num(res, ["minY"], NaN, "bbMinY") - (bMinY - 0.5)) < 1e-4 &&
                Math.abs(this.num(res, ["minZ"], NaN, "bbMinZ") - (bMinZ + 0.75)) < 1e-4
              );
            }
          );
          this._aabbOffsetFn = foundOff || null;
        }
        if (this._aabbOffsetFn) {
          try {
            const shifted = this._aabbOffsetFn.call(baseBox, dx, dy, dz);
            if (!this._isNullObject(shifted)) return shifted;
          } catch (_) {
            this._aabbOffsetFn = null;
          }
        }
      }
      return null;
    }

    // Checks whether an AABB footprint at (cx, footY, cz) has solid ground support (BlockPos + cached AABB fallback)
    hasGroundSupportAt(player, cx, footY, cz, halfW, allowAabbFallback = true) {
      const groundY = Math.floor(footY - 0.01);
      const eps = 0.02;
      const minBx = Math.floor(cx - halfW + eps);
      const maxBx = Math.floor(cx + halfW - eps);
      const minBz = Math.floor(cz - halfW + eps);
      const maxBz = Math.floor(cz + halfW - eps);

      let sawUnknown = false;
      for (let bx = minBx; bx <= maxBx; bx++) {
        for (let bz = minBz; bz <= maxBz; bz++) {
          const solid = this.isBlockSolidAt(bx, groundY, bz);
          if (solid === true) return true;
          if (solid === null) sawUnknown = true;
        }
      }
      if (!sawUnknown) return false;

      if (!this._groundSupportCache) this._groundSupportCache = new Map();
      if (this._groundSupportCacheCycle !== this._syncCycle) {
        this._groundSupportCacheCycle = this._syncCycle;
        this._groundSupportCache.clear();
      }
      const gKey = `${Math.round(cx * 20)},${groundY},${Math.round(cz * 20)},${Math.round(halfW * 100)}`;
      if (this._groundSupportCache.has(gKey)) {
        return this._groundSupportCache.get(gKey);
      }
      if (!allowAabbFallback || (this._aabbProbeCount || 0) >= 2) {
        return null;
      }
      this._aabbProbeCount = (this._aabbProbeCount || 0) + 1;
      const cacheAndReturn = (val) => {
        if (this._groundSupportCache.size > 256) this._groundSupportCache.clear();
        this._groundSupportCache.set(gKey, val);
        return val;
      };

      // TeaVM AABB collision fallback when BlockPos seed is not yet available (capped to 2 probes per tick)
      const p = player || this.getPlayer();
      const rawP = this.getRawPlayer();
      const world = this.getWorld();
      const rawWorld = this.getRawWorld();
      const pPos = this.getPlayerPos(p, true);
      if (p && pPos && world) {
        const dx = cx - pPos.x;
        const dz = cz - pPos.z;
        const pList = rawP && rawP !== p ? [p, rawP] : [p];
        const wList = rawWorld && rawWorld !== world ? [world, rawWorld] : [world];
        const effHalf = Math.max(0.05, halfW - eps);
        for (let i = 0; i < pList.length; i++) {
          const ent = pList[i];
          const bbRes = this._callMethod(ent, ["getEntityBoundingBox"], []);
          const bb = bbRes.ok && !this._isNullObject(bbRes.value)
            ? bbRes.value
            : ent.entityBoundingBox || ent.$entityBoundingBox || null;
          if (this._isNullObject(bb)) continue;
          let testBox = this._makeProbeAABB(
            bb,
            cx - effHalf,
            footY - 0.14,
            cz - effHalf,
            cx + effHalf,
            footY - 0.01,
            cz + effHalf,
            dx,
            -0.08,
            dz
          );
          if (!testBox) continue;
          const tbMinY = this.num(testBox, ["minY"], NaN, "bbMinY");
          const tbMaxY = this.num(testBox, ["maxY"], NaN, "bbMaxY");
          if (Number.isFinite(tbMinY) && Number.isFinite(tbMaxY) && tbMaxY - tbMinY > 0.4) {
            if (!this._aabbContractNames) {
              const foundCon = this._discoverMatchingMethodNames(testBox, /^(?:\$)?(?:contract|func_72331_e)\d*$/);
              this._aabbContractNames = foundCon.length > 0 ? foundCon : ["contract", "func_72331_e"];
            }
            const conRes = this._callMethod(testBox, this._aabbContractNames, [0, (tbMaxY - tbMinY - 0.13) * 0.5, 0]);
            if (conRes.ok && !this._isNullObject(conRes.value)) {
              if (!this._aabbOffsetNames) {
                const foundOff = this._discoverMatchingMethodNames(conRes.value, /^(?:\$)?(?:offset|func_72317_d)\d*$/);
                this._aabbOffsetNames = foundOff.length > 0 ? foundOff : ["offset", "func_72317_d"];
              }
              const offDown = this._callMethod(conRes.value, this._aabbOffsetNames, [0, -(tbMaxY - tbMinY - 0.13) * 0.5, 0]);
              if (offDown.ok && !this._isNullObject(offDown.value)) {
                testBox = offDown.value;
              }
            }
          }
          for (let j = 0; j < wList.length; j++) {
            const w = wList[j];
            const colRes = this._callMethod(w, ["getCollidingBoundingBoxes"], [ent, testBox]);
            if (colRes.ok && !this._isNullObject(colRes.value)) {
              const list = colRes.value;
              if (Array.isArray(list)) return cacheAndReturn(list.length > 0);
              const sz = this.num(list, ["size"], NaN, "listSize");
              if (Number.isFinite(sz)) return cacheAndReturn(sz > 0);
              const extracted = this._extractJavaList(list, 1);
              if (extracted.length > 0) return cacheAndReturn(true);
              const emptyRes = this._callMethod(list, ["isEmpty"], []);
              if (emptyRes.ok && (typeof emptyRes.value === "boolean" || emptyRes.value === 0 || emptyRes.value === 1)) {
                return cacheAndReturn(!Boolean(emptyRes.value));
              }
            }
          }
        }
      }

      return cacheAndReturn(null);
    }

    _parseFacingOffset(sideHit) {
      if (sideHit == null) return null;
      if (typeof sideHit === "number") {
        const table = [
          { dx: 0, dy: -1, dz: 0, index: 0 },
          { dx: 0, dy: 1, dz: 0, index: 1 },
          { dx: 0, dy: 0, dz: -1, index: 2 },
          { dx: 0, dy: 0, dz: 1, index: 3 },
          { dx: -1, dy: 0, dz: 0, index: 4 },
          { dx: 1, dy: 0, dz: 0, index: 5 }
        ];
        return table[sideHit] || null;
      }
      const dx = this.num(sideHit, ["getFrontOffsetX", "frontOffsetX"], NaN, "faceX");
      const dy = this.num(sideHit, ["getFrontOffsetY", "frontOffsetY"], NaN, "faceY");
      const dz = this.num(sideHit, ["getFrontOffsetZ", "frontOffsetZ"], NaN, "faceZ");
      const idx = this.num(sideHit, ["getIndex", "index", "ordinal"], NaN, "faceIdx");
      if (Number.isFinite(dx) && Number.isFinite(dy) && Number.isFinite(dz)) {
        return { dx, dy, dz, index: Number.isFinite(idx) ? Math.floor(idx) : -1 };
      }
      if (Number.isFinite(idx)) {
        return this._parseFacingOffset(Math.floor(idx));
      }
      return null;
    }

    _isValidPlacementCoordinates(player, pPos, supportX, supportY, supportZ, targetX, targetY, targetZ, maxRange, allowEdgeDip = false) {
      if (targetY < 0 || targetY > 255) return false;

      const eyeY = pPos.y + pPos.eyeHeight;
      const distSq =
        (supportX + 0.5 - pPos.x) * (supportX + 0.5 - pPos.x) +
        (supportY + 0.5 - eyeY) * (supportY + 0.5 - eyeY) +
        (supportZ + 0.5 - pPos.z) * (supportZ + 0.5 - pPos.z);
      if (distSq > maxRange * maxRange) return false;

      // Never place inside the player's 3D bounding box (supports immediate Towering once feet clear targetY + 0.98)
      const halfW = this.num(player, ["width"], 0.6, "selfWidth") * 0.5;
      const height = this.num(player, ["height"], 1.8, "selfHeight");
      const horizOverlap =
        pPos.x + halfW > targetX + 0.02 &&
        pPos.x - halfW < targetX + 0.98 &&
        pPos.z + halfW > targetZ + 0.02 &&
        pPos.z - halfW < targetZ + 0.98;
      const vertTopClear = allowEdgeDip ? 0.76 : 0.98;
      const vertOverlap =
        pPos.y + height > targetY + 0.02 &&
        pPos.y < targetY + vertTopClear;
      if (horizOverlap && vertOverlap) return false;

      const supportSolid = this.isBlockSolidAt(supportX, supportY, supportZ);
      if (supportSolid !== true) return false;

      const targetOccupied = this.isBlockSolidAt(targetX, targetY, targetZ);
      if (targetOccupied === true) return false;

      return true;
    }

    // Validates whether player crosshair is looking at a valid supporting block face for placement
    getLookingBlockPlacement(player, maxRange = 4.5) {
      const p = player || this.getPlayer();
      const mc = this.getMinecraft();
      const rawMc = this.getRawMinecraft();
      const api = this.getModAPI();
      if (!p) return null;

      const pPos = this.getPlayerPos(p, true);
      if (!pPos) return null;

      let omo = null;
      try {
        omo = (mc && mc.objectMouseOver) || (rawMc && (rawMc.$objectMouseOver || rawMc.objectMouseOver)) || (api && api.objectMouseOver) || null;
      } catch (_) {}
      if (!omo) return null;

      try {
        if (omo.entityHit || omo.entity) return null;
      } catch (_) {}

      let bp = null;
      try {
        const bpMethods = this._discoverMatchingMethodNames(omo, /^(?:\$)?(?:getBlockPos|func_178782_a)\d*$/);
        const bpRes = this._callMethod(omo, bpMethods.length > 0 ? bpMethods : ["getBlockPos", "func_178782_a"], []);
        bp = bpRes.ok && !this._isNullObject(bpRes.value) ? bpRes.value : (omo.blockPos || omo.$blockPos || omo.field_178783_e || omo.$field_178783_e || null);
      } catch (_) {}
      if (this._isNullObject(bp)) return null;

      const coords = this._readBlockPosCoords(bp);
      if (!coords) return null;
      const { x: hx, y: hy, z: hz } = coords;

      let sideHit = null;
      try {
        sideHit = omo.sideHit !== undefined ? omo.sideHit : (omo.facing !== undefined ? omo.facing : omo.$sideHit);
      } catch (_) {}
      const offset = this._parseFacingOffset(sideHit);
      if (!offset) return null;

      const sx = Math.floor(hx);
      const sy = Math.floor(hy);
      const sz = Math.floor(hz);
      const tx = sx + offset.dx;
      const ty = sy + offset.dy;
      const tz = sz + offset.dz;

      if (!this._isValidPlacementCoordinates(p, pPos, sx, sy, sz, tx, ty, tz, maxRange)) {
        return null;
      }

      let hitVec = null;
      try {
        hitVec = omo.hitVec || omo.$hitVec || omo.field_72307_f || null;
      } catch (_) {}
      const hitX = sx + 0.5 + offset.dx * 0.5;
      const hitY = sy + 0.5 + offset.dy * 0.5;
      const hitZ = sz + 0.5 + offset.dz * 0.5;
      if (this._isNullObject(hitVec)) {
        hitVec = this._makeVec3(hitX, hitY, hitZ);
      }
      const angles = computeAnglesToPoint(pPos, { x: hitX, y: hitY, z: hitZ });

      return {
        supportX: sx,
        supportY: sy,
        supportZ: sz,
        targetX: tx,
        targetY: ty,
        targetZ: tz,
        blockPos: bp,
        sideHit,
        sideIndex: offset.index,
        hitVec,
        hitX,
        hitY,
        hitZ,
        angles,
        fromCrosshair: true
      };
    }

    // Verified Minecraft 1.8.8 block placement using layer-matched PlayerControllerMP.onPlayerRightClick
    placeBlockAtLookTarget(player, placement) {
      const p = player || this.getPlayer();
      const rawP = this.getRawPlayer();
      const world = this.getWorld();
      const rawWorld = this.getRawWorld();
      const mc = this.getMinecraft();
      const rawMc = this.getRawMinecraft();
      if (!p || !world || !placement) return false;

      // Clear right-click delay timer so bridging never stalls
      try {
        if (mc && typeof mc.rightClickDelayTimer === "number") mc.rightClickDelayTimer = 0;
        if (rawMc && typeof rawMc.rightClickDelayTimer === "number") rawMc.rightClickDelayTimer = 0;
        if (rawMc && typeof rawMc.$rightClickDelayTimer === "number") rawMc.$rightClickDelayTimer = 0;
      } catch (_) {}

      const currentSlot = this.getCurrentHotbarSlot(p);
      if (this._lastSyncedControllerSlot !== currentSlot) {
        this._lastSyncedControllerSlot = currentSlot;
        this._syncHeldSlotWithController();
      }
      const stack = this.getHotbarStack(currentSlot, p);
      if (!this.isValidPlaceableBlockStack(stack)) return false;

      const proxyStack = this._wrapProxy(stack) || stack;
      const rawStack = this._unwrapRaw(stack) || stack;
      const proxyPc = this.getPlayerController();
      const rawPc = this.getRawPlayerController();

      if (!this._invGetCurCache && typeof WeakMap === "function") {
        this._invGetCurCache = new WeakMap();
      }
      const getInvCurrentMethods = (invObj) => {
        let proto = null;
        try { proto = Object.getPrototypeOf(invObj); } catch (_) {}
        const cacheKey = proto && (typeof proto === "object" || typeof proto === "function") ? proto : invObj;
        if (this._invGetCurCache && cacheKey && this._invGetCurCache.has(cacheKey)) {
          return this._invGetCurCache.get(cacheKey);
        }
        const found = this._discoverMatchingMethodNames(invObj, /^(?:\$)?(?:getCurrentItem|func_70448_g)\d*$/);
        const list = found.length > 0 ? found.slice() : ["getCurrentItem", "func_70448_g"];
        if (this._invGetCurCache && cacheKey) {
          this._invGetCurCache.set(cacheKey, list);
        }
        return list;
      };
      let rawInvCurrent = null;
      if (rawP) {
        try {
          const directRawInv = rawP.$inventory || rawP.inventory;
          if (directRawInv) {
            const curRes = this._callMethod(directRawInv, getInvCurrentMethods(directRawInv), []);
            if (curRes.ok && !this._isNullObject(curRes.value)) {
              rawInvCurrent = this._unwrapRaw(curRes.value) || curRes.value;
            }
          }
        } catch (_) {}
      }
      if (!rawInvCurrent) {
        const invList = this._getInventoryObjects(p);
        for (let i = 0; i < invList.length && !rawInvCurrent; i++) {
          const curRes = this._callMethod(invList[i], getInvCurrentMethods(invList[i]), []);
          if (curRes.ok && !this._isNullObject(curRes.value)) {
            rawInvCurrent = this._unwrapRaw(curRes.value) || curRes.value;
            break;
          }
          const mainArr = this._findMainInventoryArrayOnObject(invList[i]);
          if (mainArr) {
            const direct = this._extractJavaArrayElement(mainArr, currentSlot);
            if (!this._isNullObject(direct)) {
              rawInvCurrent = this._unwrapRaw(direct) || direct;
              break;
            }
          }
        }
      }

      const proxyBp = this._wrapProxy(placement.blockPos) || placement.blockPos;
      const rawBp = this._unwrapRaw(placement.blockPos) || placement.blockPos;
      const proxySide = this._wrapProxy(placement.sideHit) || placement.sideHit;
      const rawSide = this._unwrapRaw(placement.sideHit) || placement.sideHit;
      const proxyVec = this._wrapProxy(placement.hitVec) || placement.hitVec;
      const rawVec = this._unwrapRaw(placement.hitVec) || placement.hitVec;

      const silentYaw =
        this._silentRotActive && Number.isFinite(this._silentYaw)
          ? this._silentYaw
          : placement.angles && Number.isFinite(placement.angles.yaw)
          ? placement.angles.yaw
          : NaN;
      const silentPitch =
        this._silentRotActive && Number.isFinite(this._silentPitch)
          ? this._silentPitch
          : placement.angles && Number.isFinite(placement.angles.pitch)
          ? Math.max(-90, Math.min(90, placement.angles.pitch))
          : NaN;

      const rotTargets = rawP && rawP !== p ? [rawP, p] : [p];
      const savedRots =
        Number.isFinite(silentYaw) && Number.isFinite(silentPitch)
          ? this._pushTempSilentEntityRotations(rotTargets, silentYaw, silentPitch, false)
          : [];

      const layers = [
        { pc: rawPc, user: rawP, w: rawWorld, st: rawInvCurrent || rawStack, bp: rawBp, side: rawSide, vec: rawVec },
        { pc: proxyPc, user: p, w: world, st: proxyStack, bp: proxyBp, side: proxySide, vec: proxyVec },
        { pc: proxyPc, user: p, w: world, st: rawInvCurrent || rawStack, bp: rawBp, side: rawSide, vec: rawVec }
      ];

      if (!this._pcRightClickCache && typeof WeakMap === "function") {
        this._pcRightClickCache = new WeakMap();
      }
      const collectPcRightClickMethods = (pcObj) => {
        let proto = null;
        try { proto = Object.getPrototypeOf(pcObj); } catch (_) {}
        const cacheKey = proto && (typeof proto === "object" || typeof proto === "function") ? proto : pcObj;
        if (this._pcRightClickCache && cacheKey && this._pcRightClickCache.has(cacheKey)) {
          return this._pcRightClickCache.get(cacheKey);
        }
        const rcNames = this._discoverMatchingMethodNames(pcObj, /^(?:\$)?(?:onPlayerRightClick|func_178890_a)\d*$/);
        const list = rcNames.length > 0 ? rcNames.slice() : ["onPlayerRightClick", "func_178890_a"];
        if (this._pcRightClickCache && cacheKey) {
          this._pcRightClickCache.set(cacheKey, list);
        }
        return list;
      };

      const swingLayerUser = (user) => {
        if (placement.swingClient === false || !user) return;
        if (!this._entitySwingCache && typeof WeakMap === "function") this._entitySwingCache = new WeakMap();
        let uProto = null;
        try { uProto = Object.getPrototypeOf(user); } catch (_) {}
        const uKey = uProto && (typeof uProto === "object" || typeof uProto === "function") ? uProto : user;
        let swingList = this._entitySwingCache && uKey ? this._entitySwingCache.get(uKey) : null;
        if (!swingList) {
          const swingNames = this._discoverMatchingMethodNames(user, /^(?:\$)?(?:swingItem|func_71038_i)\d*$/);
          swingList = swingNames.length > 0 ? swingNames : ["swingItem", "func_71038_i"];
          if (this._entitySwingCache && uKey) this._entitySwingCache.set(uKey, swingList);
        }
        this._callMethod(user, swingList, []);
      };

      const targetCacheKey = `${placement.targetX},${placement.targetY},${placement.targetZ}`;
      try {
        for (let i = 0; i < layers.length; i++) {
          const { pc, user, w, st, bp, side, vec } = layers[i];
          if (!pc || !user || !w || !st || !bp || side == null || !vec) continue;
          const methodsToTry = collectPcRightClickMethods(pc);
          const res = this._callMethod(pc, methodsToTry, [user, w, st, bp, side, vec]);
          if (res.ok) {
            if (this._blockSolidCache) this._blockSolidCache.delete(targetCacheKey);
            const confirmedDirect = res.value === true || res.value === 1;
            const nowSolid = confirmedDirect || this.isBlockSolidAt(placement.targetX, placement.targetY, placement.targetZ, true) === true;
            if (confirmedDirect || nowSolid) {
              if (this._blockSolidCache) {
                this._blockSolidCacheCycle = this._syncCycle;
                this._blockSolidCache.set(targetCacheKey, true);
              }
              swingLayerUser(user);
              return true;
            }
            // Only stop on an explicit false/0 rejection from the game; unconfirmed/void layers may try the next layer.
            if (res.value === false || res.value === 0) break;
          }
        }
      } finally {
        this._popTempSilentEntityRotations(savedRots);
      }

      // Native crosshair right-click fallback when looking directly at the target support face
      const lookMatch = placement.fromCrosshair ? placement : this.getLookingBlockPlacement(p, 4.5);
      if (
        lookMatch &&
        lookMatch.supportX === placement.supportX &&
        lookMatch.supportY === placement.supportY &&
        lookMatch.supportZ === placement.supportZ &&
        lookMatch.sideIndex === placement.sideIndex
      ) {
        const mcList = [rawMc, mc].filter(Boolean);
        for (let i = 0; i < mcList.length; i++) {
          if (!this._mcRightClickCache && typeof WeakMap === "function") this._mcRightClickCache = new WeakMap();
          const mObj = mcList[i];
          let mProto = null;
          try { mProto = Object.getPrototypeOf(mObj); } catch (_) {}
          const mKey = mProto && (typeof mProto === "object" || typeof mProto === "function") ? mProto : mObj;
          let rcNames = this._mcRightClickCache && mKey ? this._mcRightClickCache.get(mKey) : null;
          if (!rcNames) {
            const found = this._discoverMatchingMethodNames(mObj, /^(?:\$)?(?:rightClickMouse|func_147121_ag)\d*$/);
            rcNames = found.length > 0 ? found : ["rightClickMouse", "func_147121_ag"];
            if (this._mcRightClickCache && mKey) this._mcRightClickCache.set(mKey, rcNames);
          }
          if (this._callMethod(mObj, rcNames, []).ok) {
            if (this._blockSolidCache) this._blockSolidCache.delete(targetCacheKey);
            if (this.isBlockSolidAt(placement.targetX, placement.targetY, placement.targetZ, true) === true) {
              return true;
            }
          }
        }
      }

      return false;
    }

    // Silent placement through the vanilla click path: the rotation is swapped for the duration of one synchronous call
    // (JS is single-threaded, so no frame/tick can observe it), objectMouseOver is recomputed from the silent angles,
    // vanilla rightClickMouse() runs, then the real camera angles are restored. The camera is never visibly moved.
    _getSilentSwapContext(mcList) {
      const primaryMc = mcList[0] || null;
      if (!primaryMc) return null;
      const primaryMcRaw = this._unwrapRaw(primaryMc) || primaryMc;
      let er = null;
      for (let i = 0; i < mcList.length && !er; i++) {
        try {
          const cand = mcList[i].$entityRenderer || mcList[i].entityRenderer;
          if (cand && !this._isNullObject(cand)) er = cand;
        } catch (_) {}
      }
      if (!er) return null;
      const erRaw = this._unwrapRaw(er) || er;
      if (!this._swapCache || this._swapCache.mcRaw !== primaryMcRaw || this._swapCache.erRaw !== erRaw) {
        const gmoFound = this._discoverMatchingMethodNames(er, /^(?:\$)?(?:getMouseOver|func_78473_a)\d*$/);
        this._swapCache = {
          mcRaw: primaryMcRaw,
          erRaw,
          er,
          gmoNames: gmoFound.length > 0 ? gmoFound : ["getMouseOver", "func_78473_a"],
          rcByMc: typeof WeakMap === "function" ? new WeakMap() : null
        };
      }
      return this._swapCache;
    }

    _saveMouseOverRefs(mcList) {
      const snaps = [];
      for (let i = 0; i < mcList.length; i++) {
        const m = mcList[i];
        if (!m || typeof m !== "object") continue;
        try {
          if ("$objectMouseOver" in m) snaps.push({ m, k: "$objectMouseOver", v: m.$objectMouseOver });
        } catch (_) {}
        try {
          if ("objectMouseOver" in m) snaps.push({ m, k: "objectMouseOver", v: m.objectMouseOver });
        } catch (_) {}
      }
      return snaps;
    }

    _restoreMouseOverRefs(snaps) {
      let restored = false;
      for (let i = 0; i < snaps.length; i++) {
        try {
          snaps[i].m[snaps[i].k] = snaps[i].v;
          restored = true;
        } catch (_) {}
      }
      return restored;
    }

    // Silent raycast-only seed primer: harvests BlockPos from objectMouseOver without firing a right-click
    primeSeedViaSilentRaycast(player, yaw, pitch) {
      if (!this._isNullObject(this._seedBlockPos)) return true;
      const p = player || this.getPlayer();
      const rawP = this.getRawPlayer();
      const rawMc = this.getRawMinecraft();
      const mc = this.getMinecraft();
      const mcList = [rawMc, mc].filter(Boolean);
      if (!p || mcList.length === 0) return false;
      const sc = this._getSilentSwapContext(mcList);
      if (!sc || !sc.er) return false;
      const ents = rawP && rawP !== p ? [rawP, p] : [p];
      const omoSnaps = this._saveMouseOverRefs(mcList);
      let saved = [];
      let didRaycast = false;
      try {
        saved = this._pushTempSilentEntityRotations(ents, yaw, pitch, false);
        const r1 = this._callMethod(sc.er, sc.gmoNames, [1.0]);
        if (r1.ok) {
          didRaycast = true;
          for (let i = 0; i < mcList.length && this._isNullObject(this._seedBlockPos); i++) {
            let omo = null;
            try { omo = mcList[i].$objectMouseOver || mcList[i].objectMouseOver || null; } catch (_) {}
            if (omo && !omo.entityHit && !omo.entity) {
              const bp = typeof omo.getBlockPos === "function" ? omo.getBlockPos() : (omo.blockPos || omo.$blockPos || null);
              if (this._readBlockPosCoords(bp)) {
                this._seedBlockPos = this._unwrapRaw(bp) || bp;
                this._seedBlockPosWrapped = this._wrapProxy(bp) || bp;
              }
            }
          }
        }
      } finally {
        this._popTempSilentEntityRotations(saved);
        if (didRaycast && (!this._restoreMouseOverRefs(omoSnaps) || omoSnaps.length === 0)) {
          try { this._callMethod(sc.er, sc.gmoNames, [1.0]); } catch (_) {}
        }
      }
      return !this._isNullObject(this._seedBlockPos);
    }

    placeViaSilentSwap(player, yaw, pitch, tx, ty, tz) {
      const p = player || this.getPlayer();
      const rawP = this.getRawPlayer();
      const rawMc = this.getRawMinecraft();
      const mc = this.getMinecraft();
      const mcList = [rawMc, mc].filter(Boolean);
      if (!p || mcList.length === 0) return false;
      const sc = this._getSilentSwapContext(mcList);
      if (!sc || !sc.er) return false;
      const ents = rawP && rawP !== p ? [rawP, p] : [p];
      const omoSnaps = this._saveMouseOverRefs(mcList);
      let saved = [];
      let didRaycast = false;
      let ok = false;
      try {
        saved = this._pushTempSilentEntityRotations(ents, yaw, pitch, false);
        const r1 = this._callMethod(sc.er, sc.gmoNames, [1.0]);
        if (!r1.ok) return false;
        didRaycast = true;
        for (let i = 0; i < mcList.length && !ok; i++) {
          const mObj = mcList[i];
          let rc = sc.rcByMc ? sc.rcByMc.get(mObj) : null;
          if (!rc) {
            const found = this._discoverMatchingMethodNames(mObj, /^(?:\$)?(?:rightClickMouse|func_147121_ag)\d*$/);
            rc = found.length > 0 ? found : ["rightClickMouse", "func_147121_ag"];
            if (sc.rcByMc) sc.rcByMc.set(mObj, rc);
          }
          try {
            if (typeof mObj.$rightClickDelayTimer === "number") mObj.$rightClickDelayTimer = 0;
            if (typeof mObj.rightClickDelayTimer === "number") mObj.rightClickDelayTimer = 0;
          } catch (_) {}
          ok = this._callMethod(mObj, rc, []).ok;
        }
      } finally {
        this._popTempSilentEntityRotations(saved);
        if (didRaycast && (!this._restoreMouseOverRefs(omoSnaps) || omoSnaps.length === 0)) {
          try { this._callMethod(sc.er, sc.gmoNames, [1.0]); } catch (_) {}
        }
      }
      if (ok && this._blockSolidCache) {
        if (typeof tx === "number" && typeof ty === "number" && typeof tz === "number") {
          this._blockSolidCache.delete(`${tx},${ty},${tz}`);
        } else {
          this._blockSolidCache.clear();
        }
      }
      return ok;
    }

    buildSupportPlacement(player, supportX, supportY, supportZ, sideIndex, maxRange = 4.5, swingClient = true, allowEdgeDip = false) {
      const p = player || this.getPlayer();
      if (!p) return null;
      const pPos = this.getPlayerPos(p, true);
      if (!pPos) return null;

      const offset = this._parseFacingOffset(sideIndex);
      if (!offset) return null;

      const sx = Math.floor(supportX);
      const sy = Math.floor(supportY);
      const sz = Math.floor(supportZ);
      const tx = sx + offset.dx;
      const ty = sy + offset.dy;
      const tz = sz + offset.dz;

      if (!this._isValidPlacementCoordinates(p, pPos, sx, sy, sz, tx, ty, tz, maxRange, allowEdgeDip)) {
        return null;
      }

      const bp = this._makeBlockPos(sx, sy, sz);
      const sideHit = this._getEnumFacing(offset.index);
      if (this._isNullObject(bp) || sideHit == null) return null;

      const eyeY = Number.isFinite(pPos.eyeY) ? pPos.eyeY : pPos.y + (Number.isFinite(pPos.eyeHeight) ? pPos.eyeHeight : 1.62);
      const clampFace = (val) => Math.max(0.12, Math.min(0.88, val));

      let hitX = sx + 0.5 + offset.dx * 0.5;
      let hitY = sy + 0.5 + offset.dy * 0.5;
      let hitZ = sz + 0.5 + offset.dz * 0.5;

      if (offset.dx === 0) hitX = sx + clampFace(0.5 + (pPos.x - (sx + 0.5)) * 0.35);
      if (offset.dy === 0) hitY = sy + clampFace(0.84 + (eyeY - (sy + 0.5)) * 0.025);
      if (offset.dz === 0) hitZ = sz + clampFace(0.5 + (pPos.z - (sz + 0.5)) * 0.35);

      const hitVec = this._makeVec3(hitX, hitY, hitZ);
      if (this._isNullObject(hitVec)) return null;

      const angles = computeAnglesToPoint(pPos, { x: hitX, y: hitY, z: hitZ });
      if (!Number.isFinite(angles.yaw) || !Number.isFinite(angles.pitch)) return null;

      return {
        supportX: sx,
        supportY: sy,
        supportZ: sz,
        targetX: tx,
        targetY: ty,
        targetZ: tz,
        blockPos: bp,
        sideHit,
        sideIndex: offset.index,
        hitVec,
        hitX,
        hitY,
        hitZ,
        angles,
        swingClient,
        fromCrosshair: false
      };
    }

    getHeldItemInfo(player) {
      const p = player || this.getPlayer();
      if (!p) return { hasItem: false, isSword: false, isWeapon: false, name: "" };
      let stack = null;
      const heldRes = this._callMethod(p, ["getHeldItem", "getCurrentEquippedItem", "func_70694_bm", "func_71045_bC"], []);
      if (heldRes.ok && !this._isNullObject(heldRes.value)) {
        stack = heldRes.value;
      } else {
        stack = this.getHotbarStack(this.getCurrentHotbarSlot(p), p);
      }

      const info = this._inspectItemStack(stack);
      if (!info) return { hasItem: false, isSword: false, isWeapon: false, name: "" };

      const name = info.unlocName || info.displayName || "";
      const lower = `${info.unlocName || ""} ${info.displayName || ""}`.toLowerCase();
      let isSword = lower.includes("sword");
      let isAxe = lower.includes("hatchet") || lower.includes("_axe") || lower.includes(".axe") || lower.includes(" axe");
      let isBow = lower.includes("bow") && !lower.includes("bowl");

      if (info.itemCandidates) {
        for (let i = 0; i < info.itemCandidates.length; i++) {
          const cls = this._getTeaVMJavaClassName(info.itemCandidates[i]).toLowerCase();
          if (cls.includes("itemsword")) isSword = true;
          else if (cls.includes("itemaxe")) isAxe = true;
          else if (cls.includes("itembow")) isBow = true;
        }
      }

      const isWeapon = isSword || isAxe || isBow || lower.includes("trident");
      return { hasItem: true, isSword, isWeapon, name };
    }

    // Extract elements from a TeaVM Java List without allocating via .toArray() when avoidable
    _extractJavaList(listObj, maxCount = 256) {
      if (!listObj) return [];
      if (Array.isArray(listObj)) {
        return listObj.length > maxCount ? listObj.slice(0, maxCount) : listObj;
      }
      try {
        if (Array.isArray(listObj.array)) {
          const len =
            typeof listObj.size === "number"
              ? Math.min(listObj.size, maxCount)
              : Math.min(listObj.array.length, maxCount);
          const out = new Array(len);
          for (let i = 0; i < len; i++) {
            out[i] = listObj.array[i];
          }
          return out;
        }
      } catch (_) {}

      try {
        if (typeof listObj.size === "function" && typeof listObj.get === "function") {
          const sz = Math.min(Number(listObj.size()) || 0, maxCount);
          const out = new Array(sz);
          for (let i = 0; i < sz; i++) {
            out[i] = listObj.get(i);
          }
          return out;
        }
      } catch (_) {}

      try {
        if (typeof listObj.toArray === "function") {
          const arr = listObj.toArray();
          if (Array.isArray(arr)) {
            return arr.length > maxCount ? arr.slice(0, maxCount) : arr;
          }
        }
      } catch (_) {}

      return [];
    }

    // Syncs world.playerEntities once per tick so player classification is always accurate in TeaVM
    _syncPlayerEntities() {
      if (this._lastPlayerSyncCycle === this._syncCycle) return;
      this._lastPlayerSyncCycle = this._syncCycle;

      const world = this.getWorld();
      if (!world) return;

      this._playerEntityIds.clear();

      try {
        if (world.playerEntities) {
          const pList = this._extractJavaList(world.playerEntities, 128);
          for (let i = 0; i < pList.length; i++) {
            const pe = pList[i];
            if (!pe || this.isSelfEntity(pe)) continue;
            this._playerEntitySet.add(pe);
            const eid = this.getEntityId(pe);
            if (Number.isFinite(eid)) {
              this._playerEntityIds.add(eid);
            }
            const existing = this._entityClassCache.get(pe);
            if (!existing || !existing.isPlayer) {
              this._entityClassCache.set(pe, { isPlayer: true, isMob: false, isLiving: true });
            }
          }
        }
      } catch (_) {}
    }

    _getTeaVMJavaClassName(obj) {
      try {
        const ctor = obj && obj.constructor;
        if (!ctor) return "";
        if (ctor.$meta && typeof ctor.$meta.name === "string") return ctor.$meta.name;
        if (ctor.$class && typeof ctor.$class.name === "string") return ctor.$class.name;
        if (typeof ctor.name === "string") return ctor.name;
      } catch (_) {}
      return "";
    }

    // TeaVM-safe entity classifier: never depends on unminified constructor.name
    classifyEntity(entity) {
      if (!entity || (typeof entity !== "object" && typeof entity !== "function")) {
        return { isPlayer: false, isMob: false, isLiving: false };
      }
      if (this.isSelfEntity(entity)) {
        return { isPlayer: false, isMob: false, isLiving: false };
      }

      this._syncPlayerEntities();

      const eid = this.getEntityId(entity);
      if (Number.isFinite(eid) && this._playerEntityIds.has(eid)) {
        const pMeta = { isPlayer: true, isMob: false, isLiving: true };
        this._entityClassCache.set(entity, pMeta);
        return pMeta;
      }

      const cached = this._entityClassCache.get(entity);
      if (cached) return cached;

      let isPlayer = false;
      let isMob = false;

      try {
        const javaCls = this._getTeaVMJavaClassName(entity);
        const lowerCls = javaCls.toLowerCase();

        if (
          this._playerEntitySet.has(entity) ||
          typeof entity.getGameProfile === "function" ||
          entity.gameProfile !== undefined ||
          typeof entity.username === "string" ||
          entity.playerLocation !== undefined ||
          entity.foodStats !== undefined ||
          entity.experienceLevel !== undefined ||
          (entity.inventory !== undefined && entity.capabilities !== undefined) ||
          lowerCls.includes("entityplayer") ||
          lowerCls.includes("entityotherplayermp")
        ) {
          isPlayer = true;
          this._playerEntitySet.add(entity);
          if (Number.isFinite(eid)) this._playerEntityIds.add(eid);
        } else {
          // Exclude inanimate entities (items, XP orbs, armor stands, projectiles, vehicles, TNT)
          const isInanimate =
            typeof entity.getEntityItem === "function" ||
            entity.pickupDelay !== undefined ||
            entity.xpValue !== undefined ||
            typeof entity.getShowArms === "function" ||
            entity.shootingEntity !== undefined ||
            entity.inGround !== undefined ||
            entity.fuse !== undefined ||
            lowerCls.includes("armorstand") ||
            lowerCls.includes("entityitem") ||
            lowerCls.includes("arrow") ||
            lowerCls.includes("xp") ||
            lowerCls.includes("boat") ||
            lowerCls.includes("minecart") ||
            lowerCls.includes("falling") ||
            lowerCls.includes("tnt") ||
            lowerCls.includes("fireball") ||
            lowerCls.includes("projectile") ||
            lowerCls.includes("fishhook");

          if (!isInanimate) {
            const maxHp = this.num(entity, ["getMaxHealth", "maxHealth"], NaN, "entMaxHealth");
            const curHp = this.num(entity, ["getHealth", "health"], NaN, "entHealth");
            const hurtTime = this.num(entity, ["hurtTime", "maxHurtTime"], NaN, "entHurtTime");

            if (
              (Number.isFinite(maxHp) && maxHp > 0) ||
              Number.isFinite(curHp) ||
              Number.isFinite(hurtTime) ||
              lowerCls.includes("entityliving") ||
              lowerCls.includes("entitymob") ||
              lowerCls.includes("entitycreature") ||
              lowerCls.includes("entityanimal")
            ) {
              isMob = true;
            }
          }
        }
      } catch (_) {}

      const meta = {
        isPlayer,
        isMob,
        isLiving: isPlayer || isMob
      };
      this._entityClassCache.set(entity, meta);
      return meta;
    }

    matchesEntityTargetFilter(entity, filterMode) {
      if (!entity) return false;
      const meta = this.classifyEntity(entity);
      if (!meta.isLiving) return false;
      if (filterMode === "Players") return meta.isPlayer;
      if (filterMode === "Mobs") return meta.isMob;
      return meta.isPlayer || meta.isMob;
    }

    isPlayerEntity(entity) {
      return this.classifyEntity(entity).isPlayer;
    }

    isLivingEntity(entity) {
      return this.classifyEntity(entity).isLiving;
    }

    isHostileEntity(entity) {
      const meta = this.classifyEntity(entity);
      if (!meta.isMob) return false;
      const cls = this._getTeaVMJavaClassName(entity).toLowerCase();
      const hostileKeywords = [
        "zombie", "skeleton", "creeper", "spider", "enderman", "witch",
        "blaze", "ghast", "slime", "magma", "silverfish", "guardian", "mob"
      ];
      if (hostileKeywords.some((k) => cls.includes(k))) return true;
      try {
        if (typeof entity.getAttackTarget === "function") return true;
      } catch (_) {}
      return false;
    }

    isEntityAlive(entity) {
      if (!entity) return false;
      if (this.bool(entity, ["isDead", "dead"], false, "entDead")) return false;
      const hp = this.num(entity, ["getHealth", "health"], NaN, "entHealth");
      if (Number.isFinite(hp) && hp <= 0) return false;
      return true;
    }

    // Distance-bounded, TeaVM-safe entity scan with per-tick reuse & optional FPS entity culling
    getLoadedEntities(maxRange = 8.0) {
      const world = this.getWorld();
      const player = this.getPlayer();
      if (!world || !player) return [];

      const pPos = this.getPlayerPos(player, true);
      if (!pPos) return [];

      const effectiveMax = this._fpsEntityCullDist > 0 ? Math.min(maxRange, this._fpsEntityCullDist) : maxRange;
      const effectiveMaxSq = effectiveMax * effectiveMax;

      if (
        this._entityScanCacheCycle === this._syncCycle &&
        this._entityScanCache &&
        this._entityScanCacheRadius >= effectiveMax
      ) {
        const cached = this._entityScanCache;
        const filtered = [];
        for (let i = 0; i < cached.length; i++) {
          const item = cached[i];
          if (item.distSq <= effectiveMaxSq) {
            filtered.push(item.ent);
          }
        }
        return filtered;
      }

      this._syncPlayerEntities();

      let rawListObj = null;
      const rawWorld = this.getRawWorld();
      try {
        rawListObj =
          world.loadedEntityList ||
          world.entityList ||
          world.$loadedEntityList ||
          world.$entityList ||
          (rawWorld && (rawWorld.$loadedEntityList || rawWorld.$entityList || rawWorld.loadedEntityList)) ||
          null;
      } catch (_) {}
      if (!rawListObj) return [];

      const rawList = this._extractJavaList(rawListObj, 256);
      try {
        const pListObj =
          world.playerEntities ||
          world.$playerEntities ||
          (rawWorld && (rawWorld.$playerEntities || rawWorld.playerEntities)) ||
          null;
        if (pListObj) {
          const pExtra = this._extractJavaList(pListObj, 128);
          for (let pi = 0; pi < pExtra.length; pi++) {
            const pe = pExtra[pi];
            if (pe && rawList.indexOf(pe) === -1) {
              rawList.push(pe);
            }
          }
        }
      } catch (_) {}
      const out = [];
      const cacheEntries = [];
      let culled = 0;

      for (let i = 0; i < rawList.length; i++) {
        const ent = rawList[i];
        if (!ent || this.isSelfEntity(ent)) continue;

        const meta = this.classifyEntity(ent);
        if (!meta.isLiving) continue;
        if (!this.isEntityAlive(ent)) {
          if (this._fpsHideDeadEntities) {
            try {
              if (typeof ent.isInvisible === "boolean") ent.isInvisible = true;
              if (typeof ent.$isInvisible === "boolean") ent.$isInvisible = true;
            } catch (_) {}
            culled++;
          }
          continue;
        }
        if (this._fpsCullPassiveMobs && !meta.isPlayer && !this.isHostileEntity(ent)) {
          culled++;
          continue;
        }

        const ePos = this.getPlayerPos(ent, false);
        if (!ePos) continue;
        const dx = ePos.x - pPos.x;
        const dy = ePos.y - pPos.y;
        const dz = ePos.z - pPos.z;
        const distSq = dx * dx + dy * dy + dz * dz;
        if (distSq > effectiveMaxSq) {
          if (this._fpsEntityCullDist > 0 && distSq <= maxRange * maxRange) culled++;
          continue;
        }

        out.push(ent);
        cacheEntries.push({ ent, distSq });
      }

      this._fpsCulledCount = culled;
      this._entityScanCache = cacheEntries;
      this._entityScanCacheRadius = effectiveMax;
      this._entityScanCacheCycle = this._syncCycle;
      return out;
    }

    canSeeEntity(player, target) {
      if (!player || !target) return false;
      const entId = this.getEntityId(target);
      if (Number.isFinite(entId) && this._canSeeCacheCycle === this._syncCycle && this._canSeeCache.has(entId)) {
        return this._canSeeCache.get(entId);
      }

      const rawPlayer = this.getRawPlayer();
      const proxyTarget = this._wrapProxy(target) || target;
      const rawTarget = this._unwrapRaw(target) || target;
      const pairs = [
        [player, proxyTarget],
        [player, target],
        [rawPlayer, rawTarget],
        [rawPlayer, target]
      ];
      for (let i = 0; i < pairs.length; i++) {
        const [p, t] = pairs[i];
        if (!p || !t) continue;
        const res = this._callMethod(p, ["canEntityBeSeen"], [t]);
        if (res.ok && typeof res.value === "boolean") {
          if (Number.isFinite(entId)) {
            if (this._canSeeCacheCycle !== this._syncCycle) this._canSeeCache.clear();
            this._canSeeCacheCycle = this._syncCycle;
            this._canSeeCache.set(entId, res.value);
          }
          return res.value;
        }
      }
      return true;
    }

    isRayBlockedByBlocks(originX, originY, originZ, dirX, dirY, dirZ, maxDist) {
      if (!Number.isFinite(maxDist) || maxDist <= 0.25) return false;
      const limit = maxDist - 0.08;
      let lastBx = Math.floor(originX);
      let lastBy = Math.floor(originY);
      let lastBz = Math.floor(originZ);
      for (let d = 0.2; d < limit; d += 0.15) {
        const bx = Math.floor(originX + dirX * d);
        const by = Math.floor(originY + dirY * d);
        const bz = Math.floor(originZ + dirZ * d);
        if (bx === lastBx && by === lastBy && bz === lastBz) continue;
        lastBx = bx;
        lastBy = by;
        lastBz = bz;
        if (this.isBlockSolidAt(bx, by, bz) === true) {
          return true;
        }
      }
      return false;
    }

    getObjectMouseOverEntity() {
      const mc = this.getMinecraft();
      const api = this.getModAPI();
      try {
        const omo = (mc && mc.objectMouseOver) || (api && api.objectMouseOver) || null;
        if (omo) {
          const hit = omo.entityHit || omo.entity || null;
          if (hit && !this.isSelfEntity(hit)) return hit;
        }
      } catch (_) {}

      try {
        const pointed = (mc && mc.pointedEntity) || (api && api.pointedEntity) || null;
        if (pointed && !this.isSelfEntity(pointed)) return pointed;
      } catch (_) {}

      return null;
    }

    // Verified Eaglercraft 1.8.8 attack dispatch (matched TeaVM proxy/raw layers, vanilla swing-before-attack packet order)
    attackEntity(target) {
      if (this._inCustomAttack) return false;
      const nowAtk = typeof performance !== "undefined" ? performance.now() : Date.now();
      // Global 1-attack-per-tick guard prevents duplicate C02 packets across overlapping combat modules (GrimAC/Vulcan/NCP)
      if (this._lastAttackSyncCycle === this._syncCycle || nowAtk - (this._lastAttackDispatchAt || 0) < this.getAdaptiveMinGapMs(48, 32)) {
        return false;
      }
      const player = this.getPlayer();
      const rawPlayer = this.getRawPlayer();
      const mc = this.getMinecraft();
      const rawMc = this.getRawMinecraft();
      const api = this.getModAPI();
      if (!player || !target || !this.isEntityAlive(target) || this.isSelfEntity(target)) {
        return false;
      }
      if (!this._allowSameTickSwordBlock && (this.isUsingItem(player) || !this.canDispatchAttackSafely(42))) {
        return false;
      }

      this._inCustomAttack = true;
      try {
        // Clear vanilla leftClickCounter delay so Minecraft never swallows the attack
        try {
          if (mc && typeof mc.leftClickCounter === "number" && mc.leftClickCounter > 0) {
            mc.leftClickCounter = 0;
          }
          if (rawMc && typeof rawMc.$leftClickCounter === "number" && rawMc.$leftClickCounter > 0) {
            rawMc.$leftClickCounter = 0;
          }
        } catch (_) {}

        const proxyPc = this.getPlayerController();
        const rawPc = this.getRawPlayerController();
        const proxyTarget = this._wrapProxy(target) || target;
        const rawTarget = this._unwrapRaw(target) || target;

        // 1. Primary 1.8.8 path: swingItem() (C0A) followed immediately by PlayerControllerMP.attackEntity(player, target) (C02)
        const layers = [
          { pc: proxyPc, user: player, tgt: proxyTarget },
          { pc: proxyPc, user: player, tgt: target },
          { pc: rawPc, user: rawPlayer, tgt: rawTarget },
          { pc: rawPc, user: rawPlayer, tgt: target }
        ];

        for (let i = 0; i < layers.length; i++) {
          const { pc, user, tgt } = layers[i];
          if (!pc || !user || !tgt) continue;
          const atkNames = this._discoverMatchingMethodNames(pc, /^(?:\$)?attackEntity\d*$/);
          if (atkNames.length === 0) continue;

          // Vanilla 1.8.8 sends C0APacketAnimation before C02PacketUseEntity (required by NoCheatPlus Fight.Swing)
          this._callMethod(user, ["swingItem"], []);
          const res = this._callMethod(pc, atkNames, [user, tgt]);
          if (res.ok) {
            this._lastAttackSyncCycle = this._syncCycle;
            this._lastAttackDispatchAt = nowAtk;
            if (typeof this._onEntityAttackedCallback === "function") {
              try { this._onEntityAttackedCallback(target); } catch (_) {}
            }
            return true;
          }
        }

        // 2. Vanilla Minecraft.clickMouse() path when objectMouseOver.entityHit matches target (guarded against recursion)
        try {
          const omo = (mc && mc.objectMouseOver) || (api && api.objectMouseOver) || null;
          const omoEnt = omo && (omo.entityHit || omo.entity);
          if (omoEnt && this.isSameEntity(omoEnt, target)) {
            if (mc && this._callMethod(mc, ["clickMouse"], []).ok) return true;
            if (rawMc && this._callMethod(rawMc, ["clickMouse"], []).ok) return true;
          }
        } catch (_) {}

        // 3. Direct EntityPlayer.attackTargetEntityWithCurrentItem fallback
        const directLayers = [
          { user: player, tgt: proxyTarget },
          { user: rawPlayer, tgt: rawTarget }
        ];
        for (let i = 0; i < directLayers.length; i++) {
          const { user, tgt } = directLayers[i];
          if (!user || !tgt) continue;
          const hasDirect =
            typeof user.attackTargetEntityWithCurrentItem === "function" ||
            typeof user.$attackTargetEntityWithCurrentItem === "function";
          if (!hasDirect) continue;
          this._callMethod(user, ["swingItem"], []);
          const res = this._callMethod(user, ["attackTargetEntityWithCurrentItem"], [tgt]);
          if (res.ok) {
            return true;
          }
        }

        return false;
      } finally {
        this._inCustomAttack = false;
      }
    }

    // Temporarily rewinds target entity coordinates & boundingBox to a historical Backtrack sample
    // for the exact duration of attack dispatch, then restores live coordinates immediately.
    withBacktrackRewind(target, sample, fn) {
      if (!target || !sample || typeof fn !== "function" || this._btInRewind) {
        return typeof fn === "function" ? fn() : false;
      }

      const proxyTarget = this._wrapProxy(target) || target;
      const rawTarget = this._unwrapRaw(target) || target;
      const entList = rawTarget && rawTarget !== proxyTarget ? [proxyTarget, rawTarget] : [proxyTarget];

      const savedEnts = [];
      const savedBBs = [];

      const halfW = (Number(sample.width) || 0.6) * 0.5;
      const h = Number(sample.height) || 1.8;
      const targetMinX = sample.aabb ? sample.aabb.minX + 0.1 : sample.x - halfW;
      const targetMinY = sample.aabb ? sample.aabb.minY + 0.1 : sample.y;
      const targetMinZ = sample.aabb ? sample.aabb.minZ + 0.1 : sample.z - halfW;
      const targetMaxX = sample.aabb ? sample.aabb.maxX - 0.1 : sample.x + halfW;
      const targetMaxY = sample.aabb ? sample.aabb.maxY - 0.1 : sample.y + h;
      const targetMaxZ = sample.aabb ? sample.aabb.maxZ - 0.1 : sample.z + halfW;

      const posFields = [
        "posX", "$posX", "posY", "$posY", "posZ", "$posZ",
        "lastTickPosX", "$lastTickPosX", "lastTickPosY", "$lastTickPosY", "lastTickPosZ", "$lastTickPosZ",
        "prevPosX", "$prevPosX", "prevPosY", "$prevPosY", "prevPosZ", "$prevPosZ"
      ];

      this._btInRewind = true;
      try {
        for (let i = 0; i < entList.length; i++) {
          const ent = entList[i];
          if (!ent) continue;
          const snap = { ent, fields: {} };
          for (let k = 0; k < posFields.length; k++) {
            const key = posFields[k];
            try {
              if (typeof ent[key] === "number") {
                snap.fields[key] = ent[key];
                if (key.endsWith("X")) ent[key] = sample.x;
                else if (key.endsWith("Y")) ent[key] = sample.y;
                else if (key.endsWith("Z")) ent[key] = sample.z;
              }
            } catch (_) {}
          }
          savedEnts.push(snap);

          const bbCandidates = [];
          try { if (ent.entityBoundingBox) bbCandidates.push(ent.entityBoundingBox); } catch (_) {}
          try { if (ent.$entityBoundingBox) bbCandidates.push(ent.$entityBoundingBox); } catch (_) {}
          try { if (ent.boundingBox) bbCandidates.push(ent.boundingBox); } catch (_) {}
          try { if (ent.$boundingBox) bbCandidates.push(ent.$boundingBox); } catch (_) {}

          for (let b = 0; b < bbCandidates.length; b++) {
            const rawBb = bbCandidates[b];
            const bbObjs = [rawBb, this._unwrapRaw(rawBb)].filter(Boolean);
            for (let u = 0; u < bbObjs.length; u++) {
              const bb = bbObjs[u];
              if (savedBBs.some((s) => s.bb === bb)) continue;
              const bbSnap = { bb, vals: {} };
              const boxKeys = ["minX", "$minX", "minY", "$minY", "minZ", "$minZ", "maxX", "$maxX", "maxY", "$maxY", "maxZ", "$maxZ"];
              const newVals = {
                minX: targetMinX, $minX: targetMinX,
                minY: targetMinY, $minY: targetMinY,
                minZ: targetMinZ, $minZ: targetMinZ,
                maxX: targetMaxX, $maxX: targetMaxX,
                maxY: targetMaxY, $maxY: targetMaxY,
                maxZ: targetMaxZ, $maxZ: targetMaxZ
              };
              for (let bk = 0; bk < boxKeys.length; bk++) {
                const key = boxKeys[bk];
                try {
                  if (typeof bb[key] === "number") {
                    bbSnap.vals[key] = bb[key];
                    bb[key] = newVals[key];
                  }
                } catch (_) {}
              }
              savedBBs.push(bbSnap);
            }
          }
        }

        return fn();
      } finally {
        for (let i = 0; i < savedBBs.length; i++) {
          const { bb, vals } = savedBBs[i];
          for (const key of Object.keys(vals)) {
            try { bb[key] = vals[key]; } catch (_) {}
          }
        }
        for (let i = 0; i < savedEnts.length; i++) {
          const { ent, fields } = savedEnts[i];
          for (const key of Object.keys(fields)) {
            try { ent[key] = fields[key]; } catch (_) {}
          }
        }
        this._btInRewind = false;
      }
    }

    attackEntityWithBacktrack(target, sample) {
      if (!sample) return this.attackEntity(target);
      return this.withBacktrackRewind(target, sample, () => this.attackEntity(target));
    }

    setBacktrackPacketHandler(handlerFn) {
      this._btPacketHandler = typeof handlerFn === "function" ? handlerFn : null;
      this._installBacktrackPacketHooks();
      this._hookActiveNetHandler();
    }

    isBacktrackEntityPacket(pkt) {
      if (this._isNullObject(pkt)) return false;
      const cls = this._getTeaVMJavaClassName(pkt).toLowerCase();
      return (
        cls.includes("s14packetentity") ||
        cls.includes("s18packetentityteleport") ||
        cls.includes("s19packetentityheadlook") ||
        cls.includes("packetentity") ||
        cls.includes("entityteleport") ||
        cls.includes("entityheadlook")
      );
    }

    _readBacktrackEntityPacketId(pkt) {
      if (this._isNullObject(pkt)) return NaN;
      return this.num(pkt, ["getEntityId", "getEntityID", "entityId", "entityID"], NaN);
    }

    _installBacktrackPacketHooks() {
      const api = this.getModAPI();
      const self = this;
      if (
        !this._btPacketHooksInstalled &&
        api &&
        api.hooks &&
        api.hooks.methods &&
        api.util &&
        typeof api.util.getMethodFromPackage === "function"
      ) {
        const btMethodSpecs = [
          { pkg: "net.minecraft.client.network.NetHandlerPlayClient", method: "handleEntityMovement" },
          { pkg: "net.minecraft.client.network.NetHandlerPlayClient", method: "handleEntityTeleport" },
          { pkg: "net.minecraft.client.network.NetHandlerPlayClient", method: "handleEntityHeadLook" }
        ];
        for (let i = 0; i < btMethodSpecs.length; i++) {
          const spec = btMethodSpecs[i];
          let mKey = null;
          try {
            mKey = api.util.getMethodFromPackage(spec.pkg, spec.method);
          } catch (_) {
            mKey = null;
          }
          if (!mKey || typeof api.hooks.methods[mKey] !== "function" || this._hooksInstalled[mKey]) continue;
          const origFn = nyxTrack(api.hooks.methods[mKey]);
          this._origMethods[mKey] = origFn;
          this._hooksInstalled[mKey] = true;
          api.hooks.methods[mKey] = nyxSafeHook(origFn, function (...args) {
            const pkt = self._extractPacketFromHookArgs(args, (o) => self.isBacktrackEntityPacket(o));
            if (pkt) {
              self._notifyBacktrackEntityPacket(pkt);
              if (!self._btBypassReceive && self._btPacketHandler) {
                if (typeof pkt !== "object" || !self._btSeenPackets || !self._btSeenPackets.has(pkt)) {
                  if (typeof pkt === "object" && self._btSeenPackets) self._btSeenPackets.add(pkt);
                  const entId = self._readBacktrackEntityPacketId(pkt);
                  const action = self._btPacketHandler({
                    direction: "in",
                    type: "entity",
                    entityId: Number.isFinite(entId) ? Math.round(entId) : NaN,
                    packet: pkt,
                    replay: () => {
                      const prev = self._btBypassReceive;
                      self._btBypassReceive = true;
                      try {
                        return origFn.apply(this, args);
                      } finally {
                        self._btBypassReceive = prev;
                      }
                    }
                  });
                  if (action && action.cancel) {
                    return;
                  }
                }
              }
            }
            return origFn.apply(this, args);
          });
        }
        this._btPacketHooksInstalled = true;
      }
    }

    installBacktrackAttackHook(clickHandler, entityPacketHandler, entityAttackedHandler = null) {
      this._btClickMouseHandler = typeof clickHandler === "function" ? clickHandler : null;
      this._btEntityPacketCallback = typeof entityPacketHandler === "function" ? entityPacketHandler : null;
      if (typeof entityAttackedHandler === "function") {
        this._onEntityAttackedCallback = entityAttackedHandler;
      }
      this._installBacktrackPacketHooks();
      if (this._btAttackHookInstalled) return true;

      const api = this.getModAPI();
      const self = this;

      if (
        api &&
        api.hooks &&
        api.hooks.methods &&
        api.util &&
        typeof api.util.getMethodFromPackage === "function"
      ) {
        let clickKey = null;
        try {
          clickKey = api.util.getMethodFromPackage("net.minecraft.client.Minecraft", "clickMouse");
        } catch (_) {
          clickKey = null;
        }
        if (clickKey && typeof api.hooks.methods[clickKey] === "function" && !this._hooksInstalled[clickKey]) {
          const origClick = nyxTrack(api.hooks.methods[clickKey]);
          this._origMethods[clickKey] = origClick;
          this._hooksInstalled[clickKey] = true;
          api.hooks.methods[clickKey] = nyxSafeHook(origClick, function (...args) {
            if (!self._btInRewind && !self._inCustomAttack && !self._inCustomClick && self._btClickMouseHandler) {
              const intercepted = self._btClickMouseHandler();
              if (intercepted) {
                return;
              }
            }
            return origClick.apply(this, args);
          });
        }
      }

      const mcList = [this.getMinecraft(), this.getRawMinecraft()].filter(Boolean);
      for (let i = 0; i < mcList.length; i++) {
        const mcObj = mcList[i];
        ["clickMouse", "$clickMouse"].forEach((prop) => {
          try {
            const orig = nyxTrack(mcObj[prop]);
            if (typeof orig !== "function" || orig.__nyxBtWrapped) return;
            const wrapped = function (...args) {
              if (!self._btInRewind && !self._inCustomAttack && !self._inCustomClick && self._btClickMouseHandler) {
                const intercepted = self._btClickMouseHandler();
                if (intercepted) {
                  return;
                }
              }
              return orig.apply(this, args);
            };
            wrapped.__nyxBtWrapped = true;
            mcObj[prop] = nyxSafeHook(orig, wrapped);
            this._kdWrappedPrototypes.push({ target: mcObj, prop, orig });
          } catch (_) {}
        });
      }

      // Also hook PlayerControllerMP.attackEntity so vanilla 3.0-block left-clicks trigger Blockhit & W-Tap immediately
      if (
        api &&
        api.hooks &&
        api.hooks.methods &&
        api.util &&
        typeof api.util.getMethodFromPackage === "function"
      ) {
        try {
          const atkKey = api.util.getMethodFromPackage("net.minecraft.client.multiplayer.PlayerControllerMP", "attackEntity");
          if (atkKey && typeof api.hooks.methods[atkKey] === "function" && !this._hooksInstalled[atkKey]) {
            const origAtk = nyxTrack(api.hooks.methods[atkKey]);
            this._origMethods[atkKey] = origAtk;
            this._hooksInstalled[atkKey] = true;
            api.hooks.methods[atkKey] = nyxSafeHook(origAtk, function (...args) {
              const res = origAtk.apply(this, args);
              if (!self._inCustomAttack && typeof self._onEntityAttackedCallback === "function") {
                const tgt = args.length >= 3 ? args[2] : args.length >= 2 ? args[1] : args[0];
                if (tgt && !self._isNullObject(tgt) && !self.isSelfEntity(tgt)) {
                  try { self._onEntityAttackedCallback(tgt); } catch (_) {}
                }
              }
              return res;
            });
          }
        } catch (_) {}
      }

      // Wrap attackEntity directly on raw PlayerControllerMP prototype in TeaVM so vanilla left-clicks always notify Blockhit & W-Tap
      try {
        const rawPc = this.getRawPlayerController();
        if (rawPc) {
          let cur = rawPc;
          let depth = 0;
          while (cur && cur !== Object.prototype && depth < 5) {
            depth++;
            const atkNames = this._discoverMatchingMethodNames(cur, /^(?:\$)?(?:attackEntity|func_78764_a)\d*$/);
            for (let a = 0; a < atkNames.length; a++) {
              const prop = atkNames[a];
              const orig = cur[prop];
              if (typeof orig !== "function" || orig.__nyxPcAtkWrapped) continue;
              const wrapped = function (...args) {
                const res = orig.apply(this, args);
                if (!self._inCustomAttack && typeof self._onEntityAttackedCallback === "function") {
                  const tgt = args.length >= 2 ? args[1] : args[0];
                  if (tgt && !self._isNullObject(tgt) && !self.isSelfEntity(tgt)) {
                    try { self._onEntityAttackedCallback(tgt); } catch (_) {}
                  }
                }
                return res;
              };
              wrapped.__nyxPcAtkWrapped = true;
              cur[prop] = nyxSafeHook(orig, wrapped);
              this._kdWrappedPrototypes.push({ target: cur, prop, orig });
            }
            try { cur = Object.getPrototypeOf(cur); } catch (_) { break; }
          }
        }
      } catch (_) {}

      this._btAttackHookInstalled = true;
      return true;
    }

    _getAttackKeyBindings() {
      const settings = this.getSettings();
      const mc = this.getMinecraft();
      const rawMc = this.getRawMinecraft();
      const kbCandidates = [];
      const pushKb = (kb) => {
        if (this._isNullObject(kb)) return;
        if (!kbCandidates.includes(kb)) kbCandidates.push(kb);
        const rawKb = this._unwrapRaw(kb);
        if (!this._isNullObject(rawKb) && !kbCandidates.includes(rawKb)) kbCandidates.push(rawKb);
      };
      try {
        if (settings && (settings.keyBindAttack || settings.$keyBindAttack)) {
          pushKb(settings.keyBindAttack || settings.$keyBindAttack);
        }
      } catch (_) {}
      try {
        const gs = mc && (mc.gameSettings || mc.$gameSettings);
        if (gs && (gs.keyBindAttack || gs.$keyBindAttack)) {
          pushKb(gs.keyBindAttack || gs.$keyBindAttack);
        }
      } catch (_) {}
      try {
        const rGs = rawMc && (rawMc.gameSettings || rawMc.$gameSettings);
        if (rGs && (rGs.keyBindAttack || rGs.$keyBindAttack)) {
          pushKb(rGs.keyBindAttack || rGs.$keyBindAttack);
        }
      } catch (_) {}
      return kbCandidates;
    }

    setAttackKeyPressed(pressed) {
      const kbs = this._getAttackKeyBindings();
      for (let i = 0; i < kbs.length; i++) {
        this._applyKeyBindingState(kbs[i], pressed);
      }
    }

    // Authentic Minecraft 1.8.8 left-click execution via keyBindAttack + Minecraft.clickMouse()
    // Preserves vanilla click pipeline, swing animation, leftClickCounter behavior, and anticheat packet order.
    performLeftClickInput(options = {}) {
      if (this._inCustomClick || this._inCustomAttack) return false;
      const nowClick = typeof performance !== "undefined" ? performance.now() : Date.now();
      const allowSameTick = Boolean(options && options.allowSameTick);
      if (!allowSameTick && (this._lastClickSyncCycle === this._syncCycle || nowClick - (this._lastClickDispatchAt || 0) < this.getAdaptiveMinGapMs(44, 32))) {
        return false;
      }

      const player = this.getPlayer();
      const mc = this.getMinecraft();
      const rawMc = this.getRawMinecraft();
      if (!player) return false;
      const allowWhileUsing = Boolean(options && options.allowWhileUsing) || Boolean(this._allowSameTickSwordBlock);
      if (!allowWhileUsing && (this.isUsingItem(player) || !this.canDispatchAttackSafely(42))) {
        return false;
      }

      const clearMissCooldown = Boolean(options && options.clearMissCooldown === true);

      // Respect vanilla 10-tick leftClickCounter miss cooldown unless caller explicitly verified a valid entity target
      if (!clearMissCooldown) {
        try {
          if (mc && typeof mc.leftClickCounter === "number" && mc.leftClickCounter > 0) return false;
          if (rawMc && typeof rawMc.$leftClickCounter === "number" && rawMc.$leftClickCounter > 0) return false;
        } catch (_) {}
      }

      this._inCustomClick = true;
      try {
        if (clearMissCooldown) {
          try {
            if (mc && typeof mc.leftClickCounter === "number" && mc.leftClickCounter > 0) {
              mc.leftClickCounter = 0;
            }
            if (rawMc && typeof rawMc.$leftClickCounter === "number" && rawMc.$leftClickCounter > 0) {
              rawMc.$leftClickCounter = 0;
            }
          } catch (_) {}
        }

        this.setAttackKeyPressed(true);
        let clicked = false;
        const mcList = [mc, rawMc].filter(Boolean);
        for (let i = 0; i < mcList.length && !clicked; i++) {
          const mObj = mcList[i];
          if (!this._swapCache) this._swapCache = {};
          if (!this._swapCache.cmNames) {
            this._swapCache.cmNames = this._discoverMatchingMethodNames(mObj, /^(?:\$)?(?:clickMouse|func_147116_af)\d*$/);
          }
          const cmNames = this._swapCache.cmNames.length > 0 ? this._swapCache.cmNames : ["clickMouse", "func_147116_af"];
          if (this._callMethod(mObj, cmNames, []).ok) {
            clicked = true;
          }
        }

        if (clicked) {
          this._lastClickSyncCycle = this._syncCycle;
          this._lastClickDispatchAt = nowClick;
        }
        return clicked;
      } finally {
        this.setAttackKeyPressed(Boolean(this._keyState && this._keyState.lmb));
        this._inCustomClick = false;
      }
    }

    // Silent left-click for SilentAura: verifies silent look sync, temporarily applies quantized silent angles around
    // EntityRenderer.getMouseOver(1.0), executes vanilla clickMouse() left-click input only on verified target hit,
    // and restores saved camera/crosshair state without running a redundant second TeaVM raycast.
    performSilentLeftClick(player, target, yaw, pitch, btSample = null) {
      if (this._inCustomClick || this._inCustomAttack) return false;
      const nowClick = typeof performance !== "undefined" ? performance.now() : Date.now();
      if (this._lastClickSyncCycle === this._syncCycle || nowClick - (this._lastClickDispatchAt || 0) < this.getAdaptiveMinGapMs(44, 32)) {
        return false;
      }

      const p = player || this.getPlayer();
      const rawP = this.getRawPlayer();
      const mc = this.getMinecraft();
      const rawMc = this.getRawMinecraft();
      const mcList = [rawMc, mc].filter(Boolean);
      if (!p || !target || !this.isEntityAlive(target) || this.isSelfEntity(target) || mcList.length === 0) {
        return false;
      }
      if (!this._allowSameTickSwordBlock && (this.isUsingItem(p) || !this.canDispatchAttackSafely(42))) {
        return false;
      }

      if (this._silentRotActive && Number.isFinite(yaw) && Number.isFinite(pitch) && !this.syncSilentLookPacket(p)) {
        return false;
      }

      if (!this._swapCache) this._swapCache = {};
      const sc = this._swapCache;
      if (!sc.er) {
        for (let i = 0; i < mcList.length && !sc.er; i++) {
          let er = null;
          try { er = mcList[i].$entityRenderer || mcList[i].entityRenderer; } catch (_) {}
          if (er && !this._isNullObject(er)) sc.er = er;
        }
      }
      const er = sc.er;
      if (!er) return false;
      if (!sc.gmoNames) {
        sc.gmoNames = this._discoverMatchingMethodNames(er, /^(?:\$)?(?:getMouseOver|func_78473_a)\d*$/);
      }
      const gmo = sc.gmoNames.length > 0 ? sc.gmoNames : ["getMouseOver", "func_78473_a"];

      const savedHover = [];
      for (let i = 0; i < mcList.length; i++) {
        const mObj = mcList[i];
        const snap = { obj: mObj, fields: [] };
        const keys = ["objectMouseOver", "$objectMouseOver", "pointedEntity", "$pointedEntity"];
        for (let k = 0; k < keys.length; k++) {
          const key = keys[k];
          try {
            if (key in mObj) {
              snap.fields.push({ key, val: mObj[key] });
            }
          } catch (_) {}
        }
        if (snap.fields.length > 0) savedHover.push(snap);
      }

      const ents = rawP && rawP !== p ? [rawP, p] : [p];
      let saved = [];
      try {
        if (Number.isFinite(yaw) && Number.isFinite(pitch)) {
          saved = this._pushTempSilentEntityRotations(ents, yaw, pitch, false);
        }

        const runRaycastAndClick = () => {
          this._callMethod(er, gmo, [1.0]);
          const omoEnt = this.getObjectMouseOverEntity();
          if (omoEnt && this.isSameEntity(omoEnt, target)) {
            return this.performLeftClickInput({ clearMissCooldown: true });
          }
          return false;
        };

        if (btSample) {
          return this.withBacktrackRewind(target, btSample, runRaycastAndClick);
        }
        return runRaycastAndClick();
      } finally {
        if (saved.length > 0) {
          this._popTempSilentEntityRotations(saved);
        }
        if (savedHover.length > 0) {
          for (let i = 0; i < savedHover.length; i++) {
            const s = savedHover[i];
            for (let j = 0; j < s.fields.length; j++) {
              try { s.obj[s.fields[j].key] = s.fields[j].val; } catch (_) {}
            }
          }
        } else {
          try { this._callMethod(er, gmo, [1.0]); } catch (_) {}
        }
      }
    }

    // Normal left-click action for Autoclicker (preserves vanilla miss cooldown on bare swings)
    performNormalSwingClick() {
      return this.performLeftClickInput({ clearMissCooldown: false });
    }

    // Safe no-op Reach hook manager: avoids hooking TeaVM render-loop PlayerControllerMP.getBlockReachDistance
    // (which causes TeaVM proxy/signature freezes); combat reach is handled cleanly on swing/click raycast.
    applyReachHook(enabled, reachDistance, maxCap = 4.50) {
      const api = this.getModAPI();
      const methodKey = this._reachMethodKey;
      if (methodKey && this._hooksInstalled[methodKey]) {
        try {
          if (api && api.hooks && api.hooks.methods && this._origMethods[methodKey]) {
            api.hooks.methods[methodKey] = this._origMethods[methodKey];
          }
        } catch (_) {}
        delete this._hooksInstalled[methodKey];
        delete this._origMethods[methodKey];
      }
      this._reachHookActive = false;
      this._lastHookedReach = 3.0;
      return false;
    }

    // Resolves the packet object from TeaVM/ModAPI hook arguments regardless of whether `this`
    // is bound to the handler instance (args[0] = packet) or passed explicitly (args = [$this, packet]).
    _extractPacketFromHookArgs(args, expectedCheck = null) {
      if (!args || args.length === 0) return null;
      const cands = [];
      if (!this._isNullObject(args[0])) cands.push(args[0]);
      if (args.length >= 2 && !this._isNullObject(args[1])) cands.push(args[1]);
      if (args.length >= 3 && !this._isNullObject(args[2])) cands.push(args[2]);

      if (typeof expectedCheck === "function") {
        for (let i = 0; i < cands.length; i++) {
          if (expectedCheck(cands[i])) return cands[i];
        }
      }

      for (let i = 0; i < cands.length; i++) {
        const obj = cands[i];
        const cls = this._getTeaVMJavaClassName(obj).toLowerCase();
        if (
          cls.includes("packet") ||
          cls.includes("s12") ||
          cls.includes("c0f") ||
          cls.includes("c00") ||
          cls.includes("s14") ||
          cls.includes("s18")
        ) {
          return obj;
        }
      }

      // If args[0] is NetHandlerPlayClient / NetworkManager / ChannelHandlerContext, prefer args[1]
      if (cands.length >= 2) {
        const cls0 = this._getTeaVMJavaClassName(cands[0]).toLowerCase();
        if (
          cls0.includes("nethandler") ||
          cls0.includes("networkmanager") ||
          cls0.includes("channelhandler") ||
          typeof cands[0].addToSendQueue === "function" ||
          typeof cands[0].$addToSendQueue === "function" ||
          typeof cands[0].sendPacket === "function" ||
          typeof cands[0].$sendPacket === "function"
        ) {
          return cands[1];
        }
      }

      return cands[0] || null;
    }

    _notifyBacktrackEntityPacket(pkt) {
      if (!this._btEntityPacketCallback || this._isNullObject(pkt)) return;
      const cls = this._getTeaVMJavaClassName(pkt).toLowerCase();
      if (
        cls.includes("s14packetentity") ||
        cls.includes("s18packetentityteleport") ||
        cls.includes("packetentity") ||
        cls.includes("entityteleport")
      ) {
        const entId = this.num(pkt, ["getEntityId", "getEntityID", "entityId", "entityID"], NaN);
        if (Number.isFinite(entId)) {
          try {
            this._btEntityPacketCallback(Math.round(entId));
          } catch (_) {}
        }
      }
    }

    // Installs TeaVM & ModAPI packet + velocity hooks for S12PacketEntityVelocity, setVelocity & C0FPacketConfirmTransaction
    installKnockbackDelayPacketHooks(handler) {
      this._kdPacketHandler = typeof handler === "function" ? handler : null;
      if (!this._kdPacketHandler) return false;
      if (!this._kdSeenPackets) {
        this._kdSeenPackets = new WeakSet();
      }

      const api = this.getModAPI();
      const self = this;

      // 1. Hook ModAPI hooks.methods for NetHandlerPlayClient, NetworkManager, S12PacketEntityVelocity & Entity.setVelocity
      if (
        !this._kdHooksInstalled &&
        api &&
        api.hooks &&
        api.hooks.methods &&
        api.util &&
        typeof api.util.getMethodFromPackage === "function"
      ) {
        const hookTargets = [
          {
            pkg: "net.minecraft.client.network.NetHandlerPlayClient",
            method: "handleEntityVelocity",
            kind: "velocity"
          },
          {
            pkg: "net.minecraft.client.network.NetHandlerPlayClient",
            method: "handleExplosion",
            kind: "explosion"
          },
          {
            pkg: "net.minecraft.network.play.server.S12PacketEntityVelocity",
            method: "processPacket",
            kind: "velocity_self"
          },
          {
            pkg: "net.minecraft.entity.Entity",
            method: "setVelocity",
            kind: "set_velocity"
          },
          {
            pkg: "net.minecraft.client.entity.EntityPlayerSP",
            method: "setVelocity",
            kind: "set_velocity"
          },
          {
            pkg: "net.minecraft.client.network.NetHandlerPlayClient",
            method: "addToSendQueue",
            kind: "send"
          },
          {
            pkg: "net.minecraft.network.NetworkManager",
            method: "sendPacket",
            kind: "send"
          },
          {
            pkg: "net.minecraft.network.NetworkManager",
            method: "dispatchPacket",
            kind: "send"
          },
          {
            pkg: "net.minecraft.client.network.NetHandlerPlayClient",
            method: "handleParticles",
            kind: "particles"
          },
          {
            pkg: "net.minecraft.client.network.NetHandlerPlayClient",
            method: "handleKeepAlive",
            kind: "keepalive"
          },
          {
            pkg: "net.minecraft.client.network.NetHandlerPlayClient",
            method: "handlePlayerPosLook",
            kind: "poslook"
          }
        ];

        for (let i = 0; i < hookTargets.length; i++) {
          const spec = hookTargets[i];
          let mKey = null;
          try {
            mKey = api.util.getMethodFromPackage(spec.pkg, spec.method);
          } catch (_) {
            mKey = null;
          }
          if (!mKey || this._hooksInstalled[mKey]) continue;
          const origFn = nyxTrack(api.hooks.methods[mKey]);
          if (typeof origFn !== "function") continue;

          this._origMethods[mKey] = origFn;
          this._hooksInstalled[mKey] = true;

          if (spec.kind === "set_velocity") {
            api.hooks.methods[mKey] = nyxSafeHook(origFn, function (...args) {
              if (!self._kdInVelocityReplay && !self._kdBypassReceive && self._kdPacketHandler) {
                let targetEnt = null;
                let vx = NaN;
                let vy = NaN;
                let vz = NaN;
                if (
                  args.length >= 4 &&
                  typeof args[1] === "number" &&
                  typeof args[2] === "number" &&
                  typeof args[3] === "number"
                ) {
                  targetEnt = args[0];
                  vx = args[1];
                  vy = args[2];
                  vz = args[3];
                } else if (
                  args.length >= 3 &&
                  typeof args[0] === "number" &&
                  typeof args[1] === "number" &&
                  typeof args[2] === "number"
                ) {
                  targetEnt = this;
                  vx = args[0];
                  vy = args[1];
                  vz = args[2];
                }

                if (
                  targetEnt &&
                  self.isSelfEntity(targetEnt) &&
                  Number.isFinite(vx) &&
                  Number.isFinite(vy) &&
                  Number.isFinite(vz)
                ) {
                  const action = self._kdPacketHandler({
                    direction: "in",
                    type: "direct_velocity",
                    vx,
                    vy,
                    vz,
                    replay: () => {
                      const prevRep = self._kdInVelocityReplay;
                      self._kdInVelocityReplay = true;
                      try {
                        return origFn.apply(this, args);
                      } finally {
                        self._kdInVelocityReplay = prevRep;
                      }
                    }
                  });
                  if (action && action.cancel) {
                    return;
                  }
                }
              }
              return origFn.apply(this, args);
            });
          } else if (spec.kind === "velocity" || spec.kind === "velocity_self" || spec.kind === "explosion") {
            api.hooks.methods[mKey] = nyxSafeHook(origFn, function (...args) {
              const pkt =
                spec.kind === "velocity_self" && self.isEntityVelocityPacket(this)
                  ? this
                  : self._extractPacketFromHookArgs(
                      args,
                      (o) => self.isEntityVelocityPacket(o) || self.isExplosionPacket(o)
                    );
              if (!self._kdBypassReceive && self._kdPacketHandler && pkt) {
                if (typeof pkt === "object" && self._kdSeenPackets) {
                  if (self._kdSeenPackets.has(pkt)) {
                    return origFn.apply(this, args);
                  }
                  self._kdSeenPackets.add(pkt);
                }
                const action = self._kdPacketHandler({
                  direction: "in",
                  type: self.isExplosionPacket(pkt) ? "explosion" : "velocity",
                  packet: pkt,
                  replay: () => {
                    const prev = self._kdBypassReceive;
                    const prevRep = self._kdInVelocityReplay;
                    self._kdBypassReceive = true;
                    self._kdInVelocityReplay = true;
                    try {
                      return origFn.apply(this, args);
                    } finally {
                      self._kdBypassReceive = prev;
                      self._kdInVelocityReplay = prevRep;
                    }
                  }
                });
                if (action && action.cancel) {
                  return;
                }
              }
              return origFn.apply(this, args);
            });
          } else if (spec.kind === "poslook") {
            api.hooks.methods[mKey] = nyxSafeHook(origFn, function (...args) {
              if (self._kdPacketHandler) {
                try {
                  self._kdPacketHandler({ direction: "in", type: "poslook" });
                } catch (_) {}
              }
              return origFn.apply(this, args);
            });
          } else if (spec.kind === "particles" || spec.kind === "keepalive") {
            api.hooks.methods[mKey] = nyxSafeHook(origFn, function (...args) {
              if (!self._kdBypassReceive && self._kdPacketHandler) {
                const pkt = args && args.length > 0 ? args[0] : null;
                const action = self._kdPacketHandler({
                  direction: "in",
                  type: spec.kind,
                  packet: pkt,
                  className: spec.kind === "particles" ? "S2APacketParticles" : "S00PacketKeepAlive"
                });
                if (action && action.cancel) {
                  return;
                }
              }
              return origFn.apply(this, args);
            });
          } else {
            api.hooks.methods[mKey] = nyxSafeHook(origFn, function (...args) {
              const pkt = self._extractPacketFromHookArgs(
                args,
                (o) => self.isConfirmTransactionPacket(o) || self.isKeepAlivePacket(o)
              );
              if (!self._kdBypassSend && self._kdPacketHandler && pkt) {
                if (typeof pkt === "object" && self._kdSeenPackets) {
                  if (self._kdSeenPackets.has(pkt)) {
                    return origFn.apply(this, args);
                  }
                  self._kdSeenPackets.add(pkt);
                }
                const action = self._kdPacketHandler({
                  direction: "out",
                  type: "send",
                  packet: pkt,
                  replay: () => {
                    const prevBypass = self._kdBypassSend;
                    self._kdBypassSend = true;
                    try {
                      return origFn.apply(this, args);
                    } finally {
                      self._kdBypassSend = prevBypass;
                    }
                  }
                });
                if (action && action.cancel) {
                  return;
                }
              }
              return origFn.apply(this, args);
            });
          }
        }
        this._kdHooksInstalled = true;
      }

      // 2. Bind ModAPI packet events if supported by this EaglerForge runtime
      if (!this._kdModApiListenerBound && api && typeof api.addEventListener === "function") {
        this._kdModApiListenerBound = true;
        const eventNames = ["packet", "sendpacket", "receivepacket"];
        for (let i = 0; i < eventNames.length; i++) {
          const evName = eventNames[i];
          try {
            api.addEventListener(evName, (ev) => {
              if (!ev) return;
              const rawPkt = ev.packet || ev.data || ev;
              const pkt = self._unwrapRaw(rawPkt) || rawPkt;
              if (!pkt) return;

              self._notifyBacktrackEntityPacket(pkt);
              if (
                self._flServerResetHandler &&
                (self.isServerPosLookPacket(pkt) || self.isEntityVelocityPacket(pkt) || self.isExplosionPacket(pkt))
              ) {
                try {
                  if (self.isServerPosLookPacket(pkt)) {
                    const sbNow = typeof performance !== "undefined" ? performance.now() : Date.now();
                    self._silentSetbackUntil = sbNow + 90;
                    self._silentLastSentAt = 0;
                    self._silentLastPacketAt = 0;
                    self._silentLastWalkAt = 0;
                    self._miMoveFixPending = false;
                    self._miMoveFixSyncCycle = -1;
                    self._nyxLogSetback();
                  }
                  self._flServerResetHandler(self.isServerPosLookPacket(pkt) ? "poslook" : "velocity");
                } catch (_) {}
              }

              if (self.isServerPosLookPacket(pkt) && self._btPacketHandler) {
                try {
                  self._btPacketHandler({ direction: "in", type: "poslook", packet: pkt });
                } catch (_) {}
              }

              if (!self._btBypassReceive && self._btPacketHandler && self.isBacktrackEntityPacket(pkt)) {
                if (typeof pkt !== "object" || !self._btSeenPackets || !self._btSeenPackets.has(pkt)) {
                  if (typeof pkt === "object" && self._btSeenPackets) self._btSeenPackets.add(pkt);
                  const entId = self._readBacktrackEntityPacketId(pkt);
                  const btAct = self._btPacketHandler({
                    direction: "in",
                    type: "entity",
                    entityId: Number.isFinite(entId) ? Math.round(entId) : NaN,
                    packet: pkt,
                    replay: () => {
                      const prev = self._btBypassReceive;
                      self._btBypassReceive = true;
                      try {
                        const nh = self.getNetHandler();
                        const cls = self._getTeaVMJavaClassName(pkt).toLowerCase();
                        if (nh) {
                          if (cls.includes("teleport") && typeof nh.handleEntityTeleport === "function") {
                            nh.handleEntityTeleport(pkt);
                          } else if (cls.includes("headlook") && typeof nh.handleEntityHeadLook === "function") {
                            nh.handleEntityHeadLook(pkt);
                          } else if (typeof nh.handleEntityMovement === "function") {
                            nh.handleEntityMovement(pkt);
                          } else if (typeof pkt.processPacket === "function") {
                            pkt.processPacket(nh);
                          }
                        }
                      } finally {
                        self._btBypassReceive = prev;
                      }
                    }
                  });
                  if (btAct && btAct.cancel) {
                    try {
                      if (typeof ev.preventDefault === "function") ev.preventDefault();
                      else ev.preventDefault = true;
                    } catch (_) {}
                    try {
                      if ("cancel" in ev) ev.cancel = true;
                      if ("cancelled" in ev) ev.cancelled = true;
                    } catch (_) {}
                    return;
                  }
                }
              }

              if (!self._kdPacketHandler) return;

              if (self.isServerPosLookPacket(pkt)) {
                try {
                  self._kdPacketHandler({ direction: "in", type: "poslook", packet: pkt });
                } catch (_) {}
                return;
              }

              const isVel = self.isEntityVelocityPacket(pkt) || self.isExplosionPacket(pkt);
              const isTxOrKa = self.isConfirmTransactionPacket(pkt) || self.isKeepAlivePacket(pkt);
              const isOut =
                evName === "sendpacket" ||
                ev.direction === "out" ||
                ev.bound === "server" ||
                (!isVel && isTxOrKa);

              if (isOut && self._kdBypassSend) return;
              if (!isOut && self._kdBypassReceive) return;
              if ((isVel || isTxOrKa) && typeof pkt === "object" && self._kdSeenPackets) {
                if (self._kdSeenPackets.has(pkt)) return;
                self._kdSeenPackets.add(pkt);
              }

              const action = self._kdPacketHandler({
                direction: isOut ? "out" : "in",
                type: isOut ? "send" : self.isExplosionPacket(pkt) ? "explosion" : "velocity",
                packet: pkt,
                replay: isOut
                  ? () => self.sendClientPacketDirect(pkt)
                  : () => {
                      const vel = self.readVelocityPacketData(pkt);
                      if (vel) {
                        self.applyVelocityMotionToPlayer(vel.motionX, vel.motionY, vel.motionZ);
                      }
                    }
              });
              if (action && action.cancel) {
                try {
                  if (typeof ev.preventDefault === "function") ev.preventDefault();
                  else ev.preventDefault = true;
                } catch (_) {}
                try {
                  if ("cancel" in ev) ev.cancel = true;
                  if ("cancelled" in ev) ev.cancelled = true;
                } catch (_) {}
              }
            });
          } catch (_) {}
        }
      }

      // 3. Wrap active NetHandlerPlayClient, NetworkManager & EntityPlayerSP prototype methods in TeaVM/proxy layers
      this._hookActiveNetHandler();
      return true;
    }

    _discoverMatchingMethodNames(obj, regex) {
      if (!obj || (typeof obj !== "object" && typeof obj !== "function")) return [];
      if (!this._protoMethodCache && typeof WeakMap === "function") {
        this._protoMethodCache = new WeakMap();
      }
      const cacheKey = `${regex.source}|${regex.flags}`;
      let proto = null;
      try {
        proto = Object.getPrototypeOf(obj);
      } catch (_) {}
      const targetKey = proto && (typeof proto === "object" || typeof proto === "function") ? proto : obj;
      if (this._protoMethodCache && targetKey && (typeof targetKey === "object" || typeof targetKey === "function")) {
        const bucket = this._protoMethodCache.get(targetKey);
        if (bucket && Object.prototype.hasOwnProperty.call(bucket, cacheKey)) {
          return bucket[cacheKey];
        }
      }

      const names = new Set();
      let cur = obj;
      let depth = 0;
      while (cur && cur !== Object.prototype && depth < 8) {
        depth++;
        try {
          const own = Object.getOwnPropertyNames(cur);
          for (let i = 0; i < own.length; i++) {
            const k = own[i];
            if (!regex.test(k)) continue;
            try {
              if (typeof obj[k] === "function") {
                names.add(k);
              }
            } catch (_) {}
          }
        } catch (_) {}
        try {
          cur = Object.getPrototypeOf(cur);
        } catch (_) {
          break;
        }
      }
      const result = Array.from(names);
      if (this._protoMethodCache && targetKey && (typeof targetKey === "object" || typeof targetKey === "function")) {
        let bucket = this._protoMethodCache.get(targetKey);
        if (!bucket) {
          bucket = Object.create(null);
          this._protoMethodCache.set(targetKey, bucket);
        }
        bucket[cacheKey] = result;
      }
      return result;
    }

    _hookActiveNetHandler() {
      if (!this._kdPacketHandler) return;
      const p = this.getPlayer();
      const rawP = this.getRawPlayer();
      const mc = this.getMinecraft();
      const rawMc = this.getRawMinecraft();
      const self = this;

      const targetObjs = [];
      const pushTarget = (obj) => {
        if (this._isNullObject(obj)) return;
        targetObjs.push(obj);
        const rawObj = this._unwrapRaw(obj);
        if (rawObj && rawObj !== obj) targetObjs.push(rawObj);

        const scanRoots = rawObj && rawObj !== obj ? [obj, rawObj] : [obj];
        for (let r = 0; r < scanRoots.length; r++) {
          const root = scanRoots[r];
          if (!root || typeof root !== "object") continue;
          try {
            const keys = Object.getOwnPropertyNames(root);
            for (let k = 0; k < keys.length; k++) {
              const key = keys[k];
              if (/^\$?(netManager|myNetworkManager)\d*$/.test(key)) {
                const nm = root[key];
                if (!this._isNullObject(nm)) {
                  targetObjs.push(nm);
                  const rawNm = this._unwrapRaw(nm);
                  if (rawNm && rawNm !== nm) targetObjs.push(rawNm);
                }
              }
            }
          } catch (_) {}
          try {
            if (typeof root.getNetworkManager === "function") {
              const nm = root.getNetworkManager();
              if (!this._isNullObject(nm)) targetObjs.push(nm);
            }
            if (typeof root.$getNetworkManager === "function") {
              const nm = root.$getNetworkManager();
              if (!this._isNullObject(nm)) targetObjs.push(nm);
            }
          } catch (_) {}
        }
      };

      const playerRoots = [p, rawP].filter(Boolean);
      for (let i = 0; i < playerRoots.length; i++) {
        const pr = playerRoots[i];
        try { if (pr.sendQueue) pushTarget(pr.sendQueue); } catch (_) {}
        try { if (pr.$sendQueue) pushTarget(pr.$sendQueue); } catch (_) {}
        try {
          const pKeys = Object.getOwnPropertyNames(pr);
          for (let k = 0; k < pKeys.length; k++) {
            if (/^\$?sendQueue\d*$/.test(pKeys[k])) {
              pushTarget(pr[pKeys[k]]);
            }
          }
        } catch (_) {}
      }

      const mcRoots = [mc, rawMc].filter(Boolean);
      for (let i = 0; i < mcRoots.length; i++) {
        const mr = mcRoots[i];
        try {
          if (typeof mr.getNetHandler === "function") pushTarget(mr.getNetHandler());
        } catch (_) {}
        try {
          if (typeof mr.$getNetHandler === "function") pushTarget(mr.$getNetHandler());
        } catch (_) {}
        try {
          const mKeys = Object.getOwnPropertyNames(mr);
          for (let k = 0; k < mKeys.length; k++) {
            if (/^\$?(myNetworkManager|theNetHandler)\d*$/.test(mKeys[k])) {
              pushTarget(mr[mKeys[k]]);
            }
          }
        } catch (_) {}
      }

      for (let i = 0; i < targetObjs.length; i++) {
        const nh = targetObjs[i];
        if (!nh || (typeof nh !== "object" && typeof nh !== "function")) continue;
        if (this._kdHookedInstances.has(nh)) continue;
        this._kdHookedInstances.add(nh);

        const wrapSendMethod = (propName) => {
          try {
            const orig = nh[propName];
            if (typeof orig !== "function" || orig.__nyxKdWrapped) return;
            const wrapped = function (...args) {
              const pkt = self._extractPacketFromHookArgs(
                args,
                (o) => self.isConfirmTransactionPacket(o) || self.isKeepAlivePacket(o)
              );
              if (!self._kdBypassSend && self._kdPacketHandler && pkt) {
                if (typeof pkt === "object" && self._kdSeenPackets) {
                  if (self._kdSeenPackets.has(pkt)) {
                    return orig.apply(this, args);
                  }
                  self._kdSeenPackets.add(pkt);
                }
                const action = self._kdPacketHandler({
                  direction: "out",
                  type: "send",
                  packet: pkt,
                  replay: () => {
                    const prev = self._kdBypassSend;
                    self._kdBypassSend = true;
                    try {
                      return orig.apply(this, args);
                    } finally {
                      self._kdBypassSend = prev;
                    }
                  }
                });
                if (action && action.cancel) return;
              }
              return orig.apply(this, args);
            };
            wrapped.__nyxKdWrapped = true;
            wrapped.__nyxKdOrig = orig;
            nh[propName] = wrapped;
            this._kdWrappedPrototypes.push({ target: nh, prop: propName, orig });
          } catch (_) {}
        };

        const wrapVelMethod = (propName) => {
          try {
            const orig = nh[propName];
            if (typeof orig !== "function" || orig.__nyxKdWrapped) return;
            const wrapped = function (...args) {
              const pkt = self._extractPacketFromHookArgs(
                args,
                (o) => self.isEntityVelocityPacket(o) || self.isExplosionPacket(o)
              );
              if (!self._kdBypassReceive && self._kdPacketHandler && pkt) {
                if (typeof pkt === "object" && self._kdSeenPackets) {
                  if (self._kdSeenPackets.has(pkt)) {
                    return orig.apply(this, args);
                  }
                  self._kdSeenPackets.add(pkt);
                }
                const action = self._kdPacketHandler({
                  direction: "in",
                  type: self.isExplosionPacket(pkt) ? "explosion" : "velocity",
                  packet: pkt,
                  replay: () => {
                    const prev = self._kdBypassReceive;
                    const prevRep = self._kdInVelocityReplay;
                    self._kdBypassReceive = true;
                    self._kdInVelocityReplay = true;
                    try {
                      return orig.apply(this, args);
                    } finally {
                      self._kdBypassReceive = prev;
                      self._kdInVelocityReplay = prevRep;
                    }
                  }
                });
                if (action && action.cancel) return;
              }
              return orig.apply(this, args);
            };
            wrapped.__nyxKdWrapped = true;
            wrapped.__nyxKdOrig = orig;
            nh[propName] = wrapped;
            this._kdWrappedPrototypes.push({ target: nh, prop: propName, orig });
          } catch (_) {}
        };

        const sendNames = this._discoverMatchingMethodNames(
          nh,
          /^(?:\$)?(?:addToSendQueue|sendPacket|dispatchPacket)\d*$/
        );
        for (let s = 0; s < sendNames.length; s++) {
          wrapSendMethod(sendNames[s]);
        }

        const velNames = this._discoverMatchingMethodNames(
          nh,
          /^(?:\$)?(?:handleEntityVelocity|handleExplosion)\d*$/
        );
        for (let v = 0; v < velNames.length; v++) {
          wrapVelMethod(velNames[v]);
        }

        const btEntMoveNames = this._discoverMatchingMethodNames(
          nh,
          /^(?:\$)?(?:handleEntityMovement|handleEntityTeleport|handleEntityHeadLook)\d*$/
        );
        for (let bmIdx = 0; bmIdx < btEntMoveNames.length; bmIdx++) {
          const propName = btEntMoveNames[bmIdx];
          try {
            const orig = nh[propName];
            if (typeof orig !== "function" || orig.__nyxBtEntWrapped) continue;
            const wrapped = function (...args) {
              const pkt = self._extractPacketFromHookArgs(args, (o) => self.isBacktrackEntityPacket(o));
              if (pkt) {
                self._notifyBacktrackEntityPacket(pkt);
                if (!self._btBypassReceive && self._btPacketHandler) {
                  if (typeof pkt !== "object" || !self._btSeenPackets || !self._btSeenPackets.has(pkt)) {
                    if (typeof pkt === "object" && self._btSeenPackets) self._btSeenPackets.add(pkt);
                    const entId = self._readBacktrackEntityPacketId(pkt);
                    const action = self._btPacketHandler({
                      direction: "in",
                      type: "entity",
                      entityId: Number.isFinite(entId) ? Math.round(entId) : NaN,
                      packet: pkt,
                      replay: () => {
                        const prev = self._btBypassReceive;
                        self._btBypassReceive = true;
                        try {
                          return orig.apply(this, args);
                        } finally {
                          self._btBypassReceive = prev;
                        }
                      }
                    });
                    if (action && action.cancel) return;
                  }
                }
              }
              return orig.apply(this, args);
            };
            wrapped.__nyxBtEntWrapped = true;
            nh[propName] = wrapped;
            this._kdWrappedPrototypes.push({ target: nh, prop: propName, orig });
          } catch (_) {}
        }

        const posLookNames = this._discoverMatchingMethodNames(
          nh,
          /^(?:\$)?(?:handlePlayerPosLook)\d*$/
        );
        for (let plIdx = 0; plIdx < posLookNames.length; plIdx++) {
          const propName = posLookNames[plIdx];
          try {
            const orig = nh[propName];
            if (typeof orig !== "function" || orig.__nyxFlPosLookWrapped) continue;
            const wrapped = function (...args) {
              try { self._nyxLogSetback(); } catch (_) {}
              if (self._flServerResetHandler) {
                try {
                  self._flServerResetHandler("poslook");
                } catch (_) {}
              }
              if (self._btPacketHandler) {
                try {
                  self._btPacketHandler({ direction: "in", type: "poslook" });
                } catch (_) {}
              }
              if (self._kdPacketHandler) {
                try {
                  self._kdPacketHandler({ direction: "in", type: "poslook" });
                } catch (_) {}
              }
              return orig.apply(this, args);
            };
            wrapped.__nyxFlPosLookWrapped = true;
            nh[propName] = wrapped;
            this._kdWrappedPrototypes.push({ target: nh, prop: propName, orig });
          } catch (_) {}
        }
      }

      // Also wrap EntityPlayerSP.setVelocity / $setVelocity on active player instances
      for (let i = 0; i < playerRoots.length; i++) {
        const pl = playerRoots[i];
        if (!pl || (typeof pl !== "object" && typeof pl !== "function")) continue;
        if (this._kdHookedInstances.has(pl)) continue;
        this._kdHookedInstances.add(pl);

        const setVelNames = this._discoverMatchingMethodNames(pl, /^(?:\$)?setVelocity\d*$/);
        for (let sv = 0; sv < setVelNames.length; sv++) {
          const propName = setVelNames[sv];
          try {
            const orig = pl[propName];
            if (typeof orig !== "function" || orig.__nyxKdWrapped) continue;
            const wrapped = function (...args) {
              if (!self._kdInVelocityReplay && !self._kdBypassReceive && self._kdPacketHandler) {
                const vx = typeof args[0] === "number" ? args[0] : typeof args[1] === "number" ? args[1] : NaN;
                const vy = typeof args[0] === "number" ? args[1] : typeof args[1] === "number" ? args[2] : NaN;
                const vz = typeof args[0] === "number" ? args[2] : typeof args[1] === "number" ? args[3] : NaN;
                if (Number.isFinite(vx) && Number.isFinite(vy) && Number.isFinite(vz)) {
                  const action = self._kdPacketHandler({
                    direction: "in",
                    type: "direct_velocity",
                    vx,
                    vy,
                    vz,
                    replay: () => {
                      const prevRep = self._kdInVelocityReplay;
                      self._kdInVelocityReplay = true;
                      try {
                        return orig.apply(this, args);
                      } finally {
                        self._kdInVelocityReplay = prevRep;
                      }
                    }
                  });
                  if (action && action.cancel) return;
                }
              }
              return orig.apply(this, args);
            };
            wrapped.__nyxKdWrapped = true;
            wrapped.__nyxKdOrig = orig;
            pl[propName] = wrapped;
            this._kdWrappedPrototypes.push({ target: pl, prop: propName, orig });
          } catch (_) {}
        }
      }
    }

    isExplosionPacket(pkt) {
      if (this._isNullObject(pkt)) return false;
      const candidates = [pkt, this._unwrapRaw(pkt)].filter(Boolean);
      for (let i = 0; i < candidates.length; i++) {
        const cls = this._getTeaVMJavaClassName(candidates[i]).toLowerCase();
        if (cls.includes("s27packetexplosion") || cls.includes("packetexplosion")) {
          return true;
        }
      }
      return false;
    }

    isEntityVelocityPacket(pkt) {
      if (this._isNullObject(pkt)) return false;
      const candidates = [pkt, this._unwrapRaw(pkt)].filter(Boolean);
      for (let i = 0; i < candidates.length; i++) {
        const obj = candidates[i];
        const cls = this._getTeaVMJavaClassName(obj).toLowerCase();
        if (cls.includes("s12packetentityvelocity") || cls.includes("packetentityvelocity")) {
          return true;
        }
        const entId = this.num(obj, ["getEntityID", "entityID", "entityId"], NaN);
        const mx = this.num(obj, ["getMotionX", "motionX"], NaN);
        const my = this.num(obj, ["getMotionY", "motionY"], NaN);
        const mz = this.num(obj, ["getMotionZ", "motionZ"], NaN);
        if (Number.isFinite(entId) && Number.isFinite(mx) && Number.isFinite(my) && Number.isFinite(mz)) {
          return true;
        }
      }
      return false;
    }

    readVelocityPacketData(pkt) {
      if (this.isExplosionPacket(pkt)) {
        const raw = this._unwrapRaw(pkt) || pkt;
        const p = this.getPlayer();
        const selfId = this.getEntityId(p);
        const mx = this.num(pkt, ["func_149149_c", "getMotionX", "motionX"], this.num(raw, ["func_149149_c", "getMotionX", "motionX"], 0));
        const my = this.num(pkt, ["func_149144_d", "getMotionY", "motionY"], this.num(raw, ["func_149144_d", "getMotionY", "motionY"], 0));
        const mz = this.num(pkt, ["func_149147_e", "getMotionZ", "motionZ"], this.num(raw, ["func_149147_e", "getMotionZ", "motionZ"], 0));
        return {
          entityId: Number.isFinite(selfId) ? Math.round(selfId) : -1,
          rawMx: mx,
          rawMy: my,
          rawMz: mz,
          motionX: mx,
          motionY: my,
          motionZ: mz,
          isExplosion: true
        };
      }
      if (!this.isEntityVelocityPacket(pkt)) return null;
      const raw = this._unwrapRaw(pkt) || pkt;
      const entityId = Math.round(
        this.num(pkt, ["getEntityID", "entityID", "entityId"], this.num(raw, ["getEntityID", "entityID", "entityId"], NaN))
      );
      const rawMx = this.num(pkt, ["getMotionX", "motionX"], this.num(raw, ["getMotionX", "motionX"], 0));
      const rawMy = this.num(pkt, ["getMotionY", "motionY"], this.num(raw, ["getMotionY", "motionY"], 0));
      const rawMz = this.num(pkt, ["getMotionZ", "motionZ"], this.num(raw, ["getMotionZ", "motionZ"], 0));
      // In 1.8.8 S12PacketEntityVelocity stores integer velocity * 8000
      const scale = Math.abs(rawMx) > 10 || Math.abs(rawMy) > 10 || Math.abs(rawMz) > 10 ? 1 / 8000 : 1;
      return {
        entityId,
        rawMx,
        rawMy,
        rawMz,
        motionX: rawMx * scale,
        motionY: rawMy * scale,
        motionZ: rawMz * scale,
        isExplosion: false
      };
    }

    isConfirmTransactionPacket(pkt) {
      if (this._isNullObject(pkt)) return false;
      const candidates = [pkt, this._unwrapRaw(pkt)].filter(Boolean);
      for (let i = 0; i < candidates.length; i++) {
        const obj = candidates[i];
        const cls = this._getTeaVMJavaClassName(obj).toLowerCase();
        if (
          cls.includes("c0fpacketconfirmtransaction") ||
          cls.includes("confirmtransaction") ||
          cls.includes("packetconfirmtransaction")
        ) {
          return true;
        }
        const winId = this.num(obj, ["getWindowId", "windowId"], NaN);
        const uid = this.num(obj, ["getUid", "uid", "actionNumber"], NaN);
        const hasAccepted =
          typeof obj.accepted === "boolean" ||
          typeof obj.$accepted === "boolean" ||
          typeof obj.$accepted === "number" ||
          typeof obj.accepted === "number";
        if (Number.isFinite(winId) && Number.isFinite(uid) && (uid < 0 || hasAccepted)) {
          return true;
        }
      }
      return false;
    }

    isKeepAlivePacket(pkt) {
      if (this._isNullObject(pkt)) return false;
      const candidates = [pkt, this._unwrapRaw(pkt)].filter(Boolean);
      for (let i = 0; i < candidates.length; i++) {
        const cls = this._getTeaVMJavaClassName(candidates[i]).toLowerCase();
        if (cls.includes("c00packetkeepalive") || cls.includes("packetkeepalive")) {
          return true;
        }
      }
      return false;
    }

    isPlayerMovementPacket(pkt) {
      if (this._isNullObject(pkt)) return false;
      const candidates = [pkt, this._unwrapRaw(pkt)].filter(Boolean);
      for (let i = 0; i < candidates.length; i++) {
        const obj = candidates[i];
        const cls = this._getTeaVMJavaClassName(obj).toLowerCase();
        if (
          cls.includes("c03packetplayer") ||
          cls.includes("c04packetplayerposition") ||
          cls.includes("c05packetplayerlook") ||
          cls.includes("c06packetplayerposlook") ||
          cls.includes("packetplayer")
        ) {
          return true;
        }
        const hasOnGround =
          typeof obj.onGround === "boolean" ||
          typeof obj.$onGround === "boolean" ||
          typeof obj.$onGround === "number";
        const hasRotating =
          typeof obj.rotating === "boolean" ||
          typeof obj.$rotating === "boolean" ||
          typeof obj.$rotating === "number";
        const hasMoving =
          typeof obj.moving === "boolean" ||
          typeof obj.$moving === "boolean" ||
          typeof obj.$moving === "number";
        if (hasOnGround && (hasRotating || hasMoving)) {
          return true;
        }
      }
      return false;
    }

    isUseEntityPacket(pkt) {
      if (this._isNullObject(pkt)) return false;
      const candidates = [pkt, this._unwrapRaw(pkt)].filter(Boolean);
      for (let i = 0; i < candidates.length; i++) {
        const cls = this._getTeaVMJavaClassName(candidates[i]).toLowerCase();
        if (cls.includes("c02packetuseentity") || cls.includes("packetuseentity")) {
          return true;
        }
      }
      return false;
    }

    isServerPosLookPacket(pkt) {
      if (this._isNullObject(pkt)) return false;
      const candidates = [pkt, this._unwrapRaw(pkt)].filter(Boolean);
      for (let i = 0; i < candidates.length; i++) {
        const cls = this._getTeaVMJavaClassName(candidates[i]).toLowerCase();
        if (cls.includes("s08packetplayerposlook") || cls.includes("packetplayerposlook")) {
          return true;
        }
      }
      return false;
    }

    isActionFlushPacket(pkt) {
      if (this._isNullObject(pkt)) return false;
      const candidates = [pkt, this._unwrapRaw(pkt)].filter(Boolean);
      for (let i = 0; i < candidates.length; i++) {
        const cls = this._getTeaVMJavaClassName(candidates[i]).toLowerCase();
        if (
          cls.includes("c02packetuseentity") ||
          cls.includes("packetuseentity") ||
          cls.includes("c07packetplayerdigging") ||
          cls.includes("c08packetplayerblockplacement") ||
          cls.includes("c09packethelditemchange") ||
          cls.includes("c0apacketanimation") ||
          cls.includes("c0bpacketentityaction")
        ) {
          return true;
        }
      }
      return false;
    }

    isReleaseUseItemPacket(pkt) {
      if (this._isNullObject(pkt)) return false;
      const candidates = [pkt, this._unwrapRaw(pkt)].filter(Boolean);
      for (let i = 0; i < candidates.length; i++) {
        const obj = candidates[i];
        const cls = this._getTeaVMJavaClassName(obj).toLowerCase();
        if (!cls.includes("c07packetplayerdigging") && !cls.includes("packetplayerdigging")) continue;
        let status = null;
        try {
          if (typeof obj.getStatus === "function") status = obj.getStatus();
          else if (typeof obj.$getStatus === "function") status = obj.$getStatus();
          else if (typeof obj.func_180762_c === "function") status = obj.func_180762_c();
          else if (typeof obj.$func_180762_c === "function") status = obj.$func_180762_c();
          else if (typeof obj.getAction === "function") status = obj.getAction();
          else if (typeof obj.$getAction === "function") status = obj.$getAction();
          else if (obj.status !== undefined) status = obj.status;
          else if (obj.$status !== undefined) status = obj.$status;
          else if (obj.field_149508_e !== undefined) status = obj.field_149508_e;
          else if (obj.$field_149508_e !== undefined) status = obj.$field_149508_e;
          else if (obj.action !== undefined) status = obj.action;
          else if (obj.$action !== undefined) status = obj.$action;
        } catch (_) {}
        if (status === null || status === undefined) continue;
        if (status === 5 || Number(status) === 5) return true;
        try {
          if (status.value === 5 || status.$value === 5) return true;
          if (typeof status.ordinal === "function" && status.ordinal() === 5) return true;
          if (typeof status.$ordinal === "number" && status.$ordinal === 5) return true;
          const sName = (typeof status.name === "function" ? status.name() : (status.$name || String(status))).toLowerCase();
          if (sName.includes("release_use_item") || sName.includes("release")) return true;
        } catch (_) {}
      }
      return false;
    }

    isAttackUseEntityPacket(pkt) {
      if (!this.isUseEntityPacket(pkt)) return false;
      const candidates = [pkt, this._unwrapRaw(pkt)].filter(Boolean);
      for (let i = 0; i < candidates.length; i++) {
        const obj = candidates[i];
        let act = null;
        try {
          if (typeof obj.getAction === "function") act = obj.getAction();
          else if (typeof obj.$getAction === "function") act = obj.$getAction();
          else if (typeof obj.func_149565_c === "function") act = obj.func_149565_c();
          else if (typeof obj.$func_149565_c === "function") act = obj.$func_149565_c();
          else if (obj.action !== undefined) act = obj.action;
          else if (obj.$action !== undefined) act = obj.$action;
          else if (obj.field_149566_b !== undefined) act = obj.field_149566_b;
          else if (obj.$field_149566_b !== undefined) act = obj.$field_149566_b;
        } catch (_) {}
        if (act === null || act === undefined) continue;
        if (act === 1 || Number(act) === 1) return true;
        try {
          if (act.value === 1 || act.$value === 1) return true;
          if (typeof act.ordinal === "function" && act.ordinal() === 1) return true;
          if (typeof act.$ordinal === "number" && act.$ordinal === 1) return true;
          const aName = (typeof act.name === "function" ? act.name() : (act.$name || String(act))).toLowerCase();
          if (aName.includes("attack")) return true;
        } catch (_) {}
      }
      return false;
    }

    isSwordBlockPlacementPacket(pkt) {
      if (this._isNullObject(pkt)) return false;
      const p = this.getPlayer();
      const held = p ? this.getHeldItemInfo(p) : null;
      if (!held || !held.isSword) return false;
      const candidates = [pkt, this._unwrapRaw(pkt)].filter(Boolean);
      for (let i = 0; i < candidates.length; i++) {
        const obj = candidates[i];
        const cls = this._getTeaVMJavaClassName(obj).toLowerCase();
        if (!cls.includes("c08packetplayerblockplacement") && !cls.includes("packetblockplacement")) continue;
        let dir = NaN;
        try {
          if (typeof obj.getPlacedBlockDirection === "function") dir = Number(obj.getPlacedBlockDirection());
          else if (typeof obj.$getPlacedBlockDirection === "function") dir = Number(obj.$getPlacedBlockDirection());
          else if (typeof obj.func_149568_f === "function") dir = Number(obj.func_149568_f());
          else if (typeof obj.$func_149568_f === "function") dir = Number(obj.$func_149568_f());
          else if (typeof obj.placedBlockDirection === "number") dir = obj.placedBlockDirection;
          else if (typeof obj.$placedBlockDirection === "number") dir = obj.$placedBlockDirection;
          else if (typeof obj.field_149579_d === "number") dir = obj.field_149579_d;
          else if (typeof obj.$field_149579_d === "number") dir = obj.$field_149579_d;
          else if (typeof obj.placedBlockDir === "number") dir = obj.placedBlockDir;
          else if (typeof obj.$placedBlockDir === "number") dir = obj.$placedBlockDir;
          else if (typeof obj.direction === "number") dir = obj.direction;
          else if (typeof obj.$direction === "number") dir = obj.$direction;
        } catch (_) {}
        // In 1.8.8, pure right-click/sword block sends unsigned byte 255 (or signed -1), never block faces 0..5
        if (dir === 255 || dir === -1) return true;
      }
      return false;
    }

    _inspectOutboundBlockPacket(pkt) {
      if (!pkt || this._flBypassSend || this._kdBypassSend) return false;
      const isObj = typeof pkt === "object";
      if (isObj && this._blockSeenPackets && this._blockSeenPackets.has(pkt)) {
        return Boolean(this._blockPacketCancelCache && this._blockPacketCancelCache.get(pkt));
      }
      const now = typeof performance !== "undefined" ? performance.now() : Date.now();
      const sc = this._syncCycle || 0;
      const mSeq = this._outboundMoveSeq || 0;
      const liveMove = this._hasRecentOutboundMovePacket();
      let shouldCancel = false;
      if (this.isReleaseUseItemPacket(pkt)) {
        this._lastUseReleaseSyncCycle = sc;
        this._lastUseReleaseAt = now;
        this._lastUseReleaseMoveSeq = mSeq;
      } else if (this.isAttackUseEntityPacket(pkt)) {
        this._lastAttackPacketSyncCycle = sc;
        this._lastAttackPacketAt = now;
        this._lastAttackPacketMoveSeq = mSeq;
      } else if (this.isSwordBlockPlacementPacket(pkt)) {
        if (!this._allowSameTickSwordBlock) {
          const sameMoveRelease = liveMove && this._lastUseReleaseMoveSeq === mSeq && (!this._lastUseReleaseAt || now - this._lastUseReleaseAt < 180);
          const sameMoveAttack = liveMove && this._lastAttackPacketMoveSeq === mSeq && (!this._lastAttackPacketAt || now - this._lastAttackPacketAt < 180);
          if (
            this._isUseItemKeySuppressed() ||
            this._lastUseReleaseSyncCycle === sc ||
            this._lastAttackPacketSyncCycle === sc ||
            this._lastAttackSyncCycle === sc ||
            sameMoveRelease ||
            sameMoveAttack
          ) {
            shouldCancel = true;
          }
        }
        if (!shouldCancel) {
          this._lastSwordBlockStartSyncCycle = sc;
          this._lastSwordBlockStartAt = now;
          this._lastSwordBlockStartMoveSeq = mSeq;
        }
      }
      if (isObj && this._blockSeenPackets) {
        this._blockSeenPackets.add(pkt);
        if (this._blockPacketCancelCache) {
          this._blockPacketCancelCache.set(pkt, shouldCancel);
        }
      }
      return shouldCancel;
    }

    getMouseSensitivityGCD() {
      const settings = this.getSettings();
      let sens = 0.5;
      if (settings) {
        const rawS = this._unwrapRaw(settings) || settings;
        const sVal = this.num(settings, ["mouseSensitivity"], this.num(rawS, ["mouseSensitivity"], NaN));
        if (Number.isFinite(sVal) && sVal >= 0 && sVal <= 1.5) {
          sens = sVal;
        }
      }
      const f = sens * 0.6 + 0.2;
      return f * f * f * 1.2;
    }

    _getEntityRotationFieldDescriptor(ent) {
      if (!ent || (typeof ent !== "object" && typeof ent !== "function")) return null;
      if (!this._rotFieldDescCache && typeof WeakMap === "function") {
        this._rotFieldDescCache = new WeakMap();
      }
      if (this._rotFieldDescCache && this._rotFieldDescCache.has(ent)) {
        return this._rotFieldDescCache.get(ent);
      }
      const yawKeys = [];
      const pitchKeys = [];
      const prevYawKeys = [];
      const prevPitchKeys = [];
      const addUnique = (arr, k) => {
        if (arr.indexOf(k) === -1) arr.push(k);
      };
      const baseYaw = ["rotationYaw", "$rotationYaw", "yaw", "$yaw"];
      const basePitch = ["rotationPitch", "$rotationPitch", "pitch", "$pitch"];
      const basePrevYaw = ["prevRotationYaw", "$prevRotationYaw"];
      const basePrevPitch = ["prevRotationPitch", "$prevRotationPitch"];
      for (let i = 0; i < baseYaw.length; i++) {
        try { if (typeof ent[baseYaw[i]] === "number") addUnique(yawKeys, baseYaw[i]); } catch (_) {}
      }
      for (let i = 0; i < basePitch.length; i++) {
        try { if (typeof ent[basePitch[i]] === "number") addUnique(pitchKeys, basePitch[i]); } catch (_) {}
      }
      for (let i = 0; i < basePrevYaw.length; i++) {
        try { if (typeof ent[basePrevYaw[i]] === "number") addUnique(prevYawKeys, basePrevYaw[i]); } catch (_) {}
      }
      for (let i = 0; i < basePrevPitch.length; i++) {
        try { if (typeof ent[basePrevPitch[i]] === "number") addUnique(prevPitchKeys, basePrevPitch[i]); } catch (_) {}
      }
      try {
        const own = Object.getOwnPropertyNames(ent);
        for (let i = 0; i < own.length; i++) {
          const k = own[i];
          if (/^\$?(?:rotationYaw|field_70177_z)\d*$/.test(k)) {
            try { if (typeof ent[k] === "number") addUnique(yawKeys, k); } catch (_) {}
          } else if (/^\$?(?:rotationPitch|field_70125_A)\d*$/.test(k)) {
            try { if (typeof ent[k] === "number") addUnique(pitchKeys, k); } catch (_) {}
          } else if (/^\$?(?:prevRotationYaw|field_70126_B)\d*$/.test(k)) {
            try { if (typeof ent[k] === "number") addUnique(prevYawKeys, k); } catch (_) {}
          } else if (/^\$?(?:prevRotationPitch|field_70127_C)\d*$/.test(k)) {
            try { if (typeof ent[k] === "number") addUnique(prevPitchKeys, k); } catch (_) {}
          }
        }
      } catch (_) {}
      const desc = { yawKeys, pitchKeys, prevYawKeys, prevPitchKeys };
      if (this._rotFieldDescCache) {
        this._rotFieldDescCache.set(ent, desc);
      }
      return desc;
    }

    _pushTempSilentEntityRotations(targets, yaw, pitch, forcePacketEmit = false) {
      const saved = [];
      if (!Array.isArray(targets) || !Number.isFinite(yaw) || !Number.isFinite(pitch)) return saved;
      const clampedPitch = Math.max(-90, Math.min(90, pitch));
      const anglesChanged =
        !Number.isFinite(this._silentLastSentYaw) ||
        !Number.isFinite(this._silentLastSentPitch) ||
        (this._silentLastSentAt || 0) === 0 ||
        Math.abs(wrapDegrees(yaw - this._silentLastSentYaw)) > 1e-4 ||
        Math.abs(clampedPitch - this._silentLastSentPitch) > 1e-4;
      const gcdNudge = Math.max(1e-4, this.getMouseSensitivityGCD());

      // Phase 1: capture EVERY field of EVERY target before anything is written. The proxy player and the raw TeaVM
      // player (and "rotationYaw" vs "$rotationYaw") alias the same storage, so capturing after a write would save
      // the silent angle as the "original" and leave the camera rotated after restore.
      const plan = [];
      for (let t = 0; t < targets.length; t++) {
        const ent = targets[t];
        if (!ent) continue;
        const desc = this._getEntityRotationFieldDescriptor(ent);
        if (!desc) continue;
        const snap = { ent, fields: [] };
        const grab = (keys, nextVal) => {
          for (let i = 0; i < keys.length; i++) {
            const k = keys[i];
            try {
              const curVal = ent[k];
              if (typeof curVal === "number") {
                snap.fields.push({ k, v: curVal });
                plan.push({ ent, k, nextVal });
              }
            } catch (_) {}
          }
        };
        grab(desc.yawKeys, yaw);
        grab(desc.pitchKeys, clampedPitch);
        grab(desc.prevYawKeys, yaw);
        grab(desc.prevPitchKeys, clampedPitch);
        saved.push(snap);
      }
      // Phase 2: write the silent angles
      for (let i = 0; i < plan.length; i++) {
        try { plan[i].ent[plan[i].k] = plan[i].nextVal; } catch (_) {}
      }
      if (forcePacketEmit && anglesChanged) {
        for (let t = 0; t < targets.length; t++) {
          const ent = targets[t];
          if (!ent) continue;
          try {
            if (typeof ent.lastReportedYaw === "number" && Math.abs(ent.lastReportedYaw - yaw) < 1e-3) {
              ent.lastReportedYaw = yaw - gcdNudge;
            }
            if (typeof ent.$lastReportedYaw === "number" && Math.abs(ent.$lastReportedYaw - yaw) < 1e-3) {
              ent.$lastReportedYaw = yaw - gcdNudge;
            }
          } catch (_) {}
        }
      }
      return saved;
    }

    _popTempSilentEntityRotations(saved) {
      if (!Array.isArray(saved)) return;
      for (let t = saved.length - 1; t >= 0; t--) {
        const s = saved[t];
        if (!s || !s.ent || !s.fields) continue;
        for (let i = s.fields.length - 1; i >= 0; i--) {
          const f = s.fields[i];
          try {
            s.ent[f.k] = f.v;
          } catch (_) {}
        }
      }
    }

    // Render-frame guard: only undo a *leak* of the silent angles into the camera. Mouse look that happened during
    // the frame is kept (the old unconditional restore threw the player's own mouse movement away).
    _camGuardPop(snaps) {
      if (!Array.isArray(snaps)) return;
      const sy = this._silentYaw;
      const sp = this._silentPitch;
      for (let t = 0; t < snaps.length; t++) {
        const sn = snaps[t];
        if (!sn || !sn.ent || !sn.fields || sn.fields.length === 0) continue;
        const restoreFields = [];
        for (let i = 0; i < sn.fields.length; i++) {
          const f = sn.fields[i];
          if (!f || typeof f.v !== "number") continue;
          try {
            const now = sn.ent[f.k];
            if (typeof now !== "number" || !Number.isFinite(now)) continue;
            const isPitch = /pitch|70125|70127/i.test(f.k);
            if (isPitch) {
              if (Number.isFinite(sp) && Math.abs(now - sp) < 0.02 && Math.abs(f.v - sp) > 0.5) {
                restoreFields.push(f);
              }
            } else {
              if (Number.isFinite(sy) && Math.abs(wrapDegrees(now - sy)) < 0.02 && Math.abs(wrapDegrees(f.v - sy)) > 0.5) {
                restoreFields.push(f);
              }
            }
          } catch (_) {}
        }
        if (restoreFields.length > 0) {
          this._popTempSilentEntityRotations([{ ent: sn.ent, fields: restoreFields }]);
        }
      }
    }

    _getVisualHeadFieldDescriptor(ent) {
      if (!ent || (typeof ent !== "object" && typeof ent !== "function")) return null;
      if (!this._visHeadDescCache && typeof WeakMap === "function") {
        this._visHeadDescCache = new WeakMap();
      }
      const now = typeof performance !== "undefined" ? performance.now() : Date.now();
      if (this._visHeadDescCache && this._visHeadDescCache.has(ent)) {
        const cached = this._visHeadDescCache.get(ent);
        if (!cached._empty || now - cached._at < 15000) return cached;
      }
      const yawHeadKeys = [];
      const prevYawHeadKeys = [];
      const bodyYawKeys = [];
      const prevBodyYawKeys = [];
      const pitchHeadKeys = [];
      const addUnique = (arr, k) => {
        if (arr.indexOf(k) === -1) arr.push(k);
      };
      const baseYawHead = ["rotationYawHead", "$rotationYawHead"];
      const basePrevYawHead = ["prevRotationYawHead", "$prevRotationYawHead"];
      const baseBodyYaw = ["renderYawOffset", "$renderYawOffset"];
      const basePrevBodyYaw = ["prevRenderYawOffset", "$prevRenderYawOffset"];
      const basePitchHead = ["rotationPitchHead", "$rotationPitchHead"];
      for (let i = 0; i < baseYawHead.length; i++) {
        try { if (typeof ent[baseYawHead[i]] === "number") addUnique(yawHeadKeys, baseYawHead[i]); } catch (_) {}
      }
      for (let i = 0; i < basePrevYawHead.length; i++) {
        try { if (typeof ent[basePrevYawHead[i]] === "number") addUnique(prevYawHeadKeys, basePrevYawHead[i]); } catch (_) {}
      }
      for (let i = 0; i < baseBodyYaw.length; i++) {
        try { if (typeof ent[baseBodyYaw[i]] === "number") addUnique(bodyYawKeys, baseBodyYaw[i]); } catch (_) {}
      }
      for (let i = 0; i < basePrevBodyYaw.length; i++) {
        try { if (typeof ent[basePrevBodyYaw[i]] === "number") addUnique(prevBodyYawKeys, basePrevBodyYaw[i]); } catch (_) {}
      }
      for (let i = 0; i < basePitchHead.length; i++) {
        try { if (typeof ent[basePitchHead[i]] === "number") addUnique(pitchHeadKeys, basePitchHead[i]); } catch (_) {}
      }
      try {
        const own = Object.getOwnPropertyNames(ent);
        for (let i = 0; i < own.length; i++) {
          const k = own[i];
          if (/^\$?(?:rotationYawHead|field_70759_as)\d*$/.test(k)) {
            try { if (typeof ent[k] === "number") addUnique(yawHeadKeys, k); } catch (_) {}
          } else if (/^\$?(?:prevRotationYawHead|field_70758_at)\d*$/.test(k)) {
            try { if (typeof ent[k] === "number") addUnique(prevYawHeadKeys, k); } catch (_) {}
          } else if (/^\$?(?:renderYawOffset|field_70761_aq)\d*$/.test(k)) {
            try { if (typeof ent[k] === "number") addUnique(bodyYawKeys, k); } catch (_) {}
          } else if (/^\$?(?:prevRenderYawOffset|field_70760_ar)\d*$/.test(k)) {
            try { if (typeof ent[k] === "number") addUnique(prevBodyYawKeys, k); } catch (_) {}
          } else if (/^\$?rotationPitchHead\d*$/.test(k)) {
            try { if (typeof ent[k] === "number") addUnique(pitchHeadKeys, k); } catch (_) {}
          }
        }
      } catch (_) {}
      const total = yawHeadKeys.length + prevYawHeadKeys.length + bodyYawKeys.length + prevBodyYawKeys.length + pitchHeadKeys.length;
      const desc = {
        yawHeadKeys,
        prevYawHeadKeys,
        bodyYawKeys,
        prevBodyYawKeys,
        pitchHeadKeys,
        _empty: total === 0,
        _at: now
      };
      if (this._visHeadDescCache) {
        this._visHeadDescCache.set(ent, desc);
      }
      return desc;
    }

    // Visually rotates third-person head & torso to match silent aim angles without touching camera rotationYaw/Pitch.
    applySilentVisualAngles(yaw, pitch, player, force = false) {
      if (!Number.isFinite(yaw)) return;
      const clampedPitch = Number.isFinite(pitch) ? Math.max(-90, Math.min(90, pitch)) : 0;
      const now = typeof performance !== "undefined" ? performance.now() : Date.now();
      const sameTarget =
        this._silentVisActive &&
        Number.isFinite(this._silentVisTargetYaw) &&
        Math.abs(wrapDegrees(yaw - this._silentVisTargetYaw)) < 0.01 &&
        Math.abs(clampedPitch - this._silentVisTargetPitch) < 0.01;
      if (!force && sameTarget && now - (this._silentVisAppliedAt || 0) < 12) {
        return;
      }
      const p = player || this.getPlayer();
      const rawP = this.getRawPlayer();
      const targets = [];
      if (p) targets.push(p);
      if (rawP && rawP !== p) targets.push(rawP);
      if (targets.length === 0) return;

      let prevHeadYaw;
      let nextHeadYaw;
      let prevBodyYaw;
      let nextBodyYaw;
      if (this._silentVisActive && Number.isFinite(this._silentVisYaw) && Number.isFinite(this._silentVisBodyYaw)) {
        const dtMs = Math.max(0, Math.min(200, now - (this._silentVisAt || now)));
        const unwrappedTarget = this._silentVisYaw + wrapDegrees(yaw - this._silentVisYaw);
        if (dtMs >= 35) {
          prevHeadYaw = this._silentVisYaw;
          nextHeadYaw = unwrappedTarget;
          // A big turn is shown at once (the server sees it at once too) instead of sweeping through the middle
          if (Math.abs(nextHeadYaw - prevHeadYaw) > 25) prevHeadYaw = nextHeadYaw;
          prevBodyYaw = this._silentVisBodyYaw;
          const bodyDiff = wrapDegrees(nextHeadYaw - this._silentVisBodyYaw);
          const alpha = Math.min(1, dtMs / 75);
          let steppedBody = this._silentVisBodyYaw + bodyDiff * alpha;
          const twist = wrapDegrees(nextHeadYaw - steppedBody);
          if (Math.abs(twist) > 40) {
            steppedBody = nextHeadYaw - Math.sign(twist) * 40;
          }
          nextBodyYaw = steppedBody;
          this._silentVisAt = now;
        } else {
          nextHeadYaw = unwrappedTarget;
          prevHeadYaw = Number.isFinite(this._silentVisPrevYaw) ? this._silentVisPrevYaw : nextHeadYaw;
          if (Math.abs(nextHeadYaw - prevHeadYaw) > 180) {
            prevHeadYaw = nextHeadYaw + wrapDegrees(prevHeadYaw - nextHeadYaw);
          }
          let keptBody = this._silentVisBodyYaw;
          const twist = wrapDegrees(nextHeadYaw - keptBody);
          if (Math.abs(twist) > 40) {
            keptBody = nextHeadYaw - Math.sign(twist) * 40;
          }
          nextBodyYaw = keptBody;
          prevBodyYaw = Number.isFinite(this._silentVisPrevBodyYaw) ? this._silentVisPrevBodyYaw : nextBodyYaw;
          if (Math.abs(nextBodyYaw - prevBodyYaw) > 180) {
            prevBodyYaw = nextBodyYaw + wrapDegrees(prevBodyYaw - nextBodyYaw);
          }
        }
      } else {
        let curHead = NaN;
        let curBody = NaN;
        for (let t = 0; t < targets.length; t++) {
          const d0 = this._getVisualHeadFieldDescriptor(targets[t]);
          if (!d0 || d0._empty) continue;
          if (!Number.isFinite(curHead) && d0.yawHeadKeys.length > 0) {
            try {
              const v = targets[t][d0.yawHeadKeys[0]];
              if (typeof v === "number" && Number.isFinite(v)) curHead = v;
            } catch (_) {}
          }
          if (!Number.isFinite(curBody) && d0.bodyYawKeys.length > 0) {
            try {
              const v = targets[t][d0.bodyYawKeys[0]];
              if (typeof v === "number" && Number.isFinite(v)) curBody = v;
            } catch (_) {}
          }
          if (Number.isFinite(curHead) && Number.isFinite(curBody)) break;
        }
        const startHead = Number.isFinite(curHead) ? curHead : yaw;
        nextHeadYaw = startHead + wrapDegrees(yaw - startHead);
        prevHeadYaw = startHead;
        const startBody = Number.isFinite(curBody) ? curBody : nextHeadYaw;
        const initTwist = wrapDegrees(nextHeadYaw - startBody);
        nextBodyYaw = Math.abs(initTwist) > 40 ? nextHeadYaw - Math.sign(initTwist) * 40 : startBody;
        prevBodyYaw = nextBodyYaw + wrapDegrees(startBody - nextBodyYaw);
        this._silentVisAt = now;
      }

      this._silentVisActive = true;
      this._silentVisPrevYaw = prevHeadYaw;
      this._silentVisYaw = nextHeadYaw;
      this._silentVisPrevBodyYaw = prevBodyYaw;
      this._silentVisBodyYaw = nextBodyYaw;
      this._silentVisTargetYaw = yaw;
      this._silentVisTargetPitch = clampedPitch;
      this._silentVisPitch = clampedPitch;
      this._silentVisAppliedAt = now;

      for (let t = 0; t < targets.length; t++) {
        const ent = targets[t];
        const desc = this._getVisualHeadFieldDescriptor(ent);
        if (!desc || desc._empty) continue;
        // Keep unwrapped prev & current values so partial-tick interpolation stays smooth without 360-degree spins
        for (let i = 0; i < desc.prevYawHeadKeys.length; i++) {
          try { ent[desc.prevYawHeadKeys[i]] = prevHeadYaw; } catch (_) {}
        }
        for (let i = 0; i < desc.yawHeadKeys.length; i++) {
          try { ent[desc.yawHeadKeys[i]] = nextHeadYaw; } catch (_) {}
        }
        for (let i = 0; i < desc.prevBodyYawKeys.length; i++) {
          try { ent[desc.prevBodyYawKeys[i]] = prevBodyYaw; } catch (_) {}
        }
        for (let i = 0; i < desc.bodyYawKeys.length; i++) {
          try { ent[desc.bodyYawKeys[i]] = nextBodyYaw; } catch (_) {}
        }
        for (let i = 0; i < desc.pitchHeadKeys.length; i++) {
          try { ent[desc.pitchHeadKeys[i]] = clampedPitch; } catch (_) {}
        }
      }
    }

    resetSilentVisualAngles(player) {
      if (!this._silentVisActive) return;
      const lastHeadYaw = this._silentVisYaw;
      const lastBodyYaw = this._silentVisBodyYaw;
      this._silentVisActive = false;
      this._silentVisPrevYaw = NaN;
      this._silentVisYaw = NaN;
      this._silentVisPrevBodyYaw = NaN;
      this._silentVisBodyYaw = NaN;
      this._silentVisTargetYaw = NaN;
      this._silentVisTargetPitch = NaN;
      this._silentVisPitch = NaN;
      this._silentVisAt = 0;
      this._silentVisAppliedAt = 0;

      const p = player || this.getPlayer();
      const rawP = this.getRawPlayer();
      if (!p && !rawP) return;
      const rot = this.getRotation(p || rawP);
      if (!rot || !Number.isFinite(rot.yaw)) return;
      const camYaw = rot.yaw;
      const camPitch = Number.isFinite(rot.pitch) ? Math.max(-90, Math.min(90, rot.pitch)) : 0;
      const prevHeadOut = Number.isFinite(lastHeadYaw) ? camYaw + wrapDegrees(lastHeadYaw - camYaw) : camYaw;
      const prevBodyOut = Number.isFinite(lastBodyYaw) ? camYaw + wrapDegrees(lastBodyYaw - camYaw) : camYaw;

      const targets = [];
      if (p) targets.push(p);
      if (rawP && rawP !== p) targets.push(rawP);
      for (let t = 0; t < targets.length; t++) {
        const ent = targets[t];
        const desc = this._getVisualHeadFieldDescriptor(ent);
        if (!desc || desc._empty) continue;
        for (let i = 0; i < desc.prevYawHeadKeys.length; i++) {
          try { ent[desc.prevYawHeadKeys[i]] = prevHeadOut; } catch (_) {}
        }
        for (let i = 0; i < desc.yawHeadKeys.length; i++) {
          try { ent[desc.yawHeadKeys[i]] = camYaw; } catch (_) {}
        }
        for (let i = 0; i < desc.prevBodyYawKeys.length; i++) {
          try { ent[desc.prevBodyYawKeys[i]] = prevBodyOut; } catch (_) {}
        }
        for (let i = 0; i < desc.bodyYawKeys.length; i++) {
          try { ent[desc.bodyYawKeys[i]] = camYaw; } catch (_) {}
        }
        for (let i = 0; i < desc.pitchHeadKeys.length; i++) {
          try { ent[desc.pitchHeadKeys[i]] = camPitch; } catch (_) {}
        }
      }
    }

    quantizeSilentRotation(targetYaw, targetPitch, baseYaw, basePitch, mode = "Vulcan / NCP") {
      const clampedTargetPitch = Math.max(-90, Math.min(90, targetPitch));
      if (mode === "Standard") {
        return { yaw: targetYaw, pitch: clampedTargetPitch };
      }
      const f32 = typeof Math.fround === "function" ? Math.fround : (v) => v;
      const gcd = f32(Math.max(1e-4, this.getMouseSensitivityGCD()));
      const refYaw = f32(Number.isFinite(baseYaw) ? baseYaw : this._silentRotActive ? this._silentYaw : targetYaw);
      const refPitch = f32(Number.isFinite(basePitch) ? basePitch : this._silentRotActive ? this._silentPitch : clampedTargetPitch);
      const dYaw = wrapDegrees(targetYaw - refYaw);
      const dPitch = clampedTargetPitch - refPitch;
      const stepsYaw = Math.round(dYaw / gcd);
      const stepsPitch = Math.round(dPitch / gcd);
      const qYaw = f32(refYaw + f32(stepsYaw * gcd));
      const qPitch = Math.max(-90, Math.min(90, f32(refPitch + f32(stepsPitch * gcd))));
      return { yaw: qYaw, pitch: qPitch };
    }

    _computeCorrectedSilentMoveInputs(fwd, str, diffRad) {
      const cosD = Math.cos(diffRad);
      const sinD = Math.sin(diffRad);
      // Inverse 2D rotation so world velocity under silentYaw matches camera-relative WASD intent
      const rotFwd = fwd * cosD - str * sinD;
      const rotStr = str * cosD + fwd * sinD;
      const mag = Math.hypot(rotFwd, rotStr);
      const scale = Math.max(Math.abs(fwd), Math.abs(str));
      if (scale <= 1e-4 || mag <= 1e-4) return { fwd, str };
      // Closest angular match across all 8 valid discrete directions (max error 22.5 deg, preserves sneak 0.3 scale)
      let bestFwd = 0;
      let bestStr = 0;
      let bestDot = -Infinity;
      const invMag = 1 / mag;
      for (let qf = -1; qf <= 1; qf++) {
        for (let qs = -1; qs <= 1; qs++) {
          if (qf === 0 && qs === 0) continue;
          const invNorm = (qf !== 0 && qs !== 0) ? Math.SQRT1_2 : 1.0;
          const dot = (qf * rotFwd + qs * rotStr) * invNorm * invMag;
          if (dot > bestDot) {
            bestDot = dot;
            bestFwd = qf * scale;
            bestStr = qs * scale;
          }
        }
      }
      return { fwd: bestFwd, str: bestStr };
    }

    _applyPostUpdatePlayerMoveState(candidates) {
      try {
        this._applyPostUpdatePlayerMoveStateCore(candidates);
      } catch (_) {
        this._miMoveFixPending = false;
      }
    }

    _applyPostUpdatePlayerMoveStateCore(candidates) {
      if (!Array.isArray(candidates) || candidates.length === 0) return;
      if (this._safewalkForceSneak || this.isManualSneakHeld()) {
        for (let c = 0; c < candidates.length; c++) {
          this._applyMovementInputSneakClamp(candidates[c]);
        }
      }
      if (!this._silentRotActive || this._silentAimMode === "Standard" || !Number.isFinite(this._silentYaw)) {
        this._miMoveFixPending = false;
        this._miMoveFixSyncCycle = -1;
        return;
      }
      const p = this.getPlayer();
      const camRot = this.getRotation(p);
      if (!Number.isFinite(camRot.yaw)) {
        this._miMoveFixPending = false;
        this._miMoveFixSyncCycle = -1;
        return;
      }
      const diffRad = (wrapDegrees(this._silentYaw - camRot.yaw) * Math.PI) / 180;
      if (Math.abs(diffRad) < 0.005) {
        this._miMoveFixPending = false;
        this._miMoveFixSyncCycle = -1;
        return;
      }
      let fwd = NaN;
      let str = NaN;
      for (let c = 0; c < candidates.length; c++) {
        const miObj = candidates[c];
        if (!miObj) continue;
        if (!Number.isFinite(fwd)) {
          fwd = typeof miObj.moveForward === "number" ? miObj.moveForward : typeof miObj.$moveForward === "number" ? miObj.$moveForward : NaN;
        }
        if (!Number.isFinite(str)) {
          str = typeof miObj.moveStrafe === "number" ? miObj.moveStrafe : typeof miObj.$moveStrafe === "number" ? miObj.$moveStrafe : typeof miObj.moveStrafing === "number" ? miObj.moveStrafing : typeof miObj.$moveStrafing === "number" ? miObj.$moveStrafing : NaN;
        }
      }
      if (!Number.isFinite(fwd) || !Number.isFinite(str) || (Math.abs(fwd) <= 1e-4 && Math.abs(str) <= 1e-4)) {
        this._miMoveFixPending = false;
        this._miMoveFixSyncCycle = -1;
        return;
      }
      const adj = this._computeCorrectedSilentMoveInputs(fwd, str, diffRad);
      const seen = new Set();
      for (let c = 0; c < candidates.length; c++) {
        const miObj = candidates[c];
        if (!miObj || seen.has(miObj)) continue;
        seen.add(miObj);
        try {
          if (typeof miObj.moveForward === "number") miObj.moveForward = adj.fwd;
          if (typeof miObj.$moveForward === "number") miObj.$moveForward = adj.fwd;
          if (typeof miObj.moveStrafe === "number") miObj.moveStrafe = adj.str;
          if (typeof miObj.$moveStrafe === "number") miObj.$moveStrafe = adj.str;
          if (typeof miObj.moveStrafing === "number") miObj.moveStrafing = adj.str;
          if (typeof miObj.$moveStrafing === "number") miObj.$moveStrafing = adj.str;
        } catch (_) {}
      }
      if (adj.fwd <= 0.05 && this.isSprinting(p)) {
        this.setSprinting(p, false);
      }
      this._miMoveFixPending = true;
      this._miMoveFixSyncCycle = this._syncCycle;
      this._miMoveFixYaw = this._silentYaw;
      this._miMoveFixAt = typeof performance !== "undefined" ? performance.now() : Date.now();
    }

    _runMoveEntityWithHeadingSilent(origFn, ctx, rawArgs, targets) {
      // Never let a bug in the silent-aim bookkeeping escape into the game loop (an uncaught JS exception there kills
      // the whole TeaVM runtime). If setup fails before the game method ran, run the game method untouched.
      let started = false;
      const guarded = function () { started = true; return origFn.apply(ctx, arguments); };
      try {
        return this._runMoveEntityWithHeadingSilentCore(guarded, ctx, rawArgs, targets);
      } catch (e) {
        this._smcActive = false;
        this._silentWalkWrapDepth = 0;
        if (started) throw e;
        return origFn.apply(ctx, rawArgs);
      }
    }

    _runMoveEntityWithHeadingSilentCore(origFn, ctx, rawArgs, targets) {
      if (!this._silentRotActive || this._silentAimMode === "Standard" || !Number.isFinite(this._silentYaw)) {
        return origFn.apply(ctx, rawArgs);
      }
      const p = this.getPlayer();
      const camRot = this.getRotation(p);
      if (!Number.isFinite(camRot.yaw)) {
        return origFn.apply(ctx, rawArgs);
      }
      const diffRad = (wrapDegrees(this._silentYaw - camRot.yaw) * Math.PI) / 180;
      if (Math.abs(diffRad) < 0.005 || this._smcActive) {
        return origFn.apply(ctx, rawArgs);
      }
      const callArgs = Array.prototype.slice.call(rawArgs);
      const nowMs = typeof performance !== "undefined" ? performance.now() : Date.now();
      const argLayout =
        callArgs.length >= 2 && typeof callArgs[0] === "number" && typeof callArgs[1] === "number"
          ? { strIdx: 0, fwdIdx: 1 }
          : callArgs.length >= 3 && typeof callArgs[1] === "number" && typeof callArgs[2] === "number"
          ? { strIdx: 1, fwdIdx: 2 }
          : null;
      const alreadyFixed = Boolean(
        this._miMoveFixPending &&
        (
          this._miMoveFixSyncCycle === this._syncCycle ||
          nowMs - (this._miMoveFixAt || 0) < 42
        )
      );
      this._miMoveFixPending = false;
      this._miMoveFixSyncCycle = -1;
      const savedInputs = [];
      let cancelledSprint = false;
      for (let t = 0; t < targets.length; t++) {
        const ent = targets[t];
        if (!ent) continue;
        const fieldFwd = typeof ent.moveForward === "number" ? ent.moveForward : typeof ent.$moveForward === "number" ? ent.$moveForward : NaN;
        const fieldStr = typeof ent.moveStrafing === "number" ? ent.moveStrafing : typeof ent.$moveStrafing === "number" ? ent.$moveStrafing : NaN;
        const effFwd = argLayout ? callArgs[argLayout.fwdIdx] : fieldFwd;
        const effStr = argLayout ? callArgs[argLayout.strIdx] : fieldStr;
        const hasMove = Number.isFinite(effFwd) && Number.isFinite(effStr) && (Math.abs(effFwd) > 1e-4 || Math.abs(effStr) > 1e-4);
        const adj = !alreadyFixed && hasMove ? this._computeCorrectedSilentMoveInputs(effFwd, effStr, diffRad) : null;
        const finalFwd = adj ? adj.fwd : effFwd;
        const blockBackSprint = Boolean(hasMove && Number.isFinite(finalFwd) && finalFwd <= 0.05);
        if (adj) {
          savedInputs.push({ ent, fieldFwd, fieldStr });
          try {
            if (typeof ent.moveForward === "number") ent.moveForward = adj.fwd;
            if (typeof ent.$moveForward === "number") ent.$moveForward = adj.fwd;
            if (typeof ent.moveStrafing === "number") ent.moveStrafing = adj.str;
            if (typeof ent.$moveStrafing === "number") ent.$moveStrafing = adj.str;
            if (argLayout && t === 0) {
              callArgs[argLayout.strIdx] = adj.str;
              callArgs[argLayout.fwdIdx] = adj.fwd;
            }
          } catch (_) {}
        }
        if (blockBackSprint && !cancelledSprint && this.isSprinting(p)) {
          cancelledSprint = true;
          this.setSprinting(p, false);
        }
      }
      this._smcActive = true;
      const smcSaved = this._pushTempSilentEntityRotations(targets, this._silentYaw, this._silentPitch, false);
      try {
        return origFn.apply(ctx, callArgs);
      } finally {
        this._smcActive = false;
        this._popTempSilentEntityRotations(smcSaved);
        for (let t = 0; t < savedInputs.length; t++) {
          const s = savedInputs[t];
          try {
            if (Number.isFinite(s.fieldFwd)) {
              if (typeof s.ent.moveForward === "number") s.ent.moveForward = s.fieldFwd;
              if (typeof s.ent.$moveForward === "number") s.ent.$moveForward = s.fieldFwd;
            }
            if (Number.isFinite(s.fieldStr)) {
              if (typeof s.ent.moveStrafing === "number") s.ent.moveStrafing = s.fieldStr;
              if (typeof s.ent.$moveStrafing === "number") s.ent.$moveStrafing = s.fieldStr;
            }
          } catch (_) {}
        }
      }
    }

    _applySilentAnglesToPlayerPacket(pkt, yaw, pitch) {
      if (this._isNullObject(pkt) || !Number.isFinite(yaw) || !Number.isFinite(pitch)) return;
      const clampedPitch = Math.max(-90, Math.min(90, pitch));
      const targets = [pkt, this._unwrapRaw(pkt)].filter(Boolean);
      let appliedLook = false;
      for (let i = 0; i < targets.length; i++) {
        const obj = targets[i];
        try {
          const hasRotFlag =
            obj.rotating === true ||
            obj.rotating === 1 ||
            obj.$rotating === true ||
            obj.$rotating === 1;
          if (!hasRotFlag) continue;
          if (typeof obj.yaw === "number") { obj.yaw = yaw; appliedLook = true; }
          if (typeof obj.$yaw === "number") { obj.$yaw = yaw; appliedLook = true; }
          if (typeof obj.pitch === "number") { obj.pitch = clampedPitch; appliedLook = true; }
          if (typeof obj.$pitch === "number") { obj.$pitch = clampedPitch; appliedLook = true; }
        } catch (_) {}
      }
      if (appliedLook) {
        const pktNow = typeof performance !== "undefined" ? performance.now() : Date.now();
        this._silentPacketLookApplied = true;
        this._silentLastPacketYaw = yaw;
        this._silentLastPacketPitch = clampedPitch;
        this._silentLastPacketAt = pktNow;
        this._silentLastSentYaw = yaw;
        this._silentLastSentPitch = clampedPitch;
        this._silentLastSentAt = pktNow;
      }
    }

    _runOnUpdateWalkingPlayerSilent(origFn, ctx, rawArgs, targets) {
      this._gameTickAt = typeof performance !== "undefined" ? performance.now() : Date.now();
      // Never let a bug in the silent-aim bookkeeping escape into the game loop (an uncaught JS exception there kills
      // the whole TeaVM runtime). If setup fails before the game method ran, run the game method untouched.
      let started = false;
      const guarded = function () { started = true; return origFn.apply(ctx, arguments); };
      try {
        return this._runOnUpdateWalkingPlayerSilentCore(guarded, ctx, rawArgs, targets);
      } catch (e) {
        this._smcActive = false;
        this._silentWalkWrapDepth = 0;
        if (started) throw e;
        return origFn.apply(ctx, rawArgs);
      }
    }

    _runOnUpdateWalkingPlayerSilentCore(origFn, ctx, rawArgs, targets) {
      if (!this._silentRotActive || (this._silentWalkWrapDepth || 0) > 0) {
        return origFn.apply(ctx, rawArgs);
      }
      this._silentWalkWrapDepth = (this._silentWalkWrapDepth || 0) + 1;
      const saved = this._pushTempSilentEntityRotations(targets, this._silentYaw, this._silentPitch, true);
      try {
        const res = origFn.apply(ctx, rawArgs);
        const walkNow = typeof performance !== "undefined" ? performance.now() : Date.now();
        this._silentLastWalkAt = walkNow;
        if (
          !this._silentSawMovementPacket ||
          !this._silentPacketLookApplied ||
          walkNow - (this._silentLastPacketAt || 0) > 100
        ) {
          this._silentLastSentYaw = this._silentYaw;
          this._silentLastSentPitch = this._silentPitch;
          this._silentLastSentAt = walkNow;
          this._silentPrevYaw = this._silentYaw;
          this._silentPrevPitch = this._silentPitch;
        }
        return res;
      } finally {
        this._popTempSilentEntityRotations(saved);
        this._silentWalkWrapDepth = Math.max(0, (this._silentWalkWrapDepth || 1) - 1);
        if (this._silentRotActive && Number.isFinite(this._silentYaw)) {
          this.applySilentVisualAngles(this._silentYaw, this._silentPitch, targets && targets[0], true);
        }
      }
    }

    setSilentRotation(yaw, pitch, baseYaw, basePitch, mode = "Vulcan / NCP", alreadyQuantized = false) {
      if (!Number.isFinite(yaw) || !Number.isFinite(pitch)) return;
      this._silentAimMode = mode || "Vulcan / NCP";
      const wasActive = this._silentRotActive && Number.isFinite(this._silentYaw) && Number.isFinite(this._silentPitch);
      const refYaw = wasActive
        ? this._silentYaw
        : Number.isFinite(baseYaw)
        ? baseYaw
        : yaw;
      const refPitch = wasActive
        ? this._silentPitch
        : Number.isFinite(basePitch)
        ? basePitch
        : pitch;
      const q = alreadyQuantized
        ? { yaw, pitch: Math.max(-90, Math.min(90, pitch)) }
        : this.quantizeSilentRotation(yaw, pitch, refYaw, refPitch, this._silentAimMode);
      if (!wasActive) {
        this._silentPrevYaw = refYaw;
        this._silentPrevPitch = Math.max(-90, Math.min(90, refPitch));
      }
      this._silentYaw = q.yaw;
      this._silentPitch = q.pitch;
      this._silentRotActive = true;
      const liveP = this.getPlayer();
      const rawP = this.getRawPlayer();
      this.applySilentVisualAngles(q.yaw, q.pitch, liveP || rawP);
      const keyObj = rawP || (liveP ? (this._unwrapRaw(liveP) || liveP) : null);
      let sqRef = null;
      try {
        sqRef = rawP ? (rawP.$sendQueue || rawP.sendQueue || null) : (liveP ? (liveP.sendQueue || liveP.$sendQueue || null) : null);
      } catch (_) {}
      const sqKey = sqRef ? (this._unwrapRaw(sqRef) || sqRef) : null;
      const nowSfl = typeof performance !== "undefined" ? performance.now() : Date.now();
      const needForce =
        !this._sflHookedObjects ||
        (keyObj && !this._sflHookedObjects.has(keyObj) && keyObj !== this._sflLastPlayerRaw && (!this._sflLastHookScanAt || nowSfl - this._sflLastHookScanAt >= 250));
      const needScan =
        needForce ||
        (sqKey && sqKey !== this._sflLastSendQueueRaw && (!this._sflLastHookScanAt || nowSfl - this._sflLastHookScanAt >= 250)) ||
        (!this._sflPkgRegistered && (!this._sflLastHookScanAt || nowSfl - this._sflLastHookScanAt >= 5000)) ||
        (!this._sflCamProtoHooked && (!this._sflLastHookScanAt || nowSfl - this._sflLastHookScanAt >= 5000));
      if (needScan) {
        this._ensureSilentAndFakeLagHooks(Boolean(needForce));
      }
    }

    clearSilentRotation() {
      this._silentRotActive = false;
      this.resetSilentVisualAngles();
      this._silentLastSentYaw = NaN;
      this._silentLastSentPitch = NaN;
      this._silentLastSentAt = 0;
      this._silentLastPacketYaw = NaN;
      this._silentLastPacketPitch = NaN;
      this._silentLastPacketAt = 0;
      this._silentLastWalkAt = 0;
      this._silentSetbackUntil = 0;
      this._miMoveFixPending = false;
      this._miMoveFixSyncCycle = -1;
    }

    getEffectiveAimRotation(player) {
      if (this._silentRotActive && Number.isFinite(this._silentYaw) && Number.isFinite(this._silentPitch)) {
        return { yaw: this._silentYaw, pitch: this._silentPitch, silent: true };
      }
      const rot = this.getRotation(player);
      return { yaw: rot.yaw, pitch: rot.pitch, silent: false };
    }

    // Checks whether the natural 20 TPS onUpdateWalkingPlayer tick has reported the current silent look angles
    // without emitting extra out-of-band C03 packets (prevents GrimAC/Vulcan Timer & NCP MorePackets flags)
    syncSilentLookPacket(player, force = false) {
      if (!this._silentRotActive || !Number.isFinite(this._silentYaw) || !Number.isFinite(this._silentPitch)) {
        return true;
      }
      const now = typeof performance !== "undefined" ? performance.now() : Date.now();
      if (now < (this._silentSetbackUntil || 0)) {
        return false;
      }
      const tol = force ? 6.0 : 5.0; // server must already hold the angle the hit/placement is computed with
      const yawDiff = Number.isFinite(this._silentLastSentYaw)
        ? Math.abs(wrapDegrees(this._silentYaw - this._silentLastSentYaw))
        : Infinity;
      const pitchDiff = Number.isFinite(this._silentLastSentPitch)
        ? Math.abs(this._silentPitch - this._silentLastSentPitch)
        : Infinity;
      if (yawDiff <= tol && pitchDiff <= tol && now - (this._silentLastSentAt || 0) <= 350) {
        return true;
      }
      const pktYawDiff = Number.isFinite(this._silentLastPacketYaw)
        ? Math.abs(wrapDegrees(this._silentYaw - this._silentLastPacketYaw))
        : Infinity;
      const pktPitchDiff = Number.isFinite(this._silentLastPacketPitch)
        ? Math.abs(this._silentPitch - this._silentLastPacketPitch)
        : Infinity;
      return Boolean(
        pktYawDiff <= tol &&
        pktPitchDiff <= tol &&
        now - Math.max(this._silentLastPacketAt || 0, this._silentLastWalkAt || 0) <= 350
      );
    }

    // Diagnostic only: records what the client was doing when the server sent a position correction.
    _nyxLogSetback() {
      const now = performance.now();
      if (this._nyxLastSetbackAt && now - this._nyxLastSetbackAt < 250) return;
      this._nyxLastSetbackAt = now;
      let info = null;
      try {
        const p = this.getPlayer();
        const cam = p ? this.getRotation(p) : null;
        const mods = [];
        try {
          const cfgm = this.__mmCfg ? this.__mmCfg() : null;
          if (cfgm) for (const k in cfgm) if (cfgm[k] && cfgm[k].enabled) mods.push(k);
        } catch (_) {}
        info = {
          t: Math.round(now),
          sinceClickMs: Math.round(now - (this._lastClickDispatchAt || 0)),
          sinceAttackMs: Math.round(now - (this._lastAttackDispatchAt || 0)),
          sprinting: p ? this.isSprinting(p) : null,
          using: p ? this.isUsingItem(p) : null,
          sneaking: p ? this.isSneaking(p) : null,
          silent: Boolean(this._silentRotActive),
          silentYawDiff: this._silentRotActive && cam ? Math.round(wrapDegrees(this._silentYaw - cam.yaw)) : 0,
          mods
        };
      } catch (_) {}
      try {
        const w = typeof window !== "undefined" ? window : globalThis;
        (w.__nyxSetbacks = w.__nyxSetbacks || []).push(info);
        if (w.__nyxSetbacks.length > 40) w.__nyxSetbacks.shift();
        if (typeof console !== "undefined" && console.warn) console.warn("[Nyx setback]", JSON.stringify(info));
      } catch (_) {}
    }

    isSilentRotationBlockingSprint(player) {
      if (!this._silentRotActive || !Number.isFinite(this._silentYaw)) return false;
      if (this._silentAimMode === "Standard") return false;
      const p = player || this.getPlayer();
      if (!p) return false;
      const camRot = this.getRotation(p);
      if (!Number.isFinite(camRot.yaw)) return false;
      const diffRad = (wrapDegrees(this._silentYaw - camRot.yaw) * Math.PI) / 180;
      if (Math.abs(diffRad) <= 0.005) return false;
      let fwd = (this._keyState && this._keyState.w ? 1 : 0) - (this._keyState && this._keyState.s ? 1 : 0);
      let str = (this._keyState && this._keyState.a ? 1 : 0) - (this._keyState && this._keyState.d ? 1 : 0);
      if (Math.abs(fwd) <= 1e-4 && Math.abs(str) <= 1e-4 && !this._miMoveFixPending) {
        fwd = this.getMoveForward(p);
        str = this.getMoveStrafing(p);
      }
      if (Math.abs(fwd) <= 1e-4 && Math.abs(str) <= 1e-4) return false;
      const adj = this._computeCorrectedSilentMoveInputs(fwd, str, diffRad);
      return adj.fwd <= 0.05;
    }

    setFakeLagPacketHandler(handlerFn, resetFn) {
      this._flPacketHandler = typeof handlerFn === "function" ? handlerFn : null;
      this._flServerResetHandler = typeof resetFn === "function" ? resetFn : null;
      this._ensureSilentAndFakeLagHooks();
      this._hookActiveNetHandler();
    }

    _ensureSilentAndFakeLagHooks(forceScan = false) {
      const now = typeof performance !== "undefined" ? performance.now() : Date.now();
      if (!forceScan && this._sflLastHookScanAt && now - this._sflLastHookScanAt < 1500) {
        return;
      }
      this._sflLastHookScanAt = now;
      const self = this;
      const api = this.getModAPI();
      if (!this._sflHookedObjects) this._sflHookedObjects = new WeakSet();
      try { this._ensureSafewalkInputHook(); } catch (_) {}

      const applyTempSilentRot = (targets, forcePacketEmit = false) => {
        return self._pushTempSilentEntityRotations(targets, self._silentYaw, self._silentPitch, forcePacketEmit);
      };

      const restoreTempSilentRot = (saved, updatePrev) => {
        if (updatePrev) {
          self._silentPrevYaw = self._silentYaw;
          self._silentPrevPitch = self._silentPitch;
        }
        self._popTempSilentEntityRotations(saved);
      };

      // 0. Direct TeaVM player prototype hook for onUpdateWalkingPlayer / moveEntityWithHeading / jump
      const pCur = this.getPlayer();
      const pRaw = this.getRawPlayer();
      const pPrimaryRaw = pRaw || (pCur ? (this._unwrapRaw(pCur) || pCur) : null);
      if (pPrimaryRaw) this._sflLastPlayerRaw = pPrimaryRaw;
      try {
        const sqCur = pRaw ? (pRaw.$sendQueue || pRaw.sendQueue || null) : (pCur ? (pCur.sendQueue || pCur.$sendQueue || null) : null);
        const sqCurRaw = sqCur ? (this._unwrapRaw(sqCur) || sqCur) : null;
        if (sqCurRaw) this._sflLastSendQueueRaw = sqCurRaw;
      } catch (_) {}
      const pRoots = pRaw && pRaw !== pCur ? [pRaw, pCur] : [pCur];
      for (let pr = 0; pr < pRoots.length; pr++) {
        let cur = pRoots[pr];
        let depth = 0;
        while (cur && cur !== Object.prototype && depth < 10) {
          depth++;
          const curRaw = this._unwrapRaw(cur) || cur;
          if (this._sflHookedObjects.has(curRaw)) {
            try { cur = Object.getPrototypeOf(cur); } catch (_) { break; }
            continue;
          }
          this._sflHookedObjects.add(curRaw);
          let names = [];
          try { names = Object.getOwnPropertyNames(cur); } catch (_) {}
          for (let k = 0; k < names.length; k++) {
            const fnName = names[k];
            if (/^\$?(?:onUpdateWalkingPlayer|func_175161_p)\d*$/.test(fnName)) {
              try {
                const orig = cur[fnName];
                if (typeof orig === "function" && !orig.__nyxSflWalkWrapped) {
                  const tOrigWalk = nyxTrack(orig);
                  const wrappedWalkProto = function nyxProtoOnUpdateWalkingPlayer() {
                    const p = self.getPlayer();
                    const rawP = self.getRawPlayer();
                    const targets = rawP && rawP !== p ? [p, rawP] : [p];
                    return self._runOnUpdateWalkingPlayerSilent(tOrigWalk, this, arguments, targets);
                  };
                  wrappedWalkProto.__nyxSflWalkWrapped = true;
                  cur[fnName] = nyxSafeHook(orig, wrappedWalkProto);
                  if (Array.isArray(this._kdWrappedPrototypes)) {
                    this._kdWrappedPrototypes.push({ target: cur, prop: fnName, orig });
                  }
                }
              } catch (_) {}
            }
            if (/^\$?(?:jump|func_70664_aZ)$/.test(fnName)) {
              try {
                const origJump = cur[fnName];
                if (typeof origJump === "function" && !origJump.__nyxSflJumpWrapped && origJump.length === 0) {
                  const origJumpRaw = origJump;
                  const tOrigJump = nyxTrack(origJump);
                  const wrappedJump = function nyxProtoJump() {
                    const origJump = tOrigJump;
                    if (!self._silentRotActive || self._silentAimMode === "Standard" || !Number.isFinite(self._silentYaw) || self._smcActive) {
                      return origJump.apply(this, arguments);
                    }
                    const p = self.getPlayer();
                    const rawP = self.getRawPlayer();
                    if ((!p && !rawP) || (this !== p && this !== rawP)) return origJump.apply(this, arguments);
                    const jt = rawP && rawP !== p ? [p, rawP] : [p];
                    const jSaved = self._pushTempSilentEntityRotations(jt, self._silentYaw, self._silentPitch, false);
                    try {
                      return origJump.apply(this, arguments);
                    } finally {
                      self._popTempSilentEntityRotations(jSaved);
                    }
                  };
                  wrappedJump.__nyxSflJumpWrapped = true;
                  cur[fnName] = nyxSafeHook(origJumpRaw, wrappedJump);
                  if (Array.isArray(this._kdWrappedPrototypes)) {
                    this._kdWrappedPrototypes.push({ target: cur, prop: fnName, orig: origJump });
                  }
                }
              } catch (_) {}
            }
            if (/^\$?(?:moveEntityWithHeading|func_70612_e)\d*$/.test(fnName)) {
              try {
                const origMove = cur[fnName];
                if (typeof origMove === "function" && !origMove.__nyxSflMoveWrapped) {
                  const tOrigMove = nyxTrack(origMove);
                  const wrappedMoveProto = function nyxProtoMoveEntityWithHeading() {
                    const p = self.getPlayer();
                    const rawP = self.getRawPlayer();
                    if ((!p && !rawP) || (this !== p && this !== rawP)) {
                      return tOrigMove.apply(this, arguments);
                    }
                    const targets = rawP && rawP !== p ? [p, rawP] : [p];
                    return self._runMoveEntityWithHeadingSilent(tOrigMove, this, arguments, targets);
                  };
                  wrappedMoveProto.__nyxSflMoveWrapped = true;
                  cur[fnName] = nyxSafeHook(origMove, wrappedMoveProto);
                  if (Array.isArray(this._kdWrappedPrototypes)) {
                    this._kdWrappedPrototypes.push({ target: cur, prop: fnName, orig: origMove });
                  }
                }
              } catch (_) {}
            }
          }
          try { cur = Object.getPrototypeOf(cur); } catch (_) { break; }
        }
      }

      // 0b. Direct TeaVM EntityRenderer prototype hook for orientCamera & updateCameraAndRender
      // Guarantees 1st-person & 3rd-person camera never inherits silent server angles during any render pass
      const mcCur = this.getMinecraft();
      const mcRaw = this.getRawMinecraft();
      const erCandidates = [];
      try { if (mcCur && mcCur.entityRenderer) erCandidates.push(mcCur.entityRenderer); } catch (_) {}
      try { if (mcCur && mcCur.$entityRenderer) erCandidates.push(mcCur.$entityRenderer); } catch (_) {}
      try { if (mcRaw && mcRaw.entityRenderer) erCandidates.push(mcRaw.entityRenderer); } catch (_) {}
      try { if (mcRaw && mcRaw.$entityRenderer) erCandidates.push(mcRaw.$entityRenderer); } catch (_) {}
      for (let erIdx = 0; erIdx < erCandidates.length; erIdx++) {
        let erCur = erCandidates[erIdx];
        let erDepth = 0;
        while (erCur && erCur !== Object.prototype && erDepth < 6) {
          erDepth++;
          const erRawKey = this._unwrapRaw(erCur) || erCur;
          if (this._sflHookedObjects.has(erRawKey)) {
            try { erCur = Object.getPrototypeOf(erCur); } catch (_) { break; }
            continue;
          }
          this._sflHookedObjects.add(erRawKey);
          let erNames = [];
          try { erNames = Object.getOwnPropertyNames(erCur); } catch (_) {}
          for (let ek = 0; ek < erNames.length; ek++) {
            const erFnName = erNames[ek];
            if (!/^\$?(?:orientCamera|updateCameraAndRender|func_78467_g|func_78480_b)\d*$/.test(erFnName)) continue;
            try {
              const origErFn = erCur[erFnName];
              if (typeof origErFn === "function" && !origErFn.__nyxSflCamWrapped) {
                const tOrigEr = nyxTrack(origErFn);
                const wrappedErCam = function nyxProtoCameraGuard() {
                  if ((self._camGuardDepth || 0) > 0) return tOrigEr.apply(this, arguments);
                  const p = self.getPlayer();
                  const rawP = self.getRawPlayer();
                  const targets = rawP && rawP !== p ? [p, rawP] : [p];
                  if (!self._silentRotActive) {
                    if (self._silentVisActive) self.resetSilentVisualAngles(p);
                    const r = self.getRotation(p);
                    if (Number.isFinite(r.yaw) && Number.isFinite(r.pitch)) {
                      self._camLastCleanYaw = r.yaw;
                      self._camLastCleanPitch = r.pitch;
                    }
                    return tOrigEr.apply(this, arguments);
                  }
                  self._camGuardDepth = (self._camGuardDepth || 0) + 1;
                  const camSnapshots = [];
                  for (let t = 0; t < targets.length; t++) {
                    const ent = targets[t];
                    if (!ent) continue;
                    const desc = self._getEntityRotationFieldDescriptor(ent);
                    const snap = { ent, fields: [] };
                    const readFirst = (keys) => {
                      for (let i = 0; i < keys.length; i++) {
                        const v = ent[keys[i]];
                        if (typeof v === "number" && Number.isFinite(v)) return v;
                      }
                      return NaN;
                    };
                    const curY = desc ? readFirst(desc.yawKeys) : NaN;
                    const curP = desc ? readFirst(desc.pitchKeys) : NaN;
                    if (desc) {
                      const allKeys = desc.yawKeys.concat(desc.pitchKeys, desc.prevYawKeys, desc.prevPitchKeys);
                      for (let i = 0; i < allKeys.length; i++) {
                        const k = allKeys[i];
                        try {
                          if (typeof ent[k] === "number") snap.fields.push({ k, v: ent[k] });
                        } catch (_) {}
                      }
                      if (Number.isFinite(curY)) {
                        for (let i = 0; i < desc.prevYawKeys.length; i++) {
                          const pk = desc.prevYawKeys[i];
                          if (typeof ent[pk] === "number") ent[pk] = curY;
                        }
                      }
                      if (Number.isFinite(curP)) {
                        for (let i = 0; i < desc.prevPitchKeys.length; i++) {
                          const pk = desc.prevPitchKeys[i];
                          if (typeof ent[pk] === "number") ent[pk] = curP;
                        }
                      }
                    }
                    camSnapshots.push(snap);
                  }
                  if (Number.isFinite(self._silentYaw)) {
                    self.applySilentVisualAngles(self._silentYaw, self._silentPitch, p);
                  }
                  try {
                    return tOrigEr.apply(this, arguments);
                  } finally {
                    self._camGuardPop(camSnapshots);
                    self._camGuardDepth = Math.max(0, (self._camGuardDepth || 1) - 1);
                  }
                };
                wrappedErCam.__nyxSflCamWrapped = true;
                const guardedEr = nyxSafeHook(origErFn, wrappedErCam);
                erCur[erFnName] = function nyxProtoCameraDepthGuard() {
                  const d0 = self._camGuardDepth || 0;
                  try { return guardedEr.apply(this, arguments); } finally { self._camGuardDepth = d0; }
                };
                erCur[erFnName].__nyxSflCamWrapped = true;
                if (/orientCamera|func_78467_g/i.test(erFnName)) this._sflOrientProtoHooked = true;
                if (/updateCameraAndRender|func_78480_b/i.test(erFnName)) this._sflUpdateCamProtoHooked = true;
                this._sflCamProtoHooked = Boolean(this._sflOrientProtoHooked && this._sflUpdateCamProtoHooked);
                if (Array.isArray(this._kdWrappedPrototypes)) {
                  this._kdWrappedPrototypes.push({ target: erCur, prop: erFnName, orig: origErFn });
                }
              }
            } catch (_) {}
          }
          try { erCur = Object.getPrototypeOf(erCur); } catch (_) { break; }
        }
      }

      // 1. Register & hook ModAPI.hooks.methods for walking update, movement strafe, raycast, and packet send
      if (api && api.hooks && api.hooks.methods) {
        if (!this._sflHookedMethodKeys) this._sflHookedMethodKeys = new Set();
        if (!this._sflPkgRegistered && api.util && typeof api.util.getMethodFromPackage === "function") {
          this._sflPkgRegistered = true;
          const silentPkgMethods = [
            { pkg: "net.minecraft.client.entity.EntityPlayerSP", method: "onUpdateWalkingPlayer" },
            { pkg: "net.minecraft.entity.EntityLivingBase", method: "moveEntityWithHeading" },
            { pkg: "net.minecraft.entity.Entity", method: "moveEntityWithHeading" },
            { pkg: "net.minecraft.client.renderer.EntityRenderer", method: "orientCamera" },
            { pkg: "net.minecraft.client.renderer.EntityRenderer", method: "updateCameraAndRender" },
            { pkg: "net.minecraft.client.renderer.EntityRenderer", method: "getMouseOver" },
            { pkg: "net.minecraft.client.Minecraft", method: "clickMouse" },
            { pkg: "net.minecraft.client.network.NetHandlerPlayClient", method: "addToSendQueue" },
            { pkg: "net.minecraft.network.NetworkManager", method: "sendPacket" },
            { pkg: "net.minecraft.network.NetworkManager", method: "dispatchPacket" }
          ];
          for (let pIdx = 0; pIdx < silentPkgMethods.length; pIdx++) {
            try {
              api.util.getMethodFromPackage(silentPkgMethods[pIdx].pkg, silentPkgMethods[pIdx].method);
            } catch (_) {}
          }
        }
        const methodNames = Object.getOwnPropertyNames(api.hooks.methods);
        for (let i = 0; i < methodNames.length; i++) {
          const mKey = methodNames[i];
          if (this._sflHookedMethodKeys.has(mKey)) continue;
          const prevHookVal = api.hooks.methods[mKey];
          const origFn = nyxTrack(prevHookVal);
          if (typeof origFn !== "function" || origFn.__nyxSflMethodWrapped || origFn.__nyxSflWalkWrapped || origFn.__nyxSflMoveWrapped || origFn.__nyxSflCamWrapped || origFn.__nyxSflSendWrapped) continue;
          this._sflHookedMethodKeys.add(mKey);
          const registerApiRestore = () => {
            if (Array.isArray(this._kdWrappedPrototypes)) {
              this._kdWrappedPrototypes.push({ target: api.hooks.methods, prop: mKey, orig: prevHookVal });
            }
          };

          // Silent Aim: wrap onUpdateWalkingPlayer so C03/C05/C06 packets carry quantized silent yaw/pitch
          // while camera rotationYaw/rotationPitch remain untouched in 1st & 3rd person
          if (/onUpdateWalkingPlayer/i.test(mKey)) {
            const wrappedWalk = function (...args) {
              const p = self.getPlayer();
              const rawP = self.getRawPlayer();
              const targets = rawP && rawP !== p ? [p, rawP] : [p];
              return self._runOnUpdateWalkingPlayerSilent(origFn, this, args, targets);
            };
            wrappedWalk.__nyxSflMethodWrapped = true;
            wrappedWalk.__nyxSflWalkWrapped = true;
            registerApiRestore();
            api.hooks.methods[mKey] = nyxSafeHook(origFn, wrappedWalk);
          } else if (/moveEntityWithHeading/i.test(mKey)) {
            // GrimAC / Vulcan / NCP Simulation movement-input & yaw alignment when silent yaw differs from camera yaw
            const wrappedMove = function (...args) {
              const p = self.getPlayer();
              const rawP = self.getRawPlayer();
              const targets = rawP && rawP !== p ? [p, rawP] : [p];
              return self._runMoveEntityWithHeadingSilent(origFn, this, args, targets);
            };
            wrappedMove.__nyxSflMethodWrapped = true;
            wrappedMove.__nyxSflMoveWrapped = true;
            registerApiRestore();
            api.hooks.methods[mKey] = nyxSafeHook(origFn, wrappedMove);
          } else if (/orientCamera|updateCameraAndRender/i.test(mKey)) {
            if (/orientCamera/i.test(mKey) && this._sflOrientProtoHooked) continue;
            if (/updateCameraAndRender/i.test(mKey) && this._sflUpdateCamProtoHooked) continue;
            // Guarantee 1st-person & 3rd-person camera never inherits silent server angles during render
            const wrappedCam = function (...args) {
              if ((self._camGuardDepth || 0) > 0) return origFn.apply(this, args);
              const p = self.getPlayer();
              const rawP = self.getRawPlayer();
              const targets = rawP && rawP !== p ? [p, rawP] : [p];
              if (!self._silentRotActive) {
                if (self._silentVisActive) self.resetSilentVisualAngles(p);
                const r = self.getRotation(p);
                if (Number.isFinite(r.yaw) && Number.isFinite(r.pitch)) {
                  self._camLastCleanYaw = r.yaw;
                  self._camLastCleanPitch = r.pitch;
                }
                return origFn.apply(this, args);
              }
              self._camGuardDepth = (self._camGuardDepth || 0) + 1;
              const camSnapshots = [];
              for (let t = 0; t < targets.length; t++) {
                const ent = targets[t];
                if (!ent) continue;
                const desc = self._getEntityRotationFieldDescriptor(ent);
                const snap = { ent, fields: [] };
                const readFirst = (keys) => {
                  for (let i = 0; i < keys.length; i++) {
                    const v = ent[keys[i]];
                    if (typeof v === "number" && Number.isFinite(v)) return v;
                  }
                  return NaN;
                };
                const curY = desc ? readFirst(desc.yawKeys) : NaN;
                const curP = desc ? readFirst(desc.pitchKeys) : NaN;
                if (desc) {
                  const allKeys = desc.yawKeys.concat(desc.pitchKeys, desc.prevYawKeys, desc.prevPitchKeys);
                  for (let i = 0; i < allKeys.length; i++) {
                    const k = allKeys[i];
                    try {
                      if (typeof ent[k] === "number") snap.fields.push({ k, v: ent[k] });
                    } catch (_) {}
                  }
                  // Lock prevRotationYaw/Pitch to clean camera angles across all deltas so render interpolation never leaks silent aim
                  if (Number.isFinite(curY)) {
                    for (let i = 0; i < desc.prevYawKeys.length; i++) {
                      const pk = desc.prevYawKeys[i];
                      if (typeof ent[pk] === "number") ent[pk] = curY;
                    }
                  }
                  if (Number.isFinite(curP)) {
                    for (let i = 0; i < desc.prevPitchKeys.length; i++) {
                      const pk = desc.prevPitchKeys[i];
                      if (typeof ent[pk] === "number") ent[pk] = curP;
                    }
                  }
                }
                camSnapshots.push(snap);
              }
              if (Number.isFinite(self._silentYaw)) {
                self.applySilentVisualAngles(self._silentYaw, self._silentPitch, p);
              }
              try {
                return origFn.apply(this, args);
              } finally {
                self._camGuardPop(camSnapshots);
                self._camGuardDepth = Math.max(0, (self._camGuardDepth || 1) - 1);
              }
            };
            wrappedCam.__nyxSflMethodWrapped = true;
            wrappedCam.__nyxSflCamWrapped = true;
            registerApiRestore();
            {
              const guardedCam = nyxSafeHook(origFn, wrappedCam);
              const depthGuardedCam = function (...a) {
                const d0 = self._camGuardDepth || 0;
                try { return guardedCam.apply(this, a); } finally { self._camGuardDepth = d0; }
              };
              depthGuardedCam.__nyxSflMethodWrapped = true;
              depthGuardedCam.__nyxSflCamWrapped = true;
              api.hooks.methods[mKey] = depthGuardedCam;
            }
          } else if (/clickMouse/i.test(mKey)) {
            // Keep clickMouse camera angles untouched; silent-aim hit detection runs mathematically in _handleVanillaClickMouseBacktrack
            const wrappedRay = function (...args) {
              return origFn.apply(this, args);
            };
            wrappedRay.__nyxSflMethodWrapped = true;
            registerApiRestore();
            api.hooks.methods[mKey] = nyxSafeHook(origFn, wrappedRay);
          } else if (/addToSendQueue|sendPacket|dispatchPacket/i.test(mKey)) {
            const wrappedApiSend = function (...args) {
              const pkt = self._extractPacketFromHookArgs(
                args,
                (o) =>
                  self.isPlayerMovementPacket(o) ||
                  self.isConfirmTransactionPacket(o) ||
                  self.isKeepAlivePacket(o) ||
                  self.isActionFlushPacket(o)
              );
              if (pkt) {
                if (self._inspectOutboundBlockPacket(pkt)) return;
                if (self.isPlayerMovementPacket(pkt)) {
                  self._recordOutboundMovePacket(pkt);
                  if (self._silentRotActive) {
                    self._applySilentAnglesToPlayerPacket(pkt, self._silentYaw, self._silentPitch);
                  }
                }
                if (!self._flBypassSend && !self._kdBypassSend && self._btPacketHandler && self.isConfirmTransactionPacket(pkt)) {
                  const btOut = self._btPacketHandler({
                    direction: "out",
                    type: "tx",
                    packet: pkt,
                    replay: () => {
                      const prev = self._flBypassSend;
                      self._flBypassSend = true;
                      try {
                        return origFn.apply(this, args);
                      } finally {
                        self._flBypassSend = prev;
                      }
                    }
                  });
                  if (btOut && btOut.cancel) return;
                }
                if (!self._flBypassSend && !self._kdBypassSend && self._flPacketHandler) {
                  if (typeof pkt !== "object" || !self._flSeenPackets || !self._flSeenPackets.has(pkt)) {
                    if (typeof pkt === "object" && self._flSeenPackets) self._flSeenPackets.add(pkt);
                    const action = self._flPacketHandler({
                      packet: pkt,
                      replay: () => {
                        const prev = self._flBypassSend;
                        self._flBypassSend = true;
                        try {
                          return origFn.apply(this, args);
                        } finally {
                          self._flBypassSend = prev;
                        }
                      }
                    });
                    if (action && action.cancel) return;
                  }
                }
              }
              return origFn.apply(this, args);
            };
            wrappedApiSend.__nyxSflMethodWrapped = true;
            wrappedApiSend.__nyxSflSendWrapped = true;
            registerApiRestore();
            api.hooks.methods[mKey] = nyxSafeHook(origFn, wrappedApiSend);
          }
        }
      }

      // 2. Wrap active NetHandlerPlayClient & EntityPlayerSP methods across TeaVM instance & prototype layers
      const p = this.getPlayer();
      const rawP = this.getRawPlayer();
      const mc = this.getMinecraft();
      const rawMc = this.getRawMinecraft();

      const playerRoots = [p, rawP].filter(Boolean);
      if (!this._sflHookedObjects) this._sflHookedObjects = new WeakSet();
      const collectProtoChain = (rootObj) => {
        const chain = [];
        let cur = rootObj;
        let depth = 0;
        while (cur && cur !== Object.prototype && depth < 10) {
          depth++;
          chain.push(cur);
          try {
            cur = Object.getPrototypeOf(cur);
          } catch (_) {
            break;
          }
        }
        return chain;
      };

      for (let i = 0; i < playerRoots.length; i++) {
        const chain = collectProtoChain(playerRoots[i]);
        for (let c = 0; c < chain.length; c++) {
          const pl = chain[c];
          if (!pl || (typeof pl !== "object" && typeof pl !== "function")) continue;
          const plRawKey = this._unwrapRaw(pl) || pl;
          if (this._sflHookedObjects.has(plRawKey)) continue;
          this._sflHookedObjects.add(plRawKey);

          const walkNames = this._discoverMatchingMethodNames(pl, /^(?:\$)?onUpdateWalkingPlayer\d*$/);
          for (let w = 0; w < walkNames.length; w++) {
            const propName = walkNames[w];
            try {
              const orig = pl[propName];
              if (typeof orig !== "function" || orig.__nyxSflWalkWrapped) continue;
              const wrapped = function (...args) {
                const liveP = self.getPlayer();
                const liveRawP = self.getRawPlayer();
                const activeRoots = [];
                if (this && typeof this === "object") activeRoots.push(this);
                if (liveP && activeRoots.indexOf(liveP) === -1) activeRoots.push(liveP);
                if (liveRawP && activeRoots.indexOf(liveRawP) === -1) activeRoots.push(liveRawP);
                return self._runOnUpdateWalkingPlayerSilent(orig, this, args, activeRoots);
              };
              wrapped.__nyxSflWalkWrapped = true;
              pl[propName] = wrapped;
              if (Array.isArray(this._kdWrappedPrototypes)) {
                this._kdWrappedPrototypes.push({ target: pl, prop: propName, orig });
              }
            } catch (_) {}
          }

          const moveNames = this._discoverMatchingMethodNames(pl, /^(?:\$)?moveEntityWithHeading\d*$/);
          for (let m = 0; m < moveNames.length; m++) {
            const propName = moveNames[m];
            try {
              const orig = pl[propName];
              if (typeof orig !== "function" || orig.__nyxSflMoveWrapped) continue;
              const wrapped = function (...args) {
                const liveP = self.getPlayer();
                const liveRawP = self.getRawPlayer();
                const activeRoots = [];
                if (this && typeof this === "object") activeRoots.push(this);
                if (liveP && activeRoots.indexOf(liveP) === -1) activeRoots.push(liveP);
                if (liveRawP && activeRoots.indexOf(liveRawP) === -1) activeRoots.push(liveRawP);
                return self._runMoveEntityWithHeadingSilent(orig, this, args, activeRoots);
              };
              wrapped.__nyxSflMoveWrapped = true;
              pl[propName] = wrapped;
              if (Array.isArray(this._kdWrappedPrototypes)) {
                this._kdWrappedPrototypes.push({ target: pl, prop: propName, orig });
              }
            } catch (_) {}
          }
        }
      }

      // Keep player jump() and clickMouse() camera angles untouched; silent rotations apply exclusively at packet/raycast layer

      if (!this._flSeenPackets && typeof WeakSet !== "undefined") {
        this._flSeenPackets = new WeakSet();
      }

      // 1b. Bind ModAPI outbound packet event listener for Silent Aim & Fake Lag
      if (!this._sflModApiListenerBound && api && typeof api.addEventListener === "function") {
        this._sflModApiListenerBound = true;
        const outEvents = ["sendpacket", "packet"];
        for (let i = 0; i < outEvents.length; i++) {
          const evName = outEvents[i];
          try {
            api.addEventListener(evName, (ev) => {
              if (!ev) return;
              if (evName === "packet" && ev.direction && ev.direction !== "out" && ev.bound !== "server") {
                return;
              }
              const rawPkt = ev.packet || ev.data || ev;
              const pkt = self._unwrapRaw(rawPkt) || rawPkt;
              if (!pkt) return;

              if (self._inspectOutboundBlockPacket(pkt)) {
                try {
                  if (typeof ev.preventDefault === "function") ev.preventDefault();
                  else ev.preventDefault = true;
                } catch (_) {}
                try {
                  if ("cancel" in ev) ev.cancel = true;
                  if ("cancelled" in ev) ev.cancelled = true;
                } catch (_) {}
                return;
              }
              if (self.isPlayerMovementPacket(pkt)) {
                self._recordOutboundMovePacket(pkt);
                if (self._silentRotActive) {
                  self._applySilentAnglesToPlayerPacket(pkt, self._silentYaw, self._silentPitch);
                  self._applySilentAnglesToPlayerPacket(rawPkt, self._silentYaw, self._silentPitch);
                }
              }

              if (!self._flBypassSend && !self._kdBypassSend && self._flPacketHandler) {
                const isRelevant =
                  self.isPlayerMovementPacket(pkt) ||
                  self.isConfirmTransactionPacket(pkt) ||
                  self.isKeepAlivePacket(pkt) ||
                  self.isActionFlushPacket(pkt);
                if (!isRelevant) return;
                if (typeof pkt === "object" && self._flSeenPackets) {
                  if (self._flSeenPackets.has(pkt)) return;
                  self._flSeenPackets.add(pkt);
                }
                const action = self._flPacketHandler({
                  packet: pkt,
                  replay: () => self.sendClientPacketDirect(pkt)
                });
                if (action && action.cancel) {
                  try {
                    if (typeof ev.preventDefault === "function") ev.preventDefault();
                    else ev.preventDefault = true;
                  } catch (_) {}
                  try {
                    if ("cancel" in ev) ev.cancel = true;
                    if ("cancelled" in ev) ev.cancelled = true;
                  } catch (_) {}
                }
              }
            });
          } catch (_) {}
        }
      }

      const netTargets = [];
      const addNet = (obj) => {
        if (this._isNullObject(obj)) return;
        netTargets.push(obj);
        const raw = this._unwrapRaw(obj);
        if (raw && raw !== obj) netTargets.push(raw);

        const scanRoots = raw && raw !== obj ? [obj, raw] : [obj];
        for (let r = 0; r < scanRoots.length; r++) {
          const root = scanRoots[r];
          if (!root || typeof root !== "object") continue;
          try {
            const keys = Object.getOwnPropertyNames(root);
            for (let k = 0; k < keys.length; k++) {
              const key = keys[k];
              if (/^\$?(netManager|myNetworkManager)\d*$/.test(key)) {
                const nm = root[key];
                if (!this._isNullObject(nm)) {
                  netTargets.push(nm);
                  const rawNm = this._unwrapRaw(nm);
                  if (rawNm && rawNm !== nm) netTargets.push(rawNm);
                }
              }
            }
          } catch (_) {}
          try {
            if (typeof root.getNetworkManager === "function") {
              const nm = root.getNetworkManager();
              if (!this._isNullObject(nm)) netTargets.push(nm);
            }
            if (typeof root.$getNetworkManager === "function") {
              const nm = root.$getNetworkManager();
              if (!this._isNullObject(nm)) netTargets.push(nm);
            }
          } catch (_) {}
        }
      };
      for (let i = 0; i < playerRoots.length; i++) {
        try { if (playerRoots[i].sendQueue) addNet(playerRoots[i].sendQueue); } catch (_) {}
        try { if (playerRoots[i].$sendQueue) addNet(playerRoots[i].$sendQueue); } catch (_) {}
      }
      const mcRoots = [mc, rawMc].filter(Boolean);
      for (let i = 0; i < mcRoots.length; i++) {
        try { if (typeof mcRoots[i].getNetHandler === "function") addNet(mcRoots[i].getNetHandler()); } catch (_) {}
        try { if (typeof mcRoots[i].$getNetHandler === "function") addNet(mcRoots[i].$getNetHandler()); } catch (_) {}
        try {
          const mKeys = Object.getOwnPropertyNames(mcRoots[i]);
          for (let k = 0; k < mKeys.length; k++) {
            if (/^\$?(myNetworkManager|theNetHandler)\d*$/.test(mKeys[k])) {
              addNet(mcRoots[i][mKeys[k]]);
            }
          }
        } catch (_) {}
      }
      if (!this._sflHookedNet) this._sflHookedNet = new WeakSet();
      const expandedNetTargets = [];
      for (let i = 0; i < netTargets.length; i++) {
        const rootNh = netTargets[i];
        if (!rootNh || (typeof rootNh !== "object" && typeof rootNh !== "function")) continue;
        const chain = collectProtoChain(rootNh);
        for (let c = 0; c < chain.length; c++) {
          if (expandedNetTargets.indexOf(chain[c]) === -1) {
            expandedNetTargets.push(chain[c]);
          }
        }
      }
      for (let i = 0; i < expandedNetTargets.length; i++) {
        const nh = expandedNetTargets[i];
        if (!nh || (typeof nh !== "object" && typeof nh !== "function")) continue;
        if (this._sflHookedNet.has(nh)) continue;
        this._sflHookedNet.add(nh);
        const sendNames = this._discoverMatchingMethodNames(nh, /^(?:\$)?(?:addToSendQueue|sendPacket|dispatchPacket)\d*$/);
        for (let s = 0; s < sendNames.length; s++) {
          const propName = sendNames[s];
          try {
            const orig = nh[propName];
            if (typeof orig !== "function" || orig.__nyxSflSendWrapped) continue;
            const wrapped = function (...args) {
              const pkt = self._extractPacketFromHookArgs(
                args,
                (o) =>
                  self.isPlayerMovementPacket(o) ||
                  self.isConfirmTransactionPacket(o) ||
                  self.isKeepAlivePacket(o) ||
                  self.isActionFlushPacket(o)
              );
              if (pkt) {
                if (self._inspectOutboundBlockPacket(pkt)) return;
                if (self.isPlayerMovementPacket(pkt)) {
                  self._recordOutboundMovePacket(pkt);
                  if (self._silentRotActive) {
                    self._applySilentAnglesToPlayerPacket(pkt, self._silentYaw, self._silentPitch);
                  }
                }
                if (!self._flBypassSend && !self._kdBypassSend && self._flPacketHandler) {
                  if (typeof pkt !== "object" || !self._flSeenPackets || !self._flSeenPackets.has(pkt)) {
                    if (typeof pkt === "object" && self._flSeenPackets) self._flSeenPackets.add(pkt);
                    const action = self._flPacketHandler({
                      packet: pkt,
                      replay: () => {
                        const prev = self._flBypassSend;
                        self._flBypassSend = true;
                        try {
                          return orig.apply(this, args);
                        } finally {
                          self._flBypassSend = prev;
                        }
                      }
                    });
                    if (action && action.cancel) return;
                  }
                }
              }
              return orig.apply(this, args);
            };
            wrapped.__nyxSflSendWrapped = true;
            nh[propName] = wrapped;
            if (Array.isArray(this._kdWrappedPrototypes)) {
              this._kdWrappedPrototypes.push({ target: nh, prop: propName, orig });
            }
          } catch (_) {}
        }
      }
    }

    sendClientPacketDirect(pkt) {
      if (this._isNullObject(pkt)) return false;
      const p = this.getPlayer();
      const rawP = this.getRawPlayer();
      const mc = this.getMinecraft();
      const rawMc = this.getRawMinecraft();

      const queues = [];
      try { if (p && p.sendQueue) queues.push(p.sendQueue); } catch (_) {}
      try { if (rawP && rawP.$sendQueue) queues.push(rawP.$sendQueue); } catch (_) {}
      try { if (rawP && rawP.sendQueue) queues.push(rawP.sendQueue); } catch (_) {}
      try { if (mc && typeof mc.getNetHandler === "function") queues.push(mc.getNetHandler()); } catch (_) {}
      try { if (rawMc && typeof rawMc.$getNetHandler === "function") queues.push(rawMc.$getNetHandler()); } catch (_) {}

      const prevBypass = this._kdBypassSend;
      const prevFlBypass = this._flBypassSend;
      this._kdBypassSend = true;
      this._flBypassSend = true;
      try {
        for (let i = 0; i < queues.length; i++) {
          const q = queues[i];
          if (this._isNullObject(q)) continue;
          const res = this._callMethod(q, ["addToSendQueue", "sendPacket"], [pkt]);
          if (res.ok) return true;
        }
      } finally {
        this._kdBypassSend = prevBypass;
        this._flBypassSend = prevFlBypass;
      }
      return false;
    }

    applyVelocityMotionToPlayer(vx, vy, vz) {
      const p = this.getPlayer();
      const rawP = this.getRawPlayer();
      const targets = rawP && rawP !== p ? [p, rawP] : [p];
      const prevRep = this._kdInVelocityReplay;
      this._kdInVelocityReplay = true;
      try {
        for (let i = 0; i < targets.length; i++) {
          const ent = targets[i];
          if (!ent) continue;
          try {
            if (typeof ent.setVelocity === "function") {
              ent.setVelocity(vx, vy, vz);
            } else if (typeof ent.$setVelocity === "function") {
              ent.$setVelocity(vx, vy, vz);
            }
          } catch (_) {}
          try {
            if (typeof ent.motionX === "number") ent.motionX = vx;
            if (typeof ent.motionY === "number") ent.motionY = vy;
            if (typeof ent.motionZ === "number") ent.motionZ = vz;
            if (typeof ent.$motionX === "number") ent.$motionX = vx;
            if (typeof ent.$motionY === "number") ent.$motionY = vy;
            if (typeof ent.$motionZ === "number") ent.$motionZ = vz;
          } catch (_) {}
        }
      } finally {
        this._kdInVelocityReplay = prevRep;
      }
    }

    _writeSettingField(settingsObjs, fieldNames, value) {
      for (let i = 0; i < settingsObjs.length; i++) {
        const obj = settingsObjs[i];
        if (!obj) continue;
        for (let j = 0; j < fieldNames.length; j++) {
          const base = fieldNames[j];
          const variants = base.startsWith("$") ? [base] : [base, "$" + base];
          for (let k = 0; k < variants.length; k++) {
            const key = variants[k];
            try {
              if (key in obj && typeof obj[key] !== "function") {
                obj[key] = value;
                return true;
              }
            } catch (_) {}
          }
        }
      }
      return false;
    }

    _readSettingField(settingsObjs, fieldNames) {
      for (let i = 0; i < settingsObjs.length; i++) {
        const obj = settingsObjs[i];
        if (!obj) continue;
        for (let j = 0; j < fieldNames.length; j++) {
          const base = fieldNames[j];
          const variants = base.startsWith("$") ? [base] : [base, "$" + base];
          for (let k = 0; k < variants.length; k++) {
            const key = variants[k];
            try {
              if (key in obj && typeof obj[key] !== "function" && obj[key] !== undefined) {
                return obj[key];
              }
            } catch (_) {}
          }
        }
      }
      return undefined;
    }

    applyFpsBoostSettings(cfgOrModules, inCombat = false, measuredFps = null) {
      const mods = cfgOrModules && cfgOrModules.FPSBoost ? cfgOrModules : { FPSBoost: cfgOrModules };
      const cfg = mods.FPSBoost || null;
      const co = mods.ChunkOptimizer || null;
      const ec = mods.EntityCuller || null;
      const pl = mods.ParticleLimiter || null;
      const af = mods.AdaptiveFPS || null;

      this._particleLimiterCfg = pl && pl.enabled ? pl : null;

      const anyActive = Boolean(
        (cfg && cfg.enabled) ||
        (co && co.enabled) ||
        (ec && ec.enabled) ||
        (pl && pl.enabled) ||
        (af && af.enabled)
      );

      if (!anyActive) {
        this.restoreFpsBoostSettings();
        return;
      }

      const gs = this.getSettings();
      const rawGs = this._unwrapRaw(gs);
      const objs = [gs, rawGs].filter(Boolean);

      if (objs.length > 0) {
        if (!this._fpsSavedSettings) {
          this._fpsSavedSettings = {
            fancyGraphics: this._readSettingField(objs, ["fancyGraphics"]),
            ambientOcclusion: this._readSettingField(objs, ["ambientOcclusion"]),
            mipmapLevels: this._readSettingField(objs, ["mipmapLevels"]),
            clouds: this._readSettingField(objs, ["clouds"]),
            entityShadows: this._readSettingField(objs, ["entityShadows"]),
            particleSetting: this._readSettingField(objs, ["particleSetting"]),
            renderDistanceChunks: this._readSettingField(objs, ["renderDistanceChunks"]),
            limitFramerate: this._readSettingField(objs, ["limitFramerate"]),
            enableVsync: this._readSettingField(objs, ["enableVsync"]),
            fog: this._readSettingField(objs, ["fog"]),
            chunkUpdates: this._readSettingField(objs, ["chunkUpdates"])
          };
        }

        if (cfg && cfg.enabled) {
          if (cfg.fastGraphics) this._writeSettingField(objs, ["fancyGraphics"], false);
          if (cfg.disableSmoothLighting) this._writeSettingField(objs, ["ambientOcclusion"], 0);
          if (cfg.disableMipmaps) this._writeSettingField(objs, ["mipmapLevels"], 0);
          if (cfg.disableClouds) this._writeSettingField(objs, ["clouds"], 0);
          if (cfg.disableEntityShadows) this._writeSettingField(objs, ["entityShadows"], false);
          if (cfg.limitParticles) this._writeSettingField(objs, ["particleSetting"], 2);
          if (cfg.unlockFpsCap) {
            this._writeSettingField(objs, ["enableVsync"], false);
            this._writeSettingField(objs, ["limitFramerate"], Math.round(clampNumber(cfg.fpsLimit, 60, 260, 240)));
          }
        }

        if (co && co.enabled) {
          if (co.disableSkyFog) {
            this._writeSettingField(objs, ["clouds"], 0);
            this._writeSettingField(objs, ["fog"], false);
          }
          if (co.fastChunkUpdates) {
            this._writeSettingField(objs, ["chunkUpdates"], 1);
            this._writeSettingField(objs, ["ambientOcclusion"], 0);
          }
          if (co.disableWeatherRender) {
            const world = this.getWorld();
            const rawWorld = this.getRawWorld();
            [world, rawWorld].filter(Boolean).forEach((w) => {
              try {
                if (typeof w.rainingStrength === "number") w.rainingStrength = 0;
                if (typeof w.$rainingStrength === "number") w.$rainingStrength = 0;
                if (typeof w.thunderingStrength === "number") w.thunderingStrength = 0;
                if (typeof w.$thunderingStrength === "number") w.$thunderingStrength = 0;
              } catch (_) {}
            });
          }
        }

        if (pl && pl.enabled) {
          const pLvl = pl.particleLevel === "Decreased" ? 1 : 2;
          this._writeSettingField(objs, ["particleSetting"], pLvl);
          if (pl.disableTerrainAnimations) {
            this._writeSettingField(objs, ["mipmapLevels"], 0);
            this._writeSettingField(objs, ["animatedTextures"], false);
          }
        }

        if (ec && ec.enabled) {
          const teRange = Math.round(clampNumber(ec.tileEntityRange, 8, 64, 24));
          this._writeSettingField(objs, ["tileEntityRenderDistance"], teRange);
        }

        // Combined render distance calculation (FPSBoost + ChunkOptimizer)
        let targetChunks = null;
        if (cfg && cfg.enabled && cfg.optimizeRenderDistance) {
          targetChunks = Math.round(clampNumber(cfg.targetRenderDistance, 2, 16, 6));
        }
        if (co && co.enabled && co.dynamicViewDistance) {
          const fpsLow = Number.isFinite(measuredFps) && measuredFps < 55;
          if (inCombat || fpsLow) {
            const coChunks = Math.round(clampNumber(co.combatRenderDistance, 2, 10, 4));
            targetChunks = targetChunks === null ? coChunks : Math.min(targetChunks, coChunks);
          } else if (targetChunks === null) {
            targetChunks = Math.min(8, Math.round(clampNumber(co.combatRenderDistance, 2, 10, 4)) + 2);
          }
        }
        if (targetChunks !== null) {
          this._writeSettingField(objs, ["renderDistanceChunks"], targetChunks);
        }
      }

      // Combined Entity Culler state (FPSBoost + EntityCuller)
      let cullDist = 0;
      if (cfg && cfg.enabled && cfg.entityCulling) {
        cullDist = clampNumber(cfg.cullDistance, 16, 96, 36);
      }
      if (ec && ec.enabled && ec.cullLivingEntities) {
        const ecDist = clampNumber(ec.livingCullRange, 12, 96, 28);
        cullDist = cullDist > 0 ? Math.min(cullDist, ecDist) : ecDist;
      }
      this._fpsEntityCullDist = cullDist;
      this._fpsCullPassiveMobs = Boolean(ec && ec.enabled && ec.cullPassiveMobs);
      this._fpsHideDeadEntities = Boolean(ec && ec.enabled && ec.hideDeadEntities);

      // Adaptive Frame Pacer cache sweep
      if (af && af.enabled && af.autoGcSweep) {
        const now = performance.now();
        if (!this._afLastSweepAt || now - this._afLastSweepAt >= 5000) {
          this._afLastSweepAt = now;
          if (this._playerEntityIds.size > 256) this._playerEntityIds.clear();
          this._blockSolidCache.clear();
          this._canSeeCache.clear();
        }
      }

      // Combined Resolution Scale (FPSBoost + AdaptiveFPS)
      let scale = cfg && cfg.enabled ? clampNumber(cfg.resolutionScale, 0.50, 1.00, 0.85) : 1.0;
      if (af && af.enabled) {
        const minS = clampNumber(af.minResolutionScale, 0.50, 0.95, 0.70);
        const maxS = clampNumber(af.maxResolutionScale, minS, 1.00, 1.00);
        if (!Number.isFinite(this._adaptiveCurrentScale)) {
          this._adaptiveCurrentScale = maxS;
        }
        const curFps = Number.isFinite(measuredFps) ? measuredFps : this._lastMeasuredFps;
        const targetFps = clampNumber(af.targetFps, 45, 240, 60);
        if (Number.isFinite(curFps)) {
          if (curFps < targetFps * 0.90) {
            this._adaptiveCurrentScale = Math.max(minS, this._adaptiveCurrentScale - 0.05);
          } else if (curFps > targetFps * 1.06) {
            this._adaptiveCurrentScale = Math.min(maxS, this._adaptiveCurrentScale + 0.025);
          }
        }
        this._adaptiveCurrentScale = Math.max(minS, Math.min(maxS, this._adaptiveCurrentScale));
        scale = Math.min(scale, this._adaptiveCurrentScale);
      } else {
        this._adaptiveCurrentScale = undefined;
      }

      this._fpsAppliedResolutionScale = scale;
      const canvas = this.getCanvas();
      if (canvas && canvas.tagName === "CANVAS") {
        const vw = window.innerWidth || canvas.clientWidth || 1280;
        const vh = window.innerHeight || canvas.clientHeight || 720;
        const forceLowDpr = Boolean((cfg && cfg.enabled) || (af && af.enabled && af.lowDprLock));
        const lowFps = Number.isFinite(this._lastMeasuredFps) && this._lastMeasuredFps < 56;
        const dpr = (forceLowDpr || lowFps) ? 1 : Math.min(1.25, window.devicePixelRatio || 1);
        const targetW = Math.max(320, Math.round(vw * dpr * scale));
        const targetH = Math.max(200, Math.round(vh * dpr * scale));
        if (Math.abs(canvas.width - targetW) > 8 || Math.abs(canvas.height - targetH) > 8) {
          try {
            canvas.width = targetW;
            canvas.height = targetH;
          } catch (_) {}
        }
      }
    }

    restoreFpsBoostSettings() {
      this._fpsEntityCullDist = 0;
      this._fpsCulledCount = 0;
      this._fpsCullPassiveMobs = false;
      this._fpsHideDeadEntities = false;
      this._particleLimiterCfg = null;
      this._adaptiveCurrentScale = undefined;

      if (this._fpsSavedSettings) {
        const gs = this.getSettings();
        const rawGs = this._unwrapRaw(gs);
        const objs = [gs, rawGs].filter(Boolean);
        const saved = this._fpsSavedSettings;
        if (objs.length > 0) {
          if (saved.fancyGraphics !== undefined) this._writeSettingField(objs, ["fancyGraphics"], saved.fancyGraphics);
          if (saved.ambientOcclusion !== undefined) this._writeSettingField(objs, ["ambientOcclusion"], saved.ambientOcclusion);
          if (saved.mipmapLevels !== undefined) this._writeSettingField(objs, ["mipmapLevels"], saved.mipmapLevels);
          if (saved.clouds !== undefined) this._writeSettingField(objs, ["clouds"], saved.clouds);
          if (saved.entityShadows !== undefined) this._writeSettingField(objs, ["entityShadows"], saved.entityShadows);
          if (saved.particleSetting !== undefined) this._writeSettingField(objs, ["particleSetting"], saved.particleSetting);
          if (saved.renderDistanceChunks !== undefined) this._writeSettingField(objs, ["renderDistanceChunks"], saved.renderDistanceChunks);
          if (saved.limitFramerate !== undefined) this._writeSettingField(objs, ["limitFramerate"], saved.limitFramerate);
          if (saved.enableVsync !== undefined) this._writeSettingField(objs, ["enableVsync"], saved.enableVsync);
          if (saved.fog !== undefined) this._writeSettingField(objs, ["fog"], saved.fog);
          if (saved.chunkUpdates !== undefined) this._writeSettingField(objs, ["chunkUpdates"], saved.chunkUpdates);
        }
        this._fpsSavedSettings = null;
      }

      if (this._fpsAppliedResolutionScale !== 1.0) {
        this._fpsAppliedResolutionScale = 1.0;
        const canvas = this.getCanvas();
        if (canvas && canvas.tagName === "CANVAS") {
          const vw = window.innerWidth || canvas.clientWidth || 1280;
          const vh = window.innerHeight || canvas.clientHeight || 720;
          const fpsBoostActive = Boolean(this.config.modules.FPSBoost && this.config.modules.FPSBoost.enabled);
      const lowFpsActive = Number.isFinite(this.mm.perfTelemetry && this.mm.perfTelemetry.fps) && this.mm.perfTelemetry.fps < 55;
      const dpr = (fpsBoostActive || lowFpsActive) ? 1 : Math.min(1.5, window.devicePixelRatio || 1);
          try {
            canvas.width = Math.round(vw * dpr);
            canvas.height = Math.round(vh * dpr);
          } catch (_) {}
        }
      }
    }

    installPingOptimizerHooks(getCfgFn) {
      this._pingOptimizerCfgGetter = getCfgFn;
      if (this._pingHookInstalled) return;
      this._pingHookInstalled = true;

      const self = this;
      if (typeof window.WebSocket === "function" && window.WebSocket.prototype && typeof window.WebSocket.prototype.send === "function") {
        const origSend = window.WebSocket.prototype.send;
        if (!origSend.__nyxPingWrapped) {
          const wrappedSend = function nyxPingSend(data) {
            const cfg = typeof self._pingOptimizerCfgGetter === "function" ? self._pingOptimizerCfgGetter() : null;
            if (cfg && cfg.enabled && cfg.socketBufferGuard) {
              const maxBuf = clampNumber(cfg.maxBufferedBytes, 16384, 262144, 65536);
              if (typeof this.bufferedAmount === "number" && this.bufferedAmount > maxBuf) {
                const byteLen =
                  data && typeof data.byteLength === "number"
                    ? data.byteLength
                    : data && typeof data.size === "number"
                    ? data.size
                    : 0;
                if (byteLen > 0 && byteLen <= 38) {
                  self._pingDroppedPackets++;
                  return;
                }
              }
            }
            return origSend.apply(this, arguments);
          };
          wrappedSend.__nyxPingWrapped = true;
          wrappedSend.__nyxOrigSend = origSend;
          window.WebSocket.prototype.send = wrappedSend;
          this._origMethods.wsSend = origSend;
        }
      }
    }

    onPingOptimizerPacket(direction, pkt, packetClassName, eventType) {
      const cfg = typeof this._pingOptimizerCfgGetter === "function" ? this._pingOptimizerCfgGetter() : null;
      const now = performance.now();

      if (eventType === "keepalive" || (pkt && this.isKeepAlivePacket(pkt))) {
        const kaId = pkt ? this.num(pkt, ["getKey", "key", "id"], NaN, "kaKey") : NaN;
        if (direction === "out") {
          const mapKey = Number.isFinite(kaId) ? kaId : "last";
          if (this._pingKeepAliveSentMap.size > 32) this._pingKeepAliveSentMap.clear();
          this._pingKeepAliveSentMap.set(mapKey, now);
        } else if (direction === "in") {
          const mapKey = Number.isFinite(kaId) && this._pingKeepAliveSentMap.has(kaId) ? kaId : "last";
          const sentAt = this._pingKeepAliveSentMap.get(mapKey);
          if (typeof sentAt === "number") {
            const rtt = Math.max(1, Math.min(2000, now - sentAt));
            this._pingLastRttMs = this._pingLastRttMs === null ? rtt : this._pingLastRttMs * 0.65 + rtt * 0.35;
            this._pingKeepAliveSentMap.delete(mapKey);
          }
        }
        return false;
      }

      const plCfg = this._particleLimiterCfg;
      const throttlePingPart = Boolean(cfg && cfg.enabled && cfg.packetBurstThrottle);
      const throttleLimiterPart = Boolean(plCfg && plCfg.enabled && plCfg.suppressCombatParticles);
      if ((throttlePingPart || throttleLimiterPart) && direction === "in") {
        if (eventType === "particles" || (packetClassName && packetClassName.indexOf("S2APacketParticles") !== -1)) {
          if (now - this._pingParticleWindowStart >= 1000) {
            this._pingParticleWindowStart = now;
            this._pingParticleCount = 0;
          }
          this._pingParticleCount++;
          let maxPerSec = 500;
          if (throttlePingPart) {
            maxPerSec = Math.min(maxPerSec, clampNumber(cfg.maxParticlesPerSec, 20, 500, 120));
          }
          if (throttleLimiterPart) {
            maxPerSec = Math.min(maxPerSec, clampNumber(plCfg.maxParticlesPerSec, 0, 300, 60));
          }
          if (this._pingParticleCount > maxPerSec) {
            this._pingDroppedPackets++;
            return true;
          }
        }
      }
      return false;
    }

    runPingOptimizerMaintenance(cfg) {
      if (!cfg || !cfg.enabled) return;
      const now = performance.now();
      const intervalMs = clampNumber(cfg.entityGcInterval, 1.5, 15.0, 4.0) * 1000;
      if (now - this._pingLastGcAt < intervalMs) return;
      this._pingLastGcAt = now;

      if (cfg.cacheCleanup) {
        if (this._playerEntityIds.size > 256) this._playerEntityIds.clear();
        if (this._pingKeepAliveSentMap.size > 24) this._pingKeepAliveSentMap.clear();
        this._blockSolidCache.clear();
        this._canSeeCache.clear();
      }
      try {
        // Avoid synchronous window.gc() calls that cause main-thread frame freezes
      } catch (_) {}
    }

    getLivePingMs() {
      try {
        const mc = this.getMinecraft();
        const player = this.getPlayer();
        if (mc && player) {
          const nhRes = this._callMethod(mc, ["getNetHandler"], []);
          const nh = nhRes.ok ? nhRes.value : mc.netHandler || mc.sendQueue;
          const uuidRes = this._callMethod(player, ["getUniqueID"], []);
          if (nh && uuidRes.ok && uuidRes.value) {
            const infoRes = this._callMethod(nh, ["getPlayerInfo"], [uuidRes.value]);
            if (infoRes.ok && infoRes.value) {
              const ping = this.num(infoRes.value, ["getResponseTime", "responseTime"], NaN, "playerPing");
              if (Number.isFinite(ping) && ping >= 0 && ping < 10000) {
                return Math.round(ping);
              }
            }
          }
        }
      } catch (_) {}
      return this._pingLastRttMs !== null ? Math.round(this._pingLastRttMs) : null;
    }

    restoreAllHooks() {
      const api = this.getModAPI();
      if (api && api.hooks && api.hooks.methods) {
        for (const key of Object.keys(this._hooksInstalled)) {
          try {
            if (this._origMethods[key]) {
              api.hooks.methods[key] = this._origMethods[key];
            }
          } catch (_) {}
          delete this._hooksInstalled[key];
          delete this._origMethods[key];
        }
      }
      for (let i = 0; i < this._kdWrappedPrototypes.length; i++) {
        const entry = this._kdWrappedPrototypes[i];
        try {
          if (entry && entry.target && entry.prop && entry.orig) {
            entry.target[entry.prop] = entry.orig;
          }
        } catch (_) {}
      }
      this._kdWrappedPrototypes.length = 0;
      this._sflHookedObjects = null;
      this._sflHookedNet = null;
      this._sflHookedMethodKeys = null;
      this._sflLastPlayerRaw = null;
      this._sflLastSendQueueRaw = null;
      this._sflCamProtoHooked = false;
      this._sflOrientProtoHooked = false;
      this._sflUpdateCamProtoHooked = false;
      this._visHeadDescCache = null;
      this._invGetCurCache = null;
      this._silentVisActive = false;
      this._silentVisPrevYaw = NaN;
      this._silentVisYaw = NaN;
      this._silentVisPrevBodyYaw = NaN;
      this._silentVisBodyYaw = NaN;
      this._silentVisTargetYaw = NaN;
      this._silentVisTargetPitch = NaN;
      this._silentVisPitch = NaN;
      this._silentVisAt = 0;
      this._silentVisAppliedAt = 0;
      this._sflLastHookScanAt = 0;
      this._swapCache = null;
      this._kdHooksInstalled = false;
      this._kdPacketHandler = null;
      this._reachHookActive = false;
      this._lastHookedReach = 3.0;
      this._inCustomAttack = false;
      this.restoreFpsBoostSettings();
      if (this._origMethods.wsSend && window.WebSocket && window.WebSocket.prototype) {
        try {
          window.WebSocket.prototype.send = this._origMethods.wsSend;
        } catch (_) {}
        delete this._origMethods.wsSend;
      }
      this._pingHookInstalled = false;
    }
  }

  // ============================================================================
  // 3. MATH & RAYCAST HELPERS (SHARED ACROSS MODULES)
  // ============================================================================
  function wrapDegrees(deg) {
    let d = deg % 360;
    if (d >= 180) d -= 360;
    if (d < -180) d += 360;
    return d;
  }

  function smoothstep01(t) {
    const c = Math.max(0, Math.min(1, t));
    return c * c * (3 - 2 * c);
  }

  function computeAnglesToPoint(fromPos, toPos) {
    const dx = toPos.x - fromPos.x;
    const dy = toPos.y - (fromPos.y + fromPos.eyeHeight);
    const dz = toPos.z - fromPos.z;
    const horizDist = Math.sqrt(dx * dx + dz * dz);
    const yaw = (Math.atan2(dz, dx) * 180) / Math.PI - 90;
    const pitch = -((Math.atan2(dy, horizDist) * 180) / Math.PI);
    return {
      yaw: wrapDegrees(yaw),
      pitch: Math.max(-90, Math.min(90, pitch)),
      distance3D: Math.sqrt(dx * dx + dy * dy + dz * dz)
    };
  }

  // Exact Minecraft 1.8.8 eye-to-AABB distance for accurate reach evaluation
  function distanceEyeToAABB(pPos, aabb) {
    const eyeX = pPos.x;
    const eyeY = pPos.y + pPos.eyeHeight;
    const eyeZ = pPos.z;
    const cx = Math.max(aabb.minX, Math.min(aabb.maxX, eyeX));
    const cy = Math.max(aabb.minY, Math.min(aabb.maxY, eyeY));
    const cz = Math.max(aabb.minZ, Math.min(aabb.maxZ, eyeZ));
    const dx = eyeX - cx;
    const dy = eyeY - cy;
    const dz = eyeZ - cz;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  function raycastAABB(originX, originY, originZ, dirX, dirY, dirZ, aabb, maxDist) {
    if (!aabb) return null;
    let tmin = 0;
    let tmax = maxDist;

    // X slab
    if (Math.abs(dirX) < 1e-8) {
      if (originX < aabb.minX || originX > aabb.maxX) return null;
    } else {
      const invX = 1 / dirX;
      let t1 = (aabb.minX - originX) * invX;
      let t2 = (aabb.maxX - originX) * invX;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return null;
    }

    // Y slab
    if (Math.abs(dirY) < 1e-8) {
      if (originY < aabb.minY || originY > aabb.maxY) return null;
    } else {
      const invY = 1 / dirY;
      let t1 = (aabb.minY - originY) * invY;
      let t2 = (aabb.maxY - originY) * invY;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return null;
    }

    // Z slab
    if (Math.abs(dirZ) < 1e-8) {
      if (originZ < aabb.minZ || originZ > aabb.maxZ) return null;
    } else {
      const invZ = 1 / dirZ;
      let t1 = (aabb.minZ - originZ) * invZ;
      let t2 = (aabb.maxZ - originZ) * invZ;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return null;
    }

    return tmin >= 0 && tmin <= maxDist ? tmin : null;
  }

  // Ray-AABB intersection test for accurate crosshair target detection up to custom reach
  function raycastEntityHit(bridge, player, entities, maxRange, requireVisibility, filterFn) {
    const pPos = bridge.getPlayerPos(player, true);
    if (!pPos) return null;

    const rot =
      typeof bridge.getEffectiveAimRotation === "function"
        ? bridge.getEffectiveAimRotation(player)
        : bridge.getRotation(player);
    const yawRad = (rot.yaw * Math.PI) / 180;
    const pitchRad = (rot.pitch * Math.PI) / 180;

    const dirX = -Math.sin(yawRad) * Math.cos(pitchRad);
    const dirY = -Math.sin(pitchRad);
    const dirZ = Math.cos(yawRad) * Math.cos(pitchRad);

    const originX = pPos.x;
    const originY = pPos.y + pPos.eyeHeight;
    const originZ = pPos.z;

    let closestEnt = null;
    let closestDist = maxRange;

    for (let i = 0; i < entities.length; i++) {
      const ent = entities[i];
      if (!ent || !bridge.isEntityAlive(ent) || bridge.isSelfEntity(ent)) continue;
      if (filterFn && !filterFn(ent)) continue;

      const aabb = bridge.getEntityAABB(ent);
      if (!aabb) continue;

      const tmin = raycastAABB(originX, originY, originZ, dirX, dirY, dirZ, aabb, closestDist);
      if (tmin !== null) {
        if (requireVisibility) {
          if (!bridge.canSeeEntity(player, ent)) continue;
        }
        closestDist = tmin;
        closestEnt = ent;
      }
    }

    return closestEnt ? { entity: closestEnt, distance: closestDist } : null;
  }

  // ============================================================================
  // 4. MODULE IMPLEMENTATIONS (100% FUNCTIONAL, ISOLATED STATE)
  // ============================================================================
  class ModuleManager {
    constructor(bridge, config, onHitCallback) {
      this.bridge = bridge;
      this.config = config;
      this.onHitCallback = onHitCallback;
      try { bridge.__mmCfg = () => this.config.modules; } catch (_) {}

      // Per-tick shared entity cache to avoid expensive scans every frame
      this._cachedEntities = [];
      this._lastScanTick = -1;
      this._tickCounter = 0;

      // Backtrack state (Inbound entity packet buffering + historical hitbox rewind & C0F sync)
      this._btTarget = null;
      this._btTargetId = NaN;
      this._btTargetName = "";
      this._btHistory = [];
      this._btPacketQueue = [];
      this._btTxQueue = [];
      this._btHoldStartAt = 0;
      this._btHoldUntil = 0;
      this._btCooldownUntil = 0;
      this._btLastSampleAt = 0;
      this._btSmoothPos = null;
      this._btActiveSample = null;
      this._btLastHitAt = 0;
      this._btLastHitAgeMs = 0;
      this._btLastManualAttackAt = 0;
      this.backtrackTelemetry = {
        active: false,
        targetName: "",
        sampleCount: 0,
        queuedPackets: 0,
        holdMs: 0,
        spanMs: 0,
        distance: 0,
        latestPos: null,
        oldestPos: null,
        activeSample: null,
        deltaDist: 0,
        lastHitAgeMs: 0,
        lastHitAt: 0
      };

      // Triggerbot state
      this._tbNextAttackAt = 0;
      this._tbTargetAcquireAt = 0;
      this._tbLastTarget = null;
      this._tbHasActiveTarget = false;

      // Autoclicker state
      this._acLmbHeld = false;
      this._acNextClickAt = 0;

      // Blockhit (Vape V4 AutoBlock) & Jumpreset (Vape V4 JumpReset) state
      this._bhKeyHeld = false;
      this._bhPendingAt = 0;
      this._bhStartedAt = 0;
      this._bhReleaseAt = 0;
      this._bhCooldownUntil = 0;
      this._bhLastAttackAt = 0;
      this._bhLastTarget = null;
      this._bhLastTargetAt = 0;
      this._bhPrevSelfHurt = 0;
      this._bhLastSelfHurtAt = 0;
      this._bhDirectTried = false;
      this._bhUsedDirect = false;
      this._bhLastUnblockAt = 0;

      this._jrPrevHurt = 0;
      this._jrPendingAt = 0;
      this._jrPendingTicks = -1;
      this._jrReleaseJumpNextTick = false;
      this._jrLastHitAt = 0;
      this._jrLastJumpTick = -100;
      this._jrLastCombatAt = 0;

      // SilentAura state (360° server-side silent rotation + anticheat-safe Auto-Block)
      this._saTarget = null;
      this._saSilentYaw = null;
      this._saSilentPitch = null;
      this._saNextAttackAt = 0;
      this._saBlocking = false;
      this._saReblockAt = 0;
      this._saHasActiveTarget = false;

      // AimAssist state (critically damped, frame-rate independent + Silent Aim)
      this._aaTarget = null;
      this._aaEngageBlend = 0;
      this._aaLastSetYaw = null;
      this._aaLastSetPitch = null;
      this._aaSilentYaw = null;
      this._aaSilentPitch = null;
      this._aaLastSelectTick = -1;

      // Auto-Soup state machine: IDLE | SWITCH_DELAY | CONSUME_DELAY | CONSUMING | RETURN_DELAY
      this._soupPhase = "IDLE";
      this._soupPhaseUntil = 0;
      this._soupConsumeStartedAt = 0;
      this._soupConsumeRetried = false;
      this._soupTargetSlot = -1;
      this._soupPrevSlot = -1;
      this._soupDidSwitch = false;
      this._soupNextCycleAt = 0;

      // Hover-Soup state (NCP-safe inventory hover shift-click)
      this._hsHoveredSlotNum = -1;
      this._hsHoverStartedAt = 0;
      this._hsNextClickAt = 0;
      this._hsLastClickedSlotNum = -1;
      this._hsLastClickedAt = 0;

      // AutoSprint state
      this._asWasSprinting = false;

      // Safewalk state (automatically crouches at block edges and corners)
      this._swSneaking = false;
      this._swSneakHoldUntil = 0;
      this.safewalkTelemetry = {
        active: false,
        status: "Ready",
        edgeDist: null,
        sneaking: false
      };

      // Scaffold state (Normal Godbridge & Legit Speed Bridge)
      this._scSneaking = false;
      this._scSneakHoldUntil = 0;
      this._scSilentYaw = null;
      this._scSilentPitch = null;
      this._scNextPlaceAt = 0;
      this._scOriginalSlot = null;
      this._scLockedY = null;
      this._scLastTowerAt = 0;
      this._scHasActivePlacement = false;
      this._scAlignTicks = 0;
      this._scAlignTicks = 0;
      this.scaffoldTelemetry = {
        active: false,
        status: "Ready",
        blocks: 0,
        mode: "Legit",
        placing: false
      };

      // FakeLag state (FIFO movement packet delay buffer for GrimAC & NoCheatPlus)
      this._flPacketQueue = [];
      this._flWindowStartAt = 0;
      this._flPrevHurtTime = 0;
      this._flInFlush = false;
      this._jrReleaseHoldTicks = 0;
      this.fakeLagTelemetry = {
        active: false,
        queuedPackets: 0,
        holdMs: 0
      };

      // W-Tap state machine (strictly tick-aligned: IDLE | DELAY | RELEASE | REACTIVATE)
      this._wtPhase = "IDLE";
      this._wtPhaseUntil = 0;
      this._wtLastTarget = null;
      this._wtComboCount = 0;
      this._wtLastAttackTick = -100;
      this._wtWasSprinting = false;
      this._wtForcedForwardRelease = false;
      this._wtPrevSwingInProgress = false;

      // Reach live telemetry & Vape V4 Reach state (Min/Max range, Chance, Conditions, Misplace)
      this._reachCurrentMin = 3.0;
      this._reachCurrentMax = 3.0;
      this._reachRolledDistance = 3.0;
      this._reachConditionBlocked = false;
      this._reachPauseReason = "";
      this._reachAdvancedStreak = 0;
      this._reachChanceAccumulator = 0;
      this._reachLastExtendedHitAt = 0;
      this._reachLastClickProcessedAt = 0;
      this._misplacedEntities = new Map();
      this.reachTelemetry = {
        hoverDistance: null,
        lastHitDistance: null,
        effectiveReach: 3.0,
        minReach: 3.0,
        maxReach: 3.0,
        exceedsLimit: false,
        paused: false,
        pauseReason: ""
      };

      // Knockback-Delay state (velocity-triggered transaction & velocity packet delay queue)
      this._kdWindowStartAt = 0;
      this._kdWindowUntil = 0;
      this._kdLastVelocityAt = 0;
      this._kdLastPacketVelAt = 0;
      this._kdLastCombatAt = 0;
      this._kdPrevHurtTime = 0;
      this._kdTxQueue = [];
      this._kdVelQueue = [];
      this._kdHooksReady = false;
      this._btPacketPulseEntityId = NaN;
      this._btPacketPulseAt = 0;
      this.knockbackDelayTelemetry = {
        active: false,
        queuedTransactions: 0,
        queuedVelocityPackets: 0,
        remainingMs: 0
      };

      // High-FPS render throttling & live performance telemetry
      this._swLastEvalAt = 0;
      this._hsLastEvalAt = 0;
      this.perfTelemetry = {
        fps: 60,
        frameTimeMs: 16.7,
        pingMs: null,
        droppedPackets: 0,
        culledEntities: 0
      };

      try { this._ensureBacktrackHooks(); } catch (_) {}
      if (this.config.modules.KnockbackDelay && this.config.modules.KnockbackDelay.enabled) {
        try { this._ensureKnockbackDelayHooks(); } catch (_) {}
      }
      if (this.config.modules.FakeLag && this.config.modules.FakeLag.enabled) {
        try { this._ensureFakeLagHooks(); } catch (_) {}
      }
      try {
        this.bridge.applyFpsBoostSettings(this.config.modules, false, this.perfTelemetry.fps);
      } catch (_) {}
      if (
        (this.config.modules.PingOptimizer && this.config.modules.PingOptimizer.enabled) ||
        (this.config.modules.ParticleLimiter && this.config.modules.ParticleLimiter.enabled)
      ) {
        try {
          this.bridge.installPingOptimizerHooks(() => this.config.modules.PingOptimizer);
          this._ensureKnockbackDelayHooks();
        } catch (_) {}
      }
    }

    updatePerfMetrics(fps, frameTimeMs) {
      if (Number.isFinite(fps) && fps > 0) {
        this.perfTelemetry.fps = this.perfTelemetry.fps * 0.85 + fps * 0.15;
        if (this.bridge) this.bridge._lastMeasuredFps = this.perfTelemetry.fps;
      }
      if (Number.isFinite(frameTimeMs) && frameTimeMs > 0) {
        this.perfTelemetry.frameTimeMs = this.perfTelemetry.frameTimeMs * 0.85 + frameTimeMs * 0.15;
      }
    }

    isAutoSoupBusy() {
      return this._soupPhase !== "IDLE";
    }

    isWTapControllingSprint() {
      return this._wtPhase === "DELAY" || this._wtPhase === "RELEASE" || this._wtPhase === "REACTIVATE";
    }

    isScaffoldControllingSneak() {
      const cfg = this.config.modules.Scaffold;
      return Boolean(cfg && cfg.enabled && (this._scSneaking || this._scHasActivePlacement));
    }

    isScaffoldBlockingSprint() {
      const cfg = this.config.modules.Scaffold;
      if (!cfg || !cfg.enabled) return false;
      if (cfg.sprintMode === "Off") return true;
      if (cfg.sprintMode === "Legit" && (this._scSneaking || (cfg.mode === "Legit" && this._scHasActivePlacement))) {
        return true;
      }
      if (cfg.sprintMode !== "Allowed" && this.bridge && this.bridge.isSilentRotationBlockingSprint(this.bridge.getPlayer())) {
        return true;
      }
      return false;
    }

    getEntitiesForTick() {
      if (this._lastScanTick !== this._tickCounter) {
        const scanRadius = Math.max(
          6.5,
          (Number(this.config.modules.SilentAura && this.config.modules.SilentAura.range) || 3.15) + 1.5,
          (Number(this.config.modules.Triggerbot.range) || 3.0) + 1.5,
          (Number(this.config.modules.Backtrack.trackingRange) || 4.5) + 1.5,
          (Number(this.config.modules.AimAssist.range) || 4.2) + 1.5,
          (Number(this.config.modules.Reach.distance) || 3.25) + 1.5
        );
        this._cachedEntities = this.bridge.getLoadedEntities(scanRadius);
        this._lastScanTick = this._tickCounter;
      }
      return this._cachedEntities;
    }

    onModuleToggle(modId, enabled) {
      if (modId === "Backtrack") {
        if (enabled) {
          this._ensureBacktrackHooks();
        } else {
          this._resetBacktrackState();
        }
      } else if (modId === "Safewalk") {
        if (enabled) {
          this.bridge._ensureSafewalkInputHook(this.bridge.getPlayer());
        } else {
          this._resetSafewalkState();
        }
      } else if (modId === "Scaffold") {
        if (enabled) {
          const p = this.bridge.getPlayer();
          this.bridge._ensureSafewalkInputHook(p);
          this._govBackoffUntil = {};
          if (p) {
            this._scOriginalSlot = this.bridge.getCurrentHotbarSlot(p);
            const pPos = this.bridge.getPlayerPos(p, true);
            if (pPos) this._scLockedY = Math.floor(pPos.y - 0.01);
          }
        } else {
          this._resetScaffoldState(true);
        }
      } else if (modId === "SilentAura") {
        if (enabled) {
          this.bridge._ensureSilentAndFakeLagHooks();
        } else {
          this._resetSilentAuraState(true);
        }
      } else if (modId === "Triggerbot" && !enabled) {
        this._tbLastTarget = null;
        this._tbTargetAcquireAt = 0;
        this._tbNextAttackAt = 0;
        this._tbHasActiveTarget = false;
      } else if (modId === "Autoclicker" && !enabled) {
        this._acNextClickAt = 0;
      } else if (modId === "AimAssist" && !enabled) {
        this._aaTarget = null;
        this._aaEngageBlend = 0;
        this._aaLastSetYaw = null;
        this._aaLastSetPitch = null;
        this._aaRemYaw = 0;
        this._aaRemPitch = 0;
        this._aaSilentYaw = null;
        this._aaSilentPitch = null;
        this.bridge.clearSilentRotation();
      } else if (modId === "FakeLag") {
        if (enabled) {
          this._ensureFakeLagHooks();
        } else {
          this._flushAndResetFakeLag(true);
        }
      } else if (modId === "AutoSoup" && !enabled) {
        this._resetAutoSoupState(true);
      } else if (modId === "HoverSoup" && !enabled) {
        this._resetHoverSoupState();
      } else if (modId === "AutoSprint" && !enabled) {
        const player = this.bridge.getPlayer();
        if (player && this._asWasSprinting && !this.bridge.isManualSprintHeld()) {
          this.bridge.setSprinting(player, false);
        }
        this._asWasSprinting = false;
      } else if (modId === "WTap" && !enabled) {
        this._resetWTapState(true);
      } else if (modId === "Jumpreset") {
        this._resetJumpresetState();
      } else if (modId === "Blockhit") {
        this._releaseBlockhit();
        this._bhCooldownUntil = 0;
        this._bhLastTarget = null;
        this._bhLastTargetAt = 0;
        this._bhPrevSelfHurt = 0;
        this._bhLastSelfHurtAt = 0;
        this._bhDirectTried = false;
      } else if (modId === "Reach" && !enabled) {
        this._restoreAllMisplacedEntities();
        this.bridge.applyReachHook(false, 3.0);
        this.reachTelemetry.effectiveReach = 3.0;
        this.reachTelemetry.minReach = 3.0;
        this.reachTelemetry.maxReach = 3.0;
        this.reachTelemetry.exceedsLimit = false;
        this.reachTelemetry.hoverDistance = null;
        this.reachTelemetry.paused = false;
        this.reachTelemetry.pauseReason = "";
        this._reachAdvancedStreak = 0;
        this._reachChanceAccumulator = 0;
      } else if (modId === "ESP") {
        // ESP canvas automatically clears when disabled
      } else if (modId === "KnockbackDelay") {
        if (enabled) {
          this._ensureKnockbackDelayHooks();
        } else {
          this._flushAndResetKnockbackDelay(true);
        }
      } else if (modId === "HUD") {
        this.config.hud.arrayList = Boolean(enabled);
      } else if (
        modId === "FPSBoost" ||
        modId === "ChunkOptimizer" ||
        modId === "EntityCuller" ||
        modId === "ParticleLimiter" ||
        modId === "AdaptiveFPS"
      ) {
        this.bridge.applyFpsBoostSettings(this.config.modules, this._isInCombatState(), this.perfTelemetry.fps);
        if (modId === "ParticleLimiter" && enabled) {
          this._ensureKnockbackDelayHooks();
        }
      } else if (modId === "PingOptimizer") {
        if (enabled) {
          this.bridge.installPingOptimizerHooks(() => this.config.modules.PingOptimizer);
          this._ensureKnockbackDelayHooks();
        }
      } else if (modId === "PerfHUD") {
        this.config.hud.perfIndicator = Boolean(enabled);
      }
    }

    _resetAutoSoupState(restoreSlotIfNeeded = true) {
      const shouldRestore =
        restoreSlotIfNeeded &&
        this._soupDidSwitch &&
        this.config.modules.AutoSoup.autoReturn &&
        this._soupPrevSlot >= 0 &&
        this._soupPrevSlot <= 8;

      const prevSlot = this._soupPrevSlot;

      this._soupPhase = "IDLE";
      this._soupPhaseUntil = 0;
      this._soupConsumeStartedAt = 0;
      this._soupConsumeRetried = false;
      this._soupTargetSlot = -1;
      this._soupPrevSlot = -1;
      this._soupDidSwitch = false;
      this._soupNextCycleAt = 0;

      this.bridge.setUseItemKeyPressed(false);

      if (shouldRestore && this.bridge.isInWorld()) {
        const player = this.bridge.getPlayer();
        if (player) {
          this.bridge.setHotbarSlot(prevSlot, player);
        }
      }
    }

    _resetWTapState(restoreSprintIfNeeded = false) {
      const hadForcedRelease = this._wtForcedForwardRelease;
      const wasSprinting = this._wtWasSprinting;
      this._wtPhase = "IDLE";
      this._wtPhaseUntil = 0;
      this._wtLastTarget = null;
      this._wtComboCount = 0;
      this._wtLastAttackTick = -100;
      this._wtWasSprinting = false;
      this._wtForcedForwardRelease = false;

      if (hadForcedRelease) {
        const holdingForward = this.bridge.isForwardPhysicallyHeld();
        this.bridge.setForwardKeyPressed(holdingForward);
        if (restoreSprintIfNeeded && holdingForward) {
          const player = this.bridge.getPlayer();
          if (player && !this.bridge.isSneaking(player) && !this.bridge.isUsingItem(player)) {
            if (wasSprinting || this.config.modules.AutoSprint.enabled || this.bridge.isManualSprintHeld()) {
              this.bridge.setSprinting(player, true);
            }
          }
        }
      }
    }

    _flushBacktrackPackets(now, forceAll = false) {
      while (this._btPacketQueue.length > 0) {
        const head = this._btPacketQueue[0];
        if (!forceAll && now < head.releaseAt) break;
        this._btPacketQueue.shift();
        try {
          head.replay();
        } catch (_) {}
      }
      while (this._btTxQueue.length > 0) {
        const head = this._btTxQueue[0];
        if (!forceAll && this._btPacketQueue.length > 0 && now < head.releaseAt) break;
        if (!forceAll && now < head.releaseAt) break;
        this._btTxQueue.shift();
        try {
          head.send();
        } catch (_) {}
      }
      if (this._btPacketQueue.length === 0 && this._btTxQueue.length === 0) {
        this._btHoldStartAt = 0;
        this._btHoldUntil = 0;
      }
    }

    _resetBacktrackState(flushPackets = true) {
      if (flushPackets && (this._btPacketQueue.length > 0 || this._btTxQueue.length > 0)) {
        this._flushBacktrackPackets(performance.now(), true);
      } else {
        this._btPacketQueue.length = 0;
        this._btTxQueue.length = 0;
      }
      this._btHoldStartAt = 0;
      this._btHoldUntil = 0;
      this._btTarget = null;
      this._btTargetId = NaN;
      this._btTargetName = "";
      this._btHistory.length = 0;
      this._btLastSampleAt = 0;
      this._btSmoothPos = null;
      this._btActiveSample = null;
      this.backtrackTelemetry.active = false;
      this.backtrackTelemetry.targetName = "";
      this.backtrackTelemetry.sampleCount = 0;
      this.backtrackTelemetry.queuedPackets = 0;
      this.backtrackTelemetry.holdMs = 0;
      this.backtrackTelemetry.spanMs = 0;
      this.backtrackTelemetry.distance = 0;
      this.backtrackTelemetry.latestPos = null;
      this.backtrackTelemetry.oldestPos = null;
      this.backtrackTelemetry.activeSample = null;
      this.backtrackTelemetry.deltaDist = 0;
    }

    _resetJumpresetState() {
      this._jrPrevHurt = 0;
      this._jrPendingAt = 0;
      this._jrPendingTicks = -1;
      this._jrReleaseHoldTicks = 0;
      if (this._jrReleaseJumpNextTick) {
        this._jrReleaseJumpNextTick = false;
        this.bridge.releaseJumpInput();
      }
    }

    _isFacingTargetWithinAngle(player, target, maxAngleDeg) {
      if (!player || !target) return true;
      const pPos = this.bridge.getPlayerPos(player, false);
      const tCoords = this.bridge.getEntityRawCoords(target);
      if (!pPos || !tCoords) return true;
      const dx = tCoords.posX - pPos.x;
      const dz = tCoords.posZ - pPos.z;
      if (dx === 0 && dz === 0) return true;
      const rot = this.bridge.getRotation(player);
      const yawToTarget = (Math.atan2(dz, dx) * 180) / Math.PI - 90;
      const diff = wrapDegrees(yawToTarget - rot.yaw);
      return Math.abs(diff) <= (maxAngleDeg || 95);
    }

    _getDistanceToTarget3D(player, target) {
      if (!player || !target) return Infinity;
      const pPos = this.bridge.getPlayerPos(player, true);
      const aabb = this.bridge.getEntityAABB(target);
      if (pPos && aabb) {
        return distanceEyeToAABB(pPos, aabb);
      }
      const tCoords = this.bridge.getEntityRawCoords(target);
      if (pPos && tCoords) {
        const dx = pPos.x - tCoords.posX;
        const dy = pPos.y - tCoords.posY;
        const dz = pPos.z - tCoords.posZ;
        return Math.sqrt(dx * dx + dy * dy + dz * dz);
      }
      return Infinity;
    }

    _findNearbyBlockhitThreat(player, bh, allowWideAngle = false) {
      if (!player || !bh) return null;
      const baseRange = clampNumber(bh.range, 1.0, 6.0, 3.5);
      const searchRange = allowWideAngle ? Math.max(baseRange, 4.5) : baseRange;
      const maxAngle = allowWideAngle ? 135 : 95;
      const ents = this.getEntitiesForTick();
      if (!Array.isArray(ents) || ents.length === 0) return null;
      let best = null;
      let bestDist = Infinity;
      for (let i = 0; i < ents.length; i++) {
        const ent = ents[i];
        if (!ent || this.bridge.isSelfEntity(ent)) continue;
        if (!this.bridge.isLivingEntity(ent) || !this.bridge.isEntityAlive(ent)) continue;
        const dist = this._getDistanceToTarget3D(player, ent);
        if (!Number.isFinite(dist) || dist > searchRange) continue;
        if (bh.directionCheck && !this._isFacingTargetWithinAngle(player, ent, maxAngle)) continue;
        if (dist < bestDist) {
          bestDist = dist;
          best = ent;
        }
      }
      return best;
    }

    _canEngageBlockhitForTarget(player, bh, target, now, allowWideReactive = false) {
      if (!player || !bh) return false;
      if (now < (this._bhCooldownUntil || 0)) return false;

      if (bh.swordOnly) {
        const info = this._bhHeldCacheInfo || this.bridge.getHeldItemInfo(player);
        if (!info || !info.isSword) return false;
      }

      if (bh.requireAttackDown && !this._acLmbHeld && !(this.bridge._keyState && this.bridge._keyState.lmb)) {
        return false;
      }

      if (bh.recentlyDamaged) {
        const selfHurt = this.bridge.num(player, ["hurtTime"], 0, "playerHurtTime");
        if (selfHurt <= 0) return false;
      }

      if (target && !this.bridge.isSelfEntity(target)) {
        if (!this.bridge.isLivingEntity(target) || !this.bridge.isEntityAlive(target)) return false;
        const baseRange = clampNumber(bh.range, 1.0, 6.0, 3.5);
        const maxRange = allowWideReactive ? Math.max(baseRange, 4.5) : baseRange;
        const dist = this._getDistanceToTarget3D(player, target);
        if (dist > maxRange) return false;
        if (bh.directionCheck && !this._isFacingTargetWithinAngle(player, target, allowWideReactive ? 135 : 95)) {
          return false;
        }
      }

      return true;
    }

    _activateBlockhitHold(player, bh, now) {
      if (!player || !bh || this._bhKeyHeld || this.isAutoSoupBusy() || this._saBlocking) return false;
      const ac = bh.anticheatMode || "GrimAC";
      const minAcGapMs = this.bridge.getAdaptiveMinGapMs(
        ac === "NCP" ? 45 : (ac === "Vulcan" ? 42 : 35),
        ac === "Vulcan" ? 36 : (ac === "NCP" ? 34 : 30)
      );
      if (this._bhLastUnblockAt && now - this._bhLastUnblockAt < minAcGapMs) return false;
      if (!this.bridge.canStartSwordBlockSafely(minAcGapMs)) return false;
      if (bh.swordOnly) {
        const info = this._bhHeldCacheInfo || this.bridge.getHeldItemInfo(player);
        if (!info || !info.isSword) return false;
      }
      // Single-path activation per tick: try direct sendUseItem first for immediate 0-tick block response,
      // falling back to a single keybind pulse only when not aiming at an entity (avoids stray C02 INTERACT packets).
      const directOk = this.bridge.useCurrentHeldItem(player);
      if (directOk || this.bridge.isUsingItem(player)) {
        this._bhDirectTried = true;
        this._bhUsedDirect = true;
        this.bridge.setUseItemKeyPressed(true, false);
      } else {
        this._bhDirectTried = false;
        this._bhUsedDirect = false;
        this.bridge.setUseItemKeyPressed(true, !this.bridge.getObjectMouseOverEntity());
      }
      const mode = bh.mode || "Active";
      const minHoldFloor = ac === "Vulcan" ? 40 : (ac === "NCP" ? 35 : 25);
      const baseHold = Math.max(minHoldFloor, Number(bh.blockMs) || 75);
      const effectiveHold = mode === "Lag"
        ? Math.min(baseHold + 20, 220)
        : Math.min(baseHold, 200);

      this._bhKeyHeld = true;
      this._bhStartedAt = now;
      this._bhReleaseAt = now + effectiveHold;
      return true;
    }

    // FPS governor: if a module step overruns, run that module less often for a moment (never switches it off)
    _govSkip(modId) {
      const u = this._govBackoffUntil && this._govBackoffUntil[modId];
      return Boolean(u) && performance.now() < u;
    }

    _perfGovern(modId, t0, limitMs) {
      const now = performance.now();
      const dt = now - t0;
      const mx = this._govMax || (this._govMax = {});
      if (dt > (mx[modId] || 0)) mx[modId] = dt;
      if (dt <= limitMs) return;
      const bo = this._govBackoffUntil || (this._govBackoffUntil = {});
      // skip briefly after an overrun; keep Scaffold backoff under the single-block edge window so bridging stays alive
      bo[modId] = modId === "Scaffold"
        ? now + Math.min(40, Math.max(18, dt * 0.75))
        : now + Math.min(1000, Math.max(150, dt * 6));
      if (!this._govLogAt || now - this._govLogAt > 5000) {
        this._govLogAt = now;
        try { console.warn("[Nyx] " + modId + " step took " + Math.round(dt) + "ms; throttling it briefly"); } catch (_) {}
      }
    }

    _releaseBlockhit(suppressForAttack = true) {
      const now = performance.now();
      const bh = this.config.modules.Blockhit;
      const ac = (bh && bh.anticheatMode) || "GrimAC";
      const minAcGapMs = this.bridge.getAdaptiveMinGapMs(
        ac === "NCP" ? 50 : (ac === "Vulcan" ? 45 : 35),
        ac === "Vulcan" ? 36 : (ac === "NCP" ? 34 : 30)
      );
      const attackSupGap = this.bridge.getAdaptiveMinGapMs(Math.max(45, minAcGapMs), Math.max(38, minAcGapMs));
      const wasHeld = this._bhKeyHeld;
      if (wasHeld) {
        this._bhLastUnblockAt = now;
        this._bhKeyHeld = false;
        this._bhDirectTried = false;
        this._bhUsedDirect = false;
        try {
          this.bridge.setUseItemKeyPressed(false, false);
          if (!this._saBlocking && !this.isAutoSoupBusy()) {
            const bp = this.bridge.getPlayer();
            const held = bp ? this.bridge.getHeldItemInfo(bp) : null;
            if (bp && held && held.isSword && this.bridge.isUsingItem(bp)) {
              this.bridge.stopUsingCurrentItem(bp, suppressForAttack ? attackSupGap : 0);
            }
          }
        } catch (_) {
          try { this.bridge.setUseItemKeyPressed(false, false); } catch (__) {}
        }
      }
      this._bhPendingAt = 0;
      this._bhStartedAt = 0;
      this._bhReleaseAt = 0;
      if (wasHeld) {
        const cfgCooldown = bh ? Math.max(0, Number(bh.cooldownMs) || 0) : 40;
        this._bhCooldownUntil = now + Math.max(minAcGapMs, cfgCooldown);
      }
    }

    _updateBlockhit(player, guiOpen) {
      const now = performance.now();
      const bh = this.config.modules.Blockhit;
      if (!bh || !bh.enabled || guiOpen || this.bridge.isScreenOpen() || this.isAutoSoupBusy() || this._saBlocking) {
        if (this._bhKeyHeld || this._bhPendingAt) this._releaseBlockhit();
        return;
      }

      if (!this.bridge._btAttackHookInstalled && !(this._bhHookTriedAt && now - this._bhHookTriedAt < 3000)) {
        this._bhHookTriedAt = now;
        try { this._ensureBacktrackHooks(); } catch (_) {}
      }

      const syncCycle = this.bridge._syncCycle || 0;
      const curSlot = bh.swordOnly ? this.bridge.getCurrentHotbarSlot(player) : 0;
      if (bh.swordOnly) {
        if (!this._bhHeldCacheInfo || this._bhHeldCacheSlot !== curSlot || syncCycle - (this._bhHeldCacheCycle || 0) >= 2) {
          this._bhHeldCacheCycle = syncCycle;
          this._bhHeldCacheSlot = curSlot;
          this._bhHeldCacheInfo = this.bridge.getHeldItemInfo(player);
        }
        const info = this._bhHeldCacheInfo;
        if (!info || !info.isSword) {
          if (this._bhKeyHeld || this._bhPendingAt) this._releaseBlockhit();
          return;
        }
      }

      // Coordinate with SilentAura: yield when SilentAura Auto-Block owns blocking or when SilentAura is swinging
      const saCfg = this.config.modules.SilentAura;
      const saEngaged = Boolean(saCfg && saCfg.enabled && this._saHasActiveTarget);
      const saOwnsBlock = Boolean(saEngaged && saCfg.autoBlock);
      const saAboutToAttack = Boolean(
        saEngaged && (
          this._saAttackingNow ||
          this._saLastAttackSyncCycle === syncCycle ||
          (this._saNextAttackAt && now >= this._saNextAttackAt - 20) ||
          (this._saReblockAt && now < this._saReblockAt)
        )
      );
      if (saOwnsBlock) {
        if (this._bhKeyHeld || this._bhPendingAt) this._releaseBlockhit(false);
        return;
      }

      const mode = bh.mode || "Active";
      const ac = bh.anticheatMode || "GrimAC";
      const minSpacingMs = this.bridge.getAdaptiveMinGapMs(
        ac === "Vulcan" ? 45 : (ac === "NCP" ? 40 : 35),
        ac === "Vulcan" ? 36 : (ac === "NCP" ? 34 : 30)
      );
      const watchdogCapMs = mode === "Lag" ? 220 : 200;

      // Track fresh incoming damage transitions on the player directly (works even with no prior outgoing hit)
      const selfHurt = this.bridge.num(player, ["hurtTime"], 0, "playerHurtTime");
      const freshSelfHurt = (selfHurt >= 8 && !(this._bhPrevSelfHurt >= 8)) || (selfHurt > 0 && !(this._bhPrevSelfHurt > 0));
      this._bhPrevSelfHurt = selfHurt;
      if (freshSelfHurt) {
        this._bhLastSelfHurtAt = now;
      }

      if (this._bhKeyHeld) {
        if (now >= this._bhReleaseAt || (this._bhStartedAt > 0 && now - this._bhStartedAt >= watchdogCapMs)) {
          this._releaseBlockhit();
          return;
        }
        // Fallback: if initial keybind pulse failed to enter usingItem state, try direct sendUseItem once on next tick
        if (!this.bridge.isUsingItem(player) && !this._bhDirectTried && now - this._bhStartedAt >= 35) {
          if (this.bridge.canStartSwordBlockSafely(minSpacingMs)) {
            this._bhDirectTried = true;
            if (this.bridge.useCurrentHeldItem(player)) {
              this._bhUsedDirect = true;
            }
          }
        } else if (!this.bridge._isUseItemKeySuppressed()) {
          this.bridge.setUseItemKeyPressed(true, false);
        }
        return;
      }

      if (saAboutToAttack) {
        return;
      }

      // Scheduled post-attack block (Legit / Lag / Manual / Active / Partial)
      if (this._bhPendingAt && now >= this._bhPendingAt) {
        // Preserve _bhPendingAt until anti-cheat post-attack spacing & shared tick gate are clear
        if (now - this._bhLastAttackAt < minSpacingMs || !this.bridge.canStartSwordBlockSafely(minSpacingMs)) {
          return;
        }
        this._bhPendingAt = 0;
        if (mode === "Manual" && !this.bridge.isRightMousePhysicallyDown()) return;
        if (this._canEngageBlockhitForTarget(player, bh, this._bhLastTarget, now)) {
          this._activateBlockhitHold(player, bh, now);
        }
        return;
      }

      if (now < (this._bhCooldownUntil || 0)) return;
      if (!this.bridge.canStartSwordBlockSafely(minSpacingMs)) return;

      // Gate new target engagement scans to game-tick cadence so high-FPS render frames stay completely lag-free
      if (this._bhLastEvalCycle === syncCycle) return;
      this._bhLastEvalCycle = syncCycle;

      const tryRollActivate = () => {
        const chance = clampNumber(bh.chance, 0, 100, 95);
        if (chance > 0 && (chance >= 100 || Math.random() * 100 <= chance)) {
          return this._activateBlockhitHold(player, bh, now);
        }
        this._bhCooldownUntil = now + (ac === "NCP" ? 50 : 35);
        return false;
      };

      // Predict & Active incoming-hit prediction + reactive damage blocking
      if (mode === "Predict" || mode === "Active") {
        if (now - this._bhLastAttackAt < minSpacingMs) return;

        let target = this._bhLastTarget;
        if (!target || (now - this._bhLastTargetAt > 650) || !this.bridge.isEntityAlive(target)) {
          target = this.bridge.getObjectMouseOverEntity();
        }
        if (!target || this.bridge.isSelfEntity(target)) {
          target = this._findNearbyBlockhitThreat(player, bh, freshSelfHurt || selfHurt >= 5);
        }
        if (!target || this.bridge.isSelfEntity(target)) return;

        const reactiveHurt = freshSelfHurt || selfHurt >= 5;
        if (!this._canEngageBlockhitForTarget(player, bh, target, now, reactiveHurt)) return;

        const targetHurt = this.bridge.num(target, ["hurtTime"], 0, "entHurtTime");
        const maxHurt = Math.round(clampNumber(bh.maxHurtTime, 0, 10, 6));
        const incomingHitWindow = reactiveHurt || (targetHurt > 0 && targetHurt <= maxHurt);

        if (incomingHitWindow) {
          tryRollActivate();
        }
        return;
      }

      // Reactive incoming-hit block for Legit & Lag so trades/openers still block when hit first
      if ((mode === "Legit" || mode === "Lag") && freshSelfHurt && now - this._bhLastAttackAt >= minSpacingMs) {
        const threat = this._findNearbyBlockhitThreat(player, bh, true);
        if (threat && this._canEngageBlockhitForTarget(player, bh, threat, now, true)) {
          tryRollActivate();
        }
        return;
      }

      // Partial mode: re-engages between swings while a threat stays in range
      if (mode === "Partial") {
        if (now - this._bhLastAttackAt < minSpacingMs) return;
        let threat = this._bhLastTarget && (now - this._bhLastTargetAt) <= 650 && this.bridge.isEntityAlive(this._bhLastTarget)
          ? this._bhLastTarget
          : this._findNearbyBlockhitThreat(player, bh, freshSelfHurt);
        if (threat && this._canEngageBlockhitForTarget(player, bh, threat, now, freshSelfHurt)) {
          tryRollActivate();
        }
        return;
      }

      // Manual mode: cycles block-hits cleanly while player holds RMB
      if (mode === "Manual" && this.bridge.isRightMousePhysicallyDown()) {
        if (now - this._bhLastAttackAt < minSpacingMs) return;
        if (this._canEngageBlockhitForTarget(player, bh, null, now)) {
          tryRollActivate();
        }
      }
    }

    // Vape V4 Jumpreset + Blockhit (20Hz tick)
    // Runs inside the player's own game tick, right before the jump input is read (see installJumpresetHook)
    _jumpresetPreTick(ent) {
      const jr = this.config.modules.Jumpreset;
      if (!jr || !jr.enabled || !this.bridge.isInWorld()) return false;
      const player = this.bridge.getPlayer();
      if (!player || (ent && !this.bridge.isSelfEntity(ent) && ent !== player && ent !== this.bridge.getRawPlayer())) return false;
      const now = performance.now();
      this._jrHookTick = (this._jrHookTick || 0) + 1;
      const hurt = this.bridge.num(player, ["hurtTime"], 0, "playerHurtTime");
      const fresh = (hurt >= 8 && !(this._jrHookPrevHurt >= 8)) || (hurt > 0 && !(this._jrHookPrevHurt > 0));
      this._jrHookPrevHurt = hurt;

      if (fresh && now - (this._jrLastHitAt || 0) >= 180 && !this.bridge.isScreenOpen()) {
        this._jrLastHitAt = now;
        const ac = jr.anticheatMode || "GrimAC";
        const blocked =
          (jr.waterCheck && this.bridge.isPlayerInLiquidOrWeb(player)) ||
          (jr.jumpBoostCheck && this.bridge.hasJumpBoostPotion(player)) ||
          (jr.requireForward && !(this.bridge.isForwardPhysicallyHeld() || this.bridge.getMoveForward(player) > 0.05)) ||
          (jr.onlyWhenTargeting && (now - (this._jrLastCombatAt || 0) > 1200) && !this.bridge.getObjectMouseOverEntity()) ||
          (ac === "NCP" && this._jrHookTick - (this._jrHookLastJumpTick || -99) < 6);
        if (!blocked) {
          const chance = clampNumber(jr.chance, 0, 100, 90);
          if (chance > 0 && (chance >= 100 || Math.random() * 100 <= chance)) {
            const accuracy = clampNumber(jr.accuracy, 0, 100, 92);
            const accurate = accuracy >= 100 || Math.random() * 100 <= accuracy;
            const delayTicks = Math.round(Math.max(0, Number(jr.delayMs) || 0) / 50);
            this._jrHookPend = delayTicks + (accurate ? 0 : (Math.random() < 0.5 ? 1 : 2));
          }
        }
      }

      if (this._jrHookPend === undefined || this._jrHookPend < 0) return false;
      if (this._jrHookPend > 0) {
        this._jrHookPend -= 1;
        return false;
      }
      this._jrHookPend = -1;
      const onGround = this.bridge.bool(player, ["onGround"], false, "playerOnGround");
      const jumpTicks = this.bridge.num(player, ["jumpTicks"], 0, "playerJumpTicks");
      if ((jr.onlyOnGround && !onGround) || (Number.isFinite(jumpTicks) && jumpTicks > 0)) return false;
      if (jr.waterCheck && this.bridge.isPlayerInLiquidOrWeb(player)) return false;
      // Press only the jump key binding for this single tick; physics stay fully vanilla
      const settings = this.bridge.getSettings();
      const mc = this.bridge.getMinecraft();
      const kb = (settings && (settings.keyBindJump || settings.$keyBindJump)) ||
        (mc && mc.gameSettings && (mc.gameSettings.keyBindJump || mc.gameSettings.$keyBindJump));
      if (!kb) return false;
      this.bridge._applyKeyBindingState(kb, true);
      this._jrHookLastJumpTick = this._jrHookTick;
      return true;
    }

    _tickHitExtras(player, guiOpen) {
      const now = performance.now();
      this._updateBlockhit(player, guiOpen);

      // Jumpreset runs inside the player's own tick once the hook is in place; the timer path below is only a fallback
      const jrCfgHook = this.config.modules.Jumpreset;
      if (jrCfgHook && jrCfgHook.enabled && !this.bridge._jrHookInstalled) {
        try { this.bridge.installJumpresetHook((ent) => this._jumpresetPreTick(ent)); } catch (_) {}
      }

      // Keep simulated jump input pressed through at least one full game tick before releasing cleanly
      if (this._jrReleaseHoldTicks > 0) {
        this._jrReleaseHoldTicks -= 1;
        if (this._jrReleaseHoldTicks <= 0) {
          this._jrReleaseJumpNextTick = false;
          this.bridge.releaseJumpInput();
        }
      } else if (this._jrReleaseJumpNextTick) {
        this._jrReleaseJumpNextTick = false;
        this.bridge.releaseJumpInput();
      }

      const jr = this.config.modules.Jumpreset;
      if (!jr || !jr.enabled || guiOpen || this.bridge.isScreenOpen() || this.bridge._jrHookInstalled) {
        this._jrPendingAt = 0;
        this._jrPendingTicks = -1;
        return;
      }

      const hurt = this.bridge.num(player, ["hurtTime"], 0, "playerHurtTime");
      const freshHit = (hurt >= 8 && !(this._jrPrevHurt >= 8)) || (hurt > 0 && !(this._jrPrevHurt > 0));
      this._jrPrevHurt = hurt;

      if (freshHit && (now - this._jrLastHitAt >= 180)) {
        this._jrLastHitAt = now;
        const ac = jr.anticheatMode || "GrimAC";

        // Vape V4 environmental & combat condition checks
        const blockedByWater = jr.waterCheck && this.bridge.isPlayerInLiquidOrWeb(player);
        const blockedByJumpBoost = jr.jumpBoostCheck && this.bridge.hasJumpBoostPotion(player);
        const blockedByForward = jr.requireForward &&
          !(this.bridge.isForwardPhysicallyHeld() || this.bridge.getMoveForward(player) > 0.05);
        const blockedByTarget = jr.onlyWhenTargeting &&
          (now - this._jrLastCombatAt > 1200) &&
          !this.bridge.getObjectMouseOverEntity();
        const blockedByNcpCd = ac === "NCP" && (this._tickCounter - this._jrLastJumpTick < 6);

        if (!blockedByWater && !blockedByJumpBoost && !blockedByForward && !blockedByTarget && !blockedByNcpCd) {
          const chance = clampNumber(jr.chance, 0, 100, 90);
          if (chance > 0 && (chance >= 100 || Math.random() * 100 <= chance)) {
            const accuracy = clampNumber(jr.accuracy, 0, 100, 92);
            const accurateRoll = accuracy >= 100 || Math.random() * 100 <= accuracy;
            this._jrPendingAt = now + Math.max(0, Number(jr.delayMs) || 0);
            this._jrPendingTicks = accurateRoll ? 0 : (Math.random() < 0.5 ? 1 : 2);
          }
        }
      }

      if (this._jrPendingTicks >= 0 && now >= this._jrPendingAt) {
        if (this._jrPendingTicks > 0) {
          this._jrPendingTicks -= 1;
          return;
        }
        this._jrPendingTicks = -1;
        this._jrPendingAt = 0;

        const onGround = this.bridge.bool(player, ["onGround"], false, "playerOnGround");
        const jumpTicks = this.bridge.num(player, ["jumpTicks"], 0, "playerJumpTicks");
        const inLiquidOrWeb = jr.waterCheck && this.bridge.isPlayerInLiquidOrWeb(player);
        const hasJumpBoost = jr.jumpBoostCheck && this.bridge.hasJumpBoostPotion(player);
        if ((!jr.onlyOnGround || onGround) && (!Number.isFinite(jumpTicks) || jumpTicks <= 0) && !inLiquidOrWeb && !hasJumpBoost) {
          if (this.bridge.triggerJumpInput(player)) {
            this._jrReleaseJumpNextTick = true;
            this._jrReleaseHoldTicks = 2;
            this._jrLastJumpTick = this._tickCounter;
          }
        }
      }
    }

    _resetSafewalkState() {
      const wasSneaking = this._swSneaking;
      this._swSneaking = false;
      this._swSneakHoldUntil = 0;

      this.safewalkTelemetry.active = false;
      this.safewalkTelemetry.status = "Ready";
      this.safewalkTelemetry.edgeDist = null;
      this.safewalkTelemetry.sneaking = false;

      if (this.bridge.isInWorld()) {
        const player = this.bridge.getPlayer();
        if (player && wasSneaking && !this._scSneaking) {
          this.bridge.setSneaking(player, false);
        }
      }
    }

    _resetScaffoldState(restoreSlot = true) {
      this._scLastPlan = null;
      this._scBadFaces = null;
      const wasSneaking = this._scSneaking;
      const hadSilent = this._scSilentYaw !== null || this._scSilentPitch !== null;
      const origSlot = this._scOriginalSlot;
      const switchedSlot = this._scSwitchedToSlot;

      this._scSneaking = false;
      this._scSneakHoldUntil = 0;
      this._scSilentYaw = null;
      this._scSilentPitch = null;
      this._scNextPlaceAt = 0;
      this._scOriginalSlot = null;
      this._scSwitchedToSlot = null;
      this._scLockedY = null;
      this._scLastTowerAt = 0;
      this._scHasActivePlacement = false;
      this._scPending = null;
      this._scAlignTicks = 0;
      this._scBlockCache = null;
      this._scSneakReleaseAt = 0;
      this._scSilentWaitStart = 0;
      this._scLastPlacedTick = -1;
      this._scLastFramePlaceAt = 0;
      if (this._scClickHeld) {
        this._scClickHeld = false;
        try { this.bridge.setUseItemKeyPressed(false, false); } catch (_) {}
      }

      const cfg = this.config.modules.Scaffold;
      this.scaffoldTelemetry.active = false;
      this.scaffoldTelemetry.status = "Ready";
      this.scaffoldTelemetry.blocks = 0;
      this.scaffoldTelemetry.mode = (cfg && cfg.mode) || "Legit";
      this.scaffoldTelemetry.placing = false;

      if (this.bridge.isInWorld()) {
        const player = this.bridge.getPlayer();
        if (player && wasSneaking && !this._swSneaking) {
          this.bridge.setSneaking(player, false);
        }
        if (
          restoreSlot &&
          cfg &&
          cfg.restoreSlot &&
          player &&
          typeof origSlot === "number" &&
          origSlot >= 0 &&
          origSlot <= 8 &&
          (typeof switchedSlot !== "number" || this.bridge.getCurrentHotbarSlot(player) === switchedSlot)
        ) {
          this.bridge.setHotbarSlot(origSlot, player);
        }
      }

      if (
        hadSilent &&
        !this._saHasActiveTarget &&
        this._saSilentYaw === null &&
        !(this.config.modules.AimAssist && this.config.modules.AimAssist.enabled && this.config.modules.AimAssist.silentAim)
      ) {
        this.bridge.clearSilentRotation();
      } else if (this.bridge._silentVisActive && !this.bridge._silentRotActive) {
        this.bridge.resetSilentVisualAngles();
      }
    }

    onSettingChanged(modId, key, value) {
      if (modId === "FPSBoost" && this.config.modules.FPSBoost && this.config.modules.FPSBoost.enabled) {
        this.bridge.applyFpsBoostSettings(this.config.modules.FPSBoost);
      } else if (modId === "Backtrack") {
        const bt = this.config.modules.Backtrack;
        if (key === "anticheatMode" && bt) {
          const prof = this._getBacktrackProfile(bt);
          if (bt.historyDuration > prof.maxDelayMs) bt.historyDuration = prof.maxDelayMs;
          if (bt.maxHoldDuration > prof.maxHoldCap) bt.maxHoldDuration = prof.maxHoldCap;
          this._flushBacktrackPackets(performance.now(), true);
        } else if (key === "historyDuration" && bt && bt.maxHoldDuration < value) {
          bt.maxHoldDuration = value;
        } else if (key === "maxHoldDuration" && bt && bt.historyDuration > value) {
          bt.historyDuration = value;
        } else if (key === "targetType" && this._btTarget && !this.bridge.matchesEntityTargetFilter(this._btTarget, value)) {
          this._resetBacktrackState(true);
        } else if (key === "maxStoredHistory") {
          const cap = Math.max(3, Math.round(Number(value) || 12));
          if (this._btHistory.length > cap) {
            this._btHistory.splice(0, this._btHistory.length - cap);
          }
        }
      } else if (modId === "Safewalk") {
        if (key === "requireForward" && value === true && !this.bridge.isForwardPhysicallyHeld()) {
          this._resetSafewalkState();
        }
      } else if (modId === "Scaffold") {
        const sc = this.config.modules.Scaffold;
        if (sc) {
          if (key === "placeDelayMin" && sc.placeDelayMax < value) sc.placeDelayMax = value;
          if (key === "placeDelayMax" && sc.placeDelayMin > value) sc.placeDelayMin = value;
          if (key === "mode") {
            this.scaffoldTelemetry.mode = value;
            if (value === "Normal" && this._scSneaking) {
              this._scSneaking = false;
              this._scSneakHoldUntil = 0;
              const p = this.bridge.getPlayer();
              if (p && !this._swSneaking) this.bridge.setSneaking(p, false);
            }
          }
          if (key === "keepY") {
            const p = this.bridge.getPlayer();
            const pPos = p ? this.bridge.getPlayerPos(p, true) : null;
            this._scLockedY = value && pPos ? Math.floor(pPos.y - 0.01) : null;
          }
        }
      } else if (modId === "SilentAura") {
        if (key === "targetEntities" && this._saTarget && !this.bridge.matchesEntityTargetFilter(this._saTarget, value)) {
          this._saTarget = null;
          this._saHasActiveTarget = false;
        } else if (key === "autoBlock" && !value) {
          this._releaseSilentAuraBlock(this.bridge.getPlayer());
        }
      } else if (modId === "Triggerbot" && key === "targetEntities") {
        if (this._tbLastTarget && !this.bridge.matchesEntityTargetFilter(this._tbLastTarget, value)) {
          this._tbLastTarget = null;
          this._tbTargetAcquireAt = 0;
          this._tbHasActiveTarget = false;
        }
      } else if (modId === "AimAssist" && key === "targetEntities") {
        if (this._aaTarget && !this.bridge.matchesEntityTargetFilter(this._aaTarget, value)) {
          this._aaTarget = null;
          this._aaEngageBlend = 0;
        }
      } else if (modId === "AutoSoup" && key === "anticheatMode") {
        const asCfg = this.config.modules.AutoSoup;
        if (asCfg && value !== "Custom") {
          if (asCfg.consumeDelay < 50) asCfg.consumeDelay = 50;
          const minRet = (value === "Vulcan" || value === "NCP") ? 50 : 35;
          if (asCfg.returnDelay < minRet) asCfg.returnDelay = minRet;
        }
      } else if (modId === "HoverSoup") {
        const hs = this.config.modules.HoverSoup;
        if (hs) {
          if (key === "anticheatMode") {
            hs.ncpSafeMode = value !== "Custom";
            const minH = value === "Vulcan" ? 55 : (value === "NCP" ? 50 : (value === "GrimAC" ? 45 : 0));
            const minC = value === "Vulcan" ? 65 : (value === "NCP" ? 60 : (value === "GrimAC" ? 55 : 20));
            if (hs.hoverDelay < minH) hs.hoverDelay = minH;
            if (hs.clickCooldown < minC) hs.clickCooldown = minC;
          } else if (key === "ncpSafeMode") {
            if (value === true) {
              if (hs.anticheatMode === "Custom") hs.anticheatMode = "NCP";
              if (hs.hoverDelay < 50) hs.hoverDelay = 50;
              if (hs.clickCooldown < 60) hs.clickCooldown = 60;
            } else {
              hs.anticheatMode = "Custom";
            }
          }
        }
      } else if (modId === "WTap" && key === "requireForward" && value === true) {
        if (this._wtPhase !== "IDLE" && !this.bridge.isForwardPhysicallyHeld()) {
          this._resetWTapState(false);
        }
      } else if (modId === "KnockbackDelay") {
        if (key === "ncpSafeMode" && value === true) {
          const kd = this.config.modules.KnockbackDelay;
          if (kd.delayMs > 180) kd.delayMs = 180;
          if (kd.maxHoldDuration > 220) kd.maxHoldDuration = 220;
          kd.delayKeepAlive = false;
          this._flushAndResetKnockbackDelay(true);
        }
      } else if (modId === "Reach") {
        const reach = this.config.modules.Reach;
        if (key === "minDistance" && reach.minDistance > reach.maxDistance) {
          reach.maxDistance = reach.minDistance;
        } else if (key === "maxDistance" && reach.maxDistance < reach.minDistance) {
          reach.minDistance = reach.maxDistance;
        }
        reach.distance = reach.maxDistance;
        if (key === "misplace" && !value) {
          this._restoreAllMisplacedEntities();
        }
      }
    }

    // Physical Left Mouse Button state updates from window mouse listeners
    setLeftMouseHeld(held, guiOpen) {
      const next = Boolean(held);
      if (next === this._acLmbHeld) return;
      this._acLmbHeld = next;

      if (next && !guiOpen && this.bridge.isInWorld() && !this.bridge.isScreenOpen()) {
        // Initial physical click is handled by Minecraft itself; sync rising-edge state so first repeat isn't delayed an extra tick
        const acDownNow = typeof performance !== "undefined" ? performance.now() : Date.now();
        this._acWasHeld = true;
        this._acLastClickSyncCycle = this.bridge._syncCycle || 0;
        if (this._clickRngState && this._clickRngState.ac) {
          this._clickRngState.ac.targetAt = 0;
        }
        this._acNextClickAt = acDownNow + this._computeAutoclickerIntervalMs(acDownNow);
        this.notifyManualLeftClick(guiOpen);
      } else {
        this._acWasHeld = false;
        this._acNextClickAt = 0;
      }
    }

    // Manual left-click hook for extended Reach hits, Backtrack historical hits & immediate W-Tap detection
    notifyManualLeftClick(guiOpen) {
      if (guiOpen || !this.bridge.isInWorld() || this.bridge.isScreenOpen()) return;
      if (this.isAutoSoupBusy()) return;

      const reachCfg = this.config.modules.Reach;
      const wtapCfg = this.config.modules.WTap;
      const btCfg = this.config.modules.Backtrack;
      const aaCfgEarly = this.config.modules.AimAssist;
      const reachOn = Boolean(reachCfg && reachCfg.enabled);
      const wtapOn = Boolean((wtapCfg && wtapCfg.enabled) || (this.config.modules.Blockhit && this.config.modules.Blockhit.enabled));
      const btOn = Boolean(btCfg && btCfg.enabled);
      const aaSilentOn = Boolean(aaCfgEarly && aaCfgEarly.enabled && aaCfgEarly.silentAim);
      if (!reachOn && !wtapOn && !btOn && !aaSilentOn) return;

      const player = this.bridge.getPlayer();
      if (!player) return;

      const swingReach = this._getSynchronizedSwingReach(player, 3.0);
      const maxReach = this._getEffectiveCombatReach(3.0);
      const hover = this.bridge.getObjectMouseOverEntity();
      if (
        hover &&
        !this.bridge.isSelfEntity(hover) &&
        this.bridge.isLivingEntity(hover) &&
        this.bridge.isEntityAlive(hover)
      ) {
        const pPos = this.bridge.getPlayerPos(player, true);
        const aabb = this.bridge.getEntityAABB(hover);
        if (pPos && aabb) {
          const d = distanceEyeToAABB(pPos, aabb);
          this.reachTelemetry.hoverDistance = d;
          if (reachOn && d <= swingReach) {
            this.reachTelemetry.lastHitDistance = d;
          }
        }
        const ht = this.bridge.num(hover, ["hurtTime"], 0, "entHurtTime");
        if (ht <= 2 && wtapOn) {
          this.notifyAttackHit(hover);
        }
        return;
      }

      if (this.bridge.isUsingItem(player) || !this.bridge.canDispatchAttackSafely(this.bridge.getAdaptiveMinGapMs(42, 32)) || this.bridge.isMiningBlock()) return;

      if (reachOn && swingReach > 3.005) {
        if (this._tryExtendedReachSwingAttack(player, reachCfg, swingReach)) {
          return;
        }
      }

      // Silent Aim hit check when AimAssist Silent Aim is active in 1st or 3rd person
      if (this._tryAimAssistSilentHit(player, Math.max(maxReach, swingReach))) {
        return;
      }

      // Backtrack historical hitbox check when target has moved/strafed off live crosshair
      if (btOn) {
        const now = performance.now();
        if (now - this._btLastManualAttackAt >= 65 && (!this._reachLastAttackAt || now - this._reachLastAttackAt >= 65)) {
          const btHit = this.findBacktrackRaycastHit(player, maxReach, true);
          if (btHit && btHit.entity) {
            const attacked = this.bridge.attackEntityWithBacktrack(btHit.entity, btHit.sample);
            if (attacked) {
              this._btLastManualAttackAt = now;
              this.reachTelemetry.hoverDistance = btHit.distance;
              this.reachTelemetry.lastHitDistance = btHit.distance;
              this.notifyAttackHit(btHit.entity);
            }
          }
        }
      }
    }

    // Diagnostic: if the game's own per-tick packet step stops running while we are in a world, the game loop has died
    // (an uncaught exception ends the TeaVM main loop and the canvas freezes). Say so on screen with the module state.
    _watchGameLoop() {
      const bridge = this.bridge;
      const t = this._gameTickAt;
      if (!t || typeof document === "undefined" || document.hidden) return;
      const now = performance.now();
      if (this._lastWatchAt && now - this._lastWatchAt > 400) { this._lastWatchAt = now; return; } // our own timer was throttled
      this._lastWatchAt = now;
      if (now - t < 3000 || this._stallReported) return;
      if (!bridge.isInWorld()) return;
      this._stallReported = true;
      const on = [];
      const mods = this.config.modules;
      for (const k in mods) if (mods[k] && mods[k].enabled) on.push(k);
      const msg = "Game loop stopped " + Math.round((now - t) / 1000) + "s ago. Modules on: " + on.join(", ") +
        (this.scaffoldTelemetry ? " | Scaffold: " + this.scaffoldTelemetry.status : "");
      try { console.error("[Nyx] " + msg); } catch (_) {}
      try {
        const d = document.createElement("div");
        d.textContent = "Nyx: " + msg + " (open the browser console and send the last red error)";
        d.style.cssText = "position:fixed;left:8px;right:8px;top:8px;z-index:2147483647;background:#7a1020;color:#fff;font:12px sans-serif;padding:8px 10px;border-radius:6px;pointer-events:none";
        (document.body || document.documentElement).appendChild(d);
        window.setTimeout(() => { try { d.remove(); } catch (_) {} }, 30000);
      } catch (_) {}
    }

    // 20 TPS game-logic tick
    onTick(guiOpen) {
      this._tickCounter++;
      this.bridge.advanceSyncCycle();
      try { this._watchGameLoop(); } catch (_) {}

      if (!this.bridge.isInWorld() || this.bridge.isScreenOpen()) {
        this._restoreAllMisplacedEntities();
        if (this._wtPhase !== "IDLE" || this._wtForcedForwardRelease) {
          this._resetWTapState(false);
        }
        if (this._soupPhase !== "IDLE") {
          this._resetAutoSoupState(true);
        }
        if (this._bhKeyHeld || this._bhPendingAt) {
          this._releaseBlockhit();
        }
        if (this._jrPendingTicks >= 0 || this._jrPendingAt || this._jrReleaseJumpNextTick) {
          this._resetJumpresetState();
        }
        if (
          this._btTarget !== null ||
          this._btHistory.length > 0 ||
          this._btPacketQueue.length > 0 ||
          this._btTxQueue.length > 0
        ) {
          this._resetBacktrackState(true);
        }
        if (this._swSneaking || this.safewalkTelemetry.active) {
          this._resetSafewalkState();
        }
        if (this._kdTxQueue.length > 0 || this._kdVelQueue.length > 0 || this._kdWindowUntil > 0) {
          this._flushAndResetKnockbackDelay(true);
        }
        if (this._flPacketQueue.length > 0) {
          this._flushAndResetFakeLag(true);
        }
        if (this._saBlocking || this._saTarget !== null || this._saSilentYaw !== null) {
          this._resetSilentAuraState(true);
        }
        this._aaTarget = null;
        this._aaEngageBlend = 0;
        this._aaSilentYaw = null;
        this._aaSilentPitch = null;
        this.bridge.clearSilentRotation();
        this._tbHasActiveTarget = false;
        this._acLmbHeld = false;
        this._acNextClickAt = 0;

        if (this.bridge.isInWorld() && this.config.modules.HoverSoup && this.config.modules.HoverSoup.enabled) {
          const pScreen = this.bridge.getPlayer();
          if (pScreen) {
            try {
              this._tickHoverSoup(pScreen, guiOpen);
            } catch (_) {
              this._resetHoverSoupState();
            }
          }
        } else if (this._hsHoveredSlotNum !== -1 || this._hsLastClickedSlotNum !== -1) {
          this._resetHoverSoupState();
        }
        return;
      }

      if (this.config.modules.HoverSoup && this.config.modules.HoverSoup.enabled) {
        const pScreen = this.bridge.getPlayer();
        if (pScreen) {
          try {
            this._tickHoverSoup(pScreen, guiOpen);
          } catch (_) {
            this._resetHoverSoupState();
          }
        }
      } else if (this._hsHoveredSlotNum !== -1 || this._hsLastClickedSlotNum !== -1) {
        this._resetHoverSoupState();
      }

      const player = this.bridge.getPlayer();
      if (!player) return;

      try {
        this._tickReach(player);
      } catch (_) {}

      try {
        this._tickBacktrack(player, guiOpen);
      } catch (_) {
        this._resetBacktrackState();
      }

      // Auto-Soup runs first so combat modules yield during slot switch & soup consumption
      try {
        this._tickAutoSoup(player, guiOpen);
      } catch (_) {
        this._resetAutoSoupState(true);
      }

      if (!this._govSkip("Scaffold")) {
        const __scT0 = performance.now();
        try {
          this._tickScaffold(player, guiOpen);
        } catch (_) {
          this._resetScaffoldState(false);
        }
        this._perfGovern("Scaffold", __scT0, 80);
      }

      try {
        this._tickSafewalk(player, guiOpen);
      } catch (_) {
        this._resetSafewalkState();
      }

      if (!guiOpen && !this.isAutoSoupBusy()) {
        try {
          this._tickSilentAura(player);
        } catch (e) {
          try { this._resetSilentAuraState(true); } catch (_) {}
          // Log (throttled) so a real error can be reported, and switch the module off if it keeps failing
          // instead of failing every tick inside the game loop.
          try {
            const tNow = performance.now();
            if (!this._saErrWindowAt || tNow - this._saErrWindowAt > 3000) {
              this._saErrWindowAt = tNow;
              this._saErrCount = 0;
            }
            this._saErrCount = (this._saErrCount || 0) + 1;
            if (this._saErrCount === 1 && typeof console !== "undefined" && console.error) {
              console.error("[Nyx SilentAura error]", e && (e.stack || e.message || e));
            }
            if (this._saErrCount >= 12) {
              this._saErrCount = 0;
              if (this.config.modules.SilentAura) this.config.modules.SilentAura.enabled = false;
              try { this.bridge.clearSilentRotation(); } catch (_) {}
              if (typeof console !== "undefined" && console.error) console.error("[Nyx] SilentAura disabled after repeated errors");
            }
          } catch (_) {}
        }
      } else if (this._saBlocking || this._saTarget !== null || this._saSilentYaw !== null) {
        this._resetSilentAuraState(true);
      }

      if (!this._govSkip("Blockhit")) {
        const __heT0 = performance.now();
        try {
          this._tickHitExtras(player, guiOpen);
        } catch (_) {
          this._releaseBlockhit();
        }
        this._perfGovern("Blockhit", __heT0, 30);
      }

      if (!guiOpen && !this.isAutoSoupBusy()) {
        const nowSync = performance.now();
        const saOwnsNow = Boolean(
          this.config.modules.SilentAura &&
          this.config.modules.SilentAura.enabled &&
          this.config.modules.SilentAura.autoBlock &&
          this._saHasActiveTarget
        );
        if (
          !saOwnsNow &&
          !this._saAttackingNow &&
          !(this._saReblockAt && nowSync < this._saReblockAt) &&
          !this._bhKeyHeld &&
          !this._bhPendingAt
        ) {
          try { this.bridge.syncPhysicalUseItemKeyIfNeeded(); } catch (_) {}
        }
      }

      if (!guiOpen && !this.isAutoSoupBusy()) {
        try {
          this._selectAimAssistTarget(player);
        } catch (_) {}

        try {
          this._tickTriggerbot(player);
        } catch (_) {}

        try {
          this._tickAutoclicker(player);
        } catch (_) {}
      } else {
        this._aaTarget = null;
        this._aaEngageBlend = 0;
        this._tbHasActiveTarget = false;
        if (guiOpen) {
          this._acLmbHeld = false;
          this._acNextClickAt = 0;
        }
      }

      // Tick-aligned W-Tap runs before AutoSprint so AutoSprint never overrides W-Tap's sprint release
      try {
        this._tickWTap(player, guiOpen);
      } catch (_) {
        this._resetWTapState(false);
      }

      try {
        this._tickAutoSprint(player, guiOpen);
      } catch (_) {}

      try {
        this._tickFakeLag(player);
      } catch (_) {
        this._flushAndResetFakeLag(true);
      }

      try {
        this._tickKnockbackDelay(player);
      } catch (_) {
        this._flushAndResetKnockbackDelay(true);
      }

      if (this._tickCounter % 10 === 0) {
        try {
          this.bridge.applyFpsBoostSettings(this.config.modules, this._isInCombatState(), this.perfTelemetry.fps);
          this.perfTelemetry.culledEntities = this.bridge._fpsCulledCount || 0;
        } catch (_) {}
        try {
          if (this.config.modules.PingOptimizer && this.config.modules.PingOptimizer.enabled) {
            this.bridge.runPingOptimizerMaintenance(this.config.modules.PingOptimizer);
            this.perfTelemetry.droppedPackets = this.bridge._pingDroppedPackets || 0;
          }
        } catch (_) {}
        try {
          const livePing = this.bridge.getLivePingMs();
          if (livePing !== null) this.perfTelemetry.pingMs = livePing;
        } catch (_) {}
      }
    }

    // Native display refresh rate (60-144+ FPS) smooth camera & sub-tick Autoclicker
    onRenderFrame(dt, guiOpen) {
      if (guiOpen || !this.bridge.isInWorld() || this.bridge.isScreenOpen()) {
        if (this._saBlocking || this._saTarget !== null || this._saSilentYaw !== null) {
          this._resetSilentAuraState(true);
        }
        this._aaEngageBlend = 0;
        this._aaLastSetYaw = null;
        this._aaLastSetPitch = null;
        this._aaRemYaw = 0;
        this._aaRemPitch = 0;
        this._aaSilentYaw = null;
        this._aaSilentPitch = null;
        this.bridge.clearSilentRotation();
        this._restoreAllMisplacedEntities();
        if (this._wtPhase !== "IDLE" || this._wtForcedForwardRelease) {
          this._resetWTapState(false);
        }
        if (!guiOpen && this.config.modules.HoverSoup && this.config.modules.HoverSoup.enabled && this.bridge.isInWorld()) {
          const rfNow = performance.now();
          if (rfNow - (this._hsLastEvalAt || 0) >= 24) {
            this._hsLastEvalAt = rfNow;
            const pScreen = this.bridge.getPlayer();
            if (pScreen) {
              try {
                this._tickHoverSoup(pScreen, guiOpen);
              } catch (_) {
                this._resetHoverSoupState();
              }
            }
          }
        }
        return;
      }

      const player = this.bridge.getPlayer();
      if (!player) return;

      const frameNow = performance.now();

      if (!guiOpen && this.config.modules.HoverSoup && this.config.modules.HoverSoup.enabled) {
        if (frameNow - (this._hsLastEvalAt || 0) >= 24) {
          this._hsLastEvalAt = frameNow;
          try {
            this._tickHoverSoup(player, guiOpen);
          } catch (_) {
            this._resetHoverSoupState();
          }
        }
      }

      if (this.config.modules.Scaffold && this.config.modules.Scaffold.enabled && frameNow - (this._scLastEvalAt || 0) >= 8) {
        this._scLastEvalAt = frameNow;
        if (!this._govSkip("Scaffold")) {
          const __sfT0 = performance.now();
          try {
            this._tickScaffoldFrame(player, guiOpen);
          } catch (_) {}
          this._perfGovern("Scaffold", __sfT0, 60);
        }
      }

      if (this.config.modules.Safewalk && this.config.modules.Safewalk.enabled && frameNow - this._swLastEvalAt >= 8) {
        this._swLastEvalAt = frameNow;
        try {
          this._tickSafewalk(player, guiOpen);
        } catch (_) {}
      }

      try {
        this._updateBacktrackFrame(player, dt);
      } catch (_) {}

      try {
        if (this.config.modules.FakeLag && this.config.modules.FakeLag.enabled && this._flPacketQueue.length > 0) {
          const safeFlFrame = this.config.modules.FakeLag.ncpGrimSafe !== false;
          this._flushFakeLagQueue(frameNow, false, safeFlFrame ? 2 : Infinity);
          this.fakeLagTelemetry.active = this._flPacketQueue.length > 0;
          this.fakeLagTelemetry.queuedPackets = this._flPacketQueue.length;
          this.fakeLagTelemetry.holdMs =
            this._flPacketQueue.length > 0 ? Math.max(0, Math.round(frameNow - this._flPacketQueue[0].enqueuedAt)) : 0;
        }
      } catch (_) {}

      try {
        if (this.config.modules.KnockbackDelay.enabled && (this._kdVelQueue.length > 0 || this._kdTxQueue.length > 0)) {
          this._flushKnockbackDelayQueues(frameNow, false);
        }
      } catch (_) {}

      // Blockhit state transitions run strictly on the 20 TPS tick loop (_tickHitExtras) to avoid sub-tick C07/C08 packet bursts

      try {
        this._updateSilentAuraFrame(player, dt);
      } catch (_) {}

      try {
        if (!this._saHasActiveTarget && this._saSilentYaw === null && !this._scHasActivePlacement && this._scSilentYaw === null) {
          this._updateAimAssistFrame(player, dt);
        }
      } catch (_) {}

      try {
        if (
          this.config.modules.Autoclicker.enabled &&
          this._acLmbHeld &&
          frameNow >= this._acNextClickAt &&
          !this.isAutoSoupBusy() &&
          !this._saHasActiveTarget &&
          !this._saAttackingNow &&
          !this._saBlocking &&
          !this._bhKeyHeld &&
          !this._bhPendingAt &&
          !this.bridge._isUseItemKeySuppressed()
        ) {
          this._tickAutoclicker(player);
        }
      } catch (_) {}
    }

    _getReachAnticheatCap(reachCfg) {
      if (!reachCfg) return 3.50;
      const mode = reachCfg.anticheatMode || "Custom";
      if (mode === "GrimAC") return 3.15;
      if (mode === "Vulcan / Grim / NCP") return 3.18;
      if (mode === "NCP") return 3.20;
      if (mode === "Vulcan") return 3.25;
      return 4.50;
    }

    _getReachBounds(reachCfg) {
      const acCap = this._getReachAnticheatCap(reachCfg);
      const rawMin = Math.max(3.0, Math.min(acCap, Number(reachCfg.minDistance ?? reachCfg.distance) || 3.15));
      const rawMax = Math.max(3.0, Math.min(acCap, Number(reachCfg.maxDistance ?? reachCfg.distance) || 3.50));
      let minR = Math.min(rawMin, rawMax);
      let maxR = Math.max(rawMin, rawMax);
      const srvLimit = Math.max(3.0, Math.min(acCap, Number(reachCfg.serverLimit) || acCap));
      if (reachCfg.clampToServerLimit) {
        minR = Math.min(minR, srvLimit);
        maxR = Math.min(maxR, srvLimit);
      }
      return { minReach: minR, maxReach: maxR, srvLimit, acCap };
    }

    _evaluateReachGlobalConditions(player, reachCfg) {
      if (!reachCfg || !reachCfg.enabled) {
        return { allowed: false, reason: "OFF" };
      }
      if (reachCfg.disableInWater && this.bridge.isPlayerInWater(player)) {
        return { allowed: false, reason: "WATER" };
      }
      if (reachCfg.onlyWhileSprinting && !this.bridge.isSprinting(player)) {
        return { allowed: false, reason: "NO SPRINT" };
      }
      if (reachCfg.movingOnly) {
        const ks = this.bridge._keyState || {};
        const moving =
          Math.abs(this.bridge.getMoveForward(player) || 0) > 1e-4 ||
          Math.abs(this.bridge.getMoveStrafing(player) || 0) > 1e-4 ||
          ks.w || ks.a || ks.s || ks.d;
        if (!moving) return { allowed: false, reason: "NOT MOVING" };
      }
      return { allowed: true, reason: "" };
    }

    _rollReachChance(reachCfg) {
      const chance = Math.max(0, Math.min(100, Number(reachCfg.chance) ?? 100));
      if (chance <= 0) return false;
      if (chance >= 100) return true;

      const mode = reachCfg.chanceMode || "Normal";
      if (mode !== "Advanced") {
        return Math.random() * 100 < chance;
      }

      // Vape V4 Advanced Chance: token-bucket probability pacing that favors combo openers
      // and avoids suspicious consecutive extended-range hits
      const targetProb = chance / 100;
      const now = performance.now();
      const isComboOpener = !this._reachLastExtendedHitAt || now - this._reachLastExtendedHitAt > 650;
      let weight = targetProb;
      if (isComboOpener) {
        weight = Math.min(0.98, targetProb * 1.25);
      } else if (this._reachAdvancedStreak >= 2) {
        weight = Math.max(0.05, targetProb * 0.55);
      }
      weight = Math.max(0, Math.min(1, weight + this._reachChanceAccumulator * 0.35));
      const passed = Math.random() < weight;
      this._reachChanceAccumulator = Math.max(-1.5, Math.min(1.5, this._reachChanceAccumulator + (targetProb - (passed ? 1 : 0))));
      if (!passed) {
        this._reachAdvancedStreak = 0;
      }
      return passed;
    }

    _recordReachExtendedHit(hitDist) {
      if (hitDist > 3.005) {
        this._reachAdvancedStreak = (this._reachAdvancedStreak || 0) + 1;
        this._reachLastExtendedHitAt = performance.now();
      } else {
        this._reachAdvancedStreak = 0;
      }
    }

    _rollSwingCombatReach(player, baseRange = 3.0) {
      const reachCfg = this.config.modules.Reach;
      const requested = Math.max(1.0, Math.min(6.0, Number(baseRange) || 3.0));
      if (!reachCfg || !reachCfg.enabled) {
        return Math.min(3.0, requested);
      }
      const cond = this._evaluateReachGlobalConditions(player, reachCfg);
      if (!cond.allowed) {
        this._reachRolledDistance = 3.0;
        return Math.min(3.0, requested);
      }
      if (!this._rollReachChance(reachCfg)) {
        this._reachRolledDistance = 3.0;
        return Math.min(3.0, requested);
      }
      const { minReach, maxReach } = this._getReachBounds(reachCfg);
      const rolled =
        maxReach <= minReach + 1e-4
          ? maxReach
          : minReach + Math.random() * (maxReach - minReach);
      this._reachRolledDistance = rolled;
      this.reachTelemetry.effectiveReach = rolled;
      return Math.max(Math.min(3.0, requested), rolled);
    }

    // Shares a single rolled reach decision across mousedown & clickMouse() within 30ms so chance isn't double-rolled
    _getSynchronizedSwingReach(player, baseRange = 3.0) {
      const now = performance.now();
      if (
        this._reachLastSwingRollAt &&
        now - this._reachLastSwingRollAt <= 30 &&
        Number.isFinite(this._reachLastSwingRollValue)
      ) {
        return this._reachLastSwingRollValue;
      }
      const val = this._rollSwingCombatReach(player, baseRange);
      this._reachLastSwingRollAt = now;
      this._reachLastSwingRollValue = val;
      return val;
    }

    _tryExtendedReachSwingAttack(player, reachCfg, swingReach) {
      const nowReach = performance.now();
      if (this._reachLastAttackAt && nowReach - this._reachLastAttackAt < 65) {
        return false;
      }
      const scanRadius = Math.max(6.5, swingReach + 1.5);
      const entities = this.bridge.getLoadedEntities(scanRadius);
      const requireVis = Boolean(reachCfg.requireVisibility);
      const ray = raycastEntityHit(
        this.bridge,
        player,
        entities,
        swingReach,
        requireVis,
        (ent) => this._passesReachTargetChecks(player, ent, reachCfg)
      );
      if (ray && ray.entity) {
        const attacked = this.bridge.attackEntity(ray.entity);
        if (attacked) {
          this._reachLastAttackAt = nowReach;
          this._recordReachExtendedHit(ray.distance);
          this.reachTelemetry.hoverDistance = ray.distance;
          this.reachTelemetry.lastHitDistance = ray.distance;
          this.notifyAttackHit(ray.entity);
          return true;
        }
      }
      return false;
    }

    _tryAimAssistSilentHit(player, baseReach = 3.0) {
      const aaCfg = this.config.modules.AimAssist;
      if (!aaCfg || !aaCfg.enabled || !aaCfg.silentAim) return false;
      if (aaCfg.weaponsOnly && !(this.bridge.getHeldItemInfo(player) || {}).isWeapon) return false;
      if (this._saHasActiveTarget || this._saSilentYaw !== null) return false;

      const pPos = this.bridge.getPlayerPos(player, true);
      if (!pPos) return false;
      const curRot = this.bridge.getRotation(player);
      if (!Number.isFinite(curRot.yaw) || !Number.isFinite(curRot.pitch)) return false;

      if (!this._aaTarget || !this._isAimAssistTargetEligible(player, pPos, curRot, this._aaTarget, aaCfg)) {
        this._selectAimAssistTarget(player);
      }
      if (!this._aaTarget || !this.bridge.isEntityAlive(this._aaTarget) || this.bridge.isSelfEntity(this._aaTarget)) {
        return false;
      }

      const targetInfo = this._isAimAssistTargetEligible(player, pPos, curRot, this._aaTarget, aaCfg);
      if (!targetInfo) return false;

      const silentMode = aaCfg.silentAimMode || "Vulcan / NCP";
      const refYaw = Number.isFinite(this._aaSilentYaw) ? this._aaSilentYaw : curRot.yaw;
      const refPitch = Number.isFinite(this._aaSilentPitch) ? this._aaSilentPitch : curRot.pitch;
      const maxTickRot = Math.max(4.0, Number(aaCfg.maxRotationPerTick) || 6.5);
      const clickBurstCap = silentMode === "GrimAC"
        ? Math.min(28.0, maxTickRot * 2.4)
        : silentMode === "Vulcan / Grim / NCP"
        ? Math.min(32.0, maxTickRot * 2.6)
        : silentMode === "Vulcan / NCP"
        ? Math.min(42.0, maxTickRot * 3.0)
        : 180.0;
      const dYaw = wrapDegrees(targetInfo.angles.yaw - refYaw);
      const dPitch = Math.max(-90, Math.min(90, targetInfo.angles.pitch)) - refPitch;
      const stepYaw = Math.max(-clickBurstCap, Math.min(clickBurstCap, dYaw));
      const stepPitch = Math.max(-clickBurstCap, Math.min(clickBurstCap, dPitch));
      const q = this.bridge.quantizeSilentRotation(
        refYaw + stepYaw,
        refPitch + stepPitch,
        refYaw,
        refPitch,
        silentMode
      );
      this._aaSilentYaw = q.yaw;
      this._aaSilentPitch = q.pitch;
      this.bridge.setSilentRotation(q.yaw, q.pitch, curRot.yaw, curRot.pitch, silentMode, true);
      if (!this.bridge.syncSilentLookPacket(player)) {
        return false;
      }

      const aabb = this.bridge.getEntityAABB(this._aaTarget);
      if (!aabb) return false;

      const reachCfg = this.config.modules.Reach;
      const effectiveReach =
        reachCfg && reachCfg.enabled ? Math.max(baseReach, this._getEffectiveCombatReach(3.0)) : Math.min(3.0, baseReach);

      const yawRad = (q.yaw * Math.PI) / 180;
      const pitchRad = (q.pitch * Math.PI) / 180;
      const dirX = -Math.sin(yawRad) * Math.cos(pitchRad);
      const dirY = -Math.sin(pitchRad);
      const dirZ = Math.cos(yawRad) * Math.cos(pitchRad);
      const originX = pPos.x;
      const originY = pPos.y + pPos.eyeHeight;
      const originZ = pPos.z;

      const tmin = raycastAABB(originX, originY, originZ, dirX, dirY, dirZ, aabb, effectiveReach);
      if (tmin === null) return false;
      if (aaCfg.requireVisibility && !this.bridge.canSeeEntity(player, this._aaTarget)) return false;

      const attacked = this.bridge.attackEntity(this._aaTarget);
      if (attacked) {
        this.reachTelemetry.hoverDistance = tmin;
        this.reachTelemetry.lastHitDistance = tmin;
        this.notifyAttackHit(this._aaTarget);
        return true;
      }
      return false;
    }

    _isInCombatState() {
      const now = performance.now();
      return Boolean(
        this._saHasActiveTarget ||
        this._tbHasActiveTarget ||
        (this._kdLastCombatAt && now - this._kdLastCombatAt < 2500) ||
        (this._reachLastAttackAt && now - this._reachLastAttackAt < 2500)
      );
    }

    _getEffectiveCombatReach(baseRange) {
      const reachCfg = this.config.modules.Reach;
      const requested = Math.max(1.0, Math.min(6.0, Number(baseRange) || 3.0));
      if (reachCfg && reachCfg.enabled) {
        if (this._reachConditionBlocked) {
          return Math.min(3.0, requested);
        }
        const { maxReach, acCap } = this._getReachBounds(reachCfg);
        const boundedReach = Math.max(3.0, Math.min(acCap, maxReach));
        return Math.min(acCap, Math.max(Math.min(3.0, requested), boundedReach));
      }
      return Math.min(3.0, requested);
    }

    // --------------------------------------------------------------------------
    // MODULE: BACKTRACK (HISTORICAL HITBOX REWIND & LAG COMPENSATION)
    // --------------------------------------------------------------------------
    _getBacktrackProfile(cfg) {
      const mode = (cfg && cfg.anticheatMode) || "Vulcan / Grim / NCP";
      if (mode === "GrimAC") {
        return { maxDelayMs: 95, maxHoldCap: 125, maxQueueLen: 10, spacingMs: 8, syncTx: true, maxRewindDist: 0.34 };
      }
      if (mode === "Vulcan") {
        return { maxDelayMs: 95, maxHoldCap: 125, maxQueueLen: 9, spacingMs: 10, syncTx: true, maxRewindDist: 0.34 };
      }
      if (mode === "NCP") {
        return { maxDelayMs: 90, maxHoldCap: 120, maxQueueLen: 8, spacingMs: 10, syncTx: true, maxRewindDist: 0.32 };
      }
      if (mode === "Vulcan / Grim / NCP") {
        return { maxDelayMs: 90, maxHoldCap: 120, maxQueueLen: 9, spacingMs: 10, syncTx: true, maxRewindDist: 0.32 };
      }
      return { maxDelayMs: 450, maxHoldCap: 600, maxQueueLen: 48, spacingMs: 5, syncTx: false, maxRewindDist: 0.65 };
    }

    _handleBacktrackPacket(event) {
      const cfg = this.config.modules.Backtrack;
      if (!cfg || !cfg.enabled || !event) return null;
      const now = performance.now();

      if (event.type === "poslook") {
        if (this._btPacketQueue.length > 0 || this._btTxQueue.length > 0) {
          this._flushBacktrackPackets(now, true);
        }
        this._btCooldownUntil = now + 140;
        return null;
      }

      if (!this.bridge.isInWorld() || this.bridge.isScreenOpen() || now < this._btCooldownUntil) {
        if (this._btPacketQueue.length > 0 || this._btTxQueue.length > 0) {
          this._flushBacktrackPackets(now, true);
        }
        return null;
      }

      const player = this.bridge.getPlayer();
      if (!player || this.bridge.getPlayerHealth(player) <= 0) {
        if (this._btPacketQueue.length > 0 || this._btTxQueue.length > 0) {
          this._flushBacktrackPackets(now, true);
        }
        return null;
      }

      const selfHurtTime = this.bridge.num(player, ["hurtTime"], 0, "playerHurtTime");
      if (selfHurtTime >= 9) {
        if (this._btPacketQueue.length > 0 || this._btTxQueue.length > 0) {
          this._flushBacktrackPackets(now, true);
        }
        this._btCooldownUntil = now + 95;
        return null;
      }

      const prof = this._getBacktrackProfile(cfg);

      // Synchronize outgoing C0FPacketConfirmTransaction behind queued inbound entity updates
      if (event.direction === "out" && event.type === "tx") {
        if (!prof.syncTx || this._btPacketQueue.length === 0) return null;
        const lastInRelease = this._btPacketQueue[this._btPacketQueue.length - 1].releaseAt;
        const prevTxRelease =
          this._btTxQueue.length > 0 ? this._btTxQueue[this._btTxQueue.length - 1].releaseAt + prof.spacingMs : 0;
        const releaseAt = Math.max(lastInRelease, prevTxRelease);
        this._btTxQueue.push({
          releaseAt,
          send: () => {
            if (typeof event.replay === "function") {
              event.replay();
            } else if (event.packet) {
              this.bridge.sendClientPacketDirect(event.packet);
            }
          }
        });
        return { cancel: true };
      }

      if (event.direction !== "in") return null;
      if (!this._btTarget || !Number.isFinite(this._btTargetId) || !Number.isFinite(event.entityId)) return null;
      if (Math.round(event.entityId) !== Math.round(this._btTargetId)) return null;
      if (typeof event.replay !== "function") return null;

      const delayMs = Math.round(clampNumber(cfg.historyDuration, 40, prof.maxDelayMs, Math.min(120, prof.maxDelayMs)));
      const maxHoldMs = Math.round(clampNumber(cfg.maxHoldDuration, delayMs, prof.maxHoldCap, Math.min(160, prof.maxHoldCap)));

      if (this._btHoldStartAt <= 0) {
        this._btHoldStartAt = now;
        this._btHoldUntil = now + maxHoldMs;
      } else if (now >= this._btHoldUntil) {
        this._flushBacktrackPackets(now, true);
        this._btCooldownUntil = now + 45;
        return null;
      }

      if (this._btPacketQueue.length >= prof.maxQueueLen) {
        const oldest = this._btPacketQueue.shift();
        if (oldest) {
          try {
            oldest.replay();
          } catch (_) {}
        }
      }

      const hardDeadline = this._btHoldStartAt + maxHoldMs;
      let releaseAt = Math.min(hardDeadline, now + delayMs);
      if (this._btPacketQueue.length > 0) {
        const prev = this._btPacketQueue[this._btPacketQueue.length - 1];
        if (releaseAt < prev.releaseAt + 2) {
          releaseAt = Math.min(hardDeadline, prev.releaseAt + 2);
        }
      }

      this._btPacketQueue.push({
        enqueuedAt: now,
        releaseAt,
        replay: event.replay
      });
      return { cancel: true };
    }

    _ensureBacktrackHooks() {
      this.bridge.installBacktrackAttackHook(
        () => this._handleVanillaClickMouseBacktrack(),
        (entId) => {
          this._btPacketPulseEntityId = entId;
          this._btPacketPulseAt = performance.now();
        },
        (tgt) => this.notifyAttackHit(tgt)
      );
      this.bridge.setBacktrackPacketHandler((event) => this._handleBacktrackPacket(event));
    }

    _handleVanillaClickMouseBacktrack() {
      const reachCfg = this.config.modules.Reach;
      const btCfg = this.config.modules.Backtrack;
      const aaCfg = this.config.modules.AimAssist;
      const reachIntercept = Boolean(reachCfg && reachCfg.enabled && reachCfg.singleSwingSync !== false);
      const btIntercept = Boolean(btCfg && btCfg.enabled);
      const aaSilentIntercept = Boolean(aaCfg && aaCfg.enabled && aaCfg.silentAim);
      if (!reachIntercept && !btIntercept && !aaSilentIntercept) return false;
      if (!this.bridge.isInWorld() || this.bridge.isScreenOpen()) return false;
      if (this.isAutoSoupBusy()) return false;

      const player = this.bridge.getPlayer();
      if (!player || this.bridge.isUsingItem(player) || !this.bridge.canDispatchAttackSafely(this.bridge.getAdaptiveMinGapMs(42, 32)) || this.bridge.isMiningBlock()) return false;

      // Only intercept if vanilla crosshair does NOT already have a live living entity
      const hover = this.bridge.getObjectMouseOverEntity();
      if (
        hover &&
        !this.bridge.isSelfEntity(hover) &&
        this.bridge.isLivingEntity(hover) &&
        this.bridge.isEntityAlive(hover)
      ) {
        return false;
      }

      const now = performance.now();
      const swingReach = this._getSynchronizedSwingReach(player, 3.0);
      const maxReach = this._getEffectiveCombatReach(3.0);

      // 1. Extended Reach single-swing interception (Min/Max range, Chance, Condition Checks)
      if (reachIntercept && (swingReach > 3.005 || maxReach > 3.005)) {
        if (this._reachLastAttackAt && now - this._reachLastAttackAt < 65) {
          return true;
        }
        const effectiveSwingReach = swingReach > 3.005 ? swingReach : this._rollSwingCombatReach(player, 3.0);
        if (effectiveSwingReach > 3.005 && this._tryExtendedReachSwingAttack(player, reachCfg, effectiveSwingReach)) {
          return true;
        }
      }

      // 2. AimAssist Silent Aim single-swing interception
      if (aaSilentIntercept && this._tryAimAssistSilentHit(player, Math.max(maxReach, swingReach))) {
        return true;
      }

      if (!btIntercept) return false;
      if (now - this._btLastManualAttackAt < 65 || (this._reachLastAttackAt && now - this._reachLastAttackAt < 65)) return true;

      const btHit = this.findBacktrackRaycastHit(player, maxReach, true);
      if (!btHit || !btHit.entity) return false;

      const attacked = this.bridge.attackEntityWithBacktrack(btHit.entity, btHit.sample);
      if (attacked) {
        this._btLastManualAttackAt = now;
        this.reachTelemetry.hoverDistance = btHit.distance;
        this.reachTelemetry.lastHitDistance = btHit.distance;
        this.notifyAttackHit(btHit.entity);
        return true;
      }
      return false;
    }

    _isValidBacktrackTarget(player, pPos, ent, targetType, maxRange) {
      if (!ent || this.bridge.isSelfEntity(ent)) return false;
      if (!this.bridge.isEntityAlive(ent)) return false;
      if (!this.bridge.matchesEntityTargetFilter(ent, targetType)) return false;

      const aabb = this.bridge.getEntityAABB(ent);
      if (!aabb) return false;
      const dist = distanceEyeToAABB(pPos, aabb);
      return dist <= maxRange;
    }

    _selectBacktrackTarget(player, pPos, cfg) {
      const targetType = cfg.targetType || "All";
      const maxRange = clampNumber(cfg.trackingRange, 1.5, 8.0, 4.5);
      const switchMode = cfg.targetSwitching || "Crosshair Lock";

      // Single Target mode keeps current valid target until it dies or leaves range
      if (switchMode === "Single Target" && this._btTarget) {
        if (this._isValidBacktrackTarget(player, pPos, this._btTarget, targetType, maxRange)) {
          return this._btTarget;
        }
      }

      // Crosshair Lock mode checks crosshair target first (live or historical AABB)
      if (switchMode === "Crosshair Lock") {
        const hover = this.bridge.getObjectMouseOverEntity();
        if (hover && this._isValidBacktrackTarget(player, pPos, hover, targetType, maxRange)) {
          return hover;
        }
        const entities = this.getEntitiesForTick();
        const ray = raycastEntityHit(
          this.bridge,
          player,
          entities,
          maxRange,
          false,
          (ent) => this.bridge.matchesEntityTargetFilter(ent, targetType)
        );
        if (ray && ray.entity) {
          return ray.entity;
        }
        if (this._btTarget && this._isValidBacktrackTarget(player, pPos, this._btTarget, targetType, maxRange)) {
          const histHit = this.findBacktrackRaycastHit(player, maxRange, false);
          if (histHit && histHit.entity) {
            return histHit.entity;
          }
        }
      }

      // Closest valid target within Tracking Range
      const entities = this.getEntitiesForTick();
      let best = null;
      let bestDist = maxRange;

      for (let i = 0; i < entities.length; i++) {
        const ent = entities[i];
        if (!this._isValidBacktrackTarget(player, pPos, ent, targetType, maxRange)) continue;
        const aabb = this.bridge.getEntityAABB(ent);
        const d = aabb ? distanceEyeToAABB(pPos, aabb) : Infinity;
        if (d <= bestDist) {
          bestDist = d;
          best = ent;
        }
      }

      return best;
    }

    _interpolateBacktrackSample(s0, s1, alpha) {
      const t = Math.max(0, Math.min(1, alpha));
      return {
        x: s0.x + (s1.x - s0.x) * t,
        y: s0.y + (s1.y - s0.y) * t,
        z: s0.z + (s1.z - s0.z) * t,
        width: s0.width + (s1.width - s0.width) * t,
        height: s0.height + (s1.height - s0.height) * t,
        aabb: {
          minX: s0.aabb.minX + (s1.aabb.minX - s0.aabb.minX) * t,
          minY: s0.aabb.minY + (s1.aabb.minY - s0.aabb.minY) * t,
          minZ: s0.aabb.minZ + (s1.aabb.minZ - s0.aabb.minZ) * t,
          maxX: s0.aabb.maxX + (s1.aabb.maxX - s0.aabb.maxX) * t,
          maxY: s0.aabb.maxY + (s1.aabb.maxY - s0.aabb.maxY) * t,
          maxZ: s0.aabb.maxZ + (s1.aabb.maxZ - s0.aabb.maxZ) * t
        },
        yaw: s0.yaw + (s1.yaw - s0.yaw) * t,
        pitch: s0.pitch + (s1.pitch - s0.pitch) * t,
        distance: s0.distance + (s1.distance - s0.distance) * t,
        timestamp: s0.timestamp + (s1.timestamp - s0.timestamp) * t
      };
    }

    // Raycasts player's current crosshair against stored & interpolated historical AABBs
    findBacktrackRaycastHit(player, baseReach = 3.0, recordHit = true) {
      const cfg = this.config.modules.Backtrack;
      if (!cfg || !cfg.enabled || !this._btTarget || this._btHistory.length === 0) return null;

      const targetType = cfg.targetType || "All";
      if (!this.bridge.isEntityAlive(this._btTarget) || this.bridge.isSelfEntity(this._btTarget)) return null;
      if (!this.bridge.matchesEntityTargetFilter(this._btTarget, targetType)) return null;

      const p = player || this.bridge.getPlayer();
      const pPos = this.bridge.getPlayerPos(p, true);
      if (!pPos) return null;

      // Skip rewound attack dispatch while target is in server invulnerability frames
      const targetHurtTime = this.bridge.num(this._btTarget, ["hurtTime"], 0, "entHurtTime");
      if (targetHurtTime >= 9) return null;

      // Enforce server-legal combat reach (never inflated by trackingRange) so Fight.Reach cannot flag
      const reachCfg = this.config.modules.Reach;
      const reachEnabled = Boolean(reachCfg && reachCfg.enabled);
      const serverReachCap = reachEnabled
        ? Math.max(3.0, Math.min(this._getReachAnticheatCap(reachCfg), Number(reachCfg.serverLimit) || 3.04))
        : 3.0;
      const effectiveReach = Math.min(Math.max(3.0, Number(baseReach) || 3.0), serverReachCap);

      if (!this.bridge.canSeeEntity(p, this._btTarget)) return null;

      // Ensure live target is within tight server lag-compensation tolerance of legal reach
      const liveAabb = this.bridge.getEntityAABB(this._btTarget);
      if (!liveAabb) return null;
      const liveDist = distanceEyeToAABB(pPos, liveAabb);
      if (liveDist > effectiveReach + 0.16) return null;

      const liveCenterX = (liveAabb.minX + liveAabb.maxX) * 0.5;
      const liveCenterY = (liveAabb.minY + liveAabb.maxY) * 0.5;
      const liveCenterZ = (liveAabb.minZ + liveAabb.maxZ) * 0.5;

      const prof = this._getBacktrackProfile(cfg);
      const windowMs = Math.round(clampNumber(cfg.historyDuration, 40, prof.maxDelayMs, Math.min(120, prof.maxDelayMs)));

      const rot = this.bridge.getEffectiveAimRotation(p);
      const yawRad = (rot.yaw * Math.PI) / 180;
      const pitchRad = (rot.pitch * Math.PI) / 180;
      const dirX = -Math.sin(yawRad) * Math.cos(pitchRad);
      const dirY = -Math.sin(pitchRad);
      const dirZ = Math.cos(yawRad) * Math.cos(pitchRad);

      const originX = pPos.x;
      const originY = pPos.y + pPos.eyeHeight;
      const originZ = pPos.z;
      const now = performance.now();

      // Test newest-to-oldest samples and continuous interpolated sub-steps between samples
      const interpFractions = [1.0, 0.75, 0.5, 0.25];
      for (let i = this._btHistory.length - 1; i >= 0; i--) {
        const curr = this._btHistory[i];
        if (!curr || !curr.aabb) continue;
        const prev = i > 0 ? this._btHistory[i - 1] : null;
        const steps = prev && prev.aabb ? interpFractions : [1.0];

        for (let s = 0; s < steps.length; s++) {
          const frac = steps[s];
          const cand = frac >= 0.999 ? curr : this._interpolateBacktrackSample(prev, curr, frac);
          const ageMs = now - cand.timestamp;
          if (ageMs < 0 || ageMs > windowMs) continue;

          const candCx = (cand.aabb.minX + cand.aabb.maxX) * 0.5;
          const candCy = (cand.aabb.minY + cand.aabb.maxY) * 0.5;
          const candCz = (cand.aabb.minZ + cand.aabb.maxZ) * 0.5;
          const rewindShift = Math.hypot(candCx - liveCenterX, candCy - liveCenterY, candCz - liveCenterZ);
          if (rewindShift > (prof.maxRewindDist || 0.34)) continue;

          const hitDist = raycastAABB(originX, originY, originZ, dirX, dirY, dirZ, cand.aabb, effectiveReach);
          if (
            hitDist !== null &&
            hitDist <= effectiveReach &&
            !this.bridge.isRayBlockedByBlocks(originX, originY, originZ, dirX, dirY, dirZ, hitDist)
          ) {
            this._btActiveSample = cand;
            this.backtrackTelemetry.activeSample = cand;
            if (recordHit) {
              this._btLastHitAt = now;
              this._btLastHitAgeMs = Math.round(ageMs);
              this.backtrackTelemetry.lastHitAt = now;
              this.backtrackTelemetry.lastHitAgeMs = this._btLastHitAgeMs;
            }
            return {
              entity: this._btTarget,
              distance: hitDist,
              sample: cand,
              ageMs: Math.round(ageMs)
            };
          }
        }
      }

      return null;
    }

    _tickBacktrack(player, guiOpen) {
      const now = performance.now();
      const cfg = this.config.modules.Backtrack;
      if (!cfg || !cfg.enabled || guiOpen) {
        if (
          this._btTarget !== null ||
          this._btHistory.length > 0 ||
          this._btPacketQueue.length > 0 ||
          this._btTxQueue.length > 0
        ) {
          this._resetBacktrackState(true);
        }
        return;
      }

      this._ensureBacktrackHooks();

      // Release due inbound entity packets & synchronized C0F confirmations in strict FIFO order
      if (this._btPacketQueue.length > 0 || this._btTxQueue.length > 0) {
        const forceFlush =
          (this._btHoldUntil > 0 && now >= this._btHoldUntil) ||
          this.bridge.num(player, ["hurtTime"], 0, "playerHurtTime") >= 9;
        this._flushBacktrackPackets(now, forceFlush);
      }

      const pPos = this.bridge.getPlayerPos(player, true);
      if (!pPos) {
        this._resetBacktrackState(true);
        return;
      }

      const prof = this._getBacktrackProfile(cfg);
      const maxRange = clampNumber(cfg.trackingRange, 1.5, 8.0, 3.8);
      const historyDuration = Math.round(clampNumber(cfg.historyDuration, 40, prof.maxDelayMs, Math.min(120, prof.maxDelayMs)));
      const updateInterval = Math.round(clampNumber(cfg.updateInterval, 20, 250, 35));
      const maxStored = Math.round(clampNumber(cfg.maxStoredHistory, 3, 40, 8));

      const candidate = this._selectBacktrackTarget(player, pPos, cfg);
      if (!candidate) {
        if (
          this._btTarget !== null ||
          this._btHistory.length > 0 ||
          this._btPacketQueue.length > 0 ||
          this._btTxQueue.length > 0
        ) {
          this._resetBacktrackState(true);
        }
        return;
      }

      // Handle target switching cleanly by flushing buffered packets and clearing previous entity data
      if (!this._btTarget || !this.bridge.isSameEntity(this._btTarget, candidate)) {
        if (this._btPacketQueue.length > 0 || this._btTxQueue.length > 0) {
          this._flushBacktrackPackets(now, true);
        }
        this._btTarget = candidate;
        this._btTargetId = this.bridge.getEntityId(candidate);
        this._btTargetName = this.bridge.getEntityDisplayName(candidate);
        this._btHistory.length = 0;
        this._btLastSampleAt = 0;
        this._btSmoothPos = null;
        this._btActiveSample = null;
      }

      // Prune entries older than History Duration
      while (this._btHistory.length > 0 && now - this._btHistory[0].timestamp > historyDuration) {
        this._btHistory.shift();
      }

      const tPos = this.bridge.getPlayerPos(this._btTarget, false);
      const aabb = this.bridge.getEntityAABB(this._btTarget);
      if (!tPos || !aabb) {
        this._resetBacktrackState();
        return;
      }

      const dist = distanceEyeToAABB(pPos, aabb);
      if (dist > maxRange) {
        this._resetBacktrackState();
        return;
      }

      const prevSample = this._btHistory.length > 0 ? this._btHistory[this._btHistory.length - 1] : null;
      const movedDistSq = prevSample
        ? (tPos.x - prevSample.x) * (tPos.x - prevSample.x) +
          (tPos.y - prevSample.y) * (tPos.y - prevSample.y) +
          (tPos.z - prevSample.z) * (tPos.z - prevSample.z)
        : Infinity;

      // Flush stale history across teleports / ender pearls / knockback launches (> 1.35 blocks per tick)
      if (prevSample && Number.isFinite(movedDistSq) && movedDistSq > 1.8225) {
        this._btHistory.length = 0;
        this._btActiveSample = null;
      }

      const hasPacketPulse =
        Number.isFinite(this._btTargetId) &&
        this._btPacketPulseEntityId === Math.round(this._btTargetId) &&
        now - this._btPacketPulseAt <= 60;

      // Record position + AABB sample at configured Update Interval, inbound entity packet, or rapid strafe
      if (
        now - this._btLastSampleAt >= updateInterval ||
        movedDistSq >= 0.0049 ||
        hasPacketPulse ||
        this._btHistory.length === 0
      ) {
        if (hasPacketPulse) {
          this._btPacketPulseAt = 0;
        }
        const rot = this.bridge.getRotation(this._btTarget);
        const width = this.bridge.num(this._btTarget, ["width"], 0.6, "entWidth");
        const height = this.bridge.num(this._btTarget, ["height"], 1.8, "entHeight");
        this._btHistory.push({
          x: tPos.x,
          y: tPos.y,
          z: tPos.z,
          width,
          height,
          aabb: {
            minX: aabb.minX,
            minY: aabb.minY,
            minZ: aabb.minZ,
            maxX: aabb.maxX,
            maxY: aabb.maxY,
            maxZ: aabb.maxZ
          },
          yaw: rot.yaw,
          pitch: rot.pitch,
          distance: dist,
          timestamp: now
        });
        this._btLastSampleAt = now;

        if (!this._btSmoothPos) {
          this._btSmoothPos = { x: tPos.x, y: tPos.y, z: tPos.z };
        }
      }

      // Enforce Maximum Stored History cap
      while (this._btHistory.length > maxStored) {
        this._btHistory.shift();
      }

      // Keep active sample valid within current history buffer
      if (this._btActiveSample && now - this._btActiveSample.timestamp > historyDuration) {
        this._btActiveSample = null;
      }

      const oldest = this._btHistory[0];
      const latest = this._btHistory[this._btHistory.length - 1];
      const spanMs = oldest && latest ? Math.max(0, Math.round(latest.timestamp - oldest.timestamp)) : 0;
      const dx = oldest && latest ? latest.x - oldest.x : 0;
      const dy = oldest && latest ? latest.y - oldest.y : 0;
      const dz = oldest && latest ? latest.z - oldest.z : 0;
      const deltaDist = Math.sqrt(dx * dx + dy * dy + dz * dz);

      this.backtrackTelemetry.active = true;
      this.backtrackTelemetry.targetName = this._btTargetName;
      this.backtrackTelemetry.sampleCount = this._btHistory.length;
      this.backtrackTelemetry.queuedPackets = this._btPacketQueue.length;
      this.backtrackTelemetry.holdMs = this._btHoldStartAt > 0 ? Math.max(0, Math.round(now - this._btHoldStartAt)) : 0;
      this.backtrackTelemetry.spanMs = spanMs;
      this.backtrackTelemetry.distance = dist;
      this.backtrackTelemetry.latestPos = this._btSmoothPos || latest || null;
      this.backtrackTelemetry.oldestPos = oldest || null;
      this.backtrackTelemetry.activeSample = this._btActiveSample || oldest || null;
      this.backtrackTelemetry.deltaDist = deltaDist;
    }

    _updateBacktrackFrame(player, dt) {
      const cfg = this.config.modules.Backtrack;
      if (!cfg || !cfg.enabled || !this._btTarget) return;
      if (!this.bridge.isEntityAlive(this._btTarget)) {
        this._resetBacktrackState();
        return;
      }
      const tPos = this.bridge.getPlayerPos(this._btTarget, false);
      if (!tPos) return;
      if (!this._btSmoothPos) {
        this._btSmoothPos = { x: tPos.x, y: tPos.y, z: tPos.z };
      } else {
        const blend = 1 - Math.exp(-22 * dt);
        this._btSmoothPos.x += (tPos.x - this._btSmoothPos.x) * blend;
        this._btSmoothPos.y += (tPos.y - this._btSmoothPos.y) * blend;
        this._btSmoothPos.z += (tPos.z - this._btSmoothPos.z) * blend;
      }
      if (this.backtrackTelemetry.active) {
        this.backtrackTelemetry.latestPos = this._btSmoothPos;
      }
    }

    // --------------------------------------------------------------------------
    // MODULE: SAFEWALK (AUTOMATICALLY CROUCHES AT BLOCK EDGES & CORNERS)
    // --------------------------------------------------------------------------
    _computeSafewalkMovementDir(player) {
      const rot = this.bridge.getRotation(player);
      const yawRad = (rot.yaw * Math.PI) / 180;
      const fwdX = -Math.sin(yawRad);
      const fwdZ = Math.cos(yawRad);
      const leftX = Math.cos(yawRad);
      const leftZ = Math.sin(yawRad);

      let mf = this.bridge.getMoveForward(player);
      let ms = this.bridge.getMoveStrafing(player);

      if (Math.abs(mf) < 0.05) {
        mf = (this.bridge._keyState.w ? 1 : 0) - (this.bridge._keyState.s ? 1 : 0);
      }
      if (Math.abs(ms) < 0.05) {
        ms = (this.bridge._keyState.a ? 1 : 0) - (this.bridge._keyState.d ? 1 : 0);
      }

      const rawX = fwdX * mf + leftX * ms;
      const rawZ = fwdZ * mf + leftZ * ms;
      const len = Math.sqrt(rawX * rawX + rawZ * rawZ);

      return {
        moving: len > 0.05,
        forwardHeld: mf > 0.05 || this.bridge.isForwardPhysicallyHeld(),
        backwardHeld: mf < -0.05 || Boolean(this.bridge._keyState && this.bridge._keyState.s),
        strafeHeld: Math.abs(ms) > 0.05 || Boolean(this.bridge._keyState && (this.bridge._keyState.a || this.bridge._keyState.d)),
        dirX: len > 0.05 ? rawX / len : fwdX,
        dirZ: len > 0.05 ? rawZ / len : fwdZ
      };
    }

    // Fast O(1) analytical footprint-to-edge & corner distance across straddled blocks
    _measureSafewalkEdgeDistance(player, pPos, moveInfo, maxProbeDist, allowAabbFallback = true) {
      const groundY = Math.floor(pPos.y - 0.01);
      const halfW = this.bridge.num(player, ["width"], 0.6, "selfWidth") * 0.5;

      const currentlySupported = this.bridge.hasGroundSupportAt(player, pPos.x, pPos.y, pPos.z, halfW, allowAabbFallback);
      if (currentlySupported === null) return null;
      if (currentlySupported === false) {
        return 0.0;
      }

      const eps = 0.015;
      const footMinX = pPos.x - halfW;
      const footMaxX = pPos.x + halfW;
      const footMinZ = pPos.z - halfW;
      const footMaxZ = pPos.z + halfW;

      const minBx = Math.floor(footMinX + eps);
      const maxBx = Math.floor(footMaxX - eps);
      const minBz = Math.floor(footMinZ + eps);
      const maxBz = Math.floor(footMaxZ - eps);
      let minEdgeDist = Infinity;

      // Check all blocks under and bordering the player's current footprint perimeter
      for (let bx = minBx - 1; bx <= maxBx + 1; bx++) {
        for (let bz = minBz - 1; bz <= maxBz + 1; bz++) {
          const solid = this.bridge.isBlockSolidAt(bx, groundY, bz);
          if (solid === false) {
            const distX = bx < minBx
              ? Math.max(0, footMinX - (bx + 1))
              : bx > maxBx
              ? Math.max(0, bx - footMaxX)
              : 0;
            const distZ = bz < minBz
              ? Math.max(0, footMinZ - (bz + 1))
              : bz > maxBz
              ? Math.max(0, bz - footMaxZ)
              : 0;

            const edgeDist = (bx < minBx || bx > maxBx) && (bz < minBz || bz > maxBz)
              ? Math.hypot(distX, distZ)
              : (bx < minBx || bx > maxBx)
              ? distX
              : distZ;

            if (edgeDist < minEdgeDist) {
              minEdgeDist = Math.max(0, Number(edgeDist.toFixed(4)));
            }
          }
        }
      }

      // Multi-step velocity & input lookahead along active movement vector (prevents sprint-bridging overshoots)
      if (moveInfo && moveInfo.moving) {
        const probeD = Math.max(0.08, maxProbeDist);
        const steps = [0.35, 0.70, 1.0];
        for (let s = 0; s < steps.length; s++) {
          const d = probeD * steps[s];
          const sup = this.bridge.hasGroundSupportAt(
            player,
            pPos.x + moveInfo.dirX * d,
            pPos.y,
            pPos.z + moveInfo.dirZ * d,
            halfW,
            allowAabbFallback
          );
          if (sup === false) {
            minEdgeDist = Math.min(minEdgeDist, Number((d * 0.75).toFixed(4)));
            break;
          }
        }
      }

      return minEdgeDist;
    }

    _tickSafewalk(player, guiOpen) {
      if (this.isScaffoldControllingSneak()) {
        if (this._swSneaking || this.safewalkTelemetry.active) {
          this._swSneaking = false;
          this._swSneakHoldUntil = 0;
          this.safewalkTelemetry.active = false;
          this.safewalkTelemetry.status = "Scaffold Yield";
          this.safewalkTelemetry.sneaking = false;
        }
        return;
      }
      const cfg = this.config.modules.Safewalk;
      if (!cfg || !cfg.enabled || guiOpen || this.bridge.isScreenOpen()) {
        if (this._swSneaking || this.safewalkTelemetry.active) {
          this._resetSafewalkState();
        }
        return;
      }

      if (!this.bridge.isEntityAlive(player)) {
        if (this._swSneaking) {
          this._resetSafewalkState();
        }
        return;
      }

      this.bridge._ensureSafewalkInputHook(player);

      const moveInfo = this._computeSafewalkMovementDir(player);
      if (cfg.requireForward && !moveInfo.forwardHeld && !moveInfo.backwardHeld && !moveInfo.strafeHeld) {
        if (this._swSneaking) {
          this._resetSafewalkState();
        }
        this.safewalkTelemetry.active = false;
        this.safewalkTelemetry.status = "Waiting Forward";
        this.safewalkTelemetry.edgeDist = null;
        this.safewalkTelemetry.sneaking = false;
        return;
      }

      const pPos = this.bridge.getPlayerPos(player, true);
      if (!pPos) return;

      const now = performance.now();
      const baseCrouchDist = clampNumber(cfg.crouchDistance, 0.05, 0.50, 0.25);
      const onGround = this.bridge.bool(player, ["onGround"], true, "onGround");
      const fallDist = this.bridge.num(player, ["fallDistance"], 0, "fallDistance");
      const nearGroundLevel = onGround || fallDist < 0.65;

      const mx = this.bridge.num(player, ["motionX"], 0, "motionX");
      const mz = this.bridge.num(player, ["motionZ"], 0, "motionZ");
      const velLen = Math.sqrt(mx * mx + mz * mz);
      // Dynamically expand lookahead by 1 tick of horizontal velocity so sprinting never overshoots an edge
      const crouchDist = Math.min(0.65, baseCrouchDist + Math.min(0.28, velLen * 1.15));
      const effectiveMove = moveInfo.moving
        ? moveInfo
        : velLen > 0.012
        ? { moving: true, forwardHeld: moveInfo.forwardHeld, dirX: mx / velLen, dirZ: mz / velLen }
        : moveInfo;

      const edgeDist = this._measureSafewalkEdgeDistance(player, pPos, effectiveMove, crouchDist);
      this.safewalkTelemetry.edgeDist = edgeDist !== null && Number.isFinite(edgeDist) ? edgeDist : null;

      const wantsCrouch =
        nearGroundLevel &&
        edgeDist !== null &&
        Number.isFinite(edgeDist) &&
        edgeDist <= crouchDist + 1e-3;

      if (wantsCrouch) {
        this._swSneakHoldUntil = now + 115;
        this._swSneaking = true;
        this.bridge.setSneaking(player, true);
      } else if (this._swSneaking && now < this._swSneakHoldUntil) {
        this.bridge.setSneaking(player, true);
      } else if (this._swSneaking) {
        this._swSneaking = false;
        this.bridge.setSneaking(player, false);
      }

      this.safewalkTelemetry.sneaking = this._swSneaking;
      this.safewalkTelemetry.active = this._swSneaking;
      this.safewalkTelemetry.status = this._swSneaking ? "Crouching Corner" : "Ready";
    }

    // --------------------------------------------------------------------------
    // MODULE: SCAFFOLD (NORMAL GODBRIDGE + LEGIT SPEED BRIDGE + SILENT ROTATIONS)
    // --------------------------------------------------------------------------
    _getScaffoldAnticheatProfile(cfg) {
      const ac = (cfg && cfg.anticheatMode) || "GrimAC";
      if (ac === "GrimAC") {
        return {
          mode: "GrimAC",
          quantMode: "GrimAC",
          maxStepMul: 0.78,
          alignTol: 9.5,
          minPlaceGapMs: 35,
          maxRange: 4.35
        };
      }
      if (ac === "Vulcan") {
        return {
          mode: "Vulcan",
          quantMode: "Vulcan / NCP",
          maxStepMul: 0.82,
          alignTol: 10.5,
          minPlaceGapMs: 40,
          maxRange: 4.35
        };
      }
      if (ac === "NCP") {
        return {
          mode: "NCP",
          quantMode: "Vulcan / NCP",
          maxStepMul: 0.85,
          alignTol: 10.5,
          minPlaceGapMs: 45,
          maxRange: 4.25
        };
      }
      if (ac === "Custom") {
        return {
          mode: "Custom",
          quantMode: "Standard",
          maxStepMul: 1.0,
          alignTol: 12.0,
          minPlaceGapMs: 0,
          maxRange: 4.50
        };
      }
      return {
        mode: "Vulcan / Grim / NCP",
        quantMode: "GrimAC",
        maxStepMul: 0.78,
        alignTol: 9.5,
        minPlaceGapMs: 40,
        maxRange: 4.30
      };
    }

    _stepScaffoldRotation(player, curRot, targetAngles, cfg, profile, plan = null) {
      const rotMode = (cfg && cfg.rotationMode) || "Silent";
      const baseSpeed = Math.max(20, Math.min(180, Number(cfg.rotationSpeed) || 135));
      const maxStep = baseSpeed * profile.maxStepMul;

      const startYaw = Number.isFinite(this._scSilentYaw) ? this._scSilentYaw : curRot.yaw;
      const startPitch = Number.isFinite(this._scSilentPitch) ? this._scSilentPitch : curRot.pitch;

      const diffYaw = wrapDegrees(targetAngles.yaw - startYaw);
      const diffPitch = Math.max(-90, Math.min(90, targetAngles.pitch)) - startPitch;

      const stepYaw = Math.max(-maxStep, Math.min(maxStep, diffYaw));
      const stepPitch = Math.max(-maxStep, Math.min(maxStep, diffPitch));

      const rawNextYaw = startYaw + stepYaw;
      const rawNextPitch = Math.max(-90, Math.min(90, startPitch + stepPitch));

      let q = this.bridge.quantizeSilentRotation(
        rawNextYaw,
        rawNextPitch,
        startYaw,
        startPitch,
        profile.quantMode
      );
      if (
        rotMode === "Silent" &&
        plan &&
        !plan.primerOnly &&
        plan.eye &&
        profile.quantMode !== "Standard" &&
        typeof this._scRayHitsFace === "function"
      ) {
        const hitOk = (ty, tp) => {
          const h = this._scRayHitsFace(plan.eye, ty, tp, plan.sx, plan.sy, plan.sz, profile.maxRange);
          return Boolean(h && h.nx === plan.nx && h.ny === plan.ny && h.nz === plan.nz);
        };
        if (!hitOk(q.yaw, q.pitch)) {
          const f32 = typeof Math.fround === "function" ? Math.fround : (v) => v;
          const gcd = f32(Math.max(1e-4, this.bridge.getMouseSensitivityGCD()));
          const nearYaw = Math.abs(wrapDegrees(targetAngles.yaw - q.yaw));
          const nearPitch = Math.abs(Math.max(-90, Math.min(90, targetAngles.pitch)) - q.pitch);
          const snapTol = Math.max(2.5, gcd * 3.0);
          if (nearYaw <= snapTol && nearPitch <= snapTol) {
            const refY = f32(startYaw);
            const refP = f32(startPitch);
            const baseSY = Math.round(wrapDegrees(rawNextYaw - refY) / gcd);
            const baseSP = Math.round((rawNextPitch - refP) / gcd);
            const offsets = [
              [0, -1], [0, 1], [0, -2], [0, 2],
              [-1, 0], [1, 0], [-1, -1], [-1, 1], [1, -1], [1, 1]
            ];
            for (let oi = 0; oi < offsets.length; oi++) {
              const oy = offsets[oi][0];
              const op = offsets[oi][1];
              const cYaw = f32(refY + f32((baseSY + oy) * gcd));
              const cPitch = f32(refP + f32((baseSP + op) * gcd));
              if (cPitch < -90 || cPitch > 90) continue;
              if (Math.abs(wrapDegrees(cYaw - startYaw)) > maxStep + 1e-4) continue;
              if (Math.abs(cPitch - startPitch) > maxStep + 1e-4) continue;
              if (hitOk(cYaw, cPitch)) {
                q = { yaw: cYaw, pitch: cPitch };
                break;
              }
            }
          }
        }
      }
      this._scSilentYaw = q.yaw;
      this._scSilentPitch = q.pitch;

      if (rotMode === "Silent") {
        if (
          !this._saHasActiveTarget &&
          this._saSilentYaw === null &&
          !(this.config.modules.AimAssist && this.config.modules.AimAssist.enabled && this.config.modules.AimAssist.silentAim && this._aaTarget)
        ) {
          this.bridge.setSilentRotation(q.yaw, q.pitch, curRot.yaw, curRot.pitch, profile.quantMode, true);
        }
      } else {
        if (
          !this._saHasActiveTarget &&
          this._saSilentYaw === null &&
          !(this.config.modules.AimAssist && this.config.modules.AimAssist.enabled && this.config.modules.AimAssist.silentAim && (this._aaTarget || this._aaSilentYaw !== null))
        ) {
          this.bridge.clearSilentRotation();
        }
        this.bridge.setRotation(player, q.yaw, q.pitch);
      }

      const remYaw = Math.abs(wrapDegrees(targetAngles.yaw - q.yaw));
      const remPitch = Math.abs(targetAngles.pitch - q.pitch);
      return remYaw <= profile.alignTol && remPitch <= profile.alignTol;
    }

    _unwindScaffoldRotation(curRot, cfg, profile) {
      if (this._scSilentYaw === null || this._scSilentPitch === null) return;
      const rotMode = (cfg && cfg.rotationMode) || "Silent";
      if (
        rotMode !== "Silent" ||
        this._saHasActiveTarget ||
        this._saSilentYaw !== null
      ) {
        this._scSilentYaw = null;
        this._scSilentPitch = null;
        return;
      }

      const retYaw = wrapDegrees(curRot.yaw - this._scSilentYaw);
      const retPitch = curRot.pitch - this._scSilentPitch;
      const maxRetStep = Math.max(20, Math.min(180, Number(cfg.rotationSpeed) || 135)) * profile.maxStepMul;

      if (Math.abs(retYaw) <= maxRetStep && Math.abs(retPitch) <= maxRetStep) {
        this._scSilentYaw = null;
        this._scSilentPitch = null;
        const aaOwnsSilent = Boolean(
          this.config.modules.AimAssist &&
          this.config.modules.AimAssist.enabled &&
          this.config.modules.AimAssist.silentAim &&
          (this._aaTarget || this._aaSilentYaw !== null)
        );
        if (!aaOwnsSilent) {
          this.bridge.clearSilentRotation();
        }
        return;
      }

      const rawNextY = this._scSilentYaw + Math.max(-maxRetStep, Math.min(maxRetStep, retYaw));
      const rawNextP = Math.max(-90, Math.min(90, this._scSilentPitch + Math.max(-maxRetStep, Math.min(maxRetStep, retPitch))));
      const qRet = this.bridge.quantizeSilentRotation(
        rawNextY,
        rawNextP,
        this._scSilentYaw,
        this._scSilentPitch,
        profile.quantMode
      );
      this._scSilentYaw = qRet.yaw;
      this._scSilentPitch = qRet.pitch;
      this.bridge.setSilentRotation(qRet.yaw, qRet.pitch, curRot.yaw, curRot.pitch, profile.quantMode, true);
    }

    _findSupportPlacementForTarget(player, pPos, tx, ty, tz, moveDirX, moveDirZ, maxRange, swingClient) {
      if (this.bridge.isBlockSolidAt(tx, ty, tz) === true) return null;

      // Candidate supporting faces ordered by horizontal proximity & bridge direction
      const neighbors = [
        { sx: tx - 1, sy: ty, sz: tz, side: 5 }, // attach to EAST face of West block
        { sx: tx + 1, sy: ty, sz: tz, side: 4 }, // attach to WEST face of East block
        { sx: tx, sy: ty, sz: tz - 1, side: 3 }, // attach to SOUTH face of North block
        { sx: tx, sy: ty, sz: tz + 1, side: 2 }, // attach to NORTH face of South block
        { sx: tx, sy: ty - 1, sz: tz, side: 1 }, // attach to TOP face of Below block
        { sx: tx, sy: ty + 1, sz: tz, side: 0 }  // attach to BOTTOM face of Above block
      ];

      neighbors.sort((a, b) => {
        const horizA = a.sy === ty ? 0 : 1;
        const horizB = b.sy === ty ? 0 : 1;
        if (horizA !== horizB) return horizA - horizB;
        const da = (a.sx + 0.5 - pPos.x) * (a.sx + 0.5 - pPos.x) + (a.sz + 0.5 - pPos.z) * (a.sz + 0.5 - pPos.z);
        const db = (b.sx + 0.5 - pPos.x) * (b.sx + 0.5 - pPos.x) + (b.sz + 0.5 - pPos.z) * (b.sz + 0.5 - pPos.z);
        const alignA = (a.sx - tx) * moveDirX + (a.sz - tz) * moveDirZ;
        const alignB = (b.sx - tx) * moveDirX + (b.sz - tz) * moveDirZ;
        return (da + alignA * 0.45) - (db + alignB * 0.45);
      });

      for (let i = 0; i < neighbors.length; i++) {
        const n = neighbors[i];
        if (this.bridge.isBlockSolidAt(n.sx, n.sy, n.sz) === true) {
          const placement = this.bridge.buildSupportPlacement(player, n.sx, n.sy, n.sz, n.side, maxRange, swingClient);
          if (placement) return placement;
        }
      }

      return null;
    }

    _findScaffoldPlacement(player, pPos, cfg, profile, moveInfo, isTowering) {
      const swingClient = cfg.swingMode !== "Packet";
      const onGround = this.bridge.bool(player, ["onGround"], true, "onGround");
      const rawGroundY = Math.floor(pPos.y - 0.01);

      let targetY = rawGroundY;
      if (isTowering) {
        targetY = Math.floor(pPos.y - 0.12);
        this._scLockedY = targetY;
      } else if (cfg.keepY && moveInfo.moving) {
        if (onGround) {
          this._scLockedY = rawGroundY;
        } else if (
          typeof this._scLockedY === "number" &&
          pPos.y >= this._scLockedY + 0.85 &&
          pPos.y - this._scLockedY <= 3.2
        ) {
          targetY = this._scLockedY;
        }
      } else if (onGround) {
        this._scLockedY = rawGroundY;
      }

      const candidates = [];
      const seen = new Set();
      const pushCandidate = (bx, by, bz) => {
        const ix = Math.floor(bx);
        const iy = Math.floor(by);
        const iz = Math.floor(bz);
        const k = `${ix},${iy},${iz}`;
        if (!seen.has(k)) {
          seen.add(k);
          candidates.push({ tx: ix, ty: iy, tz: iz });
        }
      };

      // 1. Direct block beneath player feet & hitbox corners (essential for straight, diagonal, strafe & backwards bridging)
      pushCandidate(pPos.x, targetY, pPos.z);
      const footOffsets = [
        [0.25, 0.25], [-0.25, 0.25], [0.25, -0.25], [-0.25, -0.25]
      ];
      for (let f = 0; f < footOffsets.length; f++) {
        pushCandidate(pPos.x + footOffsets[f][0], targetY, pPos.z + footOffsets[f][1]);
      }

      // 2. Leading hitbox edge & proactive lookahead along active movement direction
      if (moveInfo.moving && !isTowering) {
        const isGodbridge = cfg.mode === "Normal";
        const lookaheads = isGodbridge ? [0.20, 0.42, 0.66, 0.85] : [0.16, 0.34, 0.54, 0.72];
        for (let i = 0; i < lookaheads.length; i++) {
          const d = lookaheads[i];
          const lx = pPos.x + moveInfo.dirX * d;
          const lz = pPos.z + moveInfo.dirZ * d;
          pushCandidate(lx, targetY, lz);
          pushCandidate(lx - moveInfo.dirZ * 0.20, targetY, lz + moveInfo.dirX * 0.20);
          pushCandidate(lx + moveInfo.dirZ * 0.20, targetY, lz - moveInfo.dirX * 0.20);
        }
        const fallDist = this.bridge.num(player, ["fallDistance"], 0, "fallDistance");
        if (!onGround && !cfg.keepY && fallDist > 0.12 && targetY > 1) {
          pushCandidate(pPos.x, targetY - 1, pPos.z);
          pushCandidate(pPos.x + moveInfo.dirX * 0.35, targetY - 1, pPos.z + moveInfo.dirZ * 0.35);
        }
      } else if (!isTowering) {
        const edgeProbes = [
          [0.32, 0], [-0.32, 0], [0, 0.32], [0, -0.32]
        ];
        for (let i = 0; i < edgeProbes.length; i++) {
          pushCandidate(pPos.x + edgeProbes[i][0], targetY, pPos.z + edgeProbes[i][1]);
        }
      }

      for (let i = 0; i < candidates.length; i++) {
        const c = candidates[i];
        if (this.bridge.isBlockSolidAt(c.tx, c.ty, c.tz) === false) {
          const direct = this._findSupportPlacementForTarget(
            player,
            pPos,
            c.tx,
            c.ty,
            c.tz,
            moveInfo.dirX,
            moveInfo.dirZ,
            profile.maxRange,
            swingClient
          );
          if (direct) return direct;

          // Diagonal / corner gap bridge-connector fallback across leading movement candidates
          if (i <= 2 && !isTowering) {
            const diagOffsets = [
              [-1, 0], [1, 0], [0, -1], [0, 1],
              [-1, -1], [-1, 1], [1, -1], [1, 1]
            ];
            for (let j = 0; j < diagOffsets.length; j++) {
              const ax = c.tx + diagOffsets[j][0];
              const az = c.tz + diagOffsets[j][1];
              if (this.bridge.isBlockSolidAt(ax, c.ty, az) === false) {
                const connector = this._findSupportPlacementForTarget(
                  player,
                  pPos,
                  ax,
                  c.ty,
                  az,
                  moveInfo.dirX,
                  moveInfo.dirZ,
                  profile.maxRange,
                  swingClient
                );
                if (connector) return connector;
              }
            }
          }
        }
      }

      // Crosshair fallback when player manually aims at a valid bridge edge face
      const lookPlace = this.bridge.getLookingBlockPlacement(player, profile.maxRange);
      if (lookPlace && lookPlace.targetY === targetY) {
        return lookPlace;
      }

      // Cold-start rotation primer: if world BlockPos queries returned null before any block was hovered,
      // compute downward bridge-edge head angles beneath trailing foot so raycast immediately locks onto the supporting block
      if (this.bridge._isNullObject(this.bridge._seedBlockPos)) {
        const backX = moveInfo.moving ? -moveInfo.dirX : 0;
        const backZ = moveInfo.moving ? -moveInfo.dirZ : 0;
        const aimPt = {
          x: Math.floor(pPos.x + backX * 0.35) + 0.5 - backX * 0.42,
          y: targetY + 0.85,
          z: Math.floor(pPos.z + backZ * 0.35) + 0.5 - backZ * 0.42
        };
        const primerAngles = computeAnglesToPoint(pPos, aimPt);
        if (Number.isFinite(primerAngles.yaw) && Number.isFinite(primerAngles.pitch)) {
          return {
            supportX: Math.floor(aimPt.x),
            supportY: targetY,
            supportZ: Math.floor(aimPt.z),
            targetX: Math.floor(pPos.x),
            targetY,
            targetZ: Math.floor(pPos.z),
            blockPos: null,
            sideHit: null,
            sideIndex: 1,
            hitVec: null,
            hitX: aimPt.x,
            hitY: aimPt.y,
            hitZ: aimPt.z,
            angles: primerAngles,
            swingClient,
            fromCrosshair: false,
            primerOnly: true
          };
        }
      }

      return null;
    }

    // Lightweight render-frame helper: slot readiness + O(1) edge crouch without heavy AABB collision queries
    // Scaffold-local block cache: solid blocks stay valid ~600ms, air ~60ms, own placements are marked at once.
    // Reads physical WASD keys relative to camera yaw so MoveFix during silent rotations never inverts bridge direction.
    _computeScaffoldMovementDir(player) {
      const rot = this.bridge.getRotation(player);
      const camYawRad = (rot.yaw * Math.PI) / 180;
      const fwdX = -Math.sin(camYawRad);
      const fwdZ = Math.cos(camYawRad);
      const ks = this.bridge._keyState || {};
      const kw = ks.w ? 1 : 0;
      const ksKey = ks.s ? 1 : 0;
      const ka = ks.a ? 1 : 0;
      const kd = ks.d ? 1 : 0;
      const kmf = kw - ksKey;
      const kms = ka - kd;

      let mf = kmf;
      let ms = kms;
      let basisYawRad = camYawRad;
      const usingPhysKeys = kmf !== 0 || kms !== 0;

      if (!usingPhysKeys) {
        const mx = this.bridge.num(player, ["motionX"], 0, "motionX");
        const mz = this.bridge.num(player, ["motionZ"], 0, "motionZ");
        const velLen = Math.sqrt(mx * mx + mz * mz);
        if (velLen > 0.012) {
          return {
            moving: true,
            forwardHeld: this.bridge.isForwardPhysicallyHeld(),
            backwardHeld: Boolean(ks.s),
            strafeHeld: Boolean(ks.a || ks.d),
            dirX: mx / velLen,
            dirZ: mz / velLen
          };
        }
        mf = this.bridge.getMoveForward(player);
        ms = this.bridge.getMoveStrafing(player);
        if (this.bridge._silentRotActive && Number.isFinite(this.bridge._silentYaw)) {
          basisYawRad = (this.bridge._silentYaw * Math.PI) / 180;
        }
      }

      const bFwdX = -Math.sin(basisYawRad);
      const bFwdZ = Math.cos(basisYawRad);
      const bLeftX = Math.cos(basisYawRad);
      const bLeftZ = Math.sin(basisYawRad);
      const rawX = bFwdX * mf + bLeftX * ms;
      const rawZ = bFwdZ * mf + bLeftZ * ms;
      const len = Math.sqrt(rawX * rawX + rawZ * rawZ);

      return {
        moving: len > 0.05,
        forwardHeld: kw > 0 || (!usingPhysKeys && this.bridge.isForwardPhysicallyHeld()),
        backwardHeld: ksKey > 0 || (!usingPhysKeys && mf < -0.05),
        strafeHeld: ka > 0 || kd > 0 || (!usingPhysKeys && Math.abs(ms) > 0.05),
        dirX: len > 0.05 ? rawX / len : fwdX,
        dirZ: len > 0.05 ? rawZ / len : fwdZ
      };
    }

    _scFaceKey(sx, sy, sz, nx, ny, nz) {
      return sx + "," + sy + "," + sz + "," + nx + "," + ny + "," + nz;
    }

    _scIsBadFace(sx, sy, sz, nx, ny, nz, now) {
      const m = this._scBadFaces;
      if (!m || m.size === 0) return false;
      const k = this._scFaceKey(sx, sy, sz, nx, ny, nz);
      const until = m.get(k);
      if (!until) return false;
      if (until <= now) {
        m.delete(k);
        return false;
      }
      return true;
    }

    _scMarkBadFace(sx, sy, sz, nx, ny, nz, now, durationMs = 180) {
      let m = this._scBadFaces;
      if (!m) m = this._scBadFaces = new Map();
      if (m.size >= 48) {
        for (const [oldK, oldUntil] of m.entries()) {
          if (oldUntil <= now) m.delete(oldK);
        }
        if (m.size >= 48) m.clear();
      }
      m.set(this._scFaceKey(sx, sy, sz, nx, ny, nz), now + durationMs);
    }

    // Computes pre-aim angles positioned mid-way past the block edge so server rotation is already synced when crossing.
    _scPreAimAngles(plan, pPos) {
      if (!plan || plan.ny !== 0) return plan ? plan.angles : null;
      const eyeH = Number.isFinite(pPos.eyeHeight) ? pPos.eyeHeight : 1.62;
      const aimFrom = Object.assign({}, pPos, {
        x: plan.nx !== 0 ? plan.px + plan.nx * 0.19 : pPos.x,
        z: plan.nz !== 0 ? plan.pz + plan.nz * 0.19 : pPos.z,
        eyeHeight: eyeH
      });
      const ang = computeAnglesToPoint(aimFrom, { x: plan.px, y: plan.py, z: plan.pz });
      return Number.isFinite(ang.yaw) && Number.isFinite(ang.pitch) ? ang : plan.angles;
    }

    _scSolid(x, y, z) {
      let c = this._scBlockCache;
      const now = this._scNow || performance.now();
      if (!c) {
        c = this._scBlockCache = new Map();
      } else if (c.size >= 400) {
        let drop = 64;
        for (const oldKey of c.keys()) {
          c.delete(oldKey);
          if (--drop <= 0) break;
        }
      }
      const k = x + "," + y + "," + z;
      const e = c.get(k);
      if (e && e.until > now) return e.v;
      let v = false;
      try { v = this.bridge.isBlockSolidAt(x, y, z) === true; } catch (_) {}
      c.set(k, { v, until: now + (v ? 400 : 25) });
      return v;
    }

    _scMarkSolid(x, y, z) {
      if (!this._scBlockCache) this._scBlockCache = new Map();
      this._scBlockCache.set(x + "," + y + "," + z, { v: true, until: (this._scNow || performance.now()) + 1000 });
    }

    _tickScaffoldFrame(player, guiOpen) {
      const cfg = this.config.modules.Scaffold;
      if (!cfg || !cfg.enabled || guiOpen || this.bridge.isScreenOpen() || this.isAutoSoupBusy()) return;
      if (this._saHasActiveTarget || this._saSilentYaw !== null) return;
      const now = performance.now();
      this._scNow = now;
      const mode = cfg.mode || "Legit";
      const scan = this._scLastHotbarScan;
      if (!scan || scan.totalBlocks <= 0 || scan.bestSlot === -1) return;
      if (!scan.currentIsBlock && !cfg.autoSwitch) return;
      const pPos = this.bridge.getPlayerPos(player, true);
      if (!pPos) return;
      const mx = this.bridge.num(player, ["motionX"], 0, "motionX");
      const mz = this.bridge.num(player, ["motionZ"], 0, "motionZ");
      const velLen = Math.sqrt(mx * mx + mz * mz);
      const moveInfo = this._computeScaffoldMovementDir(player);
      const move = moveInfo.moving
        ? moveInfo
        : velLen > 0.012
        ? { moving: true, forwardHeld: moveInfo.forwardHeld, dirX: mx / velLen, dirZ: mz / velLen }
        : moveInfo;
      const onGroundNow = this.bridge.bool(player, ["onGround"], true, "onGround");
      this._scOnGround = onGroundNow;
      const isTowering = cfg.towerMode !== "None" && this.bridge.isJumpPhysicallyHeld() && !move.moving && velLen < 0.14;

      if (mode === "Legit" && !isTowering && onGroundNow && move.moving) {
        const feetY = Math.floor(pPos.y - 0.01);
        const curBx = Math.floor(pPos.x);
        const curBz = Math.floor(pPos.z);
        const centerSolid = this._scSolid(curBx, feetY, curBz);
        let nearEdge = !centerSolid;
        if (!nearEdge) {
          const leadBx = Math.floor(pPos.x + move.dirX * 0.15);
          const leadBz = Math.floor(pPos.z + move.dirZ * 0.15);
          if ((leadBx !== curBx || leadBz !== curBz) && !this._scSolid(leadBx, feetY, leadBz)) nearEdge = true;
        }
        const wantSneak = nearEdge && now >= (this._scSneakReleaseAt || 0);
        if (wantSneak && !this._scSneaking) {
          this._scSneaking = true;
          this._scSneakSetAt = now;
          this.bridge.setSneaking(player, true);
        }
        return;
      }

      if (mode !== "Normal" || (cfg.rotationMode || "Silent") !== "Silent") return;
      const profile = this._getScaffoldAnticheatProfile(cfg);
      const curRot = this.bridge.getRotation(player);
      if (!curRot) return;
      const pPred = Object.assign({}, pPos, { x: pPos.x + mx * 1.05, z: pPos.z + mz * 1.05 });
      let plan = null;
      const lp = this._scLastPlan;
      if (lp && now - lp.at < 320 && now - lp.since < 1500 && !isTowering) {
        plan = this._scPlanPlacement(player, pPred, move, cfg, profile, isTowering, false, lp);
      }
      if (!plan) plan = this._scPlanPlacement(player, pPred, move, cfg, profile, isTowering);
      if (!plan && move.moving && !isTowering) {
        const pre = this._scPlanPlacement(player, pPred, move, cfg, profile, isTowering, true);
        if (pre) {
          this._scAimSilent(player, curRot, this._scPreAimAngles(pre, pPos), cfg, profile);
        }
        return;
      }
      if (!plan || plan.primerOnly) return;
      if (!lp || lp.tx !== plan.tx || lp.ty !== plan.ty || lp.tz !== plan.tz || lp.sx !== plan.sx || lp.sz !== plan.sz || lp.nx !== plan.nx || lp.nz !== plan.nz || lp.ny !== plan.ny) {
        this._scLastPlan = { tx: plan.tx, ty: plan.ty, tz: plan.tz, sx: plan.sx, sy: plan.sy, sz: plan.sz, nx: plan.nx, ny: plan.ny, nz: plan.nz, at: now, since: now };
      } else {
        lp.at = now;
      }
      this._scLastPlanAt = now;
      this._scHasActivePlacement = true;
      const canPlaceNow = this._scRebasePlanToActualEye(plan, pPos);
      if (!canPlaceNow) {
        // Real eye has not cleared the block edge yet: only pre-aim so server rotation is ready on the exact crossing frame.
        this._scAimSilent(player, curRot, this._scPreAimAngles(plan, pPos), cfg, profile);
        return;
      }
      if (now < (this._scNextPlaceAt || 0)) {
        // Keep silent angles aligned during post-place cooldown without clicking early.
        const hy = this._scSilentYaw;
        const hp = this._scSilentPitch;
        const heldOk =
          Number.isFinite(hy) && Number.isFinite(hp) && this.bridge._silentRotActive &&
          !this._saHasActiveTarget && this._saSilentYaw === null &&
          (() => {
            const h = this._scRayHitsFace(plan.eye, hy, hp, plan.sx, plan.sy, plan.sz, profile.maxRange);
            return Boolean(h && h.nx === plan.nx && h.ny === plan.ny && h.nz === plan.nz);
          })();
        if (!heldOk) this._scAimSilent(player, curRot, plan.angles, cfg, profile, plan);
        return;
      }
      if (profile.mode !== "Custom") {
        const key = plan.tx + "," + plan.ty + "," + plan.tz;
        const prevTries = this._scPending && this._scPending.key === key ? this._scPending.tries : 0;
        const retryGap = Math.max(16, Math.min(Math.round((profile.minPlaceGapMs || 35) * 0.5), 25));
        if (prevTries > 0 && now - (this._scLastFramePlaceAt || 0) < retryGap) return;
      }
      this._scSilentPlace(player, curRot, plan, cfg, profile, mode, isTowering, now, mx, mz);
      return;
    }

    _tickScaffoldFrameLegacyUnused(player, guiOpen) {
      const cfg = this.config.modules.Scaffold;
      if (!cfg || !cfg.enabled || guiOpen || this.bridge.isScreenOpen() || this.isAutoSoupBusy()) {
        return;
      }

      const now = performance.now();
      const mode = cfg.mode || "Legit";
      this.scaffoldTelemetry.mode = mode;

      const pickerMode = cfg.blockPicker || "Current First";
      const curSlot = this.bridge.getCurrentHotbarSlot(player);
      let scan = this._scLastHotbarScan;
      if (
        !scan ||
        this._scLastHotbarScanSlot !== curSlot ||
        this._scLastHotbarScanPicker !== pickerMode ||
        now - (this._scLastHotbarScanAt || 0) >= 1000
      ) {
        scan = this.bridge.scanHotbarBlocks(player, pickerMode);
        this._scLastHotbarScan = scan;
        this._scLastHotbarScanAt = now;
        this._scLastHotbarScanSlot = curSlot;
        this._scLastHotbarScanPicker = pickerMode;
      }
      this.scaffoldTelemetry.blocks = scan.totalBlocks;
      if (scan.totalBlocks <= 0 || scan.bestSlot === -1) return;

      if (cfg.autoSwitch && scan.currentSlot !== scan.bestSlot) {
        if (!scan.currentIsBlock || pickerMode === "Largest Stack") {
          if (this._scOriginalSlot === null) {
            this._scOriginalSlot = scan.currentSlot;
          }
          this.bridge.setHotbarSlot(scan.bestSlot, player);
          this._scLastHotbarScanAt = 0;
        }
      } else if (!scan.currentIsBlock && !cfg.autoSwitch) {
        return;
      }

      if (mode !== "Legit") return;

      const pPos = this.bridge.getPlayerPos(player, true);
      if (!pPos) return;

      const moveInfo = this._computeSafewalkMovementDir(player);
      const mx = this.bridge.num(player, ["motionX"], 0, "motionX");
      const mz = this.bridge.num(player, ["motionZ"], 0, "motionZ");
      const velLen = Math.sqrt(mx * mx + mz * mz);
      const effectiveMove = moveInfo.moving
        ? moveInfo
        : velLen > 0.012
        ? { moving: true, forwardHeld: moveInfo.forwardHeld, dirX: mx / velLen, dirZ: mz / velLen }
        : moveInfo;

      const jumpHeld = this.bridge.isJumpPhysicallyHeld();
      const isTowering = cfg.towerMode !== "None" && jumpHeld && !effectiveMove.moving && velLen < 0.14;
      if (isTowering) return;

      const onGround = this.bridge.bool(player, ["onGround"], true, "onGround");
      const fallDist = this.bridge.num(player, ["fallDistance"], 0, "fallDistance");
      const nearGround = onGround || fallDist < 0.65;
      const edgeProbe = Math.min(0.46, 0.24 + Math.min(0.18, velLen * 0.95));
      // Pass allowAabbFallback=false on render frames so TeaVM AABB world collision never runs at 60-240 FPS
      const edgeDist = this._measureSafewalkEdgeDistance(player, pPos, effectiveMove, edgeProbe, false);
      const nearEdge =
        nearGround &&
        (
          (edgeDist !== null && Number.isFinite(edgeDist) && edgeDist <= edgeProbe + 1e-3) ||
          (edgeDist === null && !onGround)
        );

      if (nearEdge) {
        this._scSneaking = true;
        this._scSneakHoldUntil = Math.max(this._scSneakHoldUntil, now + 95 + Math.floor(Math.random() * 35));
        this.bridge.setSneaking(player, true);
        if (!this._scHasActivePlacement) {
          this.scaffoldTelemetry.active = true;
          this.scaffoldTelemetry.status = "Edge Crouch";
        }
      } else if (this._scSneaking && now < this._scSneakHoldUntil) {
        this.bridge.setSneaking(player, true);
      }
    }

    // ------------------------------------------------------------------
    // Scaffold v2: vanilla-path bridging. Aims the real camera at the edge of the support block,
    // verifies by ray math that vanilla's own crosshair ray will hit that exact face, then right-clicks
    // through the normal KeyBinding path (so all packets are produced by the vanilla client).
    // ------------------------------------------------------------------
    _scRayHitsFace(eye, yawDeg, pitchDeg, bx, by, bz, maxDist) {
      const yr = (yawDeg * Math.PI) / 180;
      const pr = (pitchDeg * Math.PI) / 180;
      const dx = -Math.sin(yr) * Math.cos(pr);
      const dy = -Math.sin(pr);
      const dz = Math.cos(yr) * Math.cos(pr);
      const o = [eye.x, eye.y, eye.z];
      const d = [dx, dy, dz];
      const mn = [bx, by, bz];
      let tmin = -Infinity;
      let tmax = Infinity;
      let axis = -1;
      let sign = 0;
      for (let i = 0; i < 3; i++) {
        if (Math.abs(d[i]) < 1e-9) {
          if (o[i] < mn[i] || o[i] > mn[i] + 1) return null;
          continue;
        }
        let t1 = (mn[i] - o[i]) / d[i];
        let t2 = (mn[i] + 1 - o[i]) / d[i];
        let sg = -1;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
          sg = 1;
        }
        if (t1 > tmin) {
          tmin = t1;
          axis = i;
          sign = sg;
        }
        if (t2 < tmax) tmax = t2;
        if (tmin > tmax) return null;
      }
      if (tmax < 0 || tmin < 0 || tmin > maxDist || axis < 0) return null;
      const n = [0, 0, 0];
      n[axis] = sign;
      return { t: tmin, nx: n[0], ny: n[1], nz: n[2] };
    }

    // Picks the air cell that must be filled next and a solid neighbour face to click on (edge aim point).
    _scPlanPlacement(player, pPos, move, cfg, profile, isTowering, relax = false, prefer = null) {
      const solid = (x, y, z) => this._scSolid(x, y, z);
      const onGround = this._scOnGround;
      let ty = Math.floor(pPos.y - 0.01);
      if (isTowering) ty = Math.floor(pPos.y - 0.12);
      else if (cfg.keepY && move.moving) {
        if (onGround) this._scLockedY = ty;
        else if (typeof this._scLockedY === "number" && pPos.y - this._scLockedY <= 3.2 && pPos.y >= this._scLockedY + 0.85) ty = this._scLockedY;
      } else if (onGround) this._scLockedY = ty;

      const cells = [];
      const seen = new Set();
      const push = (x, z) => {
        const ix = Math.floor(x);
        const iz = Math.floor(z);
        const k = ix + "," + iz;
        if (!seen.has(k)) {
          seen.add(k);
          cells.push([ix, iz]);
        }
      };
      push(pPos.x, pPos.z);
      if (move.moving && !isTowering) {
        const la = cfg.mode === "Normal" ? [0.22, 0.48, 0.75, 1.0] : [0.20, 0.42, 0.65];
        for (let i = 0; i < la.length; i++) {
          const lx = pPos.x + move.dirX * la[i];
          const lz = pPos.z + move.dirZ * la[i];
          push(lx, lz);
          push(lx - move.dirZ * 0.22, lz + move.dirX * 0.22);
          push(lx + move.dirZ * 0.22, lz - move.dirX * 0.22);
        }
      }
      const c = 0.28;
      push(pPos.x + c, pPos.z + c);
      push(pPos.x - c, pPos.z + c);
      push(pPos.x + c, pPos.z - c);
      push(pPos.x - c, pPos.z - c);

      const eyeY = pPos.y + (Number.isFinite(pPos.eyeHeight) ? pPos.eyeHeight : 1.62);
      const eye = { x: pPos.x, y: eyeY, z: pPos.z };
      const maxR = profile.maxRange;

      for (let i = 0; i < cells.length; i++) {
        const tx = cells[i][0];
        const tz = cells[i][1];
        if (solid(tx, ty, tz)) continue;
        // support candidates: [sx,sy,sz, face normal pointing from support into target cell, overrideTx, overrideTz]
        const supports = [
          [tx - 1, ty, tz, 1, 0, 0, tx, tz],
          [tx + 1, ty, tz, -1, 0, 0, tx, tz],
          [tx, ty, tz - 1, 0, 0, 1, tx, tz],
          [tx, ty, tz + 1, 0, 0, -1, tx, tz],
          [tx, ty - 1, tz, 0, 1, 0, tx, tz]
        ];
        let hasDirectSolid = false;
        for (let k = 0; k < supports.length; k++) {
          if (solid(supports[k][0], supports[k][1], supports[k][2])) {
            hasDirectSolid = true;
            break;
          }
        }
        if (!hasDirectSolid && !isTowering) {
          const diags = [
            [-1, -1],
            [-1, 1],
            [1, -1],
            [1, 1]
          ];
          for (let d = 0; d < diags.length; d++) {
            const dx = diags[d][0];
            const dz = diags[d][1];
            const dsx = tx + dx;
            const dsz = tz + dz;
            if (!solid(dsx, ty, dsz)) continue;
            if (!solid(tx + dx, ty, tz)) {
              supports.push([dsx, ty, dsz, 0, 0, -dz, tx + dx, tz]);
            }
            if (!solid(tx, ty, tz + dz)) {
              supports.push([dsx, ty, dsz, -dx, 0, 0, tx, tz + dz]);
            }
          }
        }
        // prefer support behind the player's movement (classic bridge edge), then nearest
        supports.sort((a, b) => {
          const sa = (a[3] * -move.dirX + a[5] * -move.dirZ) * (move.moving ? 1 : 0);
          const sb = (b[3] * -move.dirX + b[5] * -move.dirZ) * (move.moving ? 1 : 0);
          if (sa !== sb) return sb - sa;
          const da = (a[0] + 0.5 - pPos.x) ** 2 + (a[2] + 0.5 - pPos.z) ** 2 + (a[1] - ty) ** 2;
          const db = (b[0] + 0.5 - pPos.x) ** 2 + (b[2] + 0.5 - pPos.z) ** 2 + (b[1] - ty) ** 2;
          return da - db;
        });
        for (let j = 0; j < supports.length; j++) {
          const sp = supports[j];
          const sx = sp[0], sy = sp[1], sz = sp[2];
          if (!solid(sx, sy, sz)) continue;
          const nx = sp[3], ny = sp[4], nz = sp[5];
          if (this._scIsBadFace(sx, sy, sz, nx, ny, nz, this._scNow || performance.now())) continue;
          const latTop = (v, lo) => Math.max(0.15, Math.min(0.85, v - lo));
          const latSide = (v, lo) => Math.max(0.08, Math.min(0.92, v - lo));
          let px;
          let py;
          let pz;
          if (ny === 1) {
            px = sx + latTop(pPos.x, sx);
            py = sy + 1;
            pz = sz + latTop(pPos.z, sz);
          } else {
            py = sy + 0.78; // upper side face (wider continuous crossing hit band)
            px = nx !== 0 ? sx + (nx > 0 ? 1 : 0) : sx + latSide(pPos.x, sx);
            pz = nz !== 0 ? sz + (nz > 0 ? 1 : 0) : sz + latSide(pPos.z, sz);
          }
          // eye must be on the outer side of that face
          if (!relax && (eye.x - px) * nx + (eye.y - py) * ny + (eye.z - pz) * nz <= 0.015) continue;
          const dist = Math.sqrt((px - eye.x) ** 2 + (py - eye.y) ** 2 + (pz - eye.z) ** 2);
          if (dist > maxR) continue;
          let aimFrom = pPos;
          if (relax && ny === 0) {
            // eye is still on the support side: aim as if we were 0.19 beyond the edge so the camera is already set
            aimFrom = Object.assign({}, pPos, {
              x: nx !== 0 ? px + nx * 0.19 : pPos.x,
              z: nz !== 0 ? pz + nz * 0.19 : pPos.z,
              eyeHeight: Number.isFinite(pPos.eyeHeight) ? pPos.eyeHeight : 1.62
            });
          }
          const angles = computeAnglesToPoint(aimFrom, { x: px, y: py, z: pz });
          if (!Number.isFinite(angles.yaw) || !Number.isFinite(angles.pitch)) continue;
          const outTx = typeof sp[6] === "number" ? sp[6] : tx;
          const outTz = typeof sp[7] === "number" ? sp[7] : tz;
          if (prefer && (outTx !== prefer.tx || ty !== prefer.ty || outTz !== prefer.tz || sx !== prefer.sx || sy !== prefer.sy || sz !== prefer.sz || nx !== prefer.nx || ny !== prefer.ny || nz !== prefer.nz)) continue;
          return { tx: outTx, ty, tz: outTz, sx, sy, sz, nx, ny, nz, px, py, pz, angles, eye };
        }
      }

      // Cold-start primer: if BlockPos seed hasn't been harvested yet, aim down at the block beneath feet
      // so vanilla raycast/objectMouseOver immediately locks onto the standing block and seeds BlockPos.
      if (this.bridge._isNullObject(this.bridge._seedBlockPos)) {
        const bx = Math.floor(pPos.x);
        const bz = Math.floor(pPos.z);
        const aimPt = {
          x: bx + 0.5 - (move.moving ? move.dirX * 0.25 : 0),
          y: ty + 0.92,
          z: bz + 0.5 - (move.moving ? move.dirZ * 0.25 : 0)
        };
        const primerAngles = computeAnglesToPoint(pPos, aimPt);
        if (Number.isFinite(primerAngles.yaw) && Number.isFinite(primerAngles.pitch)) {
          return {
            tx: bx, ty, tz: bz,
            sx: bx, sy: ty, sz: bz,
            nx: 0, ny: 1, nz: 0,
            px: aimPt.x, py: aimPt.y, pz: aimPt.z,
            angles: primerAngles,
            eye,
            primerOnly: true
          };
        }
      }

      return null;
    }

    // The plan is made from a look-ahead position; the server judges the click from where the player really is. Re-aim the
    // same point from the real eye so the silent ray hits exactly the face we picked (only if the real eye is already
    // outside that face, otherwise keep the look-ahead plan).
    _scRebasePlanToActualEye(plan, pPos) {
      try {
        const eyeH = Number.isFinite(pPos.eyeHeight) ? pPos.eyeHeight : 1.62;
        const eye = { x: pPos.x, y: pPos.y + eyeH, z: pPos.z };
        const outer = (eye.x - plan.px) * plan.nx + (eye.y - plan.py) * plan.ny + (eye.z - plan.pz) * plan.nz;
        if (!(outer > 0.015)) return false;
        const eyeBase = { x: pPos.x, y: pPos.y, z: pPos.z, eyeHeight: eyeH };
        const ang = computeAnglesToPoint(eyeBase, { x: plan.px, y: plan.py, z: plan.pz });
        if (!Number.isFinite(ang.yaw) || !Number.isFinite(ang.pitch)) return false;
        plan.eye = eye;
        plan.angles = ang;
        return true;
      } catch (_) {
        return false;
      }
    }

    _tickScaffold(player, guiOpen) {
      const cfg = this.config.modules.Scaffold;
      if (!cfg || !cfg.enabled || guiOpen || this.bridge.isScreenOpen() || this.isAutoSoupBusy()) {
        if (this._scSneaking || this._scHasActivePlacement || this._scSilentYaw !== null || this.scaffoldTelemetry.active) {
          this._resetScaffoldState(true);
        }
        return;
      }
      if (!this.bridge.isEntityAlive(player)) {
        this._resetScaffoldState(false);
        return;
      }

      const now = performance.now();
      const profile = this._getScaffoldAnticheatProfile(cfg);
      const mode = cfg.mode || "Legit";
      if (this._scLastMode && this._scLastMode !== mode) {
        this._scBlockCache = null;
        this._scPending = null;
        this._scAlignTicks = 0;
        this._scSneakReleaseAt = 0;
        if (this._scSneaking) {
          this._scSneaking = false;
          if (!this._swSneaking) this.bridge.setSneaking(player, false);
        }
      }
      this._scLastMode = mode;
      this.scaffoldTelemetry.mode = mode;
      const scRawP = this.bridge.getRawPlayer() || player;
      let scMiRef = null;
      try { scMiRef = scRawP ? (scRawP.movementInput || scRawP.$movementInput || null) : null; } catch (_) {}
      if (
        !this.bridge._swModApiHookInstalled ||
        scRawP !== this.bridge._swMiLastPlayerRef ||
        scMiRef !== this.bridge._swMiLastInputRef
      ) {
        this.bridge._ensureSafewalkInputHook(player);
      }
      const scSflKey = this.bridge._unwrapRaw(scRawP) || scRawP;
      let scSqRef = null;
      try { scSqRef = scRawP ? (scRawP.$sendQueue || scRawP.sendQueue || null) : null; } catch (_) {}
      const scSqKey = scSqRef ? (this.bridge._unwrapRaw(scSqRef) || scSqRef) : null;
      if (
        !this.bridge._sflHookedObjects ||
        (scSflKey && !this.bridge._sflHookedObjects.has(scSflKey) && scSflKey !== this.bridge._sflLastPlayerRaw) ||
        (scSqKey && scSqKey !== this.bridge._sflLastSendQueueRaw) ||
        (!this.bridge._sflPkgRegistered && (!this.bridge._sflLastHookScanAt || now - this.bridge._sflLastHookScanAt >= 5000)) ||
        (!this.bridge._sflCamProtoHooked && (!this.bridge._sflLastHookScanAt || now - this.bridge._sflLastHookScanAt >= 5000))
      ) {
        this.bridge._ensureSilentAndFakeLagHooks();
      }

      // Hotbar scan is reflection-heavy: cache it (re-scan on slot change or every 300ms)
      const pickerMode = cfg.blockPicker || "Current First";
      const curSlot = this.bridge.getCurrentHotbarSlot(player);
      let scan = this._scLastHotbarScan;
      if (
        !scan ||
        this._scLastHotbarScanSlot !== curSlot ||
        this._scLastHotbarScanPicker !== pickerMode ||
        now - (this._scLastHotbarScanAt || 0) >= (scan.totalBlocks > 0 ? 1000 : 250)
      ) {
        scan = this.bridge.scanHotbarBlocks(player, pickerMode);
        this._scLastHotbarScan = scan;
        this._scLastHotbarScanAt = now;
        this._scLastHotbarScanSlot = curSlot;
        this._scLastHotbarScanPicker = pickerMode;
      }
      this.scaffoldTelemetry.blocks = scan.totalBlocks;

      if (scan.totalBlocks <= 0 || scan.bestSlot === -1) {
        this._scHasActivePlacement = false;
        if (this._scSneaking) {
          this._scSneaking = false;
          if (!this._swSneaking) this.bridge.setSneaking(player, false);
        }
        this.scaffoldTelemetry.active = false;
        this.scaffoldTelemetry.placing = false;
        this.scaffoldTelemetry.status = "No Blocks";
        return;
      }
      if (cfg.autoSwitch && scan.currentSlot !== scan.bestSlot) {
        if (!scan.currentIsBlock || pickerMode === "Largest Stack") {
          if (this._scOriginalSlot === null) this._scOriginalSlot = scan.currentSlot;
          this._scSwitchedToSlot = scan.bestSlot;
          this.bridge.setHotbarSlot(scan.bestSlot, player);
          scan.currentSlot = scan.bestSlot;
          scan.currentIsBlock = true;
          this._scLastHotbarScanSlot = scan.bestSlot;
          this._scLastHotbarScanAt = now;
        }
      } else if (!scan.currentIsBlock && !cfg.autoSwitch) {
        this._scHasActivePlacement = false;
        this.scaffoldTelemetry.active = false;
        this.scaffoldTelemetry.placing = false;
        this.scaffoldTelemetry.status = "Hold Block";
        return;
      }

      const pPos = this.bridge.getPlayerPos(player, true);
      const curRot = this.bridge.getRotation(player);
      if (!pPos || !curRot) return;

      const moveInfo = this._computeScaffoldMovementDir(player);
      const mx = this.bridge.num(player, ["motionX"], 0, "motionX");
      const mz = this.bridge.num(player, ["motionZ"], 0, "motionZ");
      const velLen = Math.sqrt(mx * mx + mz * mz);
      const move = moveInfo.moving
        ? moveInfo
        : velLen > 0.012
        ? { moving: true, forwardHeld: moveInfo.forwardHeld, dirX: mx / velLen, dirZ: mz / velLen }
        : moveInfo;
      const isTowering = cfg.towerMode !== "None" && this.bridge.isJumpPhysicallyHeld() && !move.moving && velLen < 0.14;

      // Accurate leading-edge foot support check for Legit speedbridging (prevents infinite crouching on 1-block bridges)
      this._scNow = now;
      const onGroundNow = this.bridge.bool(player, ["onGround"], true, "onGround");
      this._scOnGround = onGroundNow;
      const feetY = Math.floor(pPos.y - 0.01);
      let nearEdge = false;
      if (!isTowering && onGroundNow && move.moving) {
        const curBx = Math.floor(pPos.x);
        const curBz = Math.floor(pPos.z);
        const centerSolid = this._scSolid(curBx, feetY, curBz);
        if (!centerSolid) {
          // Player center has already crossed past the supporting block onto the overhanging edge
          nearEdge = true;
        } else {
          // Check if player's leading foot edge (0.14m ahead of center) crosses into an air block while near the block border
          const leadX = pPos.x + move.dirX * 0.14;
          const leadZ = pPos.z + move.dirZ * 0.14;
          const leadBx = Math.floor(leadX);
          const leadBz = Math.floor(leadZ);
          if ((leadBx !== curBx || leadBz !== curBz) && !this._scSolid(leadBx, feetY, leadBz)) {
            nearEdge = true;
          }
        }
      }
      // Legit = speedbridge: crouch right at the outer block edge, uncrouch immediately after the block lands.
      const wantSneak = mode === "Legit" && nearEdge && now >= (this._scSneakReleaseAt || 0);
      if (wantSneak !== Boolean(this._scSneaking) || (wantSneak && now - (this._scSneakSetAt || 0) > 150)) {
        this._scSneaking = wantSneak;
        this._scSneakSetAt = now;
        if (wantSneak || !this._swSneaking) this.bridge.setSneaking(player, wantSneak);
      }

      // Release a pulsed right-click from the previous tick
      if (this._scClickHeld) {
        this._scClickHeld = false;
        try { this.bridge.setUseItemKeyPressed(false, false); } catch (_) {}
      }

      // Plan ahead along velocity vector (0.9 tick in Normal/Godbridge, 0.65 tick in Legit)
      const predMul = mode === "Normal" ? 1.05 : 0.65;
      const pPred = Object.assign({}, pPos, { x: pPos.x + mx * predMul, z: pPos.z + mz * predMul });
      // Keep aiming at the same cell/face until it is placed or stops being valid; re-picking a different cell every
      // tick (as the player crosses cell borders) makes the silent angles jump between faces.
      let plan = null;
      const lp = this._scLastPlan;
      if (lp && now - lp.at < 320 && now - lp.since < 1500 && !isTowering) {
        plan = this._scPlanPlacement(player, pPred, move, cfg, profile, isTowering, false, lp);
      }
      if (!plan) plan = this._scPlanPlacement(player, pPred, move, cfg, profile, isTowering);
      let canPlaceNow = false;
      if (plan && !plan.primerOnly) {
        if (!lp || lp.tx !== plan.tx || lp.ty !== plan.ty || lp.tz !== plan.tz || lp.sx !== plan.sx || lp.sz !== plan.sz || lp.nx !== plan.nx || lp.nz !== plan.nz || lp.ny !== plan.ny) {
          this._scLastPlan = { tx: plan.tx, ty: plan.ty, tz: plan.tz, sx: plan.sx, sy: plan.sy, sz: plan.sz, nx: plan.nx, ny: plan.ny, nz: plan.nz, at: now, since: now };
        } else {
          lp.at = now;
        }
        canPlaceNow = this._scRebasePlanToActualEye(plan, pPos);
      }
      if (!plan && move.moving && !isTowering) {
        // Not past the block edge yet: pre-aim at the face we are about to need so the click lands the moment we are
        const pre = this._scPlanPlacement(player, pPred, move, cfg, profile, isTowering, true);
        if (pre) {
          const preAng = this._scPreAimAngles(pre, pPos);
          if ((cfg.rotationMode || "Silent") === "Silent") {
            this._scAimSilent(player, curRot, preAng, cfg, profile);
          } else {
            this._scSilentYaw = null;
            this._scSilentPitch = null;
            this._stepScaffoldRotation(player, curRot, preAng, Object.assign({}, cfg, { rotationMode: "Visible" }), profile);
            this._scSilentYaw = null;
            this._scSilentPitch = null;
          }
        }
      }
      if (!plan) {
        if (this._scSilentYaw !== null && now - (this._scLastPlanAt || 0) > 350 && !this._saHasActiveTarget && this._saSilentYaw === null) {
          this._unwindScaffoldRotation(curRot, cfg, profile);
        }
        this._scHasActivePlacement = false;
        this._scAlignTicks = 0;
        this._scPending = null;
        this.scaffoldTelemetry.active = this._scSneaking;
        this.scaffoldTelemetry.placing = false;
        this.scaffoldTelemetry.status = this._scSneaking ? "Edge Crouch" : "Ready";
        return;
      }

      this._scLastPlanAt = now;
      this._scHasActivePlacement = true;
      this.scaffoldTelemetry.active = true;
      this.scaffoldTelemetry.status = isTowering ? "Towering" : mode === "Normal" ? "Godbridge" : "Bridging";

      if (plan.primerOnly) {
        if ((cfg.rotationMode || "Silent") === "Silent") {
          const aim = this._scAimSilent(player, curRot, plan.angles, cfg, profile);
          if (aim) {
            try { this.bridge.primeSeedViaSilentRaycast(player, aim.yaw, aim.pitch); } catch (_) {}
          }
        } else {
          this._stepScaffoldRotation(player, curRot, plan.angles, Object.assign({}, cfg, { rotationMode: "Visible" }), profile);
        }
        this.scaffoldTelemetry.placing = false;
        return;
      }

      if (!canPlaceNow) {
        // Real eye is still on the support side of the face: pre-aim only and do not click or burn retry counts.
        const preAng = this._scPreAimAngles(plan, pPos);
        if ((cfg.rotationMode || "Silent") === "Silent") {
          this._scAimSilent(player, curRot, preAng, cfg, profile);
        } else {
          this._scSilentYaw = null;
          this._scSilentPitch = null;
          this._stepScaffoldRotation(player, curRot, preAng, Object.assign({}, cfg, { rotationMode: "Visible" }), profile);
          this._scSilentYaw = null;
          this._scSilentPitch = null;
        }
        this._scAlignTicks = 0;
        this.scaffoldTelemetry.placing = false;
        return;
      }

      if ((cfg.rotationMode || "Silent") === "Silent") {
        this._scSilentPlace(player, curRot, plan, cfg, profile, mode, isTowering, now, mx, mz);
        return;
      }

      // Lock View: turn camera FIRST, then check whether the updated ray hits the intended support face.
      this._scSilentYaw = null;
      this._scSilentPitch = null;
      const visCfg = Object.assign({}, cfg, { rotationMode: "Visible" });
      this._stepScaffoldRotation(player, curRot, plan.angles, visCfg, profile);
      const aimYaw = this._scSilentYaw;
      const aimPitch = this._scSilentPitch;
      this._scSilentYaw = null;
      this._scSilentPitch = null;
      if (!Number.isFinite(aimYaw) || !Number.isFinite(aimPitch)) return;

      const hitNow = this._scRayHitsFace(plan.eye, aimYaw, aimPitch, plan.sx, plan.sy, plan.sz, profile.maxRange);
      const faceOk = Boolean(hitNow && hitNow.nx === plan.nx && hitNow.ny === plan.ny && hitNow.nz === plan.nz);

      const sprintMode = cfg.sprintMode || "Legit";
      if (sprintMode === "Off" || (sprintMode === "Legit" && this._scSneaking)) {
        this.bridge.setSprinting(player, false);
      }

      if (!faceOk) {
        this._scAlignTicks = 0;
        this.scaffoldTelemetry.placing = false;
        return;
      }
      this._scAlignTicks = (this._scAlignTicks || 0) + 1;
      if (now < (this._scNextPlaceAt || 0)) {
        this.scaffoldTelemetry.placing = false;
        return;
      }

      // Track attempts per cell; confirm placement directly against world state instead of blindly caching air as solid.
      const key = plan.tx + "," + plan.ty + "," + plan.tz;
      if (!this._scPending || this._scPending.key !== key) this._scPending = { key, tries: 0, firstAt: now };
      this._scPending.tries++;

      let placedOk = false;
      const sideIdx = plan.ny === 1 ? 1 : plan.nx === 1 ? 5 : plan.nx === -1 ? 4 : plan.nz === 1 ? 3 : 2;
      const prevHit = this._scRayHitsFace(plan.eye, curRot.yaw, curRot.pitch, plan.sx, plan.sy, plan.sz, profile.maxRange);
      const prevHitOk = Boolean(prevHit && prevHit.nx === plan.nx && prevHit.ny === plan.ny && prevHit.nz === plan.nz);
      const useDirect = !prevHitOk || (this._scPending.tries >= 2 && now - (this._scLastDirectAt || 0) > 45);
      if (useDirect) {
        this._scLastDirectAt = now;
        if (this._scBlockCache) {
          this._scBlockCache.delete(plan.tx + "," + plan.ty + "," + plan.tz);
          this._scBlockCache.delete(plan.sx + "," + plan.sy + "," + plan.sz);
        }
        try {
          const allowDip = !isTowering && mode === "Normal";
          const placement = this.bridge.buildSupportPlacement(player, plan.sx, plan.sy, plan.sz, sideIdx, profile.maxRange, cfg.swingMode !== "Packet", allowDip);
          if (placement) {
            const yr = (aimYaw * Math.PI) / 180;
            const pr = (aimPitch * Math.PI) / 180;
            const vx = Math.max(plan.sx, Math.min(plan.sx + 1, plan.eye.x - Math.sin(yr) * Math.cos(pr) * hitNow.t));
            const vy = Math.max(plan.sy, Math.min(plan.sy + 1, plan.eye.y - Math.sin(pr) * hitNow.t));
            const vz = Math.max(plan.sz, Math.min(plan.sz + 1, plan.eye.z + Math.cos(yr) * Math.cos(pr) * hitNow.t));
            const v = this.bridge._makeVec3(vx, vy, vz);
            if (v && !this.bridge._isNullObject(v)) {
              placement.hitVec = v;
              placement.hitX = vx;
              placement.hitY = vy;
              placement.hitZ = vz;
            }
            placement.angles = { yaw: aimYaw, pitch: aimPitch };
            placedOk = this.bridge.placeBlockAtLookTarget(player, placement) === true;
          }
        } catch (_) {}
      } else {
        try {
          const mc = this.bridge.getMinecraft();
          const rawMc = this.bridge.getRawMinecraft();
          if (mc && typeof mc.rightClickDelayTimer === "number") mc.rightClickDelayTimer = 0;
          if (rawMc && typeof rawMc.$rightClickDelayTimer === "number") rawMc.$rightClickDelayTimer = 0;
        } catch (_) {}
        this.bridge.setUseItemKeyPressed(true, true);
        this._scClickHeld = true;
        placedOk = this.bridge.isBlockSolidAt(plan.tx, plan.ty, plan.tz, true) === true;
      }
      this.scaffoldTelemetry.placing = Boolean(placedOk);

      if (placedOk) {
        const minDelay = (mode === "Normal" && profile.mode === "Custom")
          ? 0
          : Math.max(profile.minPlaceGapMs, Number(cfg.placeDelayMin) || 0);
        const maxDelay = (mode === "Normal" && profile.mode === "Custom")
          ? Math.min(20, Math.max(minDelay, Number(cfg.placeDelayMax) || 0))
          : Math.max(minDelay, Number(cfg.placeDelayMax) || minDelay);
        this._scNextPlaceAt = now + minDelay + Math.random() * Math.max(0, maxDelay - minDelay);
        this._scMarkSolid(plan.tx, plan.ty, plan.tz);
        this._scLastPlacedTick = this._tickCounter;
        this._scPending = null;
        this._scLastPlan = null;
        if (mode === "Legit" && !isTowering) {
          this._scSneaking = false;
          this._scSneakReleaseAt = now + 95;
          if (!this._swSneaking) this.bridge.setSneaking(player, false);
        }
      } else if (this._scPending.tries >= 4) {
        const badFaceMs = mode === "Normal" ? 90 : 180;
        const retryBackoffMs = mode === "Normal" ? 16 : 25;
        this._scMarkBadFace(plan.sx, plan.sy, plan.sz, plan.nx, plan.ny, plan.nz, now, badFaceMs);
        this._scLastPlan = null;
        this._scPending = null;
        this._scNextPlaceAt = Math.max(this._scNextPlaceAt || 0, now + retryBackoffMs);
      }
      const towerGapMs = cfg.towerMode === "NCP / Vulcan" ? 85 : 55;
      const towerGrounded = this._scOnGround || (pPos.y - (plan.ty + 1) <= 0.18);
      if (isTowering && (placedOk || towerGrounded) && now - (this._scLastTowerAt || 0) >= towerGapMs) {
        this._scLastTowerAt = now;
        const towerVel = cfg.towerMode === "NCP / Vulcan" ? 0.419 : 0.42;
        this.bridge.applyVelocityMotionToPlayer(mx * 0.25, towerVel, mz * 0.25);
      }
    }

    // Server-side only aim: camera is never touched. Returns the silent angles in use.
    _scAimSilent(player, curRot, angles, cfg, profile, plan = null) {
      if (this._saHasActiveTarget || this._saSilentYaw !== null) return null; // combat aim owns the rotation
      this._stepScaffoldRotation(player, curRot, angles, cfg, profile, plan);
      return { yaw: this._scSilentYaw, pitch: this._scSilentPitch };
    }

    _scSilentPlace(player, curRot, plan, cfg, profile, mode, isTowering, now, mx, mz) {
      // Hold the current silent angles whenever the exact ray still hits the wanted face. At ~0.05m past an edge the
      // entire side face is under 0.7deg tall in pitch, so a wide angle margin forces constant re-aiming and packet waits.
      let aim = null;
      let hit = null;
      try {
        const hy = this._scSilentYaw;
        const hp = this._scSilentPitch;
        if (
          Number.isFinite(hy) && Number.isFinite(hp) && this.bridge._silentRotActive &&
          !this._saHasActiveTarget && this._saSilentYaw === null
        ) {
          const heldHit = this._scRayHitsFace(plan.eye, hy, hp, plan.sx, plan.sy, plan.sz, profile.maxRange);
          if (heldHit && heldHit.nx === plan.nx && heldHit.ny === plan.ny && heldHit.nz === plan.nz) {
            aim = { yaw: hy, pitch: hp };
            hit = heldHit;
          }
        }
      } catch (_) {}
      if (!aim) aim = this._scAimSilent(player, curRot, plan.angles, cfg, profile, plan);
      if (!aim || !Number.isFinite(aim.yaw) || !Number.isFinite(aim.pitch)) return;
      const sprintMode = cfg.sprintMode || "Legit";
      const blockSprint =
        sprintMode === "Off" ||
        (sprintMode === "Legit" && (
          this._scSneaking ||
          (mode === "Legit" && this._scHasActivePlacement) ||
          this.bridge.isSilentRotationBlockingSprint(player)
        ));
      if (blockSprint) {
        this.bridge.setSprinting(player, false);
      }

      // Does the (silent) aim ray hit the wanted face?
      if (!hit) {
        hit = this._scRayHitsFace(plan.eye, aim.yaw, aim.pitch, plan.sx, plan.sy, plan.sz, profile.maxRange);
      }
      const faceOk = Boolean(hit && hit.nx === plan.nx && hit.ny === plan.ny && hit.nz === plan.nz);
      this.scaffoldTelemetry.placing = false;
      if (!faceOk) { this._scAlignTicks = 0; this._scSilentWaitStart = 0; return; }
      this._scAlignTicks = (this._scAlignTicks || 0) + 1;
      if (now < (this._scNextPlaceAt || 0)) return;

      // Ensure server already received the silent look packet on anticheat-hardened profiles (with deadlock guard if walking hook hasn't fired)
      if (profile.mode !== "Custom") {
        const hookActive = Boolean(
          (this.bridge._silentLastWalkAt && now - this.bridge._silentLastWalkAt < 1000) ||
          (this.bridge._silentLastPacketAt && now - this.bridge._silentLastPacketAt < 1000)
        );
        if (hookActive && !this.bridge.syncSilentLookPacket(player, true)) {
          if (!this._scSilentWaitStart) this._scSilentWaitStart = now;
          const waitCapMs = mode === "Normal" ? 40 : 120;
          if (now - this._scSilentWaitStart < waitCapMs) return;
        }
      }
      this._scSilentWaitStart = 0;

      const key = plan.tx + "," + plan.ty + "," + plan.tz;
      if (!this._scPending || this._scPending.key !== key) this._scPending = { key, tries: 0, firstAt: now };
      this._scPending.tries++;
      this._scLastFramePlaceAt = now;
      let ok = false;
      const targetSolid = () => this.bridge.isBlockSolidAt(plan.tx, plan.ty, plan.tz, true) === true;

      // 1) Primary fast & deterministic controller path with exact ray-face hitVec and silent angles
      try {
        const sideIdx = plan.ny === 1 ? 1 : plan.nx === 1 ? 5 : plan.nx === -1 ? 4 : plan.nz === 1 ? 3 : 2;
        const allowDip = !isTowering && mode === "Normal";
        const placement = this.bridge.buildSupportPlacement(player, plan.sx, plan.sy, plan.sz, sideIdx, profile.maxRange, cfg.swingMode !== "Packet", allowDip);
        if (placement) {
          const yr = (aim.yaw * Math.PI) / 180;
          const pr = (aim.pitch * Math.PI) / 180;
          const vx = Math.max(plan.sx, Math.min(plan.sx + 1, plan.eye.x - Math.sin(yr) * Math.cos(pr) * hit.t));
          const vy = Math.max(plan.sy, Math.min(plan.sy + 1, plan.eye.y - Math.sin(pr) * hit.t));
          const vz = Math.max(plan.sz, Math.min(plan.sz + 1, plan.eye.z + Math.cos(yr) * Math.cos(pr) * hit.t));
          const v = this.bridge._makeVec3(vx, vy, vz);
          if (v && !this.bridge._isNullObject(v)) {
            placement.hitVec = v;
            placement.hitX = vx;
            placement.hitY = vy;
            placement.hitZ = vz;
          }
          placement.angles = { yaw: aim.yaw, pitch: aim.pitch };
          ok = this.bridge.placeBlockAtLookTarget(player, placement) === true;
        }
      } catch (_) {}

      // 2) Fallback vanilla click path with silently swapped rotation (after the first few tries on one target it only
      // runs every third attempt: repeating it every tick spams right-click packets and re-runs the heavy raycast)
      if (!ok && (this._scPending.tries <= 4 || this._scPending.tries % 3 === 0)) {
        try {
          if (this.bridge.placeViaSilentSwap(player, aim.yaw, aim.pitch, plan.tx, plan.ty, plan.tz)) {
            ok = targetSolid();
          }
        } catch (_) {}
      }

      if (!ok) {
        if (this._scBlockCache) {
          this._scBlockCache.delete(plan.tx + "," + plan.ty + "," + plan.tz);
          if (this._scPending.tries >= 2) {
            this._scBlockCache.delete(plan.sx + "," + plan.sy + "," + plan.sz);
          }
        }
        if (this._scPending.tries >= 4) {
          this.scaffoldTelemetry.status = "Place Failed";
        }
        // Back off per face and quickly re-plan onto another valid face instead of locking Scaffold out for 600ms,
        // while keeping retry cadence bounded so TeaVM's send queue cannot flood.
        const tr = this._scPending.tries;
        if (tr >= 4) {
          const badFaceMs = mode === "Normal" ? 90 : 180;
          const retryBackoffMs = mode === "Normal" ? 16 : 25;
          const clearPauseMs = mode === "Normal" ? 40 : 80;
          this._scMarkBadFace(plan.sx, plan.sy, plan.sz, plan.nx, plan.ny, plan.nz, now, badFaceMs);
          if (this._scBlockCache) this._scBlockCache.delete(plan.tx + "," + plan.ty + "," + plan.tz);
          this._scLastPlan = null;
          if (tr >= 8) {
            if (this._scBlockCache) this._scBlockCache.clear();
            try { if (this.bridge._blockSolidCache) this.bridge._blockSolidCache.clear(); } catch (_) {}
            this._scPending = null;
            this._scNextPlaceAt = Math.max(this._scNextPlaceAt || 0, now + clearPauseMs);
          } else {
            this._scNextPlaceAt = Math.max(this._scNextPlaceAt || 0, now + retryBackoffMs);
          }
        }
      }
      this.scaffoldTelemetry.placing = ok;
      if (ok) {
        this._scMarkSolid(plan.tx, plan.ty, plan.tz);
        this._scLastPlacedTick = this._tickCounter;
        this._scPending = null;
        this._scLastPlan = null;
        const minDelay = (mode === "Normal" && profile.mode === "Custom")
          ? 0
          : Math.max(profile.minPlaceGapMs, Number(cfg.placeDelayMin) || 0);
        const maxDelay = (mode === "Normal" && profile.mode === "Custom")
          ? Math.min(20, Math.max(minDelay, Number(cfg.placeDelayMax) || 0))
          : Math.max(minDelay, Number(cfg.placeDelayMax) || minDelay);
        this._scNextPlaceAt = now + minDelay + Math.random() * Math.max(0, maxDelay - minDelay);
        if (mode === "Legit" && !isTowering) {
          // Immediately uncrouch after block placement so speedbridging never gets stuck crouching
          this._scSneaking = false;
          this._scSneakReleaseAt = now + 95;
          if (!this._swSneaking) this.bridge.setSneaking(player, false);
        } else {
          this._scSneakReleaseAt = 0;
        }
      }
      const towerGapMs = cfg.towerMode === "NCP / Vulcan" ? 85 : 55;
      const pFeetY = plan.eye.y - 1.62;
      const towerGrounded = this._scOnGround || (pFeetY - (plan.ty + 1) <= 0.18);
      if (isTowering && (ok || towerGrounded) && now - (this._scLastTowerAt || 0) >= towerGapMs) {
        this._scLastTowerAt = now;
        this.bridge.applyVelocityMotionToPlayer(mx * 0.25, cfg.towerMode === "NCP / Vulcan" ? 0.419 : 0.42, mz * 0.25);
      }
    }

    _tickScaffoldLegacy(player, guiOpen) {
      const cfg = this.config.modules.Scaffold;
      if (!cfg || !cfg.enabled || guiOpen || this.bridge.isScreenOpen() || this.isAutoSoupBusy()) {
        if (this._scSneaking || this._scHasActivePlacement || this._scSilentYaw !== null || this.scaffoldTelemetry.active) {
          this._resetScaffoldState(true);
        }
        if (cfg && cfg.enabled && player) {
          try {
            const scan = this.bridge.scanHotbarBlocks(player, cfg.blockPicker || "Current First");
            this.scaffoldTelemetry.blocks = scan.totalBlocks;
            this.scaffoldTelemetry.mode = cfg.mode || "Legit";
          } catch (_) {}
        }
        return;
      }

      if (!this.bridge.isEntityAlive(player)) {
        this._resetScaffoldState(false);
        return;
      }

      const now = performance.now();
      const scRawPLeg = this.bridge.getRawPlayer() || player;
      let scMiRefLeg = null;
      try { scMiRefLeg = scRawPLeg ? (scRawPLeg.movementInput || scRawPLeg.$movementInput || null) : null; } catch (_) {}
      if (
        !this.bridge._swModApiHookInstalled ||
        scRawPLeg !== this.bridge._swMiLastPlayerRef ||
        scMiRefLeg !== this.bridge._swMiLastInputRef
      ) {
        this.bridge._ensureSafewalkInputHook(player);
      }
      const scSflKeyLeg = this.bridge._unwrapRaw(scRawPLeg) || scRawPLeg;
      let scSqRefLeg = null;
      try { scSqRefLeg = scRawPLeg ? (scRawPLeg.$sendQueue || scRawPLeg.sendQueue || null) : null; } catch (_) {}
      const scSqKeyLeg = scSqRefLeg ? (this.bridge._unwrapRaw(scSqRefLeg) || scSqRefLeg) : null;
      if (
        !this.bridge._sflHookedObjects ||
        (scSflKeyLeg && !this.bridge._sflHookedObjects.has(scSflKeyLeg) && scSflKeyLeg !== this.bridge._sflLastPlayerRaw) ||
        (scSqKeyLeg && scSqKeyLeg !== this.bridge._sflLastSendQueueRaw) ||
        (!this.bridge._sflPkgRegistered && (!this.bridge._sflLastHookScanAt || now - this.bridge._sflLastHookScanAt >= 5000)) ||
        (!this.bridge._sflCamProtoHooked && (!this.bridge._sflLastHookScanAt || now - this.bridge._sflLastHookScanAt >= 5000))
      ) {
        this.bridge._ensureSilentAndFakeLagHooks();
      }
      const profile = this._getScaffoldAnticheatProfile(cfg);
      const mode = cfg.mode || "Legit";
      this.scaffoldTelemetry.mode = mode;

      // Scan hotbar for valid bridging blocks
      const scan = this.bridge.scanHotbarBlocks(player, cfg.blockPicker || "Current First");
      this.scaffoldTelemetry.blocks = scan.totalBlocks;

      if (scan.totalBlocks <= 0 || scan.bestSlot === -1) {
        this._scHasActivePlacement = false;
        if (this._scSneaking) {
          this._scSneaking = false;
          if (!this._swSneaking) this.bridge.setSneaking(player, false);
        }
        const curRot = this.bridge.getRotation(player);
        if (curRot) this._unwindScaffoldRotation(curRot, cfg, profile);
        this.scaffoldTelemetry.active = false;
        this.scaffoldTelemetry.placing = false;
        this.scaffoldTelemetry.status = "No Blocks";
        return;
      }

      // Auto-switch hotbar slot to valid block stack when needed
      if (cfg.autoSwitch && scan.currentSlot !== scan.bestSlot) {
        if (!scan.currentIsBlock || cfg.blockPicker === "Largest Stack") {
          if (this._scOriginalSlot === null) {
            this._scOriginalSlot = scan.currentSlot;
          }
          this.bridge.setHotbarSlot(scan.bestSlot, player);
        }
      } else if (!scan.currentIsBlock && !cfg.autoSwitch) {
        this._scHasActivePlacement = false;
        const curRot = this.bridge.getRotation(player);
        if (curRot) this._unwindScaffoldRotation(curRot, cfg, profile);
        this.scaffoldTelemetry.active = false;
        this.scaffoldTelemetry.placing = false;
        this.scaffoldTelemetry.status = "Hold Block";
        return;
      }

      const pPos = this.bridge.getPlayerPos(player, true);
      const curRot = this.bridge.getRotation(player);
      if (!pPos || !curRot) return;

      const moveInfo = this._computeSafewalkMovementDir(player);
      const mx = this.bridge.num(player, ["motionX"], 0, "motionX");
      const mz = this.bridge.num(player, ["motionZ"], 0, "motionZ");
      const velLen = Math.sqrt(mx * mx + mz * mz);
      const effectiveMove = moveInfo.moving
        ? moveInfo
        : velLen > 0.012
        ? { moving: true, forwardHeld: moveInfo.forwardHeld, dirX: mx / velLen, dirZ: mz / velLen }
        : moveInfo;

      const jumpHeld = this.bridge.isJumpPhysicallyHeld();
      const isTowering = cfg.towerMode !== "None" && jumpHeld && !effectiveMove.moving && velLen < 0.14;

      // Legit Speed Bridge mode: automatically crouch near block edges before & during placement
      if (mode === "Legit" && !isTowering) {
        const onGround = this.bridge.bool(player, ["onGround"], true, "onGround");
        const fallDist = this.bridge.num(player, ["fallDistance"], 0, "fallDistance");
        const nearGround = onGround || fallDist < 0.65;
        const edgeProbe = Math.min(0.46, 0.24 + Math.min(0.18, velLen * 0.95));
        const edgeDist = this._measureSafewalkEdgeDistance(player, pPos, effectiveMove, edgeProbe, true);
        const nearEdge =
          nearGround &&
          (
            (edgeDist !== null && Number.isFinite(edgeDist) && edgeDist <= edgeProbe + 1e-3) ||
            (edgeDist === null && (!onGround || (effectiveMove.moving && this.bridge.getLookingBlockPlacement(player, 3.6) === null)))
          );

        if (nearEdge) {
          this._scSneaking = true;
          this._scSneakHoldUntil = Math.max(this._scSneakHoldUntil, now + 95 + Math.floor(Math.random() * 35));
          this.bridge.setSneaking(player, true);
        } else if (this._scSneaking && now < this._scSneakHoldUntil) {
          this.bridge.setSneaking(player, true);
        } else if (this._scSneaking) {
          this._scSneaking = false;
          if (!this._swSneaking) this.bridge.setSneaking(player, false);
        }
      } else if (this._scSneaking) {
        this._scSneaking = false;
        if (!this._swSneaking) this.bridge.setSneaking(player, false);
      }

      // Find next block placement target (supporting block face at bridge edge)
      const placement = this._findScaffoldPlacement(player, pPos, cfg, profile, effectiveMove, isTowering);

      if (!placement) {
        this._scHasActivePlacement = false;
        this._scAlignTicks = 0;
        this._unwindScaffoldRotation(curRot, cfg, profile);
        this.scaffoldTelemetry.active = this._scSneaking;
        this.scaffoldTelemetry.placing = false;
        this.scaffoldTelemetry.status = this._scSneaking ? "Edge Crouch" : "Ready";
        return;
      }

      this._scHasActivePlacement = true;
      this.scaffoldTelemetry.active = true;
      this.scaffoldTelemetry.status = isTowering ? "Towering" : mode === "Normal" ? "Godbridge" : "Bridging";

      // Rotate head toward the supporting block edge once per game tick before placing
      const aligned = this._stepScaffoldRotation(player, curRot, placement.angles, cfg, profile);
      if (!aligned || placement.primerOnly) {
        this._scAlignTicks = 0;
        this.scaffoldTelemetry.placing = false;
        return;
      }
      this._scAlignTicks = (this._scAlignTicks || 0) + 1;

      // Apply Scaffold Sprint Policy ("Allowed", "Legit", "Off")
      const sprintMode = (cfg && cfg.sprintMode) || "Legit";
      if (sprintMode === "Off") {
        this.bridge.setSprinting(player, false);
      } else if (sprintMode === "Legit") {
        if (this._scSneaking || this.bridge.isSilentRotationBlockingSprint(player)) {
          this.bridge.setSprinting(player, false);
        }
      }

      // Ensure server-side C05/C06 look angles are synced or active before dispatching C08 placement
      const rotMode = (cfg && cfg.rotationMode) || "Silent";
      if (rotMode === "Silent" && !placement.fromCrosshair) {
        const silentReady =
          this.bridge._silentRotActive &&
          Number.isFinite(this._scSilentYaw) &&
          Number.isFinite(this._scSilentPitch);
        if (!silentReady && this._scAlignTicks < 1) {
          this.scaffoldTelemetry.placing = false;
          return;
        }
      }

      if (now < this._scNextPlaceAt) {
        this.scaffoldTelemetry.placing = false;
        return;
      }

      if (rotMode === "Silent" && this._scSilentYaw !== null && this._scSilentPitch !== null) {
        this.bridge.syncSilentLookPacket(player);
      }

      const placed = this.bridge.placeBlockAtLookTarget(player, placement);
      this.scaffoldTelemetry.placing = placed;

      if (placed) {
        this._scLastHotbarScanAt = 0;
        const minDelay = Math.max(profile.minPlaceGapMs, Number(cfg.placeDelayMin) || 0);
        const maxDelay = Math.max(minDelay, Number(cfg.placeDelayMax) || minDelay);
        const delay = minDelay + Math.random() * (maxDelay - minDelay);
        this._scNextPlaceAt = now + delay;

        if (mode === "Legit" && !isTowering) {
          // Hold sneak >= 95ms post-place so server registers block support without C0B packet spam
          this._scSneaking = true;
          this._scSneakHoldUntil = Math.max(this._scSneakHoldUntil || 0, now + 95 + Math.floor(Math.random() * 30));
          this.bridge.setSneaking(player, true);
        }

        if (isTowering && now - this._scLastTowerAt >= 120) {
          this._scLastTowerAt = now;
          const towerVel = cfg.towerMode === "NCP / Vulcan" ? 0.419 : 0.42;
          this.bridge.applyVelocityMotionToPlayer(mx * 0.25, towerVel, mz * 0.25);
        }
      }
    }


    // --------------------------------------------------------------------------
    // MODULE 1: REACH
    // --------------------------------------------------------------------------
    _restoreAllMisplacedEntities() {
      if (!this._misplacedEntities || this._misplacedEntities.size === 0) return;
      for (const [ent, saved] of this._misplacedEntities.entries()) {
        if (ent && saved) {
          this.bridge.setEntityRenderCoords(ent, saved);
        }
      }
      this._misplacedEntities.clear();
    }

    _raycastReachHoverFast(player, entities, maxRange, cfg) {
      const pPos = this.bridge.getPlayerPos(player, true);
      if (!pPos) return null;

      const rot =
        typeof this.bridge.getEffectiveAimRotation === "function"
          ? this.bridge.getEffectiveAimRotation(player)
          : this.bridge.getRotation(player);
      const yawRad = (rot.yaw * Math.PI) / 180;
      const pitchRad = (rot.pitch * Math.PI) / 180;

      const dirX = -Math.sin(yawRad) * Math.cos(pitchRad);
      const dirY = -Math.sin(pitchRad);
      const dirZ = Math.cos(yawRad) * Math.cos(pitchRad);

      const originX = pPos.x;
      const originY = pPos.y + pPos.eyeHeight;
      const originZ = pPos.z;

      let closestEnt = null;
      let closestDist = maxRange;

      for (let i = 0; i < entities.length; i++) {
        const ent = entities[i];
        if (!ent || !this.bridge.isEntityAlive(ent) || this.bridge.isSelfEntity(ent)) continue;
        if (!this._passesReachTargetChecks(player, ent, cfg)) continue;

        const aabb = this.bridge.getEntityAABB(ent);
        if (!aabb) continue;

        const tmin = raycastAABB(originX, originY, originZ, dirX, dirY, dirZ, aabb, closestDist);
        if (tmin !== null) {
          if (cfg.requireVisibility && !this.bridge.canSeeEntity(player, ent)) continue;
          closestDist = tmin;
          closestEnt = ent;
        }
      }

      return closestEnt ? { entity: closestEnt, distance: closestDist } : null;
    }

    _applyMisplaceVisualOffset(player, entities, cfg, activeReach, paused) {
      this._restoreAllMisplacedEntities();
      if (!cfg || !cfg.enabled || !cfg.misplace || paused || activeReach <= 3.005) return;

      const pPos = this.bridge.getPlayerPos(player, true);
      if (!pPos) return;
      const reachDelta = Math.max(0, activeReach - 3.0);
      if (reachDelta <= 1e-4) return;

      const rot = this.bridge.getRotation(player);
      const yawRad = (rot.yaw * Math.PI) / 180;
      const lookX = -Math.sin(yawRad);
      const lookZ = Math.cos(yawRad);

      let bestEnt = null;
      let bestRaw = null;
      let bestHoriz = 0;
      let bestScore = Infinity;

      for (let i = 0; i < entities.length; i++) {
        const ent = entities[i];
        if (!ent || !this.bridge.isEntityAlive(ent) || this.bridge.isSelfEntity(ent)) continue;
        if (!this._passesReachTargetChecks(player, ent, cfg)) continue;

        const raw = this.bridge.getEntityRawCoords(ent);
        if (!raw) continue;

        const dx = raw.posX - pPos.x;
        const dz = raw.posZ - pPos.z;
        const horizDist = Math.sqrt(dx * dx + dz * dz);
        if (horizDist <= 0.65 || horizDist > activeReach + 1.0) continue;

        const dot = (dx * lookX + dz * lookZ) / horizDist;
        if (dot < 0.35) continue;

        const score = horizDist - dot * 1.5;
        if (score < bestScore) {
          bestScore = score;
          bestEnt = ent;
          bestRaw = raw;
          bestHoriz = horizDist;
        }
      }

      if (!bestEnt || !bestRaw || bestHoriz <= 0) return;

      // Pull visual render position toward player by up to active reach delta (keeping safe >1.25m spacing)
      const pull = Math.min(reachDelta, Math.max(0, bestHoriz - 1.25));
      if (pull <= 1e-4) return;

      const dx = bestRaw.posX - pPos.x;
      const dz = bestRaw.posZ - pPos.z;
      const nx = dx / bestHoriz;
      const nz = dz / bestHoriz;
      const shiftX = -nx * pull;
      const shiftZ = -nz * pull;

      this._misplacedEntities.set(bestEnt, bestRaw);
      this.bridge.setEntityRenderCoords(bestEnt, {
        posX: bestRaw.posX + shiftX,
        posZ: bestRaw.posZ + shiftZ,
        lastTickPosX: bestRaw.lastTickPosX + shiftX,
        lastTickPosZ: bestRaw.lastTickPosZ + shiftZ,
        prevPosX: bestRaw.prevPosX + shiftX,
        prevPosZ: bestRaw.prevPosZ + shiftZ
      });
    }

    _tickReach(player) {
      const cfg = this.config.modules.Reach;
      if (!cfg.enabled) {
        this._restoreAllMisplacedEntities();
        if (this.bridge._reachHookActive) {
          this.bridge.applyReachHook(false, 3.0, 4.50);
        }
        this._reachConditionBlocked = false;
        this._reachPauseReason = "";
        this.reachTelemetry.effectiveReach = 3.0;
        this.reachTelemetry.minReach = 3.0;
        this.reachTelemetry.maxReach = 3.0;
        this.reachTelemetry.exceedsLimit = false;
        this.reachTelemetry.hoverDistance = null;
        this.reachTelemetry.paused = false;
        this.reachTelemetry.pauseReason = "";
        return;
      }

      const { minReach, maxReach, srvLimit } = this._getReachBounds(cfg);
      const cond = this._evaluateReachGlobalConditions(player, cfg);
      this._reachConditionBlocked = !cond.allowed;
      this._reachPauseReason = cond.reason;

      const effectiveReach = cond.allowed ? maxReach : 3.0;
      const effectiveMin = cond.allowed ? minReach : 3.0;

      this.reachTelemetry.minReach = effectiveMin;
      this.reachTelemetry.maxReach = effectiveReach;
      this.reachTelemetry.effectiveReach = effectiveReach;
      this.reachTelemetry.exceedsLimit = maxReach > srvLimit + 1e-4;
      this.reachTelemetry.paused = !cond.allowed;
      this.reachTelemetry.pauseReason = cond.reason;

      const needMisplace = Boolean(cfg.misplace && cond.allowed && effectiveReach > 3.005);
      const needHoverHud = Boolean((cfg.distanceIndicators || cfg.showDistanceDisplay) && this._tickCounter % 2 === 0);

      if (!needMisplace && !needHoverHud) {
        if (!cfg.misplace || !cond.allowed) {
          this._restoreAllMisplacedEntities();
        }
        if (!cfg.distanceIndicators && !cfg.showDistanceDisplay) {
          this.reachTelemetry.hoverDistance = null;
        }
        return;
      }

      const entities = this.getEntitiesForTick();
      this._applyMisplaceVisualOffset(player, entities, cfg, effectiveReach, !cond.allowed);

      if (needHoverHud) {
        const hit = this._raycastReachHoverFast(player, entities, effectiveReach, cfg);
        this.reachTelemetry.hoverDistance = hit ? hit.distance : null;
      }
    }

    _passesVerticalReachCheck(player, ent) {
      const pPos = this.bridge.getPlayerPos(player, true);
      const ePos = this.bridge.getPlayerPos(ent, false);
      if (!pPos || !ePos) return true;
      const pEyeY = pPos.y + pPos.eyeHeight;
      const eEyeY = ePos.y + ePos.eyeHeight;
      const verticalDelta = Math.abs(eEyeY - pEyeY);
      // Vape V4 vertical check: prevents extended reach when target is significantly higher/lower
      return verticalDelta <= 2.35;
    }

    _passesReachTargetChecks(player, ent, cfg) {
      if (!this._passesReachEntityFilter(ent, cfg.entityFilter, cfg.playersOnly)) return false;
      if (cfg.verticalCheck && !this._passesVerticalReachCheck(player, ent)) return false;
      return true;
    }

    _passesReachEntityFilter(ent, filterMode, playersOnly) {
      if (!ent || !this.bridge.isLivingEntity(ent)) return false;
      if (playersOnly) return this.bridge.isPlayerEntity(ent);
      if (filterMode === "Hostile Mobs") return this.bridge.isHostileEntity(ent);
      return true;
    }

    // --------------------------------------------------------------------------
    // MODULE 2: TRIGGERBOT
    // --------------------------------------------------------------------------
    _isValidTriggerbotTarget(player, pPos, target, targetMode, maxReach, requireVisibility) {
      if (!target || this.bridge.isSelfEntity(target)) return false;
      if (!this.bridge.isEntityAlive(target)) return false;
      if (!this.bridge.matchesEntityTargetFilter(target, targetMode)) return false;

      const aabb = this.bridge.getEntityAABB(target);
      if (!aabb) return false;
      const dist = distanceEyeToAABB(pPos, aabb);
      if (dist > maxReach) return false;

      if (requireVisibility && !this.bridge.canSeeEntity(player, target)) return false;
      return true;
    }

    _tickTriggerbot(player) {
      const cfg = this.config.modules.Triggerbot;
      if (!cfg.enabled || this.isAutoSoupBusy()) {
        if (this._tbLastTarget !== null) {
          this._tbLastTarget = null;
          this._tbTargetAcquireAt = 0;
        }
        this._tbHasActiveTarget = false;
        return;
      }

      const pPos = this.bridge.getPlayerPos(player, true);
      if (!pPos) {
        this._tbHasActiveTarget = false;
        return;
      }

      const now = performance.now();
      const targetMode = cfg.targetEntities || "All";

      // Weapon & Sword-only filter
      const itemInfo = this.bridge.getHeldItemInfo(player);
      if (cfg.swordOnly && !itemInfo.isSword) {
        this._tbHasActiveTarget = false;
        return;
      }
      if (cfg.weaponFilter === "Sword Only" && !itemInfo.isSword) {
        this._tbHasActiveTarget = false;
        return;
      }
      if (cfg.weaponFilter === "Weapons Only" && !itemInfo.isWeapon) {
        this._tbHasActiveTarget = false;
        return;
      }

      // Yield to SilentAura when actively engaging a target so packet order & CPS stay clean
      if (this._saHasActiveTarget) {
        this._tbHasActiveTarget = false;
        return;
      }

      // Always guard against attacking while using an item or in the same tick as a block/unblock transition
      if (this.bridge.isUsingItem(player)) {
        if (itemInfo && itemInfo.isSword && this._bhKeyHeld) {
          this._releaseBlockhit();
        }
        this._tbHasActiveTarget = false;
        return;
      }
      if (!this.bridge.canDispatchAttackSafely(this.bridge.getAdaptiveMinGapMs(42, 32))) {
        this._tbHasActiveTarget = false;
        return;
      }

      // Critical-hit-only requirement
      if (cfg.criticalsOnly) {
        const fallDist = this.bridge.num(player, ["fallDistance"], 0, "fallDistance");
        const onGround = this.bridge.bool(player, ["onGround"], true, "onGround");
        const inWater = this.bridge.bool(player, ["inWater", "isInWater"], false, "inWater");
        const onLadder = this.bridge.bool(player, ["isOnLadder"], false, "isOnLadder");
        if (onGround || fallDist <= 0.05 || inWater || onLadder) {
          this._tbHasActiveTarget = false;
          return;
        }
      }

      const maxReach =
        this.config.modules.Reach && this.config.modules.Reach.enabled
          ? this._rollSwingCombatReach(player, cfg.range)
          : this._getEffectiveCombatReach(cfg.range);

      // 1. Check vanilla crosshair entity first (with eye-to-AABB reach & entity filter)
      let target = null;
      let hitDist = 0;
      let btSample = null;

      const vanillaHover = this.bridge.getObjectMouseOverEntity();
      if (
        vanillaHover &&
        this._isValidTriggerbotTarget(player, pPos, vanillaHover, targetMode, maxReach, cfg.requireVisibility)
      ) {
        target = vanillaHover;
        const aabb = this.bridge.getEntityAABB(vanillaHover);
        hitDist = aabb ? distanceEyeToAABB(pPos, aabb) : 0;
      }

      // 2. Raycast against loaded living entities under crosshair
      if (!target) {
        const entities = this.getEntitiesForTick();
        const ray = raycastEntityHit(
          this.bridge,
          player,
          entities,
          maxReach,
          cfg.requireVisibility,
          (ent) => this.bridge.matchesEntityTargetFilter(ent, targetMode)
        );
        if (ray && ray.entity) {
          target = ray.entity;
          hitDist = ray.distance;
        }
      }

      // 3. Backtrack historical hitbox fallback when target strafes/moves off live crosshair
      let isBacktrackTarget = false;
      if (!target && this.config.modules.Backtrack && this.config.modules.Backtrack.enabled) {
        const btHit = this.findBacktrackRaycastHit(player, maxReach, false);
        if (btHit && btHit.entity && this.bridge.matchesEntityTargetFilter(btHit.entity, targetMode)) {
          target = btHit.entity;
          hitDist = btHit.distance;
          isBacktrackTarget = true;
        }
      }

      if (!target) {
        this._tbLastTarget = null;
        this._tbTargetAcquireAt = 0;
        this._tbHasActiveTarget = false;
        return;
      }

      this._tbHasActiveTarget = true;

      // Target switching behavior
      if (
        cfg.targetSwitching === "Single Target" &&
        this._tbLastTarget &&
        !this.bridge.isSameEntity(this._tbLastTarget, target)
      ) {
        const stillValid = this._isValidTriggerbotTarget(
          player,
          pPos,
          this._tbLastTarget,
          targetMode,
          maxReach,
          cfg.requireVisibility
        );
        if (stillValid) return;
      }

      if (!this._tbLastTarget || !this.bridge.isSameEntity(this._tbLastTarget, target)) {
        this._tbLastTarget = target;
        this._tbTargetAcquireAt = now;
      }

      // Attack delay after acquiring target
      const delayMs = Math.max(0, Number(cfg.attackDelay) || 0);
      if (now - this._tbTargetAcquireAt < delayMs) return;

      // Immediate 1-tick hurt-frame guard when Attack Cooldown is enabled
      if (cfg.respectCooldown) {
        const hurtTime = this.bridge.num(target, ["hurtTime"], 0, "entHurtTime");
        if (hurtTime >= 9) return;
      }

      if (now < this._tbNextAttackAt) return;

      // Final re-validation immediately before dispatching left-click attack action
      const validLive = this._isValidTriggerbotTarget(player, pPos, target, targetMode, maxReach, cfg.requireVisibility);
      const validBt = !validLive && isBacktrackTarget ? this.findBacktrackRaycastHit(player, maxReach, true) : null;
      if (!validLive && !validBt) {
        this._tbLastTarget = null;
        this._tbTargetAcquireAt = 0;
        this._tbHasActiveTarget = false;
        return;
      }

      // Execute verified Minecraft 1.8.8 attack action (rewinding target hitbox when hitting via Backtrack)
      const attacked = validBt
        ? this.bridge.attackEntityWithBacktrack(target, validBt.sample)
        : this.bridge.attackEntity(target);
      if (attacked) {
        this._recordReachExtendedHit(hitDist);
        this.reachTelemetry.lastHitDistance = hitDist;
        this.notifyAttackHit(target);
      }

      // Schedule next click interval using humanized CPS distribution
      this._tbNextAttackAt = now + this._sampleHumanizedClickIntervalMs(cfg.minCps, cfg.maxCps, cfg.randomizeTiming, 0, "tb");
    }

    // --------------------------------------------------------------------------
    // MODULE 3: AUTOCLICKER
    // --------------------------------------------------------------------------
    _sampleHumanizedClickIntervalMs(minCps, maxCps, randomizeTiming, extraDelayMs = 0, stateKey = "ac", nowMs = null) {
      const lo = clampNumber(minCps, 1, 20, 9.0);
      const hi = clampNumber(maxCps, lo, 20, Math.max(lo, 13.0));
      const meanCps = (lo + hi) * 0.5;
      const extra = Number.isFinite(extraDelayMs) ? Math.max(0, extraDelayMs) : 0;
      const targetInt = 1000 / Math.max(1, meanCps) + extra;
      if (!this._clickRngState) this._clickRngState = {};
      const st = this._clickRngState[stateKey] || (this._clickRngState[stateKey] = { drift: 0, lastZ: 0, targetAt: 0 });

      let rawInt = targetInt;
      if (randomizeTiming) {
        // Sample directly in interval space around 1000/meanCps to eliminate Jensen downward CPS bias
        const minInt = 1000 / Math.max(1, hi) + extra;
        const maxInt = 1000 / Math.max(1, lo) + extra;
        const halfSpan = Math.max((maxInt - minInt) * 0.5, targetInt * 0.045);

        // Zero-mean Ornstein-Uhlenbeck drift + motor memory (aperiodic, non-repeating)
        const prevDrift = Number.isFinite(st.drift) ? st.drift : 0;
        const step = (Math.random() + Math.random() - 1.0) * 0.14;
        const drift = Math.max(-0.42, Math.min(0.42, prevDrift * 0.84 + step));
        st.drift = drift;

        const prevZ = Number.isFinite(st.lastZ) ? st.lastZ : 0;
        const fresh = (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
        const z = Math.max(-1.0, Math.min(1.0, prevZ * 0.24 + fresh * 0.76 + drift * 0.58));
        st.lastZ = z;

        // Subtle zero-mean right-skewed tail for organic human cadence without lowering average CPS
        const r = Math.random();
        const skew = (Math.pow(r, 2.2) - 1.0 / 3.2) * 0.30;
        const adjZ = Math.max(-1.15, Math.min(1.30, z + skew));
        rawInt = targetInt + adjZ * halfSpan;
        if (hi > lo) {
          rawInt = Math.max(minInt * 0.94, Math.min(maxInt * 1.12, rawInt));
        }
      }

      // Bounded sub-tick phase tracking so 20 TPS rounding matches configured CPS exactly without burst catch-up
      if (typeof nowMs === "number" && Number.isFinite(nowMs)) {
        const maxCarry = Math.max(120, targetInt * 2.0);
        let nextTarget;
        if (st.targetAt > 0 && nowMs - st.targetAt <= maxCarry) {
          nextTarget = st.targetAt + rawInt;
          nextTarget = Math.max(nowMs - 18, Math.min(nowMs + rawInt + 35, nextTarget));
        } else {
          nextTarget = nowMs + rawInt;
        }
        st.targetAt = nextTarget;
        return nextTarget - nowMs;
      }
      return Math.max(44.0, rawInt);
    }

    _computeAutoclickerIntervalMs(nowMs = null) {
      const cfg = this.config.modules.Autoclicker;
      const extraDelayMs = clampNumber(cfg.clickDelay, 0, 250, 0);
      return this._sampleHumanizedClickIntervalMs(cfg.minCps, cfg.maxCps, cfg.randomizeTiming, extraDelayMs, "ac", nowMs);
    }

    _tickAutoclicker(player) {
      const cfg = this.config.modules.Autoclicker;
      if (!cfg.enabled || !this._acLmbHeld || this.isAutoSoupBusy()) {
        this._acWasHeld = false;
        return;
      }

      if (this.bridge.isScreenOpen()) {
        this._acLmbHeld = false;
        this._acWasHeld = false;
        this._acNextClickAt = 0;
        if (this._clickRngState && this._clickRngState.ac) {
          this._clickRngState.ac.targetAt = 0;
        }
        return;
      }

      const now = performance.now();
      const syncCycle = this.bridge._syncCycle || 0;

      // Sync rising edge of physical LMB press so native click and first automated click never stack in 1 tick
      if (!this._acWasHeld) {
        this._acWasHeld = true;
        this._acLastClickSyncCycle = syncCycle;
        if (this._clickRngState && this._clickRngState.ac) {
          this._clickRngState.ac.targetAt = 0;
        }
        this._acNextClickAt = Math.max(this._acNextClickAt || 0, now + 45);
        return;
      }

      // Yield to real item use (soup, potions, bow) unless Blockhit is holding the sword block
      if (this.bridge.isUsingItem(player) && !this._bhKeyHeld) return;
      if (cfg.ignoreWhenMining && this.bridge.isMiningBlock()) return;
      if (this._saHasActiveTarget || this._saAttackingNow || this._saBlocking) return;
      if (this.config.modules.Triggerbot.enabled && this._tbHasActiveTarget) return;

      if (now < this._acNextClickAt) return;
      const acMinGap = this.bridge.getAdaptiveMinGapMs(46, 34);
      if (this._bhLastUnblockAt && now - this._bhLastUnblockAt < acMinGap) return;
      if (!this.bridge.canDispatchAttackSafely(acMinGap)) return;
      if (this.bridge._lastClickDispatchAt && now - this.bridge._lastClickDispatchAt < this.bridge.getAdaptiveMinGapMs(44, 32)) return;

      // Enforce at most 1 automated click per 20 TPS server tick (prevents NCP Fight.Speed & Vulcan double-click flags)
      if (this._acLastClickSyncCycle === syncCycle) return;

      // Release active sword block cleanly on this tick and swing on the following tick (GrimAC/Vulcan/NCP safe)
      if (this._bhKeyHeld) {
        const bhCfg = this.config.modules.Blockhit;
        this._releaseBlockhit();
        if (!bhCfg || bhCfg.unblockBeforeAttack !== false) {
          this._acLastClickSyncCycle = syncCycle;
          return;
        }
      }

      const cond = cfg.activationCondition || "Always While Held";
      const itemInfo = this.bridge.getHeldItemInfo(player);
      if (cond === "Sword Only" && !itemInfo.isSword) return;
      if (cond === "Weapons Only" && !itemInfo.isWeapon) return;

      const reachCfg = this.config.modules.Reach;
      const reachOn = Boolean(reachCfg && reachCfg.enabled);
      const maxReach = reachOn ? this._rollSwingCombatReach(player, 3.0) : this._getEffectiveCombatReach(3.0);
      let target = null;
      let hitDist = 0;

      // Only attack entities directly under the true vanilla crosshair (prevents GrimAC HitBox/Simulation flags)
      const vanillaHover = this.bridge.getObjectMouseOverEntity();
      if (
        vanillaHover &&
        !this.bridge.isSelfEntity(vanillaHover) &&
        this.bridge.isLivingEntity(vanillaHover) &&
        this.bridge.isEntityAlive(vanillaHover) &&
        (!reachOn || this._passesReachTargetChecks(player, vanillaHover, reachCfg))
      ) {
        const pPos = this.bridge.getPlayerPos(player, true);
        const aabb = this.bridge.getEntityAABB(vanillaHover);
        const d = pPos && aabb ? distanceEyeToAABB(pPos, aabb) : 0;
        if (d <= maxReach) {
          target = vanillaHover;
          hitDist = d;
        }
      }

      if (cond === "Target in Crosshair" && !target) {
        return;
      }

      // Vanilla sets a 10-tick cooldown after a bare swing, which would cap CPS at ~2 whenever no entity is under the
      // crosshair. Clear it (client-side counter only) so the configured CPS holds, except while breaking blocks.
      const clicked = this.bridge.performLeftClickInput({
        clearMissCooldown: Boolean(target) || !this.bridge.isMiningBlock()
      });
      if (clicked) {
        this._acLastClickSyncCycle = syncCycle;
        if (target && !this.bridge.isMiningBlock()) {
          const mcCheck = this.bridge.getMinecraft();
          const rawMcCheck = this.bridge.getRawMinecraft();
          const missedCounter =
            (mcCheck && typeof mcCheck.leftClickCounter === "number" && mcCheck.leftClickCounter >= 10) ||
            (rawMcCheck && typeof rawMcCheck.$leftClickCounter === "number" && rawMcCheck.$leftClickCounter >= 10);
          const postHover = this.bridge.getObjectMouseOverEntity();
          if (!missedCounter && postHover && this.bridge.isSameEntity(postHover, target)) {
            this._recordReachExtendedHit(hitDist);
            this.reachTelemetry.lastHitDistance = hitDist;
            this.notifyAttackHit(target);
          }
        }
        this._acNextClickAt = now + this._computeAutoclickerIntervalMs(now);
      }
    }

    // --------------------------------------------------------------------------
    // MODULE 4: AIM ASSIST (SMOOTH, CRITICALLY DAMPED, FRAME-RATE INDEPENDENT)
    // --------------------------------------------------------------------------
    _isAimAssistTargetEligible(player, pPos, curRot, ent, cfg) {
      if (!ent || !this.bridge.isEntityAlive(ent) || this.bridge.isSelfEntity(ent)) return null;
      const targetMode = cfg.targetEntities || "All";
      if (!this.bridge.matchesEntityTargetFilter(ent, targetMode)) return null;
      const tPos = this.bridge.getPlayerPos(ent, false);
      if (!tPos) return null;

      const maxRange = Math.max(1.5, Math.min(6.0, Number(cfg.range) || 4.2));
      const maxFov = Math.max(10, Math.min(250, Number(cfg.fov) || 200));

      const aabb = this.bridge.getEntityAABB(ent);
      const clampCoord = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
      const aimPoint = aabb
        ? {
            x: clampCoord((aabb.minX + aabb.maxX) * 0.5 + (pPos.x - (aabb.minX + aabb.maxX) * 0.5) * 0.15, aabb.minX + 0.08, aabb.maxX - 0.08),
            y: clampCoord(aabb.minY + (aabb.maxY - aabb.minY) * 0.62, aabb.minY + 0.2, aabb.maxY - 0.15),
            z: clampCoord((aabb.minZ + aabb.maxZ) * 0.5 + (pPos.z - (aabb.minZ + aabb.maxZ) * 0.5) * 0.15, aabb.minZ + 0.08, aabb.maxZ - 0.08)
          }
        : {
            x: tPos.x,
            y: tPos.y + tPos.eyeHeight * 0.78,
            z: tPos.z
          };
      const angles = computeAnglesToPoint(pPos, aimPoint);
      if (!Number.isFinite(angles.yaw) || !Number.isFinite(angles.pitch) || angles.distance3D > maxRange) {
        return null;
      }

      const deltaYaw = Math.abs(wrapDegrees(angles.yaw - curRot.yaw));
      const deltaPitch = Math.abs(angles.pitch - curRot.pitch);
      const angularDist = Math.sqrt(deltaYaw * deltaYaw + deltaPitch * deltaPitch);
      if (angularDist > maxFov * 0.5) return null;
      if (cfg.requireVisibility && !this.bridge.canSeeEntity(player, ent)) return null;

      return { angles, angularDist };
    }

    _selectAimAssistTarget(player) {
      const cfg = this.config.modules.AimAssist;
      if (!cfg.enabled || (!cfg.horizontalAssist && !cfg.verticalAssist && !cfg.silentAim)) {
        this._aaTarget = null;
        this._aaEngageBlend = 0;
        return;
      }

      const pPos = this.bridge.getPlayerPos(player, true);
      if (!pPos) return;
      const curRot = this.bridge.getRotation(player);
      if (!Number.isFinite(curRot.yaw) || !Number.isFinite(curRot.pitch)) return;

      const entities = this.getEntitiesForTick();
      let bestTarget = null;
      let bestScore = Infinity;

      for (let i = 0; i < entities.length; i++) {
        const ent = entities[i];
        const info = this._isAimAssistTargetEligible(player, pPos, curRot, ent, cfg);
        if (!info) continue;

        let score = info.angularDist;
        if (cfg.targetSelection === "Nearest Distance") {
          score = info.angles.distance3D;
        } else if (cfg.targetSelection === "Lowest Health") {
          score = this.bridge.num(ent, ["getHealth", "health"], 20, "entHealth");
        }

        if (cfg.stickyTracking && ent === this._aaTarget) {
          score *= 0.62;
        }

        if (score < bestScore) {
          bestScore = score;
          bestTarget = ent;
        }
      }

      if (bestTarget !== this._aaTarget) {
        this._aaTarget = bestTarget;
        this._aaEngageBlend = bestTarget ? 0.15 : 0;
      }
      this._aaLastSelectTick = this._tickCounter;
    }

    _updateAimAssistFrame(player, dt) {
      const cfg = this.config.modules.AimAssist;
      const nowFrame = performance.now();
      const inClickWindow = Boolean(
        this._acLmbHeld ||
        (this._keyState && this._keyState.lmb) ||
        (this._aaLastClickAt && nowFrame - this._aaLastClickAt <= 220)
      );
      if (
        !cfg.enabled ||
        (!cfg.horizontalAssist && !cfg.verticalAssist && !cfg.silentAim) ||
        (!cfg.silentAim && cfg.clickAim && !inClickWindow) ||
        (cfg.weaponsOnly && !(this.bridge.getHeldItemInfo(player) || {}).isWeapon)
      ) {
        this._aaTarget = null;
        this._aaEngageBlend = 0;
        this._aaLastSetYaw = null;
        this._aaLastSetPitch = null;
        this._aaRemYaw = 0;
        this._aaRemPitch = 0;
        this._aaSilentYaw = null;
        this._aaSilentPitch = null;
        const otherOwner = Boolean(
          this._saHasActiveTarget ||
          this._saSilentYaw !== null ||
          this._scHasActivePlacement ||
          this._scSilentYaw !== null
        );
        if (!otherOwner) {
          this.bridge.clearSilentRotation();
        }
        return;
      }

      const isSilent = Boolean(cfg.silentAim);
      const silentMode = cfg.silentAimMode || "Vulcan / NCP";
      const otherSilentOwner = Boolean(
        this._saHasActiveTarget ||
        this._saSilentYaw !== null ||
        this._scHasActivePlacement ||
        this._scSilentYaw !== null
      );
      if (!isSilent) {
        this._aaSilentYaw = null;
        this._aaSilentPitch = null;
        if (!otherSilentOwner) {
          this.bridge.clearSilentRotation();
        }
      } else {
        if (otherSilentOwner) {
          this._aaSilentYaw = null;
          this._aaSilentPitch = null;
          this._aaRemYaw = 0;
          this._aaRemPitch = 0;
          return;
        }
        this.bridge._ensureSilentAndFakeLagHooks();
      }

      const pPos = this.bridge.getPlayerPos(player, true);
      if (!pPos) return;
      const curRot = this.bridge.getRotation(player);
      if (!Number.isFinite(curRot.yaw) || !Number.isFinite(curRot.pitch)) return;

      let targetInfo = null;
      if (this._aaTarget) {
        targetInfo = this._isAimAssistTargetEligible(player, pPos, curRot, this._aaTarget, cfg);
        if (!targetInfo) {
          this._aaTarget = null;
        }
      }
      if (!this._aaTarget) {
        this._selectAimAssistTarget(player);
        if (this._aaTarget) {
          targetInfo = this._isAimAssistTargetEligible(player, pPos, curRot, this._aaTarget, cfg);
        }
      }

      if (!this._aaTarget || !targetInfo) {
        this._aaEngageBlend = Math.max(0, this._aaEngageBlend - dt * 6.0);
        this._aaLastSetYaw = null;
        this._aaLastSetPitch = null;
        this._aaRemYaw = 0;
        this._aaRemPitch = 0;
        if (isSilent && this._aaSilentYaw !== null && this._aaSilentPitch !== null) {
          // Smoothly return virtual server rotation on 20 TPS ticks (prevents sub-frame GCD oscillation)
          const syncCycle = this.bridge._syncCycle || 0;
          if (this._aaLastSilentSyncCycle !== syncCycle) {
            this._aaLastSilentSyncCycle = syncCycle;
            const retYaw = wrapDegrees(curRot.yaw - this._aaSilentYaw);
            const retPitch = curRot.pitch - this._aaSilentPitch;
            const gcd = this.bridge.getMouseSensitivityGCD();
            if (Math.abs(retYaw) <= Math.max(0.8, gcd * 2) && Math.abs(retPitch) <= Math.max(0.8, gcd * 2)) {
              this._aaSilentYaw = null;
              this._aaSilentPitch = null;
              this.bridge.clearSilentRotation();
            } else {
              const maxRet = Math.max(2.0, Number(cfg.maxRotationPerTick) || 6.5);
              const rawNextY = this._aaSilentYaw + Math.max(-maxRet, Math.min(maxRet, retYaw * 0.7));
              const rawNextP = Math.max(
                -90,
                Math.min(90, this._aaSilentPitch + Math.max(-maxRet, Math.min(maxRet, retPitch * 0.7)))
              );
              const qRet = this.bridge.quantizeSilentRotation(
                rawNextY,
                rawNextP,
                this._aaSilentYaw,
                this._aaSilentPitch,
                silentMode
              );
              this._aaSilentYaw = qRet.yaw;
              this._aaSilentPitch = qRet.pitch;
              this.bridge.setSilentRotation(qRet.yaw, qRet.pitch, curRot.yaw, curRot.pitch, silentMode, true);
            }
          }
        }
        return;
      }

      if (isSilent) {
        if (!Number.isFinite(this._aaSilentYaw) || !Number.isFinite(this._aaSilentPitch)) {
          this._aaSilentYaw = curRot.yaw;
          this._aaSilentPitch = curRot.pitch;
        }
      }

      const activeYaw = isSilent ? this._aaSilentYaw : curRot.yaw;
      const activePitch = isSilent ? this._aaSilentPitch : curRot.pitch;

      const rawDiffYaw = wrapDegrees(targetInfo.angles.yaw - activeYaw);
      const rawDiffPitch = targetInfo.angles.pitch - activePitch;

      let userOverrideYaw = false;
      let userOverridePitch = false;
      if (!isSilent && this._aaLastSetYaw !== null && this._aaLastSetPitch !== null) {
        const userDeltaYaw = wrapDegrees(curRot.yaw - this._aaLastSetYaw);
        const userDeltaPitch = curRot.pitch - this._aaLastSetPitch;
        if (Math.abs(userDeltaYaw) > 0.25 && Math.sign(userDeltaYaw) !== Math.sign(rawDiffYaw)) {
          userOverrideYaw = true;
        }
        if (Math.abs(userDeltaPitch) > 0.25 && Math.sign(userDeltaPitch) !== Math.sign(rawDiffPitch)) {
          userOverridePitch = true;
        }
      }

      const accel = Math.max(0.1, Number(cfg.acceleration) || 1.15);
      const rampRate = 2.2 + accel * 3.2;
      this._aaEngageBlend = Math.min(1.0, this._aaEngageBlend + dt * rampRate);
      const engageFactor = smoothstep01(this._aaEngageBlend);

      const dist3D = Math.max(0.5, targetInfo.angles.distance3D);
      const hitboxHalfDeg = (Math.atan2(0.28, dist3D) * 180) / Math.PI;
      const comfortZone = isSilent
        ? Math.max(0.2, Math.min(0.65, hitboxHalfDeg * 0.14))
        : Math.max(0.75, Math.min(1.6, hitboxHalfDeg * 0.28));

      const absYaw = Math.abs(rawDiffYaw);
      const absPitch = Math.abs(rawDiffPitch);

      const rawYawTaper = absYaw <= comfortZone ? 0 : smoothstep01((absYaw - comfortZone) / Math.max(1.2, comfortZone * 1.6));
      const rawPitchTaper = absPitch <= comfortZone ? 0 : smoothstep01((absPitch - comfortZone) / Math.max(1.2, comfortZone * 1.6));
      const yawTaper = rawYawTaper * (0.35 + 0.65 * rawYawTaper);
      const pitchTaper = rawPitchTaper * (0.35 + 0.65 * rawPitchTaper);

      const smoothness = Math.max(1.0, Number(cfg.smoothness) || 5.5);
      const maxRange = Math.max(1.5, Math.min(6.0, Number(cfg.range) || 4.2));
      const rawMaxRot = Math.max(0.5, Number(cfg.maxRotationPerTick) || 5.5);
      const maxRotPerTick = (isSilent && silentMode !== "Standard") ? Math.min(6.5, rawMaxRot) : rawMaxRot;
      const maxStepFrame = maxRotPerTick * 20.0 * dt;

      let distFactor = 1.0;
      if (cfg.distanceAssist) {
        const ratio = Math.max(0.3, Math.min(1.25, dist3D / maxRange));
        distFactor = 0.75 + ratio * 0.4;
      }

      let stepYaw = 0;
      let stepPitch = 0;

      // Vape v4 Silent Aim controls both horizontal (yaw) and vertical (pitch) server rotations silently while keeping client camera locked
      const allowYaw = isSilent ? true : Boolean(cfg.horizontalAssist);
      const allowPitch = isSilent ? true : Boolean(cfg.verticalAssist);

      if (allowYaw && !userOverrideYaw && yawTaper > 0) {
        const hSpeed = Math.max(0.1, Number(cfg.horizontalSpeed) || 4.5);
        const omegaYaw = ((hSpeed * 2.35) / smoothness) * distFactor;
        const alphaYaw = (1 - Math.exp(-omegaYaw * dt)) * engageFactor * yawTaper;
        const desiredYaw = rawDiffYaw * alphaYaw;
        stepYaw = Math.max(-maxStepFrame, Math.min(maxStepFrame, desiredYaw));
        if (Math.abs(stepYaw) > absYaw) stepYaw = rawDiffYaw;
      }

      if (allowPitch && !userOverridePitch && pitchTaper > 0) {
        const vSpeed = Math.max(0.1, Number(cfg.verticalSpeed) || 2.8);
        const omegaPitch = ((vSpeed * 2.35) / smoothness) * distFactor;
        const alphaPitch = (1 - Math.exp(-omegaPitch * dt)) * engageFactor * pitchTaper;
        const desiredPitch = rawDiffPitch * alphaPitch;
        stepPitch = Math.max(-maxStepFrame, Math.min(maxStepFrame, desiredPitch));
        if (Math.abs(stepPitch) > absPitch) stepPitch = rawDiffPitch;
      }

      if (userOverrideYaw || yawTaper <= 0) this._aaRemYaw = 0;
      if (userOverridePitch || pitchTaper <= 0) this._aaRemPitch = 0;

      if (Number.isFinite(stepYaw) && Number.isFinite(stepPitch)) {
        const gcd = Math.max(0.01, this.bridge.getMouseSensitivityGCD());
        this._aaRemYaw = Math.max(-180, Math.min(180, (this._aaRemYaw || 0) + stepYaw));
        this._aaRemPitch = Math.max(-90, Math.min(90, (this._aaRemPitch || 0) + stepPitch));

        if (isSilent) {
          // Commit silent rotation steps once per 20 TPS server tick to avoid sub-frame GCD oscillation
          const syncCycle = this.bridge._syncCycle || 0;
          if (this._aaLastSilentSyncCycle !== syncCycle) {
            this._aaLastSilentSyncCycle = syncCycle;
            const rawTargetYaw = activeYaw + this._aaRemYaw;
            const rawTargetPitch = Math.max(-90, Math.min(90, activePitch + this._aaRemPitch));
            const qStep = this.bridge.quantizeSilentRotation(rawTargetYaw, rawTargetPitch, activeYaw, activePitch, silentMode);
            const consumedYaw = wrapDegrees(qStep.yaw - activeYaw);
            const consumedPitch = qStep.pitch - activePitch;
            this._aaRemYaw -= consumedYaw;
            this._aaRemPitch -= consumedPitch;
            this._aaSilentYaw = qStep.yaw;
            this._aaSilentPitch = qStep.pitch;
            this.bridge.setSilentRotation(qStep.yaw, qStep.pitch, curRot.yaw, curRot.pitch, silentMode, true);
          }
        } else if (!cfg.silentAim) {
          const stepsY = Math.trunc(this._aaRemYaw / gcd);
          const stepsP = Math.trunc(this._aaRemPitch / gcd);
          const qStepYaw = stepsY * gcd;
          const qStepPitch = stepsP * gcd;
          this._aaRemYaw -= qStepYaw;
          this._aaRemPitch -= qStepPitch;
          const appliedYaw = curRot.yaw + qStepYaw;
          const appliedPitch = Math.max(-90, Math.min(90, curRot.pitch + qStepPitch));
          if (Math.abs(qStepYaw) > 1e-6 || Math.abs(qStepPitch) > 1e-6) {
            this.bridge.setRotation(player, appliedYaw, appliedPitch);
          }
          this._aaLastSetYaw = appliedYaw;
          this._aaLastSetPitch = appliedPitch;
        }
      }
    }

    // --------------------------------------------------------------------------
    // MODULE: SILENT AURA (360° SILENT ROTATIONS + VULCAN/NCP/GRIM AUTO-BLOCK)
    // --------------------------------------------------------------------------
    _releaseSilentAuraBlock(player, forceExternalSword = false, suppressMs = 55) {
      const p = player || this.bridge.getPlayer();
      const holdingSword = Boolean(p && (this.bridge.getHeldItemInfo(p) || {}).isSword);
      const canReleaseExternal = forceExternalSword && holdingSword && this.bridge.isUsingItem(p);
      if (!this._saBlocking && !this._bhKeyHeld && !canReleaseExternal) return;
      this._saBlocking = false;
      this._saReblockAt = 0;
      if (this._bhKeyHeld) {
        this._releaseBlockhit(suppressMs > 0);
      }
      try {
        if (p && holdingSword) {
          this.bridge.stopUsingCurrentItem(p, suppressMs);
          if (suppressMs > 0) {
            this.bridge.suppressUseItemKey(suppressMs);
          }
        } else if (p && this.bridge.isUsingItem(p)) {
          // Never cancel or suppress active non-sword item use (soup, food, potions, bow draw)
          this.bridge.setUseItemKeyPressed(false, false);
        } else if (suppressMs > 0) {
          this.bridge.suppressUseItemKey(suppressMs);
        } else {
          this.bridge.setUseItemKeyPressed(false, false);
        }
      } catch (_) {
        try {
          if (suppressMs > 0) this.bridge.suppressUseItemKey(suppressMs);
          else this.bridge.setUseItemKeyPressed(false, false);
        } catch (__) {}
      }
    }

    _engageSilentAuraBlock(player, mode) {
      if (!player) return;
      const itemInfo = this.bridge.getHeldItemInfo(player);
      if (!itemInfo || !itemInfo.isSword) {
        this._releaseSilentAuraBlock(player);
        return;
      }
      const minGap = this.bridge.getAdaptiveMinGapMs(mode === "GrimAC" ? 42 : 38, mode === "GrimAC" ? 34 : 32);
      if (mode !== "Vanilla" && !this.bridge.canStartSwordBlockSafely(minGap)) {
        return;
      }
      const currentlyUsing = this.bridge.isUsingItem(player);
      if (!this._saBlocking || !currentlyUsing) {
        // Single-path engagement: direct sendUseItem first, keybind pulse only when not aiming at an entity
        const activated = this.bridge.useCurrentHeldItem(player);
        if (activated || this.bridge.isUsingItem(player)) {
          this._saBlocking = true;
          this.bridge.setUseItemKeyPressed(true, false);
        } else {
          this.bridge.setUseItemKeyPressed(true, !this.bridge.getObjectMouseOverEntity());
          this._saBlocking = true;
        }
      } else if (!this.bridge._isUseItemKeySuppressed()) {
        // Keep keyBindUseItem pressed across ticks so Minecraft.runTick() never cancels active sword block
        this.bridge.setUseItemKeyPressed(true, false);
      }
    }

    _resetSilentAuraState(releaseBlock = true) {
      const hadSilent = this._saSilentYaw !== null || this._saSilentPitch !== null;
      this._saTarget = null;
      this._saSilentYaw = null;
      this._saSilentPitch = null;
      this._saNextAttackAt = 0;
      this._saReblockAt = 0;
      this._saHasActiveTarget = false;
      if (this._clickRngState && this._clickRngState.sa) {
        this._clickRngState.sa.targetAt = 0;
      }
      if (releaseBlock) {
        this._releaseSilentAuraBlock(this.bridge.getPlayer());
      }
      if (hadSilent && !(this.config.modules.AimAssist && this.config.modules.AimAssist.enabled && this.config.modules.AimAssist.silentAim)) {
        this.bridge.clearSilentRotation();
      }
    }

    _computeSilentAuraAimInfo(player, pPos, curRot, ent, maxRange, maxFov, requireVisibility) {
      if (!ent || !this.bridge.isEntityAlive(ent) || this.bridge.isSelfEntity(ent)) return null;

      const aabb = this.bridge.getEntityAABB(ent);
      const tPos = this.bridge.getPlayerPos(ent, false);
      if (!aabb && !tPos) return null;

      let dist = Infinity;
      let aimX = 0;
      let aimY = 0;
      let aimZ = 0;

      const eyeHeight = Number.isFinite(pPos.eyeHeight) ? pPos.eyeHeight : 1.62;
      const eyeY = Number.isFinite(pPos.eyeY) ? pPos.eyeY : pPos.y + eyeHeight;
      const eyePos = { x: pPos.x, y: pPos.y, z: pPos.z, eyeHeight, eyeY };

      if (aabb) {
        dist = distanceEyeToAABB(eyePos, aabb);
        const cx = (aabb.minX + aabb.maxX) * 0.5;
        const cz = (aabb.minZ + aabb.maxZ) * 0.5;
        const halfW = Math.max(0.04, (aabb.maxX - aabb.minX) * 0.22);
        const halfD = Math.max(0.04, (aabb.maxZ - aabb.minZ) * 0.22);
        aimX = Math.max(cx - halfW, Math.min(cx + halfW, eyePos.x));
        aimZ = Math.max(cz - halfD, Math.min(cz + halfD, eyePos.z));
        const minAimY = aabb.minY + (aabb.maxY - aabb.minY) * 0.28;
        const maxAimY = aabb.minY + (aabb.maxY - aabb.minY) * 0.82;
        aimY = Math.max(minAimY, Math.min(maxAimY, eyeY));
      } else {
        const tEyeH = Number.isFinite(tPos.eyeHeight) ? tPos.eyeHeight : 1.62;
        aimX = tPos.x;
        aimY = tPos.y + tEyeH * 0.78;
        aimZ = tPos.z;
        const dx = aimX - eyePos.x;
        const dy = aimY - eyeY;
        const dz = aimZ - eyePos.z;
        dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      }

      if (!Number.isFinite(dist) || dist > maxRange) return null;

      const angles = computeAnglesToPoint(pPos, { x: aimX, y: aimY, z: aimZ });
      if (!Number.isFinite(angles.yaw) || !Number.isFinite(angles.pitch)) return null;

      const deltaYaw = Math.abs(wrapDegrees(angles.yaw - curRot.yaw));
      const deltaPitch = Math.abs(angles.pitch - curRot.pitch);
      const angularDist = Math.sqrt(deltaYaw * deltaYaw + deltaPitch * deltaPitch);
      if (maxFov < 360 && angularDist > maxFov * 0.5) return null;

      // Line-of-sight is a world raycast: only run it for the few entities that are already in range and in FOV
      if (requireVisibility && !this.bridge.canSeeEntity(player, ent)) return null;

      return {
        angles,
        distance: dist,
        angularDist
      };
    }

    _selectSilentAuraTarget(player, pPos, curRot, cfg, maxRange) {
      const targetMode = cfg.targetEntities || "All";
      const maxFov = Math.max(15, Math.min(360, Number(cfg.fov) || 360));
      const requireVis = Boolean(cfg.requireVisibility);
      const priority = cfg.targetPriority || "Closest Distance";

      const entities = this.getEntitiesForTick();
      let bestTarget = null;
      let bestInfo = null;
      let bestScore = Infinity;

      for (let i = 0; i < entities.length; i++) {
        const ent = entities[i];
        if (!this.bridge.matchesEntityTargetFilter(ent, targetMode)) continue;
        const info = this._computeSilentAuraAimInfo(player, pPos, curRot, ent, maxRange, maxFov, requireVis);
        if (!info) continue;

        let score = info.distance;
        if (priority === "Lowest Health") {
          score = this.bridge.num(ent, ["getHealth", "health"], 20, "entHealth");
        } else if (priority === "Crosshair Angle") {
          score = info.angularDist;
        }

        // Slight target hysteresis to prevent erratic mid-fight target thrashing on Vulcan/GrimAC
        if (this._saTarget && this.bridge.isSameEntity(ent, this._saTarget)) {
          score *= 0.86;
        }

        if (score < bestScore) {
          bestScore = score;
          bestTarget = ent;
          bestInfo = info;
        }
      }

      return bestTarget && bestInfo ? { target: bestTarget, info: bestInfo } : null;
    }

    _stepSilentAuraRotation(player, curRot, targetAngles, maxStepDeg, cfg, target = null, maxRange = 3.15) {
      const silentAimEnabled = !cfg || cfg.silentAim !== false;
      const silentAimMode = (cfg && cfg.silentAimMode) || "GrimAC";
      const acTurnCap = silentAimMode === "GrimAC"
        ? 62
        : (silentAimMode === "Vulcan / Grim / NCP" ? 64 : (silentAimMode === "Vulcan / NCP" ? 72 : 180));
      const effectiveMaxStep = Math.min(acTurnCap, silentAimMode === "GrimAC" ? maxStepDeg * 0.85 : maxStepDeg);

      if (!Number.isFinite(this._saSilentYaw) || !Number.isFinite(this._saSilentPitch)) {
        this._saSilentYaw = curRot.yaw;
        this._saSilentPitch = curRot.pitch;
      }

      const diffYaw = wrapDegrees(targetAngles.yaw - this._saSilentYaw);
      const diffPitch = Math.max(-90, Math.min(90, targetAngles.pitch)) - this._saSilentPitch;

      // Smooth human deceleration + natural micro-jitter when locked on target (prevents GrimAC AimDuplicateLook & Vulcan linear-aim flags)
      const absDiffY = Math.abs(diffYaw);
      const absDiffP = Math.abs(diffPitch);
      const easeY = absDiffY > 30 ? 0.92 : absDiffY > 10 ? 0.84 : 0.76;
      const easeP = absDiffP > 20 ? 0.88 : 0.78;
      const desiredYaw = diffYaw * easeY;
      const desiredPitch = diffPitch * easeP;

      let stepYaw = Math.max(-effectiveMaxStep, Math.min(effectiveMaxStep, desiredYaw));
      let stepPitch = Math.max(-effectiveMaxStep, Math.min(effectiveMaxStep, desiredPitch));

      const rawNextYaw = this._saSilentYaw + stepYaw;
      const rawNextPitch = Math.max(-90, Math.min(90, this._saSilentPitch + stepPitch));

      const q = this.bridge.quantizeSilentRotation(
        rawNextYaw,
        rawNextPitch,
        this._saSilentYaw,
        this._saSilentPitch,
        silentAimMode
      );
      this._saSilentYaw = q.yaw;
      this._saSilentPitch = q.pitch;

      if (silentAimEnabled) {
        // Camera-locked 1st & 3rd person Silent Aim: client view angles stay untouched while server look angles update
        this.bridge.setSilentRotation(q.yaw, q.pitch, curRot.yaw, curRot.pitch, silentAimMode, true);
      } else {
        if (!(this.config.modules.AimAssist && this.config.modules.AimAssist.enabled && this.config.modules.AimAssist.silentAim)) {
          this.bridge.clearSilentRotation();
        }
        this.bridge.setRotation(player, q.yaw, q.pitch);
      }

      // Prioritize exact ray-AABB intersection (getEntityAABB already includes Minecraft's 0.1 collision border)
      if (target) {
        const pPos = this.bridge.getPlayerPos(player, true);
        const aabb = this.bridge.getEntityAABB(target);
        if (pPos && aabb) {
          const yawRad = (q.yaw * Math.PI) / 180;
          const pitchRad = (q.pitch * Math.PI) / 180;
          const dirX = -Math.sin(yawRad) * Math.cos(pitchRad);
          const dirY = -Math.sin(pitchRad);
          const dirZ = Math.cos(yawRad) * Math.cos(pitchRad);
          const eyeY = Number.isFinite(pPos.eyeY) ? pPos.eyeY : pPos.y + (Number.isFinite(pPos.eyeHeight) ? pPos.eyeHeight : 1.62);
          const hitT = raycastAABB(pPos.x, eyeY, pPos.z, dirX, dirY, dirZ, aabb, maxRange);
          if (hitT !== null) return true;
        }
      }

      const remYaw = Math.abs(wrapDegrees(targetAngles.yaw - q.yaw));
      const remPitch = Math.abs(targetAngles.pitch - q.pitch);
      const alignTol = silentAimMode === "GrimAC" ? 4.5 : 6.0;
      return remYaw <= alignTol && remPitch <= alignTol;
    }

    _unwindSilentAuraRotation(curRot, cfg) {
      if (this._saSilentYaw === null || this._saSilentPitch === null) return;
      const silentAimEnabled = !cfg || cfg.silentAim !== false;
      if (!silentAimEnabled) {
        this._saSilentYaw = null;
        this._saSilentPitch = null;
        if (!(this.config.modules.AimAssist && this.config.modules.AimAssist.enabled && this.config.modules.AimAssist.silentAim)) {
          this.bridge.clearSilentRotation();
        }
        return;
      }

      const silentAimMode = (cfg && cfg.silentAimMode) || "GrimAC";
      const retYaw = wrapDegrees(curRot.yaw - this._saSilentYaw);
      const retPitch = curRot.pitch - this._saSilentPitch;
      const rotPerTick = Math.max(10, Math.min(180, Number(cfg.rotationSpeed) || 65));
      const acTurnCap = silentAimMode === "GrimAC"
        ? 68
        : (silentAimMode === "Vulcan / Grim / NCP" ? 68 : (silentAimMode === "Vulcan / NCP" ? 75 : 180));
      const maxRetStep = Math.min(acTurnCap, silentAimMode === "GrimAC" ? rotPerTick * 0.88 : rotPerTick);

      if (Math.abs(retYaw) <= maxRetStep && Math.abs(retPitch) <= maxRetStep) {
        this._saSilentYaw = null;
        this._saSilentPitch = null;
        if (!(this.config.modules.AimAssist && this.config.modules.AimAssist.enabled && this.config.modules.AimAssist.silentAim)) {
          this.bridge.clearSilentRotation();
        }
        return;
      }

      const rawNextY = this._saSilentYaw + Math.max(-maxRetStep, Math.min(maxRetStep, retYaw));
      const rawNextP = Math.max(
        -90,
        Math.min(90, this._saSilentPitch + Math.max(-maxRetStep, Math.min(maxRetStep, retPitch)))
      );
      const qRet = this.bridge.quantizeSilentRotation(
        rawNextY,
        rawNextP,
        this._saSilentYaw,
        this._saSilentPitch,
        silentAimMode
      );
      this._saSilentYaw = qRet.yaw;
      this._saSilentPitch = qRet.pitch;
      this.bridge.setSilentRotation(qRet.yaw, qRet.pitch, curRot.yaw, curRot.pitch, silentAimMode, true);
    }

    _updateSilentAuraFrame(player, dt) {
      const cfg = this.config.modules.SilentAura;
      if (!cfg || !cfg.enabled || this.isAutoSoupBusy()) {
        if (this._saBlocking || this._saTarget !== null || this._saSilentYaw !== null) {
          this._resetSilentAuraState(true);
        }
        return;
      }

      // Silent rotations and Auto-Block engage/release transitions run strictly on the 20 TPS tick;
      // onRenderFrame only keeps keyBindUseItem pressed while already blocking.
      if (
        this._saHasActiveTarget &&
        cfg.autoBlock &&
        !this._saAttackingNow &&
        this._saBlocking &&
        !this.bridge._isUseItemKeySuppressed()
      ) {
        const held = this.bridge.getHeldItemInfo(player);
        if (held && held.isSword) {
          this.bridge.setUseItemKeyPressed(true, false);
        }
      }
    }

    _tickSilentAura(player) {
      const cfg = this.config.modules.SilentAura;
      if (!cfg || !cfg.enabled || this.isAutoSoupBusy()) {
        if (this._saBlocking || this._saTarget !== null || this._saSilentYaw !== null) {
          this._resetSilentAuraState(true);
        }
        return;
      }

      this.bridge._ensureSilentAndFakeLagHooks();

      const pPos = this.bridge.getPlayerPos(player, true);
      const curRot = this.bridge.getRotation(player);
      if (!pPos || !Number.isFinite(curRot.yaw) || !Number.isFinite(curRot.pitch)) {
        this._saTarget = null;
        this._saHasActiveTarget = false;
        this._releaseSilentAuraBlock(player);
        return;
      }

      const itemInfo = this.bridge.getHeldItemInfo(player);
      if (cfg.swordOnly && !itemInfo.isSword) {
        this._saTarget = null;
        this._saHasActiveTarget = false;
        this._releaseSilentAuraBlock(player);
        this._unwindSilentAuraRotation(curRot, cfg);
        return;
      }

      const maxRange = this._getEffectiveCombatReach(cfg.range);
      const selection = this._selectSilentAuraTarget(player, pPos, curRot, cfg, maxRange);
      if (!selection) {
        this._saTarget = null;
        this._saHasActiveTarget = false;
        this._releaseSilentAuraBlock(player);
        this._unwindSilentAuraRotation(curRot, cfg);
        return;
      }

      const target = selection.target;
      const info = selection.info;
      this._saTarget = target;
      this._saHasActiveTarget = true;

      // Advance GCD-quantized silent rotation toward target once per 20 TPS tick
      const rotPerTick = Math.max(10, Math.min(180, Number(cfg.rotationSpeed) || 65));
      const aligned = this._stepSilentAuraRotation(player, curRot, info.angles, rotPerTick, cfg, target, maxRange);

      const now = performance.now();
      const autoBlockEnabled = Boolean(cfg.autoBlock) && itemInfo.isSword;
      const blockMode = cfg.autoBlockMode || "NCP / Vulcan";
      const saSyncCycle = this.bridge._syncCycle || 0;
      const isUsingNow = this.bridge.isUsingItem(player);
      const anySwordBlockActive = this._saBlocking || this._bhKeyHeld || (itemInfo.isSword && isUsingNow);
      const attackReadyNow =
        aligned &&
        now >= this._saNextAttackAt &&
        this._saLastAttackSyncCycle !== saSyncCycle &&
        Number.isFinite(info.distance) &&
        info.distance <= maxRange;

      // Maintain Auto-Block between swings without engaging and immediately unblocking on an attack-ready tick
      if (!autoBlockEnabled && this._saBlocking) {
        this._releaseSilentAuraBlock(player, false, 50);
      } else if (autoBlockEnabled && now >= this._saReblockAt && !attackReadyNow) {
        this._engageSilentAuraBlock(player, blockMode);
      }

      if (!aligned) return;

      // Always yield to non-sword item use (soup, potions, food, bow draw) regardless of Attack Cooldown setting
      if (isUsingNow && !itemInfo.isSword && !this._saBlocking) return;

      // Wait for natural 20 TPS onUpdateWalkingPlayer C05/C06 look sync before dispatching C02 attack
      const silentAimEnabled = cfg.silentAim !== false;
      if (silentAimEnabled && Number.isFinite(this._saSilentYaw) && Number.isFinite(this._saSilentPitch)) {
        if (!this.bridge.syncSilentLookPacket(player)) {
          return;
        }
      }

      // Hurt-frame cooldown guard
      if (cfg.respectCooldown) {
        const hurtTime = this.bridge.num(target, ["hurtTime"], 0, "entHurtTime");
        if (hurtTime >= 10) return;
      }

      if (now < this._saNextAttackAt) return;
      if (this._saLastAttackSyncCycle === saSyncCycle) return;
      if (!Number.isFinite(info.distance) || info.distance > maxRange) return;

      // Anticheat-safe unblock before attack packet dispatch for ALL sword blocks (SilentAura, Blockhit & manual RMB)
      const useVanillaSameTick = autoBlockEnabled && blockMode === "Vanilla";
      let didAttack = false;
      this._saAttackingNow = true;
      try {
        if (anySwordBlockActive && !useVanillaSameTick) {
          // Separate C07 release-use-item from C02 attack across ticks on GrimAC, Vulcan & NCP
          const suppressGap = this.bridge.getAdaptiveMinGapMs(blockMode === "GrimAC" ? 55 : 50, blockMode === "GrimAC" ? 48 : 45);
          this._releaseSilentAuraBlock(player, true, suppressGap);
          this._saReblockAt = now + this.bridge.getAdaptiveMinGapMs(blockMode === "GrimAC" ? 85 : 80, blockMode === "GrimAC" ? 72 : 68);
          return;
        }

        if (!useVanillaSameTick && !this.bridge.canDispatchAttackSafely(this.bridge.getAdaptiveMinGapMs(blockMode === "GrimAC" ? 42 : 40, blockMode === "GrimAC" ? 34 : 32))) {
          return;
        }

        // Check Backtrack rewind opportunity if target is slightly beyond live reach
        let btSample = null;
        if (this.config.modules.Backtrack && this.config.modules.Backtrack.enabled) {
          const btHit = this.findBacktrackRaycastHit(player, maxRange, true);
          if (btHit && btHit.entity && this.bridge.isSameEntity(btHit.entity, target)) {
            btSample = btHit.sample;
          }
        }

        const aimYaw = silentAimEnabled && Number.isFinite(this._saSilentYaw) ? this._saSilentYaw : curRot.yaw;
        const aimPitch = silentAimEnabled && Number.isFinite(this._saSilentPitch) ? this._saSilentPitch : curRot.pitch;
        const prevAllow = this.bridge._allowSameTickSwordBlock;
        this.bridge._allowSameTickSwordBlock = useVanillaSameTick;
        let attacked = false;
        try {
          // Strict left-click-only execution: never emit raw direct attackEntity packets on raycast miss
          attacked = this.bridge.performSilentLeftClick(player, target, aimYaw, aimPitch, btSample);
        } finally {
          this.bridge._allowSameTickSwordBlock = prevAllow;
        }

        if (attacked) {
          didAttack = true;
          this._saLastAttackSyncCycle = saSyncCycle;
          this._recordReachExtendedHit(info.distance);
          this.reachTelemetry.lastHitDistance = info.distance;
          this.notifyAttackHit(target);
        }

        // Re-engage Auto-Block cleanly on the very next tick after attack dispatch for high block uptime
        if (autoBlockEnabled) {
          if (useVanillaSameTick) {
            this._engageSilentAuraBlock(player, blockMode);
          } else {
            this._saReblockAt = now + this.bridge.getAdaptiveMinGapMs(blockMode === "GrimAC" ? 42 : 45, blockMode === "GrimAC" ? 34 : 32);
          }
        }
      } finally {
        this._saAttackingNow = false;
      }

      // Only advance the CPS schedule when a click actually executed (never waste intervals on missed raycasts)
      if (didAttack) {
        this._saNextAttackAt = now + this._sampleHumanizedClickIntervalMs(cfg.minCps, cfg.maxCps, cfg.randomizeTiming, 0, "sa", now);
      } else if (!this._saBlocking) {
        // A failed raycast attempt costs a full re-aim + getMouseOver; do not repeat it every single tick
        this._saNextAttackAt = Math.max(this._saNextAttackAt || 0, now + 70);
      }
    }

    // --------------------------------------------------------------------------
    // MODULE 5: AUTO-SOUP (AUTOMATIC HOTBAR SELECTION, CONSUME & RETURN)
    // --------------------------------------------------------------------------
    _tickAutoSoup(player, guiOpen) {
      const cfg = this.config.modules.AutoSoup;
      if (!cfg.enabled || guiOpen || this.bridge.isScreenOpen()) {
        if (this._soupPhase !== "IDLE") {
          this._resetAutoSoupState(true);
        }
        return;
      }

      // Abort immediately if player is dead
      if (!this.bridge.isEntityAlive(player)) {
        if (this._soupPhase !== "IDLE") {
          this._resetAutoSoupState(false);
        }
        return;
      }

      const now = performance.now();
      const tickTol = 6; // 6ms tolerance prevents 1-tick setTimeout jitter from stalling 50ms transitions
      const health = this.bridge.getPlayerHealth(player);
      const maxHealth = this.bridge.getPlayerMaxHealth(player);
      const threshold = clampNumber(cfg.healthThreshold, 1.0, 19.5, 13.0);
      const minSoups = Math.max(1, Math.min(9, Math.round(Number(cfg.minSoupCount) || 1)));

      // Health condition: below/at threshold AND actually missing health
      const needsHeal = health > 0 && health <= threshold && health < maxHealth - 0.05;

      if (this._soupPhase === "IDLE") {
        if (!needsHeal || now + tickTol < this._soupNextCycleAt) return;

        // Allow Auto-Soup to interrupt sword blocking cleanly (C07 before C09), while avoiding interrupting active food/bow draw
        if (this._bhKeyHeld || this._bhPendingAt) {
          this._releaseBlockhit();
        }
        if (this._saBlocking || this.bridge.isUsingItem(player)) {
          const heldInfo = this.bridge.getHeldItemInfo(player);
          const isSwordHeld = Boolean(heldInfo && heldInfo.isSword);
          if (isSwordHeld) {
            if (this._saBlocking || this._bhKeyHeld) {
              this._releaseSilentAuraBlock(player, true);
            } else {
              this.bridge.stopUsingCurrentItem(player);
            }
          } else if (this.bridge.isUsingItem(player)) {
            this._saBlocking = false;
            this.bridge.setUseItemKeyPressed(false, false);
            return;
          } else {
            this._saBlocking = false;
            this.bridge.setUseItemKeyPressed(false, false);
          }
        }

        const scan = this.bridge.scanHotbarSoups(player);
        if (scan.count < minSoups || scan.firstSlot === -1) return;

        // If Auto-Switch is disabled, only activate when the player already has valid soup selected
        if (!cfg.autoSwitch && !scan.currentIsSoup) return;

        this._soupPrevSlot = scan.currentSlot;
        this._soupTargetSlot = scan.firstSlot;
        this._soupDidSwitch = false;

        const switchDelayMs = clampNumber(cfg.switchDelay, 0, 250, 50);
        if (scan.currentIsSoup || switchDelayMs <= 0) {
          this._enterAutoSoupConsumeDelay(player, cfg, now);
        } else {
          this._soupPhase = "SWITCH_DELAY";
          this._soupPhaseUntil = now + switchDelayMs;
        }
        return;
      }

      if (this._soupPhase === "SWITCH_DELAY") {
        if (!needsHeal) {
          this._resetAutoSoupState(true);
          return;
        }
        if (now + tickTol >= this._soupPhaseUntil) {
          const scan = this.bridge.scanHotbarSoups(player);
          if (scan.count < minSoups || scan.firstSlot === -1) {
            this._resetAutoSoupState(true);
            return;
          }
          this._soupTargetSlot = scan.firstSlot;
          this._enterAutoSoupConsumeDelay(player, cfg, now);
        }
        return;
      }

      if (this._soupPhase === "CONSUME_DELAY") {
        if (!needsHeal) {
          this._enterAutoSoupReturnOrFinish(player, cfg, now);
          return;
        }

        // Ensure hotbar slot remains on target soup slot without spamming redundant slot packets
        if (this.bridge.getCurrentHotbarSlot(player) !== this._soupTargetSlot) {
          if (cfg.autoSwitch) {
            this.bridge.setHotbarSlot(this._soupTargetSlot, player);
          } else {
            this._resetAutoSoupState(false);
            return;
          }
        }

        if (now + tickTol >= this._soupPhaseUntil) {
          const stack = this.bridge.getHotbarStack(this._soupTargetSlot, player);
          if (!this.bridge.isValidSoupStack(stack)) {
            this._enterAutoSoupReturnOrFinish(player, cfg, now);
            return;
          }
          const preInfo = this.bridge._inspectItemStack(stack);
          this._soupStartCount = preInfo ? preInfo.count : 1;
          this._soupStartHealth = health;
          const used = this.bridge.useCurrentHeldItem(player);
          if (!used) {
            this._resetAutoSoupState(true);
            return;
          }
          this._soupPhase = "CONSUMING";
          this._soupConsumeStartedAt = now;
          this._soupConsumeRetried = false;
          // Wait up to 250ms (5 ticks) for server S2FPacketSetSlot or health update; never spam duplicate packets
          this._soupPhaseUntil = now + 250;
        }
        return;
      }

      if (this._soupPhase === "CONSUMING") {
        const stack = this.bridge.getHotbarStack(this._soupTargetSlot, player);
        const curInfo = stack ? this.bridge._inspectItemStack(stack) : null;
        const curCount = curInfo ? curInfo.count : 0;
        const soupConsumed =
          !this.bridge.isValidSoupStack(stack) ||
          (this._soupStartCount > 1 && curCount < this._soupStartCount) ||
          (Number.isFinite(this._soupStartHealth) && health > this._soupStartHealth + 0.1);

        // Only send a single fallback retry after 200ms if server latency dropped the initial packet and health hasn't risen
        if (
          !soupConsumed &&
          needsHeal &&
          !this._soupConsumeRetried &&
          now - this._soupConsumeStartedAt >= 200 &&
          this.bridge.getCurrentHotbarSlot(player) === this._soupTargetSlot
        ) {
          this._soupConsumeRetried = true;
          this.bridge.useCurrentHeldItem(player);
        }

        if (soupConsumed || !needsHeal || now + tickTol >= this._soupPhaseUntil) {
          this.bridge.setUseItemKeyPressed(false);
          this._enterAutoSoupReturnOrFinish(player, cfg, now);
        }
        return;
      }

      if (this._soupPhase === "RETURN_DELAY") {
        if (now + tickTol >= this._soupPhaseUntil) {
          const restoredSlot = this._soupPrevSlot;
          const shouldReturn =
            cfg.autoReturn &&
            this._soupDidSwitch &&
            restoredSlot >= 0 &&
            restoredSlot <= 8;

          this._soupPhase = "IDLE";
          this._soupPhaseUntil = 0;
          this._soupTargetSlot = -1;
          this._soupPrevSlot = -1;
          this._soupDidSwitch = false;
          // 1-tick cooldown before checking whether another soup is needed
          this._soupNextCycleAt = now + 50;

          if (shouldReturn) {
            this.bridge.setHotbarSlot(restoredSlot, player);
          }
        }
      }
    }

    _enterAutoSoupConsumeDelay(player, cfg, now) {
      const curSlot = this.bridge.getCurrentHotbarSlot(player);
      let didSwitchNow = false;
      if (curSlot !== this._soupTargetSlot) {
        if (!cfg.autoSwitch) {
          this._resetAutoSoupState(false);
          return;
        }
        this.bridge.setHotbarSlot(this._soupTargetSlot, player);
        this._soupDidSwitch = true;
        didSwitchNow = true;
      }

      // Enforce at least 50ms (1 server tick) after a slot switch so C09PacketHeldItemChange precedes C08 on Vulcan/GrimAC/NCP
      const acMode = cfg.anticheatMode || "GrimAC";
      const rawConsumeDelay = clampNumber(cfg.consumeDelay, 0, 250, 50);
      const consumeDelayMs = (didSwitchNow && acMode !== "Custom") ? Math.max(50, rawConsumeDelay) : rawConsumeDelay;
      if (consumeDelayMs <= 0) {
        const stack = this.bridge.getHotbarStack(this._soupTargetSlot, player);
        if (!this.bridge.isValidSoupStack(stack)) {
          this._enterAutoSoupReturnOrFinish(player, cfg, now);
          return;
        }
        const preInfo = this.bridge._inspectItemStack(stack);
        this._soupStartCount = preInfo ? preInfo.count : 1;
        this._soupStartHealth = this.bridge.getPlayerHealth(player);
        const used = this.bridge.useCurrentHeldItem(player);
        if (!used) {
          this._resetAutoSoupState(true);
          return;
        }
        this._soupPhase = "CONSUMING";
        this._soupConsumeStartedAt = now;
        this._soupConsumeRetried = false;
        this._soupPhaseUntil = now + 250;
      } else {
        this._soupPhase = "CONSUME_DELAY";
        this._soupPhaseUntil = now + consumeDelayMs;
      }
    }

    _enterAutoSoupReturnOrFinish(player, cfg, now) {
      const healthAfter = this.bridge.getPlayerHealth(player);
      const maxHealth = this.bridge.getPlayerMaxHealth(player);
      const threshold = clampNumber(cfg.healthThreshold, 1.0, 19.5, 13.0);
      const minSoups = Math.max(1, Math.min(9, Math.round(Number(cfg.minSoupCount) || 1)));
      const stillNeedsHeal = healthAfter > 0 && healthAfter <= threshold && healthAfter < maxHealth - 0.05;

      // If another soup is available and health is still below threshold, chain smoothly without unnecessary slot thrashing
      if (stillNeedsHeal && cfg.autoSwitch) {
        const nextScan = this.bridge.scanHotbarSoups(player);
        if (nextScan.count >= minSoups && nextScan.firstSlot !== -1) {
          this._soupTargetSlot = nextScan.firstSlot;
          if (this._soupTargetSlot !== this._soupPrevSlot) {
            this._soupDidSwitch = true;
          }
          this._enterAutoSoupConsumeDelay(player, cfg, now);
          return;
        }
      }

      if (cfg.autoReturn && this._soupDidSwitch && this._soupPrevSlot >= 0 && this._soupPrevSlot <= 8) {
        const acMode = cfg.anticheatMode || "GrimAC";
        const minReturnMs = acMode === "Custom" ? 0 : ((acMode === "Vulcan" || acMode === "NCP") ? 50 : 35);
        const returnDelayMs = Math.max(minReturnMs, clampNumber(cfg.returnDelay, 0, 250, 50));
        if (returnDelayMs <= 0) {
          const prev = this._soupPrevSlot;
          this._soupPhase = "IDLE";
          this._soupPhaseUntil = 0;
          this._soupTargetSlot = -1;
          this._soupPrevSlot = -1;
          this._soupDidSwitch = false;
          this._soupNextCycleAt = now + 50;
          this.bridge.setHotbarSlot(prev, player);
        } else {
          this._soupPhase = "RETURN_DELAY";
          this._soupPhaseUntil = now + returnDelayMs;
        }
      } else {
        this._soupPhase = "IDLE";
        this._soupPhaseUntil = 0;
        this._soupTargetSlot = -1;
        this._soupPrevSlot = -1;
        this._soupDidSwitch = false;
        this._soupNextCycleAt = now + 50;
      }
    }

    // --------------------------------------------------------------------------
    // MODULE 5B: HOVER-SOUP (INVENTORY HOVER SHIFT+LEFT-CLICK TO HOTBAR)
    // --------------------------------------------------------------------------
    _resetHoverSoupState() {
      this._hsHoveredSlotNum = -1;
      this._hsHoverStartedAt = 0;
      this._hsHoverJitterMs = 0;
      this._hsLastClickedSlotNum = -1;
      this._hsLastClickedAt = 0;
      this._hsNonSoupSlotNum = -1;
      this._hsNonSoupCheckedAt = 0;
    }

    _tickHoverSoup(player, guiOpen) {
      const cfg = this.config.modules.HoverSoup;
      if (!cfg || !cfg.enabled || guiOpen) {
        if (this._hsHoveredSlotNum !== -1 || this._hsLastClickedSlotNum !== -1) {
          this._resetHoverSoupState();
        }
        return;
      }
      const nowEval = performance.now();
      if (this._hsLastTickRunAt && nowEval - this._hsLastTickRunAt < 20) {
        return;
      }
      this._hsLastTickRunAt = nowEval;

      if (!this.bridge.isEntityAlive(player)) {
        this._resetHoverSoupState();
        return;
      }

      const inventoryOnly = cfg.screenFilter !== "All Containers";
      const screenInfo = this.bridge.getOpenContainerScreenInfo(inventoryOnly);
      if (!screenInfo) {
        if (this._hsHoveredSlotNum !== -1 || this._hsLastClickedSlotNum !== -1) {
          this._resetHoverSoupState();
        }
        return;
      }

      const hovered = this.bridge.getHoveredContainerSlot(screenInfo, player);
      if (!hovered || hovered.slotNumber < 0) {
        this._hsHoveredSlotNum = -1;
        this._hsHoverStartedAt = 0;
        this._hsHoverJitterMs = 0;
        this._hsLastClickedSlotNum = -1;
        this._hsNonSoupSlotNum = -1;
        return;
      }

      const now = performance.now();
      if (hovered.slotNumber !== this._hsHoveredSlotNum) {
        this._hsHoveredSlotNum = hovered.slotNumber;
        this._hsHoverStartedAt = now;
        this._hsHoverJitterMs = cfg.randomizeTiming ? Math.floor(Math.random() * 16) : 0;
        this._hsNonSoupSlotNum = -1;
        if (hovered.slotNumber !== this._hsLastClickedSlotNum) {
          this._hsLastClickedSlotNum = -1;
        }
      }

      // Never shift-click soup that is already in the hotbar, or crafting/armor slots
      if (hovered.isHotbar) return;
      if (hovered.isPlayerInv && !hovered.isMainInv) return;

      // Fast skip if we just verified this exact hovered slot is empty or non-soup
      if (
        hovered.slotNumber === this._hsNonSoupSlotNum &&
        now - (this._hsNonSoupCheckedAt || 0) < 120
      ) {
        return;
      }

      // Must be valid Mushroom Stew (never empty bowls or other items)
      if (!this.bridge.isValidSoupStack(hovered.stack)) {
        this._hsNonSoupSlotNum = hovered.slotNumber;
        this._hsNonSoupCheckedAt = now;
        return;
      }
      this._hsNonSoupSlotNum = -1;

      // Only shift-click when an open hotbar slot can receive the soup
      if (!this.bridge.hasEmptyHotbarSlot(player)) return;

      // Optional cursor movement requirement
      if (cfg.requireMove && now - this.bridge._lastMouseMoveAt > 350) {
        return;
      }

      // Enforce Vulcan / GrimAC / NCP minimum hover reaction delay and click spacing
      const acMode = cfg.anticheatMode || (cfg.ncpSafeMode === false ? "Custom" : "GrimAC");
      const minHoverMs = acMode === "Vulcan" ? 55 : (acMode === "NCP" ? 50 : (acMode === "GrimAC" ? 45 : 0));
      const baseHoverMs = Math.max(minHoverMs, clampNumber(cfg.hoverDelay, 0, 300, 65));
      const hoverDelayMs = baseHoverMs + (this._hsHoverJitterMs || 0);
      if (now - this._hsHoverStartedAt < hoverDelayMs) return;

      if (now < this._hsNextClickAt) return;

      // Prevent duplicate C0EPacketClickWindow on the same slot while awaiting server update
      if (hovered.slotNumber === this._hsLastClickedSlotNum && now - this._hsLastClickedAt < 220) {
        return;
      }

      const clicked = this.bridge.shiftLeftClickContainerSlot(
        screenInfo.windowId,
        hovered.slotNumber,
        player,
        screenInfo,
        hovered.rawSlotObj || hovered.slotObj
      );
      if (clicked) {
        this._hsLastClickedSlotNum = hovered.slotNumber;
        this._hsLastClickedAt = now;
        this._hsNonSoupSlotNum = hovered.slotNumber;
        this._hsNonSoupCheckedAt = now;
        const minCdMs = acMode === "Vulcan" ? 65 : (acMode === "NCP" ? 60 : (acMode === "GrimAC" ? 55 : 20));
        const baseCdMs = Math.max(minCdMs, clampNumber(cfg.clickCooldown, 20, 350, 75));
        const jitterMs = cfg.randomizeTiming ? Math.floor(Math.random() * 22) : 0;
        this._hsNextClickAt = now + baseCdMs + jitterMs;
      }
    }

    // --------------------------------------------------------------------------
    // MODULE 6: AUTOSPRINT
    // --------------------------------------------------------------------------
    _tickAutoSprint(player, guiOpen) {
      const cfg = this.config.modules.AutoSprint;
      if (!cfg.enabled) {
        if (this._asWasSprinting && !this.bridge.isManualSprintHeld()) {
          this.bridge.setSprinting(player, false);
        }
        this._asWasSprinting = false;
        return;
      }

      // Yield completely to W-Tap during its active sprint reset cycle so AutoSprint never overrides it
      if (this.isWTapControllingSprint()) return;

      // Yield to Scaffold sprint policy
      if (this.isScaffoldBlockingSprint()) {
        this.bridge.setSprinting(player, false);
        return;
      }

      // Prevent OmniSprint flags on GrimAC / Vulcan / NCP when Silent Aim rotates backward
      if (this.bridge.isSilentRotationBlockingSprint(player)) {
        this.bridge.setSprinting(player, false);
        return;
      }

      if (guiOpen) {
        this.bridge.setSprinting(player, false);
        return;
      }

      if (cfg.mode === "Hold Key" && !this.bridge.isManualSprintHeld()) {
        return;
      }

      const moveForward = this.bridge.getMoveForward(player);
      const moveStrafe = this.bridge.getMoveStrafing(player);
      const isSneaking = this.bridge.isSneaking(player);
      const isUsing = this.bridge.isUsingItem(player);
      const isCollidedHoriz = this.bridge.bool(player, ["isCollidedHorizontally"], false, "isCollidedHoriz");
      const foodLevel = this.bridge.num(player, ["foodLevel"], 20, "foodLevel");

      if (foodLevel <= 6) {
        this.bridge.setSprinting(player, false);
        return;
      }

      if (isSneaking) {
        if (cfg.sneakBehavior === "Pause While Sneaking") {
          this.bridge.setSprinting(player, false);
          return;
        } else if (cfg.sneakBehavior === "Cancel Sneak" && !this.bridge.isManualSneakHeld()) {
          this.bridge.setSneaking(player, false);
        }
      }

      if (isUsing && cfg.itemUseBehavior === "Pause While Using") {
        this.bridge.setSprinting(player, false);
        return;
      }

      const silentRotLocked = Boolean(this._saHasActiveTarget || this._scHasActivePlacement || this.bridge._silentRotActive);
      let wantsSprint = false;
      if (cfg.directional === "Omni-Directional" && !silentRotLocked) {
        wantsSprint = Math.abs(moveForward) > 0.05 || Math.abs(moveStrafe) > 0.05 || (this.bridge._keyState.w && !this.bridge._keyState.s);
      } else {
        wantsSprint = !this.bridge._keyState.s && (moveForward > 0.05 || this.bridge._keyState.w);
      }

      if (!wantsSprint || isCollidedHoriz) {
        if (this._asWasSprinting && !wantsSprint) {
          this.bridge.setSprinting(player, false);
          this._asWasSprinting = false;
        }
        return;
      }

      if (!this.bridge.isSprinting(player)) {
        // A landed attack makes the server drop sprint. Re-sprinting before the client has sent its own sprint-stop
        // leaves client and server disagreeing about sprint speed, which the server corrects with a setback.
        // Give the game two ticks to send STOP before the next START.
        const lastAtkAt = Math.max(this.bridge._lastClickDispatchAt || 0, this.bridge._lastAttackDispatchAt || 0, this._kdLastCombatAt || 0);
        if (performance.now() - lastAtkAt < 105) return;
        if (cfg.autoRestore || !this._asWasSprinting) {
          this.bridge.setSprinting(player, true);
          this._asWasSprinting = true;
        }
      }
    }

    // --------------------------------------------------------------------------
    // MODULE 7: W-TAP (TICK-ALIGNED, VALIDATED 1.8.8 MOVEMENT TRANSITIONS)
    // --------------------------------------------------------------------------
    notifyAttackHit(target) {
      if (target && !this.bridge.isSelfEntity(target)) {
        const hitCycle = this.bridge._syncCycle || 0;
        if (
          this._lastNotifyHitCycle === hitCycle &&
          this._lastNotifyHitTarget &&
          this.bridge.isSameEntity(this._lastNotifyHitTarget, target)
        ) {
          return;
        }
        this._lastNotifyHitCycle = hitCycle;
        this._lastNotifyHitTarget = target;
        const now = performance.now();
        this._kdLastCombatAt = now;
        this._jrLastCombatAt = now;

        const bhCfg = this.config.modules.Blockhit;
        const saCfgHit = this.config.modules.SilentAura;
        const saOwnsBlockNow = Boolean(saCfgHit && saCfgHit.enabled && saCfgHit.autoBlock && this._saHasActiveTarget);
        if (bhCfg && bhCfg.enabled) {
          this._bhLastTarget = target;
          this._bhLastTargetAt = now;

          // Critical Anti-Cheat Rule: Unblock before attack swing so Attack + UseItem never collide
          if (bhCfg.unblockBeforeAttack && this._bhKeyHeld) {
            this._releaseBlockhit();
          }
          this._bhLastAttackAt = now;

          const mode = bhCfg.mode || "Active";
          const shouldSchedulePostHit = !saOwnsBlockNow && (
            mode === "Legit" || mode === "Lag" || mode === "Active" || mode === "Partial" ||
            (mode === "Manual" && this.bridge.isRightMousePhysicallyDown())
          );

          if (shouldSchedulePostHit && !this._bhPendingAt && !this._bhKeyHeld) {
            if (this._canEngageBlockhitForTarget(this.bridge.getPlayer(), bhCfg, target, now)) {
              const chance = clampNumber(bhCfg.chance, 0, 100, 95);
              if (chance > 0 && (chance >= 100 || Math.random() * 100 <= chance)) {
                const ac = bhCfg.anticheatMode || "GrimAC";
                const minPostAttackMs = this.bridge.getAdaptiveMinGapMs(
                  ac === "Vulcan" ? 45 : (ac === "NCP" ? 40 : 35),
                  ac === "Vulcan" ? 36 : (ac === "NCP" ? 34 : 30)
                );
                this._bhPendingAt = now + Math.max(minPostAttackMs, Number(bhCfg.delayMs) || 0);
              }
            }
          }
        }
        const flCfg = this.config.modules.FakeLag;
        if (flCfg && flCfg.enabled && flCfg.flushOnAttack && this._flPacketQueue.length > 0) {
          this._flushFakeLagQueue(performance.now(), true);
        }
      }
      const cfg = this.config.modules.WTap;
      if (!cfg.enabled || !target || this.isAutoSoupBusy()) return;

      const player = this.bridge.getPlayer();
      if (!player || this.bridge.isSelfEntity(target)) return;
      if (!this.bridge.isLivingEntity(target) || !this.bridge.isEntityAlive(target)) return;

      // Never restart or overlap an active W-Tap cycle
      if (this._wtPhase !== "IDLE") return;

      // Deduplicate duplicate callbacks from the same attack tick window (4 ticks = 200ms)
      if (this._tickCounter - this._wtLastAttackTick < 4) return;

      const moveForward = this.bridge.getMoveForward(player);
      const holdingForward = this.bridge.isForwardPhysicallyHeld() || moveForward > 0.1;
      const moveStrafe = this.bridge.getMoveStrafing(player);
      const isMoving =
        holdingForward ||
        Math.abs(moveStrafe) > 0.1 ||
        this.bridge._keyState.a ||
        this.bridge._keyState.d;

      // Require Forward Movement check
      if (cfg.requireForward && !holdingForward) {
        return;
      }
      if (!isMoving) {
        return;
      }

      // Never attempt sprint reset while sneaking, using items, low hunger, or collided horizontally
      if (
        this.bridge.isSneaking(player) ||
        this.bridge.isUsingItem(player) ||
        this.bridge.bool(player, ["isCollidedHorizontally"], false, "isCollidedHoriz") ||
        this.bridge.num(player, ["foodLevel"], 20, "foodLevel") <= 6
      ) {
        return;
      }

      const sprinting =
        this.bridge.isSprinting(player) ||
        (this.config.modules.AutoSprint.enabled && holdingForward);

      const sameTarget = this._wtLastTarget && this.bridge.isSameEntity(this._wtLastTarget, target);
      if (sameTarget) {
        this._wtComboCount++;
      } else {
        this._wtComboCount = 1;
      }

      // Activation Conditions check
      const cond = cfg.activationCondition || "Sprinting Only";
      if (cond === "Sprinting Only" && !sprinting) {
        this._wtLastTarget = target;
        return;
      }
      if (cond === "Combo Hits Only" && this._wtComboCount < 2) {
        this._wtLastTarget = target;
        return;
      }
      if (cond === "Ground Hits Only" && !this.bridge.bool(player, ["onGround"], true, "onGround")) {
        this._wtLastTarget = target;
        return;
      }

      const now = performance.now();
      this._wtLastAttackTick = this._tickCounter;
      this._wtLastTarget = target;
      this._wtWasSprinting =
        sprinting ||
        this.config.modules.AutoSprint.enabled ||
        this.bridge.isManualSprintHeld();

      const jitter = this._sampleTimingJitter(cfg);
      const rawDelayMs = clampNumber(cfg.tapDelay, 0, 250, 0);
      const delayMs = rawDelayMs <= 0 ? 0 : Math.max(50, rawDelayMs + jitter);

      if (delayMs < 50) {
        this._enterWTapRelease(player, cfg, now);
      } else {
        this._wtPhase = "DELAY";
        this._wtPhaseUntil = now + delayMs;
      }
    }

    _sampleTimingJitter(cfg) {
      const minT = clampNumber(cfg.minTiming, 0, 80, 5);
      const maxT = clampNumber(cfg.maxTiming, minT, 120, Math.max(minT, 20));
      if (maxT <= 0) return 0;
      return minT + Math.random() * (maxT - minT);
    }

    _canSafelySprint(player) {
      if (!player) return false;
      if (this.bridge.isSneaking(player)) return false;
      if (this.bridge.isUsingItem(player)) return false;
      if (this.bridge.bool(player, ["isCollidedHorizontally"], false, "isCollidedHoriz")) return false;
      if (this.bridge.num(player, ["foodLevel"], 20, "foodLevel") <= 6) return false;
      return true;
    }

    _enterWTapRelease(player, cfg, now) {
      this._wtPhase = "RELEASE";
      // Enforce at least 1 full game tick (50ms) so 1.8.8 sends a clean STOP_SPRINTING tick before START_SPRINTING
      const rawRelease = clampNumber(cfg.releaseDuration, 25, 350, 100) + this._sampleTimingJitter(cfg);
      const releaseMs = Math.max(50, rawRelease);
      this._wtPhaseUntil = now + releaseMs;
      this._wtForcedForwardRelease = true;

      this.bridge.setForwardKeyPressed(false);
      this.bridge.setSprinting(player, false);
    }

    _tickWTap(player, guiOpen) {
      const cfg = this.config.modules.WTap;
      if (!cfg.enabled || guiOpen || this.isAutoSoupBusy()) {
        if (this._wtPhase !== "IDLE" || this._wtForcedForwardRelease) {
          this._resetWTapState(!guiOpen && !this.isAutoSoupBusy());
        }
        return;
      }

      // Detect manual swings only when aiming directly at a valid non-hurt-immune target
      const rawPlayer = this.bridge.getRawPlayer() || player;
      const swingInProgress =
        this.bridge.bool(player, ["isSwingInProgress"], false, "isSwingInProgress") ||
        this.bridge.bool(rawPlayer, ["isSwingInProgress"], false, "rawIsSwingInProgress");

      const isNewSwing = swingInProgress && !this._wtPrevSwingInProgress;
      this._wtPrevSwingInProgress = swingInProgress;

      if (isNewSwing && this._wtPhase === "IDLE") {
        const hover = this.bridge.getObjectMouseOverEntity();
        if (
          hover &&
          !this.bridge.isSelfEntity(hover) &&
          this.bridge.isLivingEntity(hover) &&
          this.bridge.isEntityAlive(hover)
        ) {
          const ht = this.bridge.num(hover, ["hurtTime"], 0, "entHurtTime");
          if (ht <= 2) {
            this.notifyAttackHit(hover);
          }
        }
      }

      if (this._wtPhase === "IDLE") return;

      const now = performance.now();

      if (this._wtPhase === "DELAY") {
        if (cfg.requireForward && !this.bridge.isForwardPhysicallyHeld()) {
          this._resetWTapState(false);
          return;
        }
        if (now >= this._wtPhaseUntil) {
          this._enterWTapRelease(player, cfg, now);
        }
        return;
      }

      if (this._wtPhase === "RELEASE") {
        if (now >= this._wtPhaseUntil) {
          this._wtPhase = "REACTIVATE";
          const rawReact = clampNumber(cfg.reactivationDuration, 25, 400, 100) + this._sampleTimingJitter(cfg);
          const reactMs = Math.max(50, rawReact);
          this._wtPhaseUntil = now + reactMs;
          this._wtForcedForwardRelease = false;

          // Restore physical forward key state BEFORE re-enabling sprint
          const holdingForward = this.bridge.isForwardPhysicallyHeld();
          this.bridge.setForwardKeyPressed(holdingForward);

          const autoSprintCfg = this.config.modules.AutoSprint;
          const omniMoving =
            autoSprintCfg &&
            autoSprintCfg.enabled &&
            autoSprintCfg.directional === "Omni-Directional" &&
            (this.bridge._keyState.a || this.bridge._keyState.s || this.bridge._keyState.d);

          const wantsSprint =
            (holdingForward || (!cfg.requireForward && omniMoving)) &&
            (this._wtWasSprinting || (autoSprintCfg && autoSprintCfg.enabled) || this.bridge.isManualSprintHeld());

          if (wantsSprint && this._canSafelySprint(player)) {
            this.bridge.setSprinting(player, true);
          } else {
            this.bridge.setSprinting(player, false);
          }
        } else {
          // Hold clean sprint-off state for the configured release duration
          this.bridge.setForwardKeyPressed(false);
          this.bridge.setSprinting(player, false);
        }
        return;
      }

      if (this._wtPhase === "REACTIVATE") {
        const holdingForward = this.bridge.isForwardPhysicallyHeld();
        this.bridge.setForwardKeyPressed(holdingForward);

        const autoSprintCfg = this.config.modules.AutoSprint;
        const omniMoving =
          autoSprintCfg &&
          autoSprintCfg.enabled &&
          autoSprintCfg.directional === "Omni-Directional" &&
          (this.bridge._keyState.a || this.bridge._keyState.s || this.bridge._keyState.d);

        const wantsSprint =
          (holdingForward || (!cfg.requireForward && omniMoving)) &&
          (this._wtWasSprinting || (autoSprintCfg && autoSprintCfg.enabled) || this.bridge.isManualSprintHeld());

        if (!wantsSprint || !this._canSafelySprint(player)) {
          this.bridge.setSprinting(player, false);
          this._wtPhase = "IDLE";
          this._wtWasSprinting = false;
          return;
        }

        if (!this.bridge.isSprinting(player)) {
          this.bridge.setSprinting(player, true);
        }

        if (now >= this._wtPhaseUntil) {
          this._wtPhase = "IDLE";
          this._wtWasSprinting = false;
        }
      }
    }

    // --------------------------------------------------------------------------
    // MODULE 8: KNOCKBACK-DELAY (VULCAN, GRIMAC & NCP VELOCITY + TRANSACTION SYNC)
    // --------------------------------------------------------------------------
    _ensureKnockbackDelayHooks() {
      this.bridge.installKnockbackDelayPacketHooks((event) => this._handleKnockbackDelayPacket(event));
      this._kdHooksReady = true;
    }

    _getKnockbackDelayProfile(cfg) {
      const acMode = cfg.anticheatMode || (cfg.ncpSafeMode === false ? "Custom" : "Vulcan / Grim / NCP");
      if (acMode === "GrimAC") {
        return {
          mode: acMode,
          maxDelayCap: 130,
          maxHoldCap: 180,
          defaultHold: 120,
          maxQueueLen: 8,
          spacingMs: 10,
          allowCancel: false,
          forceFullVelocity: true,
          syncKeepAlive: Boolean(cfg.delayKeepAlive)
        };
      }
      if (acMode === "Vulcan") {
        return {
          mode: acMode,
          maxDelayCap: 95,
          maxHoldCap: 125,
          defaultHold: 85,
          maxQueueLen: 5,
          spacingMs: 14,
          allowCancel: false,
          forceFullVelocity: true,
          syncKeepAlive: false
        };
      }
      if (acMode === "NCP") {
        return {
          mode: acMode,
          maxDelayCap: 90,
          maxHoldCap: 120,
          defaultHold: 85,
          maxQueueLen: 5,
          spacingMs: 12,
          allowCancel: false,
          forceFullVelocity: true,
          syncKeepAlive: false
        };
      }
      if (acMode === "Vulcan / Grim / NCP") {
        return {
          mode: acMode,
          maxDelayCap: 95,
          maxHoldCap: 125,
          defaultHold: 85,
          maxQueueLen: 5,
          spacingMs: 14,
          allowCancel: false,
          forceFullVelocity: true,
          syncKeepAlive: false
        };
      }
      return {
        mode: "Custom",
        maxDelayCap: 800,
        maxHoldCap: 1000,
        defaultHold: 450,
        maxQueueLen: 60,
        spacingMs: 1,
        allowCancel: true,
        forceFullVelocity: false,
        syncKeepAlive: Boolean(cfg.delayKeepAlive)
      };
    }

    _computeKnockbackDelayMs(cfg, profile = null) {
      const prof = profile || this._getKnockbackDelayProfile(cfg);
      const base = clampNumber(cfg.delayMs, 20, prof.maxDelayCap, 105);
      const jitter = clampNumber(cfg.jitterMs, 0, 100, 10);
      const offset = jitter > 0 ? (Math.random() * 2 - 1) * jitter : 0;
      return Math.max(20, Math.min(prof.maxDelayCap, base + offset));
    }

    _triggerKnockbackDelayWindow(now, cfg, profile = null) {
      const prof = profile || this._getKnockbackDelayProfile(cfg);
      const maxHold = clampNumber(cfg.maxHoldDuration, 50, prof.maxHoldCap, prof.defaultHold);
      const delayMs = this._computeKnockbackDelayMs(cfg, prof);

      if (this._kdWindowUntil <= now || this._kdWindowStartAt <= 0) {
        this._kdWindowStartAt = now;
      }

      const hardDeadline = this._kdWindowStartAt + maxHold;
      const proposedUntil = now + delayMs;
      this._kdWindowUntil = Math.min(hardDeadline, proposedUntil);
      this._kdLastVelocityAt = now;
    }

    _applyVelocityImpulseByMode(now, cfg, motionX, motionY, motionZ, replayFn) {
      const horizMag = Math.hypot(motionX, motionZ);
      const totalMag = Math.hypot(horizMag, motionY);
      const minVel = clampNumber(cfg.minVelocity, 0, 0.5, 0.04);
      if (totalMag < minVel) return null;

      const player = this.bridge.getPlayer();
      if (cfg.onlyInCombat) {
        const inRecentCombat = now - this._kdLastCombatAt <= 3500;
        const hasNearbyEnemy = player ? this._hasNearbyCombatTarget(player, 6.0) : false;
        if (!inRecentCombat && !hasNearbyEnemy) return null;
      }

      const chance = clampNumber(cfg.triggerChance, 10, 100, 100);
      if (chance < 100 && Math.random() * 100 > chance) {
        return null;
      }

      const prof = this._getKnockbackDelayProfile(cfg);
      this._triggerKnockbackDelayWindow(now, cfg, prof);

      let mode = cfg.velocityMode || "Delayed Velocity + Tx";
      if (!prof.allowCancel && mode === "Cancel Velocity + Tx") {
        mode = "Delayed Velocity + Tx";
      }
      const hScale = prof.forceFullVelocity ? 1.0 : clampNumber(cfg.horizontalFactor, 0, 100, 100) / 100;
      const vScale = prof.forceFullVelocity ? 1.0 : clampNumber(cfg.verticalFactor, 0, 100, 100) / 100;

      if (mode === "Cancel Velocity + Tx") {
        return { cancel: true };
      }

      if (mode === "Delayed Velocity + Tx") {
        // Release velocity impulse 1ms before its post-velocity C0F transaction confirmation
        // so GrimAC simulation, Vulcan Velocity & NCP Moving stay synchronized with packet order.
        const releaseAt = Math.max(now + 18, this._kdWindowUntil - 1);
        if (this._kdVelQueue.length >= 12) {
          const oldestVel = this._kdVelQueue.shift();
          if (oldestVel) oldestVel.apply();
        }
        this._kdVelQueue.push({
          releaseAt,
          apply: () => {
            if (typeof replayFn === "function") {
              replayFn();
            } else {
              this.bridge.applyVelocityMotionToPlayer(
                motionX * hScale,
                motionY * vScale,
                motionZ * hScale
              );
            }
            if (typeof replayFn === "function" && (hScale < 0.999 || vScale < 0.999)) {
              this.bridge.applyVelocityMotionToPlayer(
                motionX * hScale,
                motionY * vScale,
                motionZ * hScale
              );
            }
          }
        });
        return { cancel: true };
      }

      // "Transaction Only": allow velocity through immediately and delay transactions
      if (hScale < 0.999 || vScale < 0.999) {
        Promise.resolve().then(() => {
          if (this.config.modules.KnockbackDelay.enabled) {
            this.bridge.applyVelocityMotionToPlayer(
              motionX * hScale,
              motionY * vScale,
              motionZ * hScale
            );
          }
        });
      }
      return null;
    }

    _handleKnockbackDelayPacket(event) {
      if (!event) return null;
      if (event.packet || event.type === "particles" || event.type === "keepalive") {
        const dropForPing = this.bridge.onPingOptimizerPacket(
          event.direction || "in",
          event.packet || null,
          event.className || "",
          event.type || ""
        );
        if (dropForPing) return { cancel: true };
      }
      const cfg = this.config.modules.KnockbackDelay;
      if (!cfg || !cfg.enabled) return null;

      // Flush immediately on server setback (S08PacketPlayerPosLook) so GrimAC/Vulcan/NCP resync cleanly
      if (event.direction === "in" && event.type === "poslook") {
        if (this._kdTxQueue.length > 0 || this._kdVelQueue.length > 0 || this._kdWindowUntil > 0) {
          this._flushAndResetKnockbackDelay(true);
        }
        return null;
      }

      if (!this.bridge.isInWorld() || this.bridge.isScreenOpen()) {
        return null;
      }

      const player = this.bridge.getPlayer();
      if (!player || this.bridge.getPlayerHealth(player) <= 0) {
        return null;
      }

      const now = performance.now();
      // Flush FakeLag C03 queue before queueing velocity/transactions so movement history stays synchronized
      if (event.direction === "in" && this._flPacketQueue && this._flPacketQueue.length > 0) {
        this._flushFakeLagQueue(now, true);
        this._flCooldownUntil = Math.max(this._flCooldownUntil || 0, now + 110);
      }

      // 1A. Direct Entity.setVelocity(vx, vy, vz) interception (catches TeaVM & singleplayer knockback)
      if (event.direction === "in" && event.type === "direct_velocity") {
        // Avoid double-queuing when S12PacketEntityVelocity already intercepted this exact tick's velocity
        if (now - this._kdLastPacketVelAt <= 35) {
          return null;
        }
        return this._applyVelocityImpulseByMode(now, cfg, event.vx, event.vy, event.vz, event.replay);
      }

      const pkt = event.packet;
      if (!pkt) return null;

      // 1B. Incoming S12PacketEntityVelocity / S27PacketExplosion packet handling
      if (event.direction === "in" && (this.bridge.isEntityVelocityPacket(pkt) || this.bridge.isExplosionPacket(pkt))) {
        const vel = this.bridge.readVelocityPacketData(pkt);
        if (!vel) return null;

        if (!vel.isExplosion) {
          const selfId = this.bridge.getEntityId(player);
          const rawSelfId = this.bridge.getEntityId(this.bridge.getRawPlayer());
          const isSelf =
            (Number.isFinite(selfId) && vel.entityId === Math.round(selfId)) ||
            (Number.isFinite(rawSelfId) && vel.entityId === Math.round(rawSelfId));
          if (!isSelf) {
            return this._handleBacktrackPacket({
              direction: "in",
              type: "velocity",
              entityId: vel.entityId,
              packet: pkt,
              replay: event.replay
            });
          }
        }

        this._kdLastPacketVelAt = now;
        return this._applyVelocityImpulseByMode(now, cfg, vel.motionX, vel.motionY, vel.motionZ, event.replay);
      }

      // 2. Outgoing C0FPacketConfirmTransaction (and synchronized C00PacketKeepAlive for Vulcan/GrimAC) queuing
      if (event.direction === "out") {
        const prof = this._getKnockbackDelayProfile(cfg);
        const isTx = this.bridge.isConfirmTransactionPacket(pkt);
        const isKa = !isTx && prof.syncKeepAlive && this.bridge.isKeepAlivePacket(pkt);
        if (!isTx && !isKa) return null;

        // Queue if inside an active velocity-triggered delay window OR while earlier queued packets
        // are still pending (strict FIFO ordering prevents GrimAC TransactionOrder & Vulcan/NCP flags)
        const windowActive = now < this._kdWindowUntil;
        const hasPendingOrder = this._kdTxQueue.length > 0;
        if (!windowActive && !hasPendingOrder) {
          return null;
        }

        if (this._kdTxQueue.length >= prof.maxQueueLen) {
          const oldest = this._kdTxQueue.shift();
          if (oldest) oldest.send();
        }

        // Preserve monotonic inter-packet cadence & arrival delta in strict FIFO order (prevents Vulcan burst & PingSpoof flags)
        const maxHold = clampNumber(cfg.maxHoldDuration, 50, prof.maxHoldCap, prof.defaultHold);
        const hardDeadline = this._kdWindowStartAt > 0 ? this._kdWindowStartAt + maxHold : now + maxHold;
        const perPktDelay = this._computeKnockbackDelayMs(cfg, prof);
        let releaseAt = windowActive
          ? Math.min(hardDeadline, now + perPktDelay)
          : this._kdTxQueue[this._kdTxQueue.length - 1].releaseAt + prof.spacingMs;
        if (this._kdTxQueue.length > 0) {
          const prevItem = this._kdTxQueue[this._kdTxQueue.length - 1];
          const arrivalDelta = Math.max(0, now - prevItem.enqueuedAt);
          const minGap = Math.max(prof.spacingMs, Math.min(45, arrivalDelta * 0.85));
          if (releaseAt < prevItem.releaseAt + minGap) {
            releaseAt = prevItem.releaseAt + minGap;
          }
        }

        this._kdTxQueue.push({
          releaseAt,
          enqueuedAt: now,
          send: () => {
            if (typeof event.replay === "function") {
              event.replay();
            } else {
              this.bridge.sendClientPacketDirect(pkt);
            }
          }
        });

        return { cancel: true };
      }

      return null;
    }

    _hasNearbyCombatTarget(player, radius) {
      const pPos = this.bridge.getPlayerPos(player, true);
      if (!pPos) return false;
      const entities = this.getEntitiesForTick();
      const maxDistSq = radius * radius;
      for (let i = 0; i < entities.length; i++) {
        const ent = entities[i];
        if (!ent || this.bridge.isSelfEntity(ent) || !this.bridge.isEntityAlive(ent)) continue;
        if (!this.bridge.isPlayerEntity(ent)) continue;
        const ePos = this.bridge.getPlayerPos(ent, false);
        if (!ePos) continue;
        const dx = ePos.x - pPos.x;
        const dy = ePos.y - pPos.y;
        const dz = ePos.z - pPos.z;
        if (dx * dx + dy * dy + dz * dz <= maxDistSq) return true;
      }
      return false;
    }

    _flushKnockbackDelayQueues(now, forceAll = false) {
      // Flush delayed velocity packets/impulses whose timer has elapsed in FIFO order
      while (this._kdVelQueue.length > 0) {
        const head = this._kdVelQueue[0];
        if (!forceAll && now < head.releaseAt) break;
        this._kdVelQueue.shift();
        try {
          head.apply();
        } catch (_) {}
      }

      // Flush delayed C0FPacketConfirmTransaction packets in strict FIFO order
      while (this._kdTxQueue.length > 0) {
        const head = this._kdTxQueue[0];
        if (!forceAll && now < head.releaseAt) break;
        this._kdTxQueue.shift();
        try {
          head.send();
        } catch (_) {}
      }

      if (this._kdTxQueue.length === 0 && this._kdVelQueue.length === 0 && now >= this._kdWindowUntil) {
        this._kdWindowStartAt = 0;
        this._kdWindowUntil = 0;
      }
    }

    _flushAndResetKnockbackDelay(flushPackets = true) {
      if (flushPackets) {
        this._flushKnockbackDelayQueues(performance.now(), true);
      } else {
        this._kdTxQueue.length = 0;
        this._kdVelQueue.length = 0;
      }
      this._kdWindowStartAt = 0;
      this._kdWindowUntil = 0;
      this._kdPrevHurtTime = 0;
      this.knockbackDelayTelemetry.active = false;
      this.knockbackDelayTelemetry.queuedTransactions = 0;
      this.knockbackDelayTelemetry.queuedVelocityPackets = 0;
      this.knockbackDelayTelemetry.remainingMs = 0;
    }

    // --------------------------------------------------------------------------
    // MODULE: FAKE-LAG (FIFO MOVEMENT PACKET BUFFER FOR GRIMAC & NOCHEATPLUS)
    // --------------------------------------------------------------------------
    _ensureFakeLagHooks() {
      this.bridge.setFakeLagPacketHandler(
        (event) => this._handleFakeLagPacket(event),
        (reason) => {
          const now = performance.now();
          if (this._flPacketQueue.length > 0) {
            this._flushFakeLagQueue(now, true);
          }
          // Brief recovery cooldown after server setback/velocity so GrimAC simulation resyncs cleanly
          this._flCooldownUntil = now + (reason === "poslook" ? 140 : 75);
        }
      );
    }

    _handleFakeLagPacket(event) {
      if (this._flInFlush) return null;
      const cfg = this.config.modules.FakeLag;
      if (!cfg || !cfg.enabled || !event || !event.packet) return null;
      if (!this.bridge.isInWorld() || this.bridge.isScreenOpen()) {
        if (this._flPacketQueue.length > 0) this._flushAndResetFakeLag(true);
        return null;
      }
      const player = this.bridge.getPlayer();
      if (!player || this.bridge.getPlayerHealth(player) <= 0) {
        if (this._flPacketQueue.length > 0) this._flushAndResetFakeLag(true);
        return null;
      }

      const now = performance.now();
      // Yield to active KnockbackDelay velocity/transaction window to avoid GrimAC/Vulcan simulation desync
      if (this._kdWindowUntil > now || (this._kdVelQueue && this._kdVelQueue.length > 0) || (this._kdTxQueue && this._kdTxQueue.length > 0)) {
        if (this._flPacketQueue.length > 0) {
          this._flushFakeLagQueue(now, true);
        }
        this._flCooldownUntil = Math.max(this._flCooldownUntil || 0, Math.max(now + 60, this._kdWindowUntil + 45));
        return null;
      }
      const pkt = event.packet;
      // Immediately flush movement queue before action packets (C02, C07, C08, C09, C0A, C0B)
      if (this.bridge.isActionFlushPacket(pkt)) {
        const isUseEnt = this.bridge.isUseEntityPacket(pkt);
        if (!isUseEnt || cfg.flushOnAttack !== false) {
          if (this._flPacketQueue.length > 0) {
            this._flushFakeLagQueue(now, true);
            this._flCooldownUntil = Math.max(this._flCooldownUntil || 0, now + 35);
          }
        }
        return null;
      }

      const isMove = this.bridge.isPlayerMovementPacket(pkt);
      const isTxOrKa = this.bridge.isConfirmTransactionPacket(pkt) || this.bridge.isKeepAlivePacket(pkt);
      if (!isMove && !isTxOrKa) return null;

      // Keep C0F/C00 strictly ordered behind queued C03 movement packets for GrimAC tick alignment
      if (!isMove && this._flPacketQueue.length === 0) {
        return null;
      }

      if (isMove && this._flCooldownUntil && now < this._flCooldownUntil && this._flPacketQueue.length === 0) {
        return null;
      }

      if (isMove && cfg.combatOnly && !this._hasNearbyCombatTarget(player, 7.5)) {
        if (this._flPacketQueue.length > 0) {
          this._flushFakeLagQueue(now, true);
        }
        return null;
      }

      const safeMode = cfg.ncpGrimSafe !== false;
      const delayMs = clampNumber(cfg.delayMs, 20, safeMode ? 70 : 600, 65);
      const maxHold = clampNumber(cfg.maxHoldMs, delayMs, safeMode ? 100 : 700, Math.max(delayMs, 90));
      const maxQueue = safeMode ? 2 : 16;

      if (this._flPacketQueue.length === 0) {
        this._flWindowStartAt = now;
      } else if (now - this._flWindowStartAt >= maxHold || this._flPacketQueue.length >= maxQueue) {
        this._flushFakeLagQueue(now, true);
        if (safeMode) {
          this._flCooldownUntil = now + 150; // never chain bursts back-to-back (looks like a lag switch to Timer/BadPackets checks)
          return null;
        }
        this._flWindowStartAt = now;
      }

      const hardDeadline = this._flWindowStartAt + maxHold;
      let releaseAt = Math.min(hardDeadline, now + delayMs);
      if (this._flPacketQueue.length > 0) {
        const prevRelease = this._flPacketQueue[this._flPacketQueue.length - 1].releaseAt;
        const gap = safeMode ? 10 : 1;
        if (releaseAt < prevRelease + gap) {
          releaseAt = prevRelease + gap;
        }
      }

      this._flPacketQueue.push({
        releaseAt,
        enqueuedAt: now,
        send: () => {
          if (typeof event.replay === "function") {
            event.replay();
          } else {
            this.bridge.sendClientPacketDirect(pkt);
          }
        }
      });

      return { cancel: true };
    }

    _flushFakeLagQueue(now, forceAll = false, maxBurst = Infinity) {
      if (this._flInFlush) return;
      this._flInFlush = true;
      let sentCount = 0;
      const burstLimit = forceAll ? Infinity : Math.max(1, maxBurst);
      try {
        while (this._flPacketQueue.length > 0 && sentCount < burstLimit) {
          const head = this._flPacketQueue[0];
          if (!forceAll && now < head.releaseAt) break;
          this._flPacketQueue.shift();
          sentCount += 1;
          try {
            head.send();
          } catch (_) {}
        }
        if (this._flPacketQueue.length === 0) {
          this._flWindowStartAt = 0;
        }
      } finally {
        this._flInFlush = false;
      }
    }

    _flushAndResetFakeLag(flushPackets = true) {
      if (flushPackets) {
        this._flushFakeLagQueue(performance.now(), true);
      } else {
        this._flPacketQueue.length = 0;
      }
      this._flWindowStartAt = 0;
      this._flCooldownUntil = 0;
      this._flPrevHurtTime = 0;
      this.fakeLagTelemetry.active = false;
      this.fakeLagTelemetry.queuedPackets = 0;
      this.fakeLagTelemetry.holdMs = 0;
    }

    _tickFakeLag(player) {
      const cfg = this.config.modules.FakeLag;
      if (!cfg || !cfg.enabled) {
        if (this._flPacketQueue.length > 0) {
          this._flushAndResetFakeLag(true);
        }
        return;
      }

      this._ensureFakeLagHooks();
      const now = performance.now();
      const hp = this.bridge.getPlayerHealth(player);
      if (hp <= 0) {
        this._flushAndResetFakeLag(true);
        return;
      }

      const hurtTime = this.bridge.num(player, ["hurtTime"], 0, "selfHurtTime");
      if (cfg.flushOnDamage && hurtTime >= 9 && this._flPrevHurtTime < 9 && this._flPacketQueue.length > 0) {
        this._flushFakeLagQueue(now, true);
        this._flCooldownUntil = Math.max(this._flCooldownUntil || 0, now + 60);
      }
      this._flPrevHurtTime = hurtTime;

      this._flushFakeLagQueue(now, false, cfg.ncpGrimSafe !== false ? 2 : Infinity);

      const holdMs =
        this._flPacketQueue.length > 0 ? Math.max(0, Math.round(now - this._flPacketQueue[0].enqueuedAt)) : 0;
      this.fakeLagTelemetry.active = this._flPacketQueue.length > 0;
      this.fakeLagTelemetry.queuedPackets = this._flPacketQueue.length;
      this.fakeLagTelemetry.holdMs = holdMs;
    }

    _tickKnockbackDelay(player) {
      const cfg = this.config.modules.KnockbackDelay;
      if (!cfg || !cfg.enabled) {
        if (this._kdTxQueue.length > 0 || this._kdVelQueue.length > 0 || this._kdWindowUntil > 0) {
          this._flushAndResetKnockbackDelay(true);
        }
        return;
      }

      // Ensure packet, setVelocity & sendQueue hooks stay attached across world switches / reconnects
      this._ensureKnockbackDelayHooks();

      const now = performance.now();
      const hp = this.bridge.getPlayerHealth(player);
      if (hp <= 0) {
        this._flushAndResetKnockbackDelay(true);
        return;
      }

      // TeaVM hurtTime impulse fallback: if an Eaglercraft build applies knockback directly to motion fields
      // without firing handleEntityVelocity or setVelocity, buffer and delay that knockback impulse cleanly
      const hurtTime = this.bridge.num(player, ["hurtTime"], 0, "selfHurtTime");
      if (
        hurtTime >= 9 &&
        this._kdPrevHurtTime < 9 &&
        now - this._kdLastVelocityAt > 250 &&
        now - this._kdLastPacketVelAt > 250
      ) {
        const mx = this.bridge.num(player, ["motionX"], 0, "motionX");
        const my = this.bridge.num(player, ["motionY"], 0, "motionY");
        const mz = this.bridge.num(player, ["motionZ"], 0, "motionZ");
        const action = this._applyVelocityImpulseByMode(now, cfg, mx, my, mz, null);
        if (action && action.cancel) {
          this.bridge.applyVelocityMotionToPlayer(0, 0, 0);
        }
      }
      this._kdPrevHurtTime = hurtTime;

      // Flush any packets/velocities whose delay timestamp has arrived
      this._flushKnockbackDelayQueues(now, false);

      const remMs = Math.max(0, Math.round(this._kdWindowUntil - now));
      this.knockbackDelayTelemetry.active =
        remMs > 0 || this._kdTxQueue.length > 0 || this._kdVelQueue.length > 0;
      this.knockbackDelayTelemetry.queuedTransactions = this._kdTxQueue.length;
      this.knockbackDelayTelemetry.queuedVelocityPackets = this._kdVelQueue.length;
      this.knockbackDelayTelemetry.remainingMs = remMs;
    }
  }

  // ============================================================================
  // 5. MODULE & SETTINGS SCHEMA FOR CLICKGUI
  // ============================================================================
  const MODULE_DEFINITIONS = [
    {
      id: "SilentAura",
      name: "SilentAura",
      category: "Combat",
      description: "Camera-locked 1st & 3rd person Silent Aim aura tuned for Vulcan, NCP & GrimAC bypasses.",
      settings: [
        { type: "section", key: "_sec_silentAim", label: "Aiming" },
        {
          key: "silentAim",
          type: "toggle",
          label: "Silent Aim",
          description: "Keeps your 1st-person and 3rd-person camera completely locked while aiming server-side."
        },
        {
          key: "silentAimMode",
          visibleIf: { key: "silentAim", is: true },
          type: "segmented",
          label: "Silent Aim Mode",
          options: ["Vulcan / NCP", "GrimAC", "Standard"],
          description: "Anticheat rotation quantization and movement-correction profile."
        },
        { type: "section", key: "_sec_targetEntities", label: "Targeting" },
        {
          key: "targetEntities",
          type: "segmented",
          label: "Target Entities",
          options: ["Mobs", "Players", "All"],
          description: "Choose whether SilentAura attacks Mobs, Players, or All living entities."
        },
        {
          key: "fov",
          type: "slider",
          label: "FOV Cone",
          min: 15,
          max: 360,
          step: 5,
          suffix: "°",
          description: "Target acquisition angle around your view (360° enables full-surround targeting)."
        },
        {
          key: "range",
          type: "slider",
          label: "Attack Range",
          min: 1.5,
          max: 6.0,
          step: 0.05,
          suffix: "m",
          description: "Maximum attack distance (automatically respects active Reach module cap)."
        },
        { type: "section", key: "_sec_minCps", label: "Timing" },
        {
          key: "minCps",
          type: "slider",
          label: "Min CPS",
          min: 1,
          max: 20,
          step: 0.5,
          suffix: " CPS",
          description: "Lower bound for SilentAura clicks per second."
        },
        {
          key: "maxCps",
          type: "slider",
          label: "Max CPS",
          min: 1,
          max: 20,
          step: 0.5,
          suffix: " CPS",
          description: "Upper bound for SilentAura clicks per second."
        },
        {
          key: "randomizeTiming",
          type: "toggle",
          label: "Randomized Timing",
          description: "Applies human-like triangular variance between attack intervals."
        },
        {
          key: "rotationSpeed",
          type: "slider",
          label: "Silent Turn Speed",
          min: 10,
          max: 180,
          step: 5,
          suffix: "°/t",
          description: "Maximum GCD-quantized silent yaw/pitch step per tick for Vulcan & GrimAC safety."
        },
        {
          key: "targetPriority",
          type: "mode",
          label: "Target Priority",
          options: ["Closest Distance", "Lowest Health", "Crosshair Angle"],
          description: "Priority heuristic when multiple valid entities are inside range and FOV."
        },
        { type: "section", key: "_sec_autoBlock", label: "Combat Conditions" },
        {
          key: "autoBlock",
          type: "toggle",
          label: "Auto-Block",
          description: "Automatically blocks with equipped swords between attacks."
        },
        {
          key: "autoBlockMode",
          visibleIf: { key: "autoBlock", is: true },
          type: "mode",
          label: "Auto-Block Mode",
          options: ["NCP / Vulcan", "GrimAC", "Vanilla"],
          description: "Packet unblock/re-block timing tailored for Vulcan, NoCheatPlus, or GrimAC."
        },
        {
          key: "swordOnly",
          type: "toggle",
          label: "Sword Only",
          description: "Only activates SilentAura while holding a sword."
        },
        {
          key: "requireVisibility",
          type: "toggle",
          label: "Require Visibility",
          description: "Requires unobstructed line of sight to the target."
        },
        {
          key: "respectCooldown",
          type: "toggle",
          label: "Attack Cooldown",
          description: "Respects target hurt-frames and active item usage."
        }
      ]
    },
    {
      id: "Triggerbot",
      name: "Triggerbot",
      category: "Combat",
      description: "Automatically attacks valid crosshair targets using randomized CPS and reach checks.",
      settings: [
        { type: "section", key: "_sec_targetEntities", label: "Targeting" },
        {
          key: "targetEntities",
          type: "segmented",
          label: "Target Entities",
          options: ["Mobs", "Players", "All"],
          description: "Choose whether Triggerbot targets Mobs, Players, or All living entities."
        },
        { type: "section", key: "_sec_minCps", label: "Timing" },
        {
          key: "minCps",
          type: "slider",
          label: "Min CPS",
          min: 1,
          max: 20,
          step: 0.5,
          suffix: " CPS",
          description: "Lower bound for clicks per second."
        },
        {
          key: "maxCps",
          type: "slider",
          label: "Max CPS",
          min: 1,
          max: 20,
          step: 0.5,
          suffix: " CPS",
          description: "Upper bound for clicks per second."
        },
        {
          key: "attackDelay",
          type: "slider",
          label: "Attack Delay",
          min: 0,
          max: 500,
          step: 5,
          suffix: " ms",
          description: "Initial reaction delay after aiming onto a target."
        },
        {
          key: "randomizeTiming",
          type: "toggle",
          label: "Randomized Timing",
          description: "Adds human-like variance between consecutive swings."
        },
        {
          key: "range",
          type: "slider",
          label: "Target Range",
          min: 1.0,
          max: 6.0,
          step: 0.05,
          suffix: "m",
          description: "Maximum engagement distance within permitted server limits."
        },
        { type: "section", key: "_sec_weaponFilter", label: "Conditions" },
        {
          key: "weaponFilter",
          type: "mode",
          label: "Weapon Filter",
          options: ["Any", "Weapons Only", "Sword Only"],
          description: "Restricts automatic attacks by equipped item type."
        },
        {
          key: "swordOnly",
          type: "toggle",
          label: "Sword Only",
          description: "Only triggers while holding a sword."
        },
        {
          key: "criticalsOnly",
          type: "toggle",
          label: "Critical Hits Only",
          description: "Waits until mid-air descent to land 1.5x critical hits."
        },
        {
          key: "requireVisibility",
          type: "toggle",
          label: "Require Visibility",
          description: "Requires unobstructed line of sight to the target."
        },
        {
          key: "targetSwitching",
          type: "mode",
          label: "Target Switching",
          options: ["Crosshair Lock", "Single Target"],
          description: "Controls target re-acquisition behavior during multi-entity fights."
        },
        {
          key: "respectCooldown",
          type: "toggle",
          label: "Attack Cooldown",
          description: "Respects target hurt-frames and active item usage."
        }
      ]
    },
    {
      id: "Backtrack",
      name: "Backtrack",
      category: "Combat",
      description: "Buffers inbound target entity packets and rewinds historical hitboxes with anticheat sync.",
      settings: [
        { type: "section", key: "_sec_anticheatMode", label: "Behavior" },
        {
          key: "anticheatMode",
          type: "mode",
          label: "Anticheat Profile",
          options: ["Vulcan / Grim / NCP", "GrimAC", "Vulcan", "NCP", "Custom"],
          description: "Applies anticheat-safe inbound packet delay ceilings and C0F transaction alignment."
        },
        {
          key: "trackingRange",
          type: "slider",
          label: "Tracking Range",
          min: 1.5,
          max: 8.0,
          step: 0.1,
          suffix: "m",
          description: "Maximum distance to acquire and track target position & packet history."
        },
        {
          key: "historyDuration",
          type: "slider",
          label: "History / Delay",
          min: 40,
          max: 600,
          step: 10,
          suffix: " ms",
          description: "Target inbound packet delay and historical hitbox rewind window."
        },
        {
          key: "maxHoldDuration",
          type: "slider",
          label: "Max Hold Ceiling",
          min: 60,
          max: 700,
          step: 10,
          suffix: " ms",
          description: "Hard ceiling before buffered target packets flush in strict FIFO order."
        },
        {
          key: "updateInterval",
          type: "slider",
          label: "Update Interval",
          min: 20,
          max: 250,
          step: 10,
          suffix: " ms",
          description: "Sampling interval between recorded position history points."
        },
        { type: "section", key: "_sec_targetType", label: "Targeting" },
        {
          key: "targetType",
          type: "segmented",
          label: "Target Type",
          options: ["Mobs", "Players", "All"],
          description: "Filters which entity types Backtrack tracks."
        },
        {
          key: "targetSwitching",
          type: "mode",
          label: "Target Switching",
          options: ["Crosshair Lock", "Closest Target", "Single Target"],
          description: "Controls how Backtrack switches between valid targets."
        },
        { type: "section", key: "_sec_visualIndicator", label: "Visual (HUD only)" },
        {
          key: "visualIndicator",
          type: "toggle",
          label: "Visual Indicator",
          description: "Displays active target tracking status and sample span on the HUD."
        },
        {
          key: "positionHistoryDisplay",
          type: "toggle",
          label: "Position History Display",
          description: "Displays live tracked coordinates and trail displacement in the HUD."
        },
        {
          key: "maxStoredHistory",
          type: "slider",
          label: "Maximum Stored History",
          min: 3,
          max: 40,
          step: 1,
          suffix: "",
          description: "Maximum number of position samples stored per tracked target."
        }
      ]
    },
    {
      id: "Autoclicker",
      name: "Autoclicker",
      category: "Combat",
      description: "Performs repeated normal left-click attacks while holding the left mouse button.",
      settings: [
        { type: "section", key: "_sec_minCps", label: "Timing" },
        {
          key: "minCps",
          type: "slider",
          label: "Min CPS",
          min: 1,
          max: 20,
          step: 0.5,
          suffix: " CPS",
          description: "Lower bound for clicks per second while holding LMB."
        },
        {
          key: "maxCps",
          type: "slider",
          label: "Max CPS",
          min: 1,
          max: 20,
          step: 0.5,
          suffix: " CPS",
          description: "Upper bound for clicks per second while holding LMB."
        },
        {
          key: "clickDelay",
          type: "slider",
          label: "Click Delay",
          min: 0,
          max: 250,
          step: 5,
          suffix: " ms",
          description: "Additional delay added between consecutive left-click actions."
        },
        {
          key: "randomizeTiming",
          type: "toggle",
          label: "Randomized Timing",
          description: "Randomizes click intervals smoothly within the configured CPS range."
        },
        { type: "section", key: "_sec_activationCondition", label: "Conditions" },
        {
          key: "activationCondition",
          type: "mode",
          label: "Activation Condition",
          options: ["Always While Held", "Target in Crosshair", "Weapons Only", "Sword Only"],
          description: "Condition required for Autoclicker to fire while LMB is held."
        },
        {
          key: "ignoreWhenMining",
          type: "toggle",
          label: "Pause While Mining",
          description: "Pauses automatic clicking while breaking blocks."
        }
      ]
    },
    {
      id: "AimAssist",
      name: "AimAssist",
      category: "Combat",
      description: "Smoothly guides your crosshair toward nearby targets without camera snapping.",
      settings: [
        { type: "section", key: "_sec_targetEntities", label: "Targeting" },
        {
          key: "targetEntities",
          type: "segmented",
          label: "Target Entities",
          options: ["Mobs", "Players", "All"],
          description: "Choose whether Aim Assist tracks Mobs, Players, or All living entities."
        },
        {
          key: "silentAim",
          type: "toggle",
          label: "Silent Aim",
          description: "Rotates server-side aim horizontally and vertically toward the target in 1st & 3rd person without moving your camera."
        },
        {
          key: "silentAimMode",
          visibleIf: { key: "silentAim", is: true },
          type: "segmented",
          label: "Silent Aim Mode",
          options: ["Vulcan / NCP", "GrimAC", "Standard"],
          description: "Anticheat GCD sensitivity quantization and movement-correction profile for Silent Aim."
        },
        { type: "section", key: "_sec_horizontalAssist", label: "Tracking" },
        {
          key: "clickAim",
          type: "toggle",
          label: "Click Aim",
          description: "Only assists while the left mouse button is held."
        },
        {
          key: "weaponsOnly",
          type: "toggle",
          label: "Weapons Only",
          description: "Only assists while holding a sword, axe or other weapon."
        },
        {
          key: "horizontalAssist",
          type: "toggle",
          label: "Horizontal Assist",
          description: "Enables smooth horizontal (yaw) tracking."
        },
        {
          key: "verticalAssist",
          type: "toggle",
          label: "Vertical Assist",
          description: "Enables smooth vertical (pitch) tracking."
        },
        {
          key: "horizontalSpeed",
          visibleIf: { key: "horizontalAssist", is: true },
          type: "slider",
          label: "Horizontal Speed",
          min: 0.5,
          max: 20.0,
          step: 0.25,
          suffix: "",
          description: "Base horizontal angular tracking speed."
        },
        {
          key: "verticalSpeed",
          visibleIf: { key: "verticalAssist", is: true },
          type: "slider",
          label: "Vertical Speed",
          min: 0.5,
          max: 15.0,
          step: 0.25,
          suffix: "",
          description: "Base vertical angular tracking speed."
        },
        {
          key: "smoothness",
          type: "slider",
          label: "Smoothness",
          min: 1.0,
          max: 10.0,
          step: 0.25,
          suffix: "",
          description: "Damping curve for fluid, jitter-free camera motion."
        },
        {
          key: "acceleration",
          type: "slider",
          label: "Acceleration",
          min: 0.1,
          max: 3.0,
          step: 0.05,
          suffix: "x",
          description: "Angular velocity ramp-up when tracking moving targets."
        },
        { type: "section", key: "_sec_range", label: "Range & View" },
        {
          key: "range",
          type: "slider",
          label: "Targeting Range",
          min: 1.5,
          max: 5.0,
          step: 0.1,
          suffix: "m",
          description: "Maximum distance to acquire and track targets."
        },
        {
          key: "fov",
          type: "slider",
          label: "FOV Cone",
          min: 15,
          max: 250,
          step: 5,
          suffix: "°",
          description: "Angular field-of-view cone around your crosshair."
        },
        {
          key: "maxRotationPerTick",
          type: "slider",
          label: "Max Rotation / Tick",
          min: 0.5,
          max: 25.0,
          step: 0.5,
          suffix: "°",
          description: "Caps per-tick turn angle to prevent camera snapping."
        },
        {
          key: "targetSelection",
          type: "mode",
          label: "Target Selection",
          options: ["Closest Crosshair", "Nearest Distance", "Lowest Health"],
          description: "Priority rule when multiple targets are inside FOV."
        },
        { type: "section", key: "_sec_distanceAssist", label: "Behavior" },
        {
          key: "distanceAssist",
          type: "toggle",
          label: "Distance-Based Assist",
          description: "Scales tracking strength dynamically by target proximity."
        },
        {
          key: "stickyTracking",
          type: "toggle",
          label: "Sticky Target Tracking",
          description: "Applies target hysteresis for smooth switching without shaking."
        },
        {
          key: "requireVisibility",
          type: "toggle",
          label: "Require Visibility",
          description: "Ignores targets occluded behind solid blocks."
        }
      ]
    },
    {
      id: "Reach",
      name: "Reach",
      category: "Combat",
      description: "Vape V4-style randomized Min/Max combat reach (up to 3.50m+), Normal/Advanced hit chance, vertical/sprint/water condition checks, and visual Misplace.",
      settings: [
        { type: "section", key: "_sec_anticheatMode", label: "Range" },
        {
          key: "anticheatMode",
          type: "mode",
          label: "Anticheat Mode",
          options: ["Custom", "Vulcan / Grim / NCP", "GrimAC", "Vulcan", "NCP"],
          description: "Selects reach ceiling preset (Custom 4.50m, GrimAC 3.15m, Combined 3.18m, NCP 3.20m, Vulcan 3.25m)."
        },
        {
          key: "minDistance",
          type: "slider",
          label: "Min Range",
          min: 3.0,
          max: 4.50,
          step: 0.01,
          suffix: "m",
          description: "Minimum randomized attack distance per swing."
        },
        {
          key: "maxDistance",
          type: "slider",
          label: "Max Range",
          min: 3.0,
          max: 4.50,
          step: 0.01,
          suffix: "m",
          description: "Maximum randomized attack distance per swing (supports 3.50m+ hits)."
        },
        {
          key: "chance",
          type: "slider",
          label: "Chance",
          min: 0,
          max: 100,
          step: 1,
          suffix: "%",
          description: "Probability that extended reach activates on an attack."
        },
        {
          key: "chanceMode",
          type: "segmented",
          label: "Chance Mode",
          options: ["Normal", "Advanced"],
          description: "Normal rolls raw percentage; Advanced prioritizes combo openers and avoids consecutive max-range hits."
        },
        { type: "section", key: "_sec_verticalCheck", label: "Conditions" },
        {
          key: "verticalCheck",
          type: "toggle",
          label: "Vertical Check",
          description: "Disables extended reach when the vertical height difference to the target exceeds safe bounds."
        },
        {
          key: "movingOnly",
          type: "toggle",
          label: "Moving Only",
          description: "Only extends reach while you are moving (W/A/S/D held)."
        },
        {
          key: "onlyWhileSprinting",
          type: "toggle",
          label: "Only While Sprinting",
          description: "Only activates extended reach while sprinting."
        },
        {
          key: "disableInWater",
          type: "toggle",
          label: "Disable in Water",
          description: "Automatically pauses extended reach while swimming in water."
        },
        { type: "section", key: "_sec_misplace", label: "Visual" },
        {
          key: "misplace",
          type: "toggle",
          label: "Misplace",
          description: "Visually shifts target entities closer by your extended reach distance without altering server hitboxes."
        },
        {
          key: "serverLimit",
          type: "slider",
          label: "Server Limit",
          min: 3.0,
          max: 4.50,
          step: 0.01,
          suffix: "m",
          description: "Permitted server reach threshold used for optional clamping and HUD limit warnings."
        },
        {
          key: "clampToServerLimit",
          type: "toggle",
          label: "Clamp to Server Limit",
          description: "Caps active reach to the configured Server Limit value."
        },
        { type: "section", key: "_sec_singleSwingSync", label: "Packets" },
        {
          key: "singleSwingSync",
          type: "toggle",
          label: "Single-Swing Packet Sync",
          description: "Intercepts vanilla miss/block swings on extended hits so only one C0A+C02 pair is sent."
        },
        {
          key: "showDistanceDisplay",
          type: "toggle",
          label: "Distance Display",
          description: "Displays active reach range and hit distance in the HUD."
        },
        { type: "section", key: "_sec_entityFilter", label: "Targeting" },
        {
          key: "entityFilter",
          type: "mode",
          label: "Entity Filter",
          options: ["Players & Mobs", "Hostile Mobs", "All Living"],
          description: "Selects which entity groups are eligible for reach."
        },
        {
          key: "playersOnly",
          type: "toggle",
          label: "Players Only",
          description: "Restricts reach checks exclusively to player entities."
        },
        {
          key: "requireVisibility",
          type: "toggle",
          label: "Require Visibility",
          description: "Blocks attacks through solid walls."
        },
        {
          key: "distanceIndicators",
          type: "toggle",
          label: "Distance Indicators",
          description: "Shows live crosshair target distance and limit status."
        }
      ]
    },
    {
      id: "Jumpreset",
      name: "Jumpreset",
      category: "Combat",
      description: "Vape V4 knockback-timed jump reset with GrimAC/Vulcan/NCP physics compliance and humanization.",
      settings: [
        { type: "section", key: "_sec_jrProfile", label: "Anticheat & Timing" },
        {
          key: "anticheatMode",
          type: "mode",
          label: "Anticheat Mode",
          options: ["GrimAC", "Vulcan", "NCP"],
          description: "Tunes tick alignment and cooldowns for GrimAC, Vulcan, or NoCheatPlus."
        },
        {
          key: "chance",
          type: "slider",
          label: "Chance",
          min: 0,
          max: 100,
          step: 1,
          suffix: "%",
          description: "Probability of performing a jump reset on incoming damage."
        },
        {
          key: "accuracy",
          type: "slider",
          label: "Accuracy",
          min: 0,
          max: 100,
          step: 1,
          suffix: "%",
          description: "Percentage of jump resets executed on the optimal 0-tick knockback frame vs 1-2 tick human variance."
        },
        {
          key: "delayMs",
          type: "slider",
          label: "Extra Delay",
          min: 0,
          max: 200,
          step: 5,
          suffix: " ms",
          description: "Additional delay before executing the jump reset."
        },
        { type: "section", key: "_sec_jrConditions", label: "Conditions" },
        {
          key: "onlyOnGround",
          type: "toggle",
          label: "Only On Ground",
          description: "Requires standing on solid ground before jumping."
        },
        {
          key: "onlyWhenTargeting",
          type: "toggle",
          label: "Only When Targeting",
          description: "Only activates during active combat or when aiming at a target."
        },
        {
          key: "waterCheck",
          type: "toggle",
          label: "Water & Liquid Check",
          description: "Prevents jump reset attempts while swimming in water, lava, webs, or ladders."
        },
        {
          key: "jumpBoostCheck",
          type: "toggle",
          label: "Jump Boost Check",
          description: "Disables jump resets while under Jump Boost potion effects."
        },
        {
          key: "requireForward",
          type: "toggle",
          label: "Require Forward",
          description: "Requires holding forward movement to prevent backward knockback stalls."
        }
      ]
    },
    {
      id: "Blockhit",
      name: "Blockhit",
      category: "Combat",
      description: "Vape V4 automated AutoBlock & BlockHit controller with pre-swing unblock and watchdog protection.",
      settings: [
        { type: "section", key: "_sec_bhMode", label: "Anticheat & Mode" },
        {
          key: "anticheatMode",
          type: "mode",
          label: "Anticheat Mode",
          options: ["GrimAC", "Vulcan", "NCP"],
          description: "Enforces anticheat-safe unblock recovery gaps and packet ordering."
        },
        {
          key: "mode",
          type: "mode",
          label: "Block Mode",
          options: ["Legit", "Predict", "Partial", "Lag", "Manual", "Active"],
          description: "Legit: post-hit block | Predict/Active: incoming hit window | Partial: in-range cycle | Lag: defensive hold | Manual: while RMB held."
        },
        { type: "section", key: "_sec_bhTiming", label: "Timing & Range" },
        {
          key: "chance",
          type: "slider",
          label: "Chance",
          min: 0,
          max: 100,
          step: 1,
          suffix: "%",
          description: "Probability of engaging a block cycle."
        },
        {
          key: "delayMs",
          type: "slider",
          label: "Pre-Block Delay",
          min: 0,
          max: 150,
          step: 5,
          suffix: " ms",
          description: "Delay between landing a hit and raising the sword."
        },
        {
          key: "blockMs",
          type: "slider",
          label: "Block Hold",
          min: 10,
          max: 200,
          step: 5,
          suffix: " ms",
          description: "Duration the sword block is held (capped at 220 ms watchdog limit)."
        },
        {
          key: "cooldownMs",
          type: "slider",
          label: "Cooldown",
          min: 0,
          max: 500,
          step: 10,
          suffix: " ms",
          description: "Minimum recovery time between consecutive block cycles."
        },
        {
          key: "range",
          type: "slider",
          label: "Range",
          min: 1.0,
          max: 6.0,
          step: 0.1,
          suffix: " b",
          description: "Maximum target distance for AutoBlock activation."
        },
        {
          key: "maxHurtTime",
          visibleIf: { key: "mode", in: ["Predict", "Active"] },
          type: "slider",
          label: "Max HurtTime",
          min: 0,
          max: 10,
          step: 1,
          suffix: " t",
          description: "Target hurt-frame threshold used to predict incoming counter-hits."
        },
        { type: "section", key: "_sec_bhChecks", label: "Conditions" },
        {
          key: "unblockBeforeAttack",
          type: "toggle",
          label: "Unblock Before Attack",
          description: "Immediately drops sword block before swinging so attacks never cancel or flag."
        },
        {
          key: "directionCheck",
          type: "toggle",
          label: "Direction Check",
          description: "Only blocks when facing toward the target within a 95-degree cone."
        },
        {
          key: "requireAttackDown",
          type: "toggle",
          label: "Require Attack Held",
          description: "Only blocks while the left mouse button is held down."
        },
        {
          key: "recentlyDamaged",
          type: "toggle",
          label: "Recently Damaged",
          description: "Only activates while you have active hurt-frames from recent damage."
        },
        {
          key: "swordOnly",
          type: "toggle",
          label: "Sword Only",
          description: "Only blocks while holding a sword."
        }
      ]
    },
    {
      id: "AutoSoup",
      name: "Auto-Soup",
      category: "Combat",
      description: "Automatically selects hotbar soup, consumes it when low on health, and restores your slot.",
      settings: [
        {
          key: "anticheatMode",
          type: "mode",
          label: "Anticheat Mode",
          options: ["GrimAC", "Vulcan", "NCP", "Custom"],
          description: "Enforces anticheat-safe C09/C08 slot switch and consumption tick delays."
        },
        {
          key: "healthThreshold",
          type: "slider",
          label: "Health Threshold",
          min: 1.0,
          max: 19.5,
          step: 0.5,
          suffix: " HP",
          description: "Health level at or below which Auto-Soup activates."
        },
        {
          key: "switchDelay",
          type: "slider",
          label: "Switch Delay",
          min: 0,
          max: 250,
          step: 5,
          suffix: " ms",
          description: "Delay before switching to the soup hotbar slot."
        },
        {
          key: "consumeDelay",
          type: "slider",
          label: "Consume Delay",
          min: 0,
          max: 250,
          step: 5,
          suffix: " ms",
          description: "Delay after selecting soup before using the item."
        },
        {
          key: "returnDelay",
          type: "slider",
          label: "Return Delay",
          min: 0,
          max: 250,
          step: 5,
          suffix: " ms",
          description: "Delay after consuming soup before returning to your previous slot."
        },
        {
          key: "autoSwitch",
          type: "toggle",
          label: "Auto-Switch",
          description: "Automatically selects the hotbar slot containing valid soup."
        },
        {
          key: "autoReturn",
          type: "toggle",
          label: "Auto-Return",
          description: "Automatically returns to your previous hotbar slot after eating."
        },
        {
          key: "minSoupCount",
          type: "slider",
          label: "Minimum Soup Count",
          min: 1,
          max: 9,
          step: 1,
          suffix: "",
          description: "Minimum number of valid soups required in the hotbar to trigger."
        }
      ]
    },
    {
      id: "HoverSoup",
      name: "Hover-Soup",
      category: "Combat",
      description: "Automatically shift+left clicks hovered mushroom stew in your inventory into an open hotbar slot.",
      settings: [
        {
          key: "anticheatMode",
          type: "mode",
          label: "Anticheat Mode",
          options: ["GrimAC", "Vulcan", "NCP", "Custom"],
          description: "Enforces anticheat-safe quick-move hover reaction delays and C0E click cooldowns."
        },
        {
          key: "hoverDelay",
          type: "slider",
          label: "Hover Delay",
          min: 20,
          max: 300,
          step: 5,
          suffix: " ms",
          description: "Delay after hovering over mushroom stew before shift-clicking it."
        },
        {
          key: "clickCooldown",
          type: "slider",
          label: "Click Cooldown",
          min: 50,
          max: 350,
          step: 5,
          suffix: " ms",
          description: "Minimum interval between inventory shift-clicks for NoCheatPlus safety."
        },
        {
          key: "randomizeTiming",
          type: "toggle",
          label: "Randomize Timing",
          description: "Adds subtle human-like timing variation between shift-clicks."
        },
        {
          key: "screenFilter",
          type: "mode",
          label: "Container Scope",
          options: ["Inventory Only", "All Containers"],
          description: "Restrict Hover-Soup to your player inventory or allow chests and containers."
        },
        {
          key: "requireMove",
          type: "toggle",
          label: "Require Cursor Move",
          description: "Only shift-click soup when the cursor actively moves onto the slot."
        },
        {
          key: "ncpSafeMode",
          type: "toggle",
          label: "NCP Safe Mode",
          description: "Enforces >= 55ms tick spacing and single-click deduplication for NoCheatPlus."
        }
      ]
    },
    {
      id: "AutoSprint",
      name: "AutoSprint",
      category: "Movement",
      description: "Automatically maintains sprint state with configurable sneak and item-use rules.",
      settings: [
        {
          key: "mode",
          type: "mode",
          label: "Sprint Mode",
          options: ["Auto Toggle", "Hold Key"],
          description: "Automatic sprint engagement or sprint-key hold assist."
        },
        {
          key: "directional",
          type: "mode",
          label: "Directional Mode",
          options: ["Forward Only", "Omni-Directional"],
          description: "Forward-only vanilla sprint or multi-directional movement."
        },
        {
          key: "sneakBehavior",
          type: "mode",
          label: "Sneak Behavior",
          options: ["Pause While Sneaking", "Cancel Sneak"],
          description: "Controls how sprinting interacts with sneaking."
        },
        {
          key: "itemUseBehavior",
          type: "mode",
          label: "Item-Use Behavior",
          options: ["Pause While Using", "Keep Sprinting"],
          description: "Controls sprint state while eating, blocking, or drawing a bow."
        },
        {
          key: "autoRestore",
          type: "toggle",
          label: "Auto Restore Sprint",
          description: "Immediately restores sprint after knockback or interruptions."
        }
      ]
    },
    {
      id: "Safewalk",
      name: "Safewalk",
      category: "Movement",
      description: "Automatically crouches at the edge or corner of a block to prevent falling.",
      settings: [
        {
          key: "crouchDistance",
          type: "slider",
          label: "Crouch Distance",
          min: 0.05,
          max: 0.50,
          step: 0.05,
          suffix: "m",
          description: "Distance from a block edge or corner at which Safewalk automatically crouches."
        },
        {
          key: "requireForward",
          type: "toggle",
          label: "Require Forward Movement",
          description: "Restricts Safewalk activation to forward movement."
        },
        {
          key: "sneakIndicator",
          type: "toggle",
          label: "Edge Indicator",
          description: "Displays live block edge distance and crouch status on the HUD."
        }
      ]
    },
    {
      id: "Scaffold",
      name: "Scaffold",
      category: "Movement",
      description: "Automatically bridges beneath you with Normal Godbridge and Legit Speed Bridge modes, silent rotations, and GrimAC/Vulcan/NCP safety.",
      settings: [
        { type: "section", key: "_sec_scMode", label: "Mode & Anticheat" },
        {
          key: "mode",
          type: "segmented",
          label: "Bridge Mode",
          options: ["Legit", "Normal"],
          description: "Legit auto-crouches at block edges before placing; Normal places continuously at full speed (Godbridge)."
        },
        {
          key: "anticheatMode",
          type: "mode",
          label: "Anticheat Profile",
          options: ["GrimAC", "Vulcan", "NCP", "Vulcan / Grim / NCP", "Custom"],
          description: "Tunes GCD rotation step caps, hit-vector face normals, and placement timing for the target anticheat (Custom unlocks 0ms Normal delays)."
        },
        {
          key: "sprintMode",
          type: "segmented",
          label: "Sprint Policy",
          options: ["Allowed", "Legit", "Off"],
          description: "Controls whether sprinting is permitted while Scaffold is actively bridging."
        },
        { type: "section", key: "_sec_scRot", label: "Rotations & Timing" },
        {
          key: "rotationMode",
          type: "segmented",
          label: "Rotation Mode",
          options: ["Silent", "Lock View"],
          description: "Silent locks your camera while rotating server-side; Lock View turns your crosshair onto each block."
        },
        {
          key: "rotationSpeed",
          type: "slider",
          label: "Turn Speed",
          min: 20,
          max: 180,
          step: 5,
          suffix: "°/t",
          description: "Maximum GCD-quantized yaw/pitch step per tick toward supporting block faces."
        },
        {
          key: "placeDelayMin",
          type: "slider",
          label: "Min Place Delay",
          min: 0,
          max: 250,
          step: 5,
          suffix: " ms",
          description: "Minimum randomized delay between consecutive block placements."
        },
        {
          key: "placeDelayMax",
          type: "slider",
          label: "Max Place Delay",
          min: 0,
          max: 250,
          step: 5,
          suffix: " ms",
          description: "Maximum randomized delay between consecutive block placements."
        },
        { type: "section", key: "_sec_scBlocks", label: "Blocks & Assist" },
        {
          key: "blockPicker",
          type: "mode",
          label: "Block Selection",
          options: ["Current First", "Largest Stack", "First Slot"],
          description: "Priority order when selecting valid solid building blocks from your hotbar."
        },
        {
          key: "autoSwitch",
          type: "toggle",
          label: "Auto-Switch Blocks",
          description: "Automatically selects a hotbar slot containing valid blocks while bridging."
        },
        {
          key: "restoreSlot",
          visibleIf: { key: "autoSwitch", is: true },
          type: "toggle",
          label: "Restore Previous Slot",
          description: "Switches back to your original hotbar slot when Scaffold is toggled off."
        },
        {
          key: "towerMode",
          type: "segmented",
          label: "Tower Mode",
          options: ["None", "Vanilla", "NCP / Vulcan"],
          description: "Automatically stacks blocks vertically beneath you when holding Jump while stationary."
        },
        {
          key: "keepY",
          type: "toggle",
          label: "Keep-Y Level",
          description: "Maintains placement on your starting bridge elevation while jumping horizontally."
        },
        {
          key: "swingMode",
          type: "segmented",
          label: "Swing Mode",
          options: ["Client", "Packet"],
          description: "Choose between normal client arm swing animation or silent packet swing."
        },
        {
          key: "blockCounter",
          type: "toggle",
          label: "Block Counter HUD",
          description: "Displays remaining hotbar block count and live bridge state on the HUD."
        }
      ]
    },
    {
      id: "FakeLag",
      name: "FakeLag",
      category: "Movement",
      description: "Buffers outgoing movement packets for a configurable delay in strict FIFO order, compatible with GrimAC and NoCheatPlus.",
      settings: [
        {
          key: "delayMs",
          type: "slider",
          label: "Delay",
          min: 20,
          max: 600,
          step: 5,
          suffix: " ms",
          description: "Duration to hold outgoing movement packets before releasing them to the server."
        },
        {
          key: "maxHoldMs",
          type: "slider",
          label: "Max Hold Duration",
          min: 50,
          max: 700,
          step: 10,
          suffix: " ms",
          description: "Maximum packet hold window before forcing an automatic flush."
        },
        {
          key: "combatOnly",
          type: "toggle",
          label: "Combat Only",
          description: "Only delays movement packets when an enemy player is within combat range."
        },
        {
          key: "flushOnAttack",
          type: "toggle",
          label: "Flush on Attack",
          description: "Immediately flushes buffered movement packets when attacking an entity."
        },
        {
          key: "flushOnDamage",
          type: "toggle",
          label: "Flush on Damage",
          description: "Immediately flushes buffered movement packets upon taking knockback or damage."
        },
        {
          key: "ncpGrimSafe",
          type: "toggle",
          label: "Grim / NCP Safe Mode",
          description: "Enforces strict FIFO packet ordering, <= 120ms max hold cap, and synchronized C0F/C00 tick cadence."
        }
      ]
    },
    {
      id: "WTap",
      name: "W-Tap",
      category: "Movement",
      description: "Briefly resets sprint after valid melee hits to maximize knockback momentum.",
      settings: [
        { type: "section", key: "_sec_tapDelay", label: "Timing" },
        {
          key: "tapDelay",
          type: "slider",
          label: "Tap Delay",
          min: 0,
          max: 250,
          step: 5,
          suffix: " ms",
          description: "Delay after landing a valid hit before releasing sprint."
        },
        {
          key: "releaseDuration",
          type: "slider",
          label: "Sprint Release Duration",
          min: 25,
          max: 350,
          step: 5,
          suffix: " ms",
          description: "Duration sprint is released to cleanly reset knockback state."
        },
        {
          key: "reactivationDuration",
          type: "slider",
          label: "Sprint Reactivation Duration",
          min: 25,
          max: 400,
          step: 5,
          suffix: " ms",
          description: "Duration sprint is held after reactivation before the next reset."
        },
        {
          key: "minTiming",
          type: "slider",
          label: "Minimum Timing",
          min: 0,
          max: 80,
          step: 1,
          suffix: " ms",
          description: "Minimum random timing variance added to W-Tap phase durations."
        },
        {
          key: "maxTiming",
          type: "slider",
          label: "Maximum Timing",
          min: 0,
          max: 120,
          step: 1,
          suffix: " ms",
          description: "Maximum random timing variance added to W-Tap phase durations."
        },
        { type: "section", key: "_sec_requireForward", label: "Conditions" },
        {
          key: "requireForward",
          type: "toggle",
          label: "Require Forward Movement",
          description: "Only triggers W-Tap when holding forward movement (W)."
        },
        {
          key: "activationCondition",
          type: "mode",
          label: "Activation Conditions",
          options: ["Sprinting Only", "Every Valid Hit", "Combo Hits Only", "Ground Hits Only"],
          description: "Condition required after a valid attack to trigger a sprint reset."
        }
      ]
    },
    {
      id: "KnockbackDelay",
      name: "Knockback-Delay",
      category: "Movement",
      description: "Delays velocity & transaction confirmations in strict FIFO order tuned for Vulcan, GrimAC, and NCP.",
      settings: [
        { type: "section", key: "_sec_anticheatMode", label: "Behavior" },
        {
          key: "anticheatMode",
          type: "mode",
          label: "Anticheat Profile",
          options: ["Vulcan / Grim / NCP", "GrimAC", "Vulcan", "NCP", "Custom"],
          description: "Adapts hold caps, C0F/C00 RTT sync, burst spacing, and velocity integrity for Vulcan, GrimAC & NCP."
        },
        {
          key: "velocityMode",
          type: "mode",
          label: "Velocity Mode",
          options: ["Delayed Velocity + Tx", "Transaction Only", "Cancel Velocity + Tx"],
          description: "Delayed Velocity + Tx holds S12 & C0F together (best for GrimAC/Vulcan); Transaction Only holds C0F."
        },
        { type: "section", key: "_sec_delayMs", label: "Timing" },
        {
          key: "delayMs",
          type: "slider",
          label: "Transaction Delay",
          min: 20,
          max: 800,
          step: 5,
          suffix: " ms",
          description: "Duration to hold velocity & transaction confirmations after an incoming velocity packet."
        },
        {
          key: "maxHoldDuration",
          type: "slider",
          label: "Max Hold Window",
          min: 50,
          max: 1000,
          step: 10,
          suffix: " ms",
          description: "Maximum total time packets can stay queued during chained knockback hits."
        },
        {
          key: "jitterMs",
          type: "slider",
          label: "Timing Jitter",
          min: 0,
          max: 100,
          step: 5,
          suffix: " ms",
          description: "Random latency variance added to packet release timing."
        },
        { type: "section", key: "_sec_minVelocity", label: "Motion & Activation" },
        {
          key: "minVelocity",
          type: "slider",
          label: "Min Velocity Threshold",
          min: 0.0,
          max: 0.50,
          step: 0.02,
          suffix: "",
          description: "Minimum incoming velocity impulse required to trigger packet delaying."
        },
        {
          key: "horizontalFactor",
          type: "slider",
          label: "Horizontal Motion",
          min: 0,
          max: 100,
          step: 5,
          suffix: "%",
          description: "Horizontal velocity scale (locked at 100% outside Custom mode for Vulcan/GrimAC/NCP bypass)."
        },
        {
          key: "verticalFactor",
          type: "slider",
          label: "Vertical Motion",
          min: 0,
          max: 100,
          step: 5,
          suffix: "%",
          description: "Vertical velocity scale (locked at 100% outside Custom mode for Vulcan/GrimAC/NCP bypass)."
        },
        {
          key: "triggerChance",
          type: "slider",
          label: "Trigger Chance",
          min: 10,
          max: 100,
          step: 5,
          suffix: "%",
          description: "Percentage chance that an incoming velocity packet activates Knockback-Delay."
        },
        { type: "section", key: "_sec_onlyInCombat", label: "Conditions" },
        {
          key: "onlyInCombat",
          type: "toggle",
          label: "Combat Only",
          description: "Only delays velocity & transactions when engaged in combat or near enemy players."
        },
        {
          key: "delayKeepAlive",
          type: "toggle",
          label: "Sync KeepAlive (Vulcan/Grim)",
          description: "Synchronizes C00 KeepAlive with C0F transactions during velocity windows to prevent PingSpoof flags."
        }
      ]
    },
    {
      id: "ESP",
      name: "ESP",
      category: "Visuals",
      description: "Renders theme-synced glowing outlines around players and mobs in the world.",
      settings: [
        {
          key: "targetEntities",
          type: "mode",
          label: "Target Entities",
          options: ["Mobs", "Players", "All"],
          description: "Filters which entity types receive ESP outlines."
        },
        {
          key: "boxStyle",
          type: "mode",
          label: "Outline Style",
          options: ["2D Box", "Corners", "3D Box"],
          description: "Visual outline geometry drawn around tracked entities."
        },
        {
          key: "maxRange",
          type: "slider",
          label: "Render Range",
          min: 16,
          max: 96,
          step: 4,
          suffix: " m",
          description: "Maximum distance in blocks at which entity outlines are rendered."
        },
        {
          key: "glowIntensity",
          type: "slider",
          label: "Glow Intensity",
          min: 0,
          max: 24,
          step: 1,
          suffix: " px",
          description: "Strength of the theme-matched outer glow around entity outlines."
        },
        {
          key: "fillBox",
          type: "toggle",
          label: "Translucent Fill",
          description: "Adds a subtle theme-colored translucent tint inside entity outlines."
        },
        {
          key: "showHealth",
          type: "toggle",
          label: "Health Bar",
          description: "Displays a vertical health indicator bar along the left edge of each outline."
        },
        {
          key: "showNames",
          type: "toggle",
          label: "Name & Distance",
          description: "Shows entity name and distance in meters above the outline."
        },
        {
          key: "throughWalls",
          type: "toggle",
          label: "Through Walls",
          description: "Renders entity outlines even when obstructed by blocks."
        }
      ]
    },
    {
      id: "HUD",
      name: "HUD",
      category: "Visuals",
      description: "Controls visibility of the on-screen module Array List during gameplay.",
      settings: []
    },
    {
      id: "FPSBoost",
      name: "FPS Boost",
      category: "Visuals",
      description: "Boosts framerate via WebGL resolution scaling, entity distance culling, and lightweight render settings.",
      settings: [
        {
          key: "resolutionScale",
          type: "slider",
          label: "Render Scale",
          min: 0.50,
          max: 1.00,
          step: 0.05,
          suffix: "x",
          description: "Scales internal WebGL canvas pixel density to reduce GPU fill-rate bottleneck."
        },
        {
          key: "fastGraphics",
          type: "toggle",
          label: "Fast Graphics",
          description: "Switches leaves, rain, and translucent passes to Fast mode."
        },
        {
          key: "disableSmoothLighting",
          type: "toggle",
          label: "Disable Smooth Lighting",
          description: "Turns off Ambient Occlusion chunk vertex shading for faster chunk rebuilds."
        },
        {
          key: "disableMipmaps",
          type: "toggle",
          label: "Disable Mipmaps",
          description: "Sets mipmap levels to 0 to reduce texture sampling overhead."
        },
        {
          key: "disableClouds",
          type: "toggle",
          label: "Disable Clouds",
          description: "Hides sky cloud geometry passes."
        },
        {
          key: "disableEntityShadows",
          type: "toggle",
          label: "Disable Entity Shadows",
          description: "Disables ground blob shadows beneath mobs and players."
        },
        {
          key: "limitParticles",
          type: "toggle",
          label: "Minimal Particles",
          description: "Sets particle rendering to Minimal to prevent combat particle frame drops."
        },
        {
          key: "entityCulling",
          type: "toggle",
          label: "Entity Distance Culling",
          description: "Skips tracking and ESP rendering for distant entities beyond the cull radius."
        },
        {
          key: "cullDistance",
          type: "slider",
          label: "Cull Distance",
          min: 16,
          max: 96,
          step: 4,
          suffix: " m",
          description: "Maximum distance in blocks for entity tracking and ESP overlays."
        },
        {
          key: "optimizeRenderDistance",
          type: "toggle",
          label: "Cap Render Distance",
          description: "Caps chunk view distance to keep TeaVM tick and render times low."
        },
        {
          key: "targetRenderDistance",
          type: "slider",
          label: "View Distance",
          min: 2,
          max: 16,
          step: 1,
          suffix: " ch",
          description: "Target chunk render distance when Cap Render Distance is active."
        },
        {
          key: "unlockFpsCap",
          type: "toggle",
          label: "Unlock FPS Cap",
          description: "Disables VSync and raises the internal framerate limiter."
        },
        {
          key: "fpsLimit",
          type: "slider",
          label: "Max Framerate",
          min: 60,
          max: 260,
          step: 10,
          suffix: " fps",
          description: "Target framerate ceiling when Unlock FPS Cap is enabled."
        }
      ]
    },
    {
      id: "PingOptimizer",
      name: "Ping Optimizer",
      category: "Visuals",
      description: "Reduces latency spikes, WebSocket buffer bloat, and particle packet bursts in TeaVM.",
      settings: [
        {
          key: "socketBufferGuard",
          type: "toggle",
          label: "Socket Buffer Guard",
          description: "Prevents outbound WebSocket send-queue congestion by shedding redundant micro-updates."
        },
        {
          key: "maxBufferedBytes",
          type: "slider",
          label: "Buffer Threshold",
          min: 16384,
          max: 262144,
          step: 8192,
          suffix: " B",
          description: "Maximum outbound WebSocket bufferedAmount before shedding micro-updates."
        },
        {
          key: "packetBurstThrottle",
          type: "toggle",
          label: "Throttle Particle Bursts",
          description: "Drops excessive S2APacketParticles spam that causes network and FPS stutters."
        },
        {
          key: "maxParticlesPerSec",
          type: "slider",
          label: "Max Particles / Sec",
          min: 20,
          max: 500,
          step: 20,
          suffix: "/s",
          description: "Maximum inbound particle packets processed per second."
        },
        {
          key: "keepAlivePriority",
          type: "toggle",
          label: "KeepAlive RTT Tracking",
          description: "Tracks KeepAlive round-trip latency and prioritizes handshake responses."
        },
        {
          key: "cacheCleanup",
          type: "toggle",
          label: "Periodic Cache Sweep",
          description: "Periodically sweeps lookup caches to prevent TeaVM garbage-collection hitches."
        },
        {
          key: "entityGcInterval",
          type: "slider",
          label: "Sweep Interval",
          min: 1.5,
          max: 15.0,
          step: 0.5,
          suffix: " s",
          description: "Seconds between periodic memory and cache maintenance sweeps."
        }
      ]
    },
    {
      id: "ChunkOptimizer",
      name: "Chunk Optimizer",
      category: "Visuals",
      description: "Trims combat chunk view distance, disables weather/sky fog passes, and throttles chunk rebuild spikes.",
      settings: [
        {
          key: "dynamicViewDistance",
          type: "toggle",
          label: "Dynamic View Distance",
          description: "Automatically lowers render distance during PvP or FPS drops to eliminate chunk stutter."
        },
        {
          key: "combatRenderDistance",
          type: "slider",
          label: "Combat View Distance",
          min: 2,
          max: 10,
          step: 1,
          suffix: " ch",
          description: "Chunk render distance used while in combat or when FPS drops."
        },
        {
          key: "disableWeatherRender",
          type: "toggle",
          label: "Disable Weather",
          description: "Suppresses rain and snow rendering passes in TeaVM."
        },
        {
          key: "disableSkyFog",
          type: "toggle",
          label: "Disable Sky & Fog",
          description: "Disables sky clouds and distance fog shader passes."
        },
        {
          key: "fastChunkUpdates",
          type: "toggle",
          label: "Throttle Chunk Rebuilds",
          description: "Limits chunk updates per frame to prevent lag spikes when loading new terrain."
        }
      ]
    },
    {
      id: "EntityCuller",
      name: "Entity Culler",
      category: "Visuals",
      description: "Culls distant entities, passive mobs, dying models, and block-entity render distance for higher FPS.",
      settings: [
        {
          key: "cullLivingEntities",
          type: "toggle",
          label: "Cull Distant Entities",
          description: "Skips tracking, raycast checks, and ESP rendering beyond the entity cull radius."
        },
        {
          key: "livingCullRange",
          type: "slider",
          label: "Entity Cull Range",
          min: 12,
          max: 96,
          step: 4,
          suffix: " m",
          description: "Maximum distance in blocks for living entity processing."
        },
        {
          key: "cullPassiveMobs",
          type: "toggle",
          label: "Ignore Passive Mobs",
          description: "Skips non-hostile animals and ambient mobs during combat and visual scans."
        },
        {
          key: "hideDeadEntities",
          type: "toggle",
          label: "Hide Dead Models",
          description: "Immediately hides dying entity meshes to save draw calls."
        },
        {
          key: "tileEntityRange",
          type: "slider",
          label: "Block-Entity Range",
          min: 8,
          max: 64,
          step: 4,
          suffix: " m",
          description: "Maximum render distance for chests, signs, and skulls."
        }
      ]
    },
    {
      id: "ParticleLimiter",
      name: "Particle Limiter",
      category: "Visuals",
      description: "Caps combat particle packet spam and disables heavy terrain animations to prevent PvP frame drops.",
      settings: [
        {
          key: "particleLevel",
          type: "mode",
          label: "Particle Density",
          options: ["Minimal", "Decreased", "Off"],
          description: "Sets client particle detail level."
        },
        {
          key: "suppressCombatParticles",
          type: "toggle",
          label: "Cap Particle Packets",
          description: "Drops excessive S2APacketParticles bursts during crit/pot/explosion spam."
        },
        {
          key: "maxParticlesPerSec",
          type: "slider",
          label: "Max Particles / Sec",
          min: 0,
          max: 300,
          step: 10,
          suffix: "/s",
          description: "Maximum inbound particle packets processed per second."
        },
        {
          key: "disableTerrainAnimations",
          type: "toggle",
          label: "Static Terrain Textures",
          description: "Disables animated water/lava texture updates and mipmaps."
        }
      ]
    },
    {
      id: "AdaptiveFPS",
      name: "Adaptive Frame Pacer",
      category: "Visuals",
      description: "Dynamically adjusts WebGL render scale to hold your target FPS and runs non-blocking cache sweeps.",
      settings: [
        {
          key: "targetFps",
          type: "slider",
          label: "Target FPS Floor",
          min: 45,
          max: 240,
          step: 5,
          suffix: " fps",
          description: "Framerate threshold below which WebGL resolution automatically downscales."
        },
        {
          key: "minResolutionScale",
          type: "slider",
          label: "Min Render Scale",
          min: 0.50,
          max: 0.95,
          step: 0.05,
          suffix: "x",
          description: "Lowest WebGL canvas resolution scale permitted during heavy load."
        },
        {
          key: "maxResolutionScale",
          type: "slider",
          label: "Max Render Scale",
          min: 0.75,
          max: 1.00,
          step: 0.05,
          suffix: "x",
          description: "Maximum WebGL canvas resolution scale when framerate is stable."
        },
        {
          key: "lowDprLock",
          type: "toggle",
          label: "Lock 1x Pixel Ratio",
          description: "Forces 1.0x DPR on high-DPI displays to prevent 4x GPU fill-rate stalls."
        },
        {
          key: "autoGcSweep",
          type: "toggle",
          label: "Staggered Cache Sweep",
          description: "Periodically clears lookup caches to prevent TeaVM garbage-collection hitches."
        }
      ]
    },
    {
      id: "PerfHUD",
      name: "FPS & Ping HUD",
      category: "Visuals",
      description: "Displays a lightweight, zero-churn FPS and server latency indicator on screen.",
      settings: [
        {
          key: "showFps",
          type: "toggle",
          label: "Show FPS",
          description: "Displays live smoothed frames per second."
        },
        {
          key: "showPing",
          type: "toggle",
          label: "Show Ping",
          description: "Displays live server response latency in milliseconds."
        },
        {
          key: "showFrameTime",
          type: "toggle",
          label: "Show Frame Time",
          description: "Displays average frame render duration in milliseconds."
        },
        {
          key: "compactMode",
          type: "toggle",
          label: "Compact Format",
          description: "Uses a shorter single-line HUD badge format."
        }
      ]
    }
  ];

  // ============================================================================
  // 6. CLICKGUI & HUD RENDERER (VISUAL BLUEPRINT + UNIVERSAL KEYBIND SYSTEM)
  // ============================================================================
  class NyxClickGUI {
    constructor(bridge, moduleManager, config) {
      this.bridge = bridge;
      this.mm = moduleManager;
      this.config = config;

      this.isOpen = false;
      this.searchQuery = "";
      this.listeningModuleId = null;

      this._rshiftDown = false;
      this._lastRShiftToggleAt = 0;
      this._wasScreenOpenBeforeGui = false;
      this._suppressInGameMenuUntil = 0;
      this._pendingPointerLockRestore = false;
      this._pressedKeyCodes = new Set();
      this._draggingPanel = false;
      this._dragOffsetX = 0;
      this._dragOffsetY = 0;
      this._activeSlider = null;

      // Cached HUD state to prevent redundant DOM writes / flickering
      this._lastArrayListSignature = null;
      this._lastReachSignature = null;
      this._lastBacktrackSignature = null;
      this._lastSafewalkSignature = null;
      this._lastPerfSignature = null;

      this._root = null;
      this._panel = null;
      this._gridContainer = null;
      this._hudContainer = null;
      this._espCanvas = null;
      this._espCtx = null;
      this._espHadContent = false;
      this._arrayListEl = null;
      this._reachHudEl = null;
      this._backtrackHudEl = null;
      this._safewalkHudEl = null;
      this._scaffoldHudEl = null;
      this._perfHudEl = null;
      this._searchInput = null;
      this._styleEl = null;

      this._mountDOM();
      this._bindEvents();
      this.applyThemeAndScale();
      this.renderAll();
    }

    _mountDOM() {
      const style = document.createElement("style");
      style.id = "nyx-client-styles";
      style.textContent = `
        #nyx-client-root {
          --nyx-accent: #C654DF;
          --nyx-accent-soft: rgba(198, 84, 223, 0.22);
          --nyx-accent-glow: rgba(198, 84, 223, 0.45);
          --nyx-dot-on: #DC5CEB;
          --nyx-opacity: 0.96;
          --nyx-radius: 18px;
          --nyx-scale: 1;
          position: fixed;
          inset: 0;
          z-index: 2147483640;
          pointer-events: none;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, Arial, sans-serif;
          user-select: none;
          -webkit-user-select: none;
        }
        #nyx-client-root * {
          box-sizing: border-box;
        }
        #nyx-backdrop {
          position: fixed;
          inset: 0;
          background: rgba(0, 0, 0, 0.22);
          opacity: 0;
          pointer-events: none;
          transition: opacity 0.18s ease;
        }
        #nyx-client-root.nyx-open #nyx-backdrop {
          opacity: 1;
          pointer-events: auto;
        }
        #nyx-panel {
          position: fixed;
          width: 790px;
          max-width: 94vw;
          height: 470px;
          max-height: 86vh;
          background: rgba(7, 7, 9, var(--nyx-opacity));
          border-radius: var(--nyx-radius);
          box-shadow: 0 22px 60px rgba(0, 0, 0, 0.85), 0 0 0 1px rgba(255, 255, 255, 0.05);
          display: flex;
          flex-direction: column;
          opacity: 0;
          pointer-events: none;
          transform: scale(calc(var(--nyx-scale) * 0.96));
          transform-origin: center center;
          transition: opacity 0.16s ease, transform 0.18s cubic-bezier(0.16, 1, 0.3, 1);
        }
        #nyx-client-root.nyx-no-anim #nyx-panel,
        #nyx-client-root.nyx-no-anim #nyx-backdrop,
        #nyx-client-root.nyx-no-anim .nyx-switch-knob,
        #nyx-client-root.nyx-no-anim .nyx-switch-track,
        #nyx-client-root.nyx-no-anim .nyx-seg-btn {
          transition: none !important;
        }
        #nyx-client-root.nyx-open #nyx-panel {
          opacity: 1;
          pointer-events: auto;
          transform: scale(var(--nyx-scale));
        }

        /* Top Crescent Moon Dome Crest */
        #nyx-moon-crest {
          position: absolute;
          top: -28px;
          left: 50%;
          transform: translateX(-50%);
          width: 112px;
          height: 86px;
          background: rgba(7, 7, 9, var(--nyx-opacity));
          border-radius: 56px 56px 26px 26px;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: grab;
          box-shadow: 0 -6px 22px rgba(0, 0, 0, 0.45);
          z-index: 3;
        }
        #nyx-moon-crest:active {
          cursor: grabbing;
        }
        #nyx-moon-svg {
          width: 44px;
          height: 44px;
          margin-top: 4px;
          filter: drop-shadow(0 0 10px var(--nyx-accent-glow));
        }
        #nyx-client-root.nyx-no-glow #nyx-moon-svg {
          filter: none;
        }

        /* Top Navigation Header Bar */
        #nyx-header {
          position: relative;
          height: 62px;
          padding: 0 24px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          cursor: grab;
          flex-shrink: 0;
        }
        #nyx-header:active {
          cursor: grabbing;
        }
        .nyx-nav-group {
          display: flex;
          align-items: center;
          width: 40%;
        }
        .nyx-nav-group.left {
          justify-content: flex-start;
          gap: 20px;
          padding-left: 4px;
        }
        .nyx-nav-group.right {
          justify-content: flex-end;
          gap: 18px;
        }
        .nyx-tab {
          background: transparent;
          border: none;
          color: #9CA3AF;
          font-size: 14.5px;
          font-weight: 600;
          letter-spacing: 0.2px;
          cursor: pointer;
          padding: 6px 3px;
          position: relative;
          transition: color 0.15s ease, text-shadow 0.15s ease;
        }
        .nyx-tab:hover {
          color: #E5E7EB;
        }
        .nyx-tab.active {
          color: #FFFFFF;
          text-shadow: 0 0 12px var(--nyx-accent-glow);
        }
        #nyx-client-root.nyx-no-glow .nyx-tab.active {
          text-shadow: none;
        }
        .nyx-tab.active::after {
          content: "";
          position: absolute;
          left: 15%;
          right: 15%;
          bottom: 0;
          height: 2px;
          border-radius: 2px;
          background: var(--nyx-accent);
        }

        /* Search Input Pill in Top-Right Header */
        #nyx-search-wrap {
          position: relative;
          display: flex;
          align-items: center;
          background: #141418;
          border: 1px solid rgba(255, 255, 255, 0.07);
          border-radius: 999px;
          padding: 4px 11px;
          width: 144px;
          transition: border-color 0.15s ease, width 0.18s ease;
        }
        #nyx-search-wrap:focus-within {
          border-color: var(--nyx-accent);
          width: 164px;
        }
        #nyx-search-icon {
          width: 12px;
          height: 12px;
          opacity: 0.55;
          margin-right: 6px;
          flex-shrink: 0;
        }
        #nyx-search-input {
          width: 100%;
          background: transparent;
          border: none;
          outline: none;
          color: #F3F4F6;
          font-size: 12px;
          font-family: inherit;
        }
        #nyx-search-input::placeholder {
          color: #6B7280;
        }

        /* 3-Column Scrollable Grid */
        #nyx-body {
          flex: 1;
          overflow-y: auto;
          overflow-x: hidden;
          padding: 10px 18px 26px 20px;
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 14px;
          align-items: start;
        }
        #nyx-body::-webkit-scrollbar {
          width: 6px;
        }
        #nyx-body::-webkit-scrollbar-track {
          background: rgba(255, 255, 255, 0.03);
          border-radius: 999px;
          margin: 6px 0 18px 0;
        }
        #nyx-body::-webkit-scrollbar-thumb {
          background: #2C2C33;
          border-radius: 999px;
        }
        #nyx-body::-webkit-scrollbar-thumb:hover {
          background: #3F3F49;
        }

        .nyx-col {
          display: flex;
          flex-direction: column;
          gap: 14px;
        }

        /* Module Card */
        .nyx-card {
          background: #141418;
          border-radius: 14px;
          padding: 14px 15px;
          border: 1px solid rgba(255, 255, 255, 0.04);
          transition: border-color 0.15s ease, background 0.15s ease;
        }
        .nyx-card:hover {
          border-color: rgba(255, 255, 255, 0.09);
        }
        .nyx-card-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          cursor: pointer;
        }
        .nyx-card-title-wrap {
          display: flex;
          align-items: center;
          gap: 6px;
          min-width: 0;
        }
        .nyx-card-title {
          color: #FFFFFF;
          font-size: 15px;
          font-weight: 700;
          letter-spacing: 0.15px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .nyx-keybind-badge {
          background: #08080A;
          border: 1px solid rgba(255, 255, 255, 0.11);
          color: #D1D5DB;
          font-size: 10px;
          font-weight: 700;
          padding: 1.5px 6px;
          border-radius: 6px;
          letter-spacing: 0.25px;
          flex-shrink: 0;
        }
        .nyx-keybind-badge.listening {
          border-color: var(--nyx-accent);
          color: #FFFFFF;
          box-shadow: 0 0 8px var(--nyx-accent-soft);
        }
        .nyx-expand-chevron {
          color: #6B7280;
          font-size: 10px;
          transition: transform 0.16s ease, color 0.16s ease;
          flex-shrink: 0;
        }
        .nyx-card.expanded .nyx-expand-chevron {
          transform: rotate(180deg);
          color: var(--nyx-accent);
        }
        .nyx-card-desc {
          margin-top: 7px;
          color: #8A8E99;
          font-size: 11px;
          line-height: 1.38;
        }

        /* Pill Toggle Switch */
        .nyx-switch-track {
          width: 40px;
          height: 20px;
          border-radius: 999px;
          background: #2B2B32;
          padding: 2px;
          display: flex;
          align-items: center;
          cursor: pointer;
          flex-shrink: 0;
          transition: background 0.18s ease, box-shadow 0.18s ease;
        }
        .nyx-switch-track.on {
          background: var(--nyx-accent);
          box-shadow: 0 0 12px var(--nyx-accent-soft);
        }
        #nyx-client-root.nyx-no-glow .nyx-switch-track.on {
          box-shadow: none;
        }
        .nyx-switch-knob {
          width: 16px;
          height: 16px;
          border-radius: 50%;
          background: #FFFFFF;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.45);
          transform: translateX(0);
          transition: transform 0.18s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .nyx-switch-track.on .nyx-switch-knob {
          transform: translateX(20px);
        }

        /* Expanded Settings Section */
        .nyx-settings-divider {
          height: 1px;
          background: rgba(255, 255, 255, 0.08);
          margin: 11px 0 10px 0;
        }
        .nyx-settings-list {
          display: flex;
          flex-direction: column;
          gap: 11px;
        }
        .nyx-setting-item {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }
        .nyx-setting-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
        }
        .nyx-setting-section {
          font-size: 10px;
          letter-spacing: 1.2px;
          text-transform: uppercase;
          opacity: 0.55;
          margin-top: 6px;
          padding-bottom: 2px;
          border-bottom: 1px solid rgba(255,255,255,0.08);
        }
        .nyx-setting-label {
          color: #E5E7EB;
          font-size: 11.5px;
          font-weight: 500;
        }
        .nyx-setting-val {
          color: #C4C8D4;
          font-size: 11px;
          font-weight: 600;
          font-variant-numeric: tabular-nums;
        }
        .nyx-setting-val.warn {
          color: #FBBF24;
        }
        .nyx-setting-desc {
          color: #6F737E;
          font-size: 10px;
          line-height: 1.3;
        }

        /* Small Dot Toggle inside Expanded Card */
        .nyx-dot-toggle {
          width: 11px;
          height: 11px;
          border-radius: 50%;
          background: #070709;
          border: 1.5px solid #2F3038;
          cursor: pointer;
          flex-shrink: 0;
          transition: background 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;
        }
        .nyx-dot-toggle.on {
          background: var(--nyx-dot-on);
          border-color: var(--nyx-dot-on);
          box-shadow: 0 0 8px var(--nyx-accent-glow);
        }
        #nyx-client-root.nyx-no-glow .nyx-dot-toggle.on {
          box-shadow: none;
        }

        /* Dark Mode Pill Selector & Set Keybind Button */
        .nyx-mode-pill {
          align-self: flex-start;
          margin-top: 2px;
          background: #08080A;
          border: 1px solid rgba(255, 255, 255, 0.06);
          color: #F3F4F6;
          font-size: 11px;
          font-weight: 600;
          padding: 4px 14px;
          border-radius: 999px;
          cursor: pointer;
          transition: border-color 0.15s ease, background 0.15s ease, box-shadow 0.15s ease;
        }
        .nyx-mode-pill:hover {
          border-color: var(--nyx-accent);
          background: #0E0E12;
        }
        .nyx-keybind-btn {
          width: 100%;
          text-align: center;
          margin-top: 2px;
          background: #08080A;
          border: 1px solid rgba(255, 255, 255, 0.08);
          color: #F3F4F6;
          font-size: 11px;
          font-weight: 600;
          padding: 5px 12px;
          border-radius: 999px;
          cursor: pointer;
          transition: border-color 0.15s ease, background 0.15s ease, box-shadow 0.15s ease;
        }
        .nyx-keybind-btn:hover {
          border-color: var(--nyx-accent);
          background: #0E0E12;
        }
        .nyx-keybind-btn.listening {
          border-color: var(--nyx-accent);
          background: var(--nyx-accent-soft);
          color: #FFFFFF;
          box-shadow: 0 0 12px var(--nyx-accent-soft);
        }
        #nyx-client-root.nyx-no-glow .nyx-keybind-btn.listening {
          box-shadow: none;
        }

        /* 3-Button Mutually Exclusive Segmented Selector (Mobs / Players / All) */
        .nyx-seg-group {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 3px;
          background: #08080A;
          border: 1px solid rgba(255, 255, 255, 0.07);
          border-radius: 10px;
          padding: 2.5px;
          margin-top: 2px;
        }
        .nyx-seg-btn {
          background: transparent;
          border: none;
          border-radius: 7.5px;
          color: #9CA3AF;
          font-size: 10.5px;
          font-weight: 600;
          padding: 4.5px 4px;
          cursor: pointer;
          text-align: center;
          transition: background 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
        }
        .nyx-seg-btn:hover {
          color: #F3F4F6;
          background: rgba(255, 255, 255, 0.04);
        }
        .nyx-seg-btn.active {
          background: var(--nyx-accent);
          color: #FFFFFF;
          box-shadow: 0 0 10px var(--nyx-accent-soft);
        }
        #nyx-client-root.nyx-no-glow .nyx-seg-btn.active {
          box-shadow: none;
        }

        /* Slider Control */
        .nyx-slider-wrap {
          position: relative;
          height: 14px;
          display: flex;
          align-items: center;
          cursor: pointer;
          margin-top: 1px;
        }
        .nyx-slider-track {
          width: 100%;
          height: 4px;
          border-radius: 999px;
          background: #27272E;
          position: relative;
        }
        .nyx-slider-fill {
          height: 100%;
          border-radius: 999px;
          background: var(--nyx-accent);
        }
        .nyx-slider-thumb {
          position: absolute;
          top: 50%;
          width: 10px;
          height: 10px;
          border-radius: 50%;
          background: #FFFFFF;
          transform: translate(-50%, -50%);
          box-shadow: 0 1px 4px rgba(0, 0, 0, 0.65);
          pointer-events: none;
        }

        /* Server Limit Warning Pill inside Reach Card */
        .nyx-limit-banner {
          margin-top: 4px;
          padding: 4px 8px;
          border-radius: 7px;
          background: rgba(245, 158, 11, 0.14);
          border: 1px solid rgba(245, 158, 11, 0.35);
          color: #FCD34D;
          font-size: 10px;
          font-weight: 600;
        }
        .nyx-limit-banner.safe {
          background: rgba(16, 185, 129, 0.12);
          border-color: rgba(16, 185, 129, 0.28);
          color: #6EE7B7;
        }

        /* Bottom-Right Watermark inside Panel */
        #nyx-panel-footer {
          position: absolute;
          right: 16px;
          bottom: 7px;
          font-size: 10.5px;
          font-weight: 500;
          color: rgba(255, 255, 255, 0.62);
          pointer-events: none;
          letter-spacing: 0.2px;
        }

        /* Theme-Synced 3D-Projected ESP Canvas */
        #nyx-esp-canvas {
          position: fixed;
          inset: 0;
          width: 100vw;
          height: 100vh;
          pointer-events: none;
          z-index: 0;
        }

        /* In-Game Minimal HUD Overlay */
        #nyx-hud {
          position: fixed;
          inset: 0;
          pointer-events: none;
        }
        #nyx-hud-watermark {
          position: fixed;
          top: 12px;
          left: 14px;
          display: flex;
          align-items: center;
          gap: 8px;
          background: rgba(8, 8, 11, 0.78);
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 10px;
          padding: 5px 11px;
          color: #F9FAFB;
          font-size: 12.5px;
          font-weight: 700;
          letter-spacing: 0.2px;
        }
        #nyx-hud-watermark span.ver {
          color: var(--nyx-accent);
          font-weight: 600;
          font-size: 11px;
        }
        #nyx-hud-arraylist {
          position: fixed;
          top: 12px;
          right: 14px;
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 3px;
        }
        .nyx-array-item {
          background: rgba(8, 8, 11, 0.74);
          border-right: 2.5px solid var(--nyx-accent);
          padding: 3px 9px;
          border-radius: 5px 0 0 5px;
          color: #F3F4F6;
          font-size: 11.5px;
          font-weight: 600;
        }
        #nyx-hud-reach {
          position: fixed;
          bottom: 54px;
          left: 50%;
          transform: translateX(-50%);
          background: rgba(8, 8, 11, 0.78);
          border: 1px solid rgba(255, 255, 255, 0.09);
          border-radius: 999px;
          padding: 4px 12px;
          color: #E5E7EB;
          font-size: 11px;
          font-weight: 600;
          font-variant-numeric: tabular-nums;
        }
        #nyx-hud-reach.exceeds {
          border-color: rgba(245, 158, 11, 0.55);
          color: #FCD34D;
        }
        #nyx-hud-backtrack {
          position: fixed;
          bottom: 84px;
          left: 50%;
          transform: translateX(-50%);
          background: rgba(8, 8, 11, 0.78);
          border: 1px solid var(--nyx-accent-soft);
          border-radius: 999px;
          padding: 4px 12px;
          color: #E5E7EB;
          font-size: 11px;
          font-weight: 600;
          font-variant-numeric: tabular-nums;
        }
        #nyx-hud-safewalk {
          position: fixed;
          bottom: 114px;
          left: 50%;
          transform: translateX(-50%);
          background: rgba(8, 8, 11, 0.78);
          border: 1px solid rgba(255, 255, 255, 0.1);
          border-radius: 999px;
          padding: 4px 12px;
          color: #E5E7EB;
          font-size: 11px;
          font-weight: 600;
          font-variant-numeric: tabular-nums;
        }
        #nyx-hud-safewalk.sneaking {
          border-color: var(--nyx-accent);
          color: #FFFFFF;
        }
        #nyx-hud-scaffold {
          position: fixed;
          bottom: 144px;
          left: 50%;
          transform: translateX(-50%);
          background: rgba(8, 8, 11, 0.78);
          border: 1px solid rgba(255, 255, 255, 0.1);
          border-radius: 999px;
          padding: 4px 12px;
          color: #E5E7EB;
          font-size: 11px;
          font-weight: 600;
          font-variant-numeric: tabular-nums;
        }
        #nyx-hud-scaffold.placing {
          border-color: var(--nyx-accent);
          color: #FFFFFF;
        }
        #nyx-hud-scaffold.empty {
          border-color: rgba(248, 113, 113, 0.5);
          color: #FCA5A5;
        }
        #nyx-hud-perf {
          position: fixed;
          top: 44px;
          left: 14px;
          background: rgba(8, 8, 11, 0.78);
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 10px;
          padding: 4px 10px;
          color: #E5E7EB;
          font-size: 11px;
          font-weight: 600;
          font-variant-numeric: tabular-nums;
          letter-spacing: 0.15px;
        }
      `;
      document.head.appendChild(style);
      this._styleEl = style;

      const root = document.createElement("div");
      root.id = "nyx-client-root";
      root.innerHTML = `
        <canvas id="nyx-esp-canvas"></canvas>
        <div id="nyx-hud">
          <div id="nyx-hud-watermark">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
              <path d="M20.354 15.354A9 9 0 0 1 8.646 3.646 9.003 9.003 0 0 0 12 21a9.003 9.003 0 0 0 8.354-5.646Z" fill="#FFFFFF"/>
            </svg>
            <span>${CLIENT_NAME}</span>
            <span class="ver">${CLIENT_VERSION}</span>
          </div>
          <div id="nyx-hud-arraylist"></div>
          <div id="nyx-hud-perf" style="display:none;"></div>
          <div id="nyx-hud-reach" style="display:none;"></div>
          <div id="nyx-hud-backtrack" style="display:none;"></div>
          <div id="nyx-hud-safewalk" style="display:none;"></div>
          <div id="nyx-hud-scaffold" style="display:none;"></div>
        </div>

        <div id="nyx-backdrop"></div>

        <div id="nyx-panel" role="dialog" aria-label="Nyx Client ClickGUI">
          <div id="nyx-moon-crest" title="Drag Nyx Client GUI">
            <svg id="nyx-moon-svg" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M36.8 31.2C34.2 32.3 31.3 32.9 28.2 32.9C17.6 32.9 9.1 24.4 9.1 13.8C9.1 10.7 9.8 7.8 11.1 5.2C6.4 8.4 3.4 13.8 3.4 19.9C3.4 29.8 11.4 37.8 21.3 37.8C27.8 37.8 33.6 34.3 36.8 31.2Z" fill="#FFFFFF"/>
              <circle cx="34.5" cy="12.5" r="1.6" fill="#FFFFFF" opacity="0.9"/>
              <circle cx="39.5" cy="18.5" r="1.1" fill="#FFFFFF" opacity="0.7"/>
            </svg>
          </div>

          <div id="nyx-header">
            <div class="nyx-nav-group left">
              <button type="button" class="nyx-tab" data-cat="Combat">Combat</button>
              <button type="button" class="nyx-tab" data-cat="Movement">Movement</button>
              <button type="button" class="nyx-tab" data-cat="Visuals">Visuals</button>
            </div>
            <div class="nyx-nav-group right">
              <button type="button" class="nyx-tab" data-cat="Settings">Settings</button>
              <div id="nyx-search-wrap">
                <svg id="nyx-search-icon" viewBox="0 0 20 20" fill="none">
                  <circle cx="8.5" cy="8.5" r="5.8" stroke="#FFFFFF" stroke-width="1.8"/>
                  <path d="M13 13L17 17" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round"/>
                </svg>
                <input id="nyx-search-input" type="text" placeholder="Search..." autocomplete="off" spellcheck="false" />
              </div>
            </div>
          </div>

          <div id="nyx-body"></div>

          <div id="nyx-panel-footer">Nyx Client • RShift</div>
        </div>
      `;
      document.body.appendChild(root);

      this._root = root;
      this._panel = root.querySelector("#nyx-panel");
      this._gridContainer = root.querySelector("#nyx-body");
      this._hudContainer = root.querySelector("#nyx-hud");
      this._espCanvas = root.querySelector("#nyx-esp-canvas");
      this._espCtx = this._espCanvas ? this._espCanvas.getContext("2d") : null;
      this._arrayListEl = root.querySelector("#nyx-hud-arraylist");
      this._reachHudEl = root.querySelector("#nyx-hud-reach");
      this._backtrackHudEl = root.querySelector("#nyx-hud-backtrack");
      this._safewalkHudEl = root.querySelector("#nyx-hud-safewalk");
      this._scaffoldHudEl = root.querySelector("#nyx-hud-scaffold");
      this._perfHudEl = root.querySelector("#nyx-hud-perf");
      this._searchInput = root.querySelector("#nyx-search-input");

      this._centerPanelIfNeeded();
    }

    _centerPanelIfNeeded() {
      const vw = window.innerWidth || 1280;
      const vh = window.innerHeight || 720;
      const pw = Math.min(790, vw * 0.94);
      const ph = Math.min(470, vh * 0.86);

      if (typeof this.config.gui.x !== "number" || typeof this.config.gui.y !== "number") {
        this.config.gui.x = Math.round((vw - pw) * 0.5);
        this.config.gui.y = Math.round((vh - ph) * 0.5 + 10);
      }
      this._applyPanelPosition();
    }

    _applyPanelPosition() {
      const vw = window.innerWidth || 1280;
      const vh = window.innerHeight || 720;
      const rect = this._panel.getBoundingClientRect();
      const pw = rect.width || 790;
      const ph = rect.height || 470;

      const minX = 10;
      const minY = 34;
      const maxX = Math.max(minX, vw - pw - 10);
      const maxY = Math.max(minY, vh - ph - 10);

      this.config.gui.x = Math.max(minX, Math.min(maxX, this.config.gui.x));
      this.config.gui.y = Math.max(minY, Math.min(maxY, this.config.gui.y));

      this._panel.style.left = `${this.config.gui.x}px`;
      this._panel.style.top = `${this.config.gui.y}px`;
    }

    applyThemeAndScale() {
      const theme = THEMES[this.config.gui.theme] || THEMES["Nyx Orchid"];
      this._root.style.setProperty("--nyx-accent", theme.accent);
      this._root.style.setProperty("--nyx-accent-soft", theme.accentSoft);
      this._root.style.setProperty("--nyx-accent-glow", theme.accentGlow);
      this._root.style.setProperty("--nyx-dot-on", theme.dotOn);
      this._root.style.setProperty("--nyx-opacity", String(this.config.gui.opacity));
      this._root.style.setProperty("--nyx-radius", `${this.config.gui.cornerRadius}px`);
      this._root.style.setProperty("--nyx-scale", String(this.config.gui.scale));

      this._root.classList.toggle("nyx-no-anim", !this.config.gui.animations);
      this._root.classList.toggle("nyx-no-glow", !this.config.gui.glowEffects);

      const wm = this._root.querySelector("#nyx-hud-watermark");
      if (wm) wm.style.display = this.config.hud.watermark ? "flex" : "none";
    }

    toggleModule(modId) {
      const modState = this.config.modules[modId];
      if (!modState) return;
      modState.enabled = !modState.enabled;
      this.mm.onModuleToggle(modId, modState.enabled);
      saveConfig(this.config);
      if (this.isOpen) {
        this.renderGrid();
      }
      this.updateHUD();
    }

    assignModuleKeybind(modId, keyCode) {
      const targetMod = this.config.modules[modId];
      if (!targetMod) return;

      if (keyCode === null) {
        targetMod.keybind = null;
      } else {
        const allIds = Object.keys(this.config.modules);
        for (let i = 0; i < allIds.length; i++) {
          const otherId = allIds[i];
          if (otherId !== modId && this.config.modules[otherId] && this.config.modules[otherId].keybind === keyCode) {
            this.config.modules[otherId].keybind = null;
          }
        }
        targetMod.keybind = keyCode;
      }

      saveConfig(this.config);
    }

    dismissAccidentalInGameMenu() {
      if (this._wasScreenOpenBeforeGui) return;
      const mc = this.bridge.getMinecraft();
      if (!mc) return;
      try {
        const scr = mc.currentScreen;
        if (!scr) return;
        const clsName =
          scr.constructor && typeof scr.constructor.name === "string" ? scr.constructor.name : "";
        if (clsName.includes("GuiIngameMenu") || clsName === "") {
          if (typeof mc.displayGuiScreen === "function") {
            mc.displayGuiScreen(null);
          } else {
            mc.currentScreen = null;
          }
        }
      } catch (_) {}
    }

    handleRightShiftToggle() {
      if (this.listeningModuleId) return;
      const now = performance.now();
      if (now - this._lastRShiftToggleAt < 140) return;
      this._lastRShiftToggleAt = now;
      this.toggleGUI();
    }

    toggleGUI(forceState) {
      const next = typeof forceState === "boolean" ? forceState : !this.isOpen;
      if (next === this.isOpen) return;
      this.isOpen = next;
      this.listeningModuleId = null;

      // Release held LMB state when opening or closing ClickGUI so Autoclicker never stays stuck
      this.mm.setLeftMouseHeld(false, this.isOpen);

      const mc = this.bridge.getMinecraft();

      if (this.isOpen) {
        this._wasScreenOpenBeforeGui = this.bridge.isScreenOpen();
        this._suppressInGameMenuUntil = performance.now() + 500;
        this._pendingPointerLockRestore = false;

        this._root.classList.add("nyx-open");
        this._applyPanelPosition();
        this.renderAll();

        try {
          if (!this._wasScreenOpenBeforeGui && mc && typeof mc.inGameHasFocus === "boolean") {
            mc.inGameHasFocus = false;
          }
        } catch (_) {}

        try {
          if (document.pointerLockElement && typeof document.exitPointerLock === "function") {
            document.exitPointerLock();
          }
        } catch (_) {}

        if (!this._wasScreenOpenBeforeGui) {
          this.dismissAccidentalInGameMenu();
          Promise.resolve().then(() => {
            if (this.isOpen) this.dismissAccidentalInGameMenu();
          });
          window.setTimeout(() => {
            if (this.isOpen) this.dismissAccidentalInGameMenu();
          }, 25);
        }
      } else {
        this._root.classList.remove("nyx-open");
        this._draggingPanel = false;
        this._activeSlider = null;
        if (this._searchInput) this._searchInput.blur();

        if (!this._wasScreenOpenBeforeGui) {
          this.dismissAccidentalInGameMenu();
        }

        try {
          if (!this.bridge.isScreenOpen()) {
            if (mc) {
              if (typeof mc.leftClickCounter === "number") {
                mc.leftClickCounter = 2;
              }
              if (typeof mc.inGameHasFocus === "boolean") {
                mc.inGameHasFocus = true;
              }
            }
            const canvas = this.bridge.getCanvas();
            if (canvas && typeof canvas.requestPointerLock === "function") {
              const lockRes = canvas.requestPointerLock();
              if (lockRes && typeof lockRes.catch === "function") {
                lockRes.catch(() => {
                  this._pendingPointerLockRestore = true;
                });
              }
              if (document.pointerLockElement !== canvas) {
                this._pendingPointerLockRestore = true;
              }
            }
          }
        } catch (_) {
          this._pendingPointerLockRestore = true;
        }
      }
    }

    _ensureModApiKeyHook() {
      const api = this.bridge.getModAPI();
      if (api && typeof api.addEventListener === "function" && !window.__NYX_MODAPI_KEY_BOUND__) {
        window.__NYX_MODAPI_KEY_BOUND__ = true;
        try {
          api.addEventListener("key", (ev) => {
            if (ev && ev.key === 54) {
              ev.preventDefault = true;
              const activeClient = window[INSTANCE_KEY];
              if (activeClient && activeClient.gui) {
                activeClient.gui.handleRightShiftToggle();
              }
            }
          });
        } catch (_) {
          window.__NYX_MODAPI_KEY_BOUND__ = false;
        }
      }
    }

    _bindEvents() {
      this._onKeyDown = (e) => {
        const code = normalizeKeyEvent(e);
        const isRShift = isRightShiftEvent(e, code);

        // 1. Keybind selection listening mode takes priority over everything
        if (this.listeningModuleId) {
          e.preventDefault();
          e.stopPropagation();
          if (typeof e.stopImmediatePropagation === "function") e.stopImmediatePropagation();

          if (e.repeat) return;
          if (code) this._pressedKeyCodes.add(code);

          if (code === "Escape") {
            this.listeningModuleId = null;
            this.renderGrid();
            return;
          }

          if (code === "Backspace") {
            this.assignModuleKeybind(this.listeningModuleId, null);
            this.listeningModuleId = null;
            this.renderGrid();
            return;
          }

          if (isRShift) {
            return;
          }

          if (code) {
            this.assignModuleKeybind(this.listeningModuleId, code);
            this.listeningModuleId = null;
            this.renderGrid();
          }
          return;
        }

        // 2. Right Shift toggles ClickGUI
        if (isRShift) {
          e.preventDefault();
          e.stopPropagation();
          if (typeof e.stopImmediatePropagation === "function") e.stopImmediatePropagation();
          if (!e.repeat && !this._rshiftDown) {
            this._rshiftDown = true;
            this.handleRightShiftToggle();
          }
          return;
        }

        // 3. When ClickGUI is open: Escape closes GUI, text inputs never trigger modules
        if (this.isOpen) {
          if (code === "Escape" && !e.repeat) {
            e.preventDefault();
            e.stopPropagation();
            if (typeof e.stopImmediatePropagation === "function") e.stopImmediatePropagation();
            this.toggleGUI(false);
            return;
          }
          if (isTypingInTextField(e)) {
            e.stopPropagation();
          }
          return;
        }

        // 4. Never trigger module keybinds when typing in text fields or when an in-game screen is open
        if (isTypingInTextField(e) || this.bridge.isScreenOpen()) {
          return;
        }

        // 5. Edge-triggered module keybind activation
        if (!code || e.repeat || this._pressedKeyCodes.has(code)) {
          return;
        }
        this._pressedKeyCodes.add(code);

        for (let i = 0; i < MODULE_DEFINITIONS.length; i++) {
          const mod = MODULE_DEFINITIONS[i];
          const state = this.config.modules[mod.id];
          if (state && state.keybind === code) {
            e.preventDefault();
            e.stopPropagation();
            this.toggleModule(mod.id);
            break;
          }
        }
      };

      this._onKeyUp = (e) => {
        const code = normalizeKeyEvent(e);
        if (code) {
          this._pressedKeyCodes.delete(code);
        }
        if (isRightShiftEvent(e, code)) {
          this._rshiftDown = false;
          e.preventDefault();
          e.stopPropagation();
          if (typeof e.stopImmediatePropagation === "function") e.stopImmediatePropagation();
        }
      };

      this._onWindowBlur = () => {
        this._rshiftDown = false;
        this._pressedKeyCodes.clear();
        this.mm.setLeftMouseHeld(false, this.isOpen);
      };

      this._onVisibilityChange = () => {
        if (document.hidden) {
          this.mm.setLeftMouseHeld(false, this.isOpen);
        }
      };

      this._onPointerLockChange = () => {
        if (this.isOpen && !this._wasScreenOpenBeforeGui) {
          this.dismissAccidentalInGameMenu();
        } else if (!this.isOpen && document.pointerLockElement) {
          this._pendingPointerLockRestore = false;
        }
      };

      window.addEventListener("keydown", this._onKeyDown, true);
      window.addEventListener("keyup", this._onKeyUp, true);
      window.addEventListener("blur", this._onWindowBlur);
      document.addEventListener("visibilitychange", this._onVisibilityChange);
      document.addEventListener("pointerlockchange", this._onPointerLockChange, true);

      this._ensureModApiKeyHook();

      // Physical Left Mouse Button press/release tracking for Autoclicker, W-Tap & pointer-lock restoration
      this._onCanvasMouseDown = (e) => {
        if (e.button !== 0) return;
        if (this.isOpen || (e.target && this._root && this._root.contains(e.target))) {
          this.mm.setLeftMouseHeld(false, this.isOpen);
          return;
        }
        if (this.bridge.isScreenOpen()) {
          this.mm.setLeftMouseHeld(false, this.isOpen);
          return;
        }
        if (this._pendingPointerLockRestore) {
          this._pendingPointerLockRestore = false;
          try {
            const canvas = this.bridge.getCanvas();
            if (canvas && document.pointerLockElement !== canvas && typeof canvas.requestPointerLock === "function") {
              canvas.requestPointerLock();
            }
          } catch (_) {}
        }
        this.mm.setLeftMouseHeld(true, this.isOpen);
      };

      this._onGlobalMouseUp = (e) => {
        if (e.button === 0) {
          this.mm.setLeftMouseHeld(false, this.isOpen);
        }
        if (this._draggingPanel) {
          this._draggingPanel = false;
          saveConfig(this.config);
        }
        if (this._activeSlider) {
          this._activeSlider = null;
          saveConfig(this.config);
        }
      };

      window.addEventListener("mousedown", this._onCanvasMouseDown, true);
      window.addEventListener("mouseup", this._onGlobalMouseUp, true);

      // Category tab clicks
      this._root.querySelectorAll(".nyx-tab").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const cat = btn.getAttribute("data-cat");
          if (cat) {
            this.listeningModuleId = null;
            this.config.gui.activeCategory = cat;
            saveConfig(this.config);
            this.renderAll();
          }
        });
      });

      // Live Search input
      this._searchInput.addEventListener("input", (e) => {
        e.stopPropagation();
        this.listeningModuleId = null;
        this.searchQuery = (e.target.value || "").trim().toLowerCase();
        this.renderGrid();
      });
      this._searchInput.addEventListener("mousedown", (e) => e.stopPropagation());

      // Panel Dragging (Header or Top Moon Crest)
      const startDrag = (e) => {
        if (e.button !== 0) return;
        if (e.target.closest("button") || e.target.closest("#nyx-search-wrap")) return;
        e.preventDefault();
        e.stopPropagation();
        this._draggingPanel = true;
        this._dragOffsetX = e.clientX - this.config.gui.x;
        this._dragOffsetY = e.clientY - this.config.gui.y;
      };

      this._root.querySelector("#nyx-header").addEventListener("mousedown", startDrag);
      this._root.querySelector("#nyx-moon-crest").addEventListener("mousedown", startDrag);

      // Global Mouse Move for Panel Drag & Slider Drag
      this._onMouseMove = (e) => {
        if (this._draggingPanel) {
          this.config.gui.x = e.clientX - this._dragOffsetX;
          this.config.gui.y = e.clientY - this._dragOffsetY;
          this._applyPanelPosition();
          return;
        }
        if (this._activeSlider) {
          this._updateSliderFromClientX(this._activeSlider, e.clientX);
        }
      };

      window.addEventListener("mousemove", this._onMouseMove, true);

      // Block clicks & scrolling from bleeding into Minecraft when GUI is open
      const stopGameLeak = (e) => {
        if (!this.isOpen) return;
        e.stopPropagation();
      };
      this._panel.addEventListener("mousedown", stopGameLeak);
      this._panel.addEventListener("mouseup", stopGameLeak);
      this._panel.addEventListener("click", stopGameLeak);
      this._panel.addEventListener("contextmenu", stopGameLeak);
      this._panel.addEventListener("wheel", stopGameLeak, { passive: true });
      this._root.querySelector("#nyx-backdrop").addEventListener("mousedown", (e) => {
        if (!this.isOpen) return;
        e.preventDefault();
        e.stopPropagation();
        if (this.listeningModuleId) {
          this.listeningModuleId = null;
          this.renderGrid();
        }
      });

      this._onResize = () => this._applyPanelPosition();
      window.addEventListener("resize", this._onResize);
    }

    _updateSliderFromClientX(sliderCtx, clientX) {
      const rect = sliderCtx.trackEl.getBoundingClientRect();
      if (!rect.width) return;
      const pct = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const raw = sliderCtx.min + pct * (sliderCtx.max - sliderCtx.min);
      const stepped = Math.round(raw / sliderCtx.step) * sliderCtx.step;
      const decimals = sliderCtx.step < 0.1 ? 2 : sliderCtx.step < 1 ? 1 : 0;
      const val = Number(Math.max(sliderCtx.min, Math.min(sliderCtx.max, stepped)).toFixed(decimals));

      sliderCtx.onChange(val);

      const normPct = ((val - sliderCtx.min) / (sliderCtx.max - sliderCtx.min)) * 100;
      sliderCtx.fillEl.style.width = `${normPct}%`;
      sliderCtx.thumbEl.style.left = `${normPct}%`;
      sliderCtx.valEl.textContent = `${val.toFixed(decimals)}${sliderCtx.suffix || ""}`;
    }

    renderAll() {
      const activeCat = this.config.gui.activeCategory;
      this._root.querySelectorAll(".nyx-tab").forEach((btn) => {
        btn.classList.toggle("active", btn.getAttribute("data-cat") === activeCat);
      });
      this.renderGrid();
      this.updateHUD();
    }

    renderGrid() {
      const container = this._gridContainer;
      if (!container) return;
      container.innerHTML = "";

      const cols = [document.createElement("div"), document.createElement("div"), document.createElement("div")];
      cols.forEach((c) => {
        c.className = "nyx-col";
        container.appendChild(c);
      });

      const activeCat = this.config.gui.activeCategory;
      const q = this.searchQuery;

      if (activeCat === "Settings" && !q) {
        this._renderSettingsCards(cols);
        return;
      }

      const matchingModules = MODULE_DEFINITIONS.filter((mod) => {
        if (q) {
          const inName = mod.name.toLowerCase().includes(q);
          const inDesc = mod.description.toLowerCase().includes(q);
          const inSetting =
            "keybind".includes(q) ||
            "set keybind".includes(q) ||
            mod.settings.some((s) => s.label.toLowerCase().includes(q));
          return inName || inDesc || inSetting;
        }
        return mod.category === activeCat;
      });

      if (matchingModules.length === 0) {
        if (q) {
          this._renderSettingsCards(cols, q);
        }
        return;
      }

      matchingModules.forEach((mod, idx) => {
        const cardEl = this._buildModuleCard(mod);
        cols[idx % 3].appendChild(cardEl);
      });
    }

    _buildKeybindControl(modId, modState) {
      const isListening = this.listeningModuleId === modId;
      const keyLabel = formatKeybindLabel(modState.keybind);

      const wrap = document.createElement("div");
      wrap.className = "nyx-setting-item";

      const row = document.createElement("div");
      row.className = "nyx-setting-row";

      const lbl = document.createElement("span");
      lbl.className = "nyx-setting-label";
      lbl.textContent = "Keybind :";

      const valSpan = document.createElement("span");
      valSpan.className = "nyx-setting-val";
      valSpan.textContent = isListening ? "Listening..." : keyLabel;

      row.appendChild(lbl);
      row.appendChild(valSpan);
      wrap.appendChild(row);

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `nyx-keybind-btn${isListening ? " listening" : ""}`;
      btn.textContent = isListening ? "Press a key..." : "Set Keybind";
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        this.listeningModuleId = this.listeningModuleId === modId ? null : modId;
        this.renderGrid();
      });
      wrap.appendChild(btn);

      if (isListening || this.config.gui.showDescriptions) {
        const d = document.createElement("div");
        d.className = "nyx-setting-desc";
        d.textContent = isListening
          ? "Press any key to assign • Backspace to clear • Esc to cancel."
          : "Assign a toggle keybind (Backspace clears while listening).";
        wrap.appendChild(d);
      }

      return wrap;
    }

    _buildModuleCard(modDef) {
      if (!this.config.modules[modDef.id]) {
        this.config.modules[modDef.id] = { enabled: false, keybind: null };
      }
      const modState = this.config.modules[modDef.id];
      const expanded = Boolean(this.config.expandedCards[modDef.id]);
      const isListening = this.listeningModuleId === modDef.id;
      const hasKeybind = typeof modState.keybind === "string" && modState.keybind.length > 0;

      const card = document.createElement("div");
      card.className = `nyx-card${expanded ? " expanded" : ""}`;

      const header = document.createElement("div");
      header.className = "nyx-card-header";

      const badgeHtml = isListening
        ? `<span class="nyx-keybind-badge listening">...</span>`
        : hasKeybind
        ? `<span class="nyx-keybind-badge">${formatKeybindLabel(modState.keybind)}</span>`
        : "";

      header.innerHTML = `
        <div class="nyx-card-title-wrap">
          <span class="nyx-card-title">${modDef.name}</span>
          ${badgeHtml}
          <span class="nyx-expand-chevron">▼</span>
        </div>
      `;

      const switchTrack = document.createElement("div");
      switchTrack.className = `nyx-switch-track${modState.enabled ? " on" : ""}`;
      switchTrack.innerHTML = `<div class="nyx-switch-knob"></div>`;
      switchTrack.addEventListener("click", (e) => {
        e.stopPropagation();
        this.toggleModule(modDef.id);
      });

      header.appendChild(switchTrack);
      header.addEventListener("click", () => {
        if (this.listeningModuleId && this.listeningModuleId !== modDef.id) {
          this.listeningModuleId = null;
        }
        this.config.expandedCards[modDef.id] = !this.config.expandedCards[modDef.id];
        saveConfig(this.config);
        this.renderGrid();
      });

      card.appendChild(header);

      if (this.config.gui.showDescriptions) {
        const desc = document.createElement("div");
        desc.className = "nyx-card-desc";
        desc.textContent = modDef.description;
        card.appendChild(desc);
      }

      if (expanded) {
        const divider = document.createElement("div");
        divider.className = "nyx-settings-divider";
        card.appendChild(divider);

        const list = document.createElement("div");
        list.className = "nyx-settings-list";

        // Universal Set Keybind option available on every module
        list.appendChild(this._buildKeybindControl(modDef.id, modState));

        const modSettings = Array.isArray(modDef.settings) ? modDef.settings : [];
        for (const setting of modSettings) {
          if (setting.visibleIf && modState[setting.visibleIf.key] !== setting.visibleIf.is) continue;
          const itemEl = this._buildSettingControl(modDef.id, modState, setting);
          list.appendChild(itemEl);
        }

        if (modDef.id === "Reach") {
          const minR = Number(modState.minDistance ?? modState.distance) || 3.15;
          const maxR = Number(modState.maxDistance ?? modState.distance) || 3.50;
          const effMin = modState.clampToServerLimit ? Math.min(minR, modState.serverLimit) : minR;
          const effMax = modState.clampToServerLimit ? Math.min(maxR, modState.serverLimit) : maxR;
          const exceeds = effMax > modState.serverLimit + 1e-4;
          const banner = document.createElement("div");
          banner.className = `nyx-limit-banner${exceeds ? "" : " safe"}`;
          const rangeLabel = Math.abs(effMax - effMin) < 1e-4 ? `${effMax.toFixed(2)}m` : `${effMin.toFixed(2)}m - ${effMax.toFixed(2)}m`;
          if (exceeds) {
            const delta = (effMax - modState.serverLimit).toFixed(2);
            banner.textContent = `Active: ${rangeLabel} (+${delta}m above ${modState.serverLimit.toFixed(2)}m limit)`;
          } else {
            banner.textContent = `Active: ${rangeLabel} (${modState.chance}% ${modState.chanceMode || "Normal"})`;
          }
          list.appendChild(banner);
        }

        card.appendChild(list);
      }

      return card;
    }

    _buildSettingControl(modId, stateObj, setting) {
      const wrap = document.createElement("div");
      wrap.className = "nyx-setting-item";

      if (setting.type === "section") {
        wrap.className = "nyx-setting-item nyx-setting-section";
        wrap.textContent = setting.label;
        return wrap;
      }
      if (setting.type === "toggle") {
        const row = document.createElement("div");
        row.className = "nyx-setting-row";

        const lbl = document.createElement("span");
        lbl.className = "nyx-setting-label";
        lbl.textContent = setting.label;

        const dot = document.createElement("div");
        dot.className = `nyx-dot-toggle${stateObj[setting.key] ? " on" : ""}`;
        dot.addEventListener("click", (e) => {
          e.stopPropagation();
          stateObj[setting.key] = !stateObj[setting.key];
          this.mm.onSettingChanged(modId, setting.key, stateObj[setting.key]);
          saveConfig(this.config);
          this.renderGrid();
          this.updateHUD();
        });

        row.appendChild(lbl);
        row.appendChild(dot);
        wrap.appendChild(row);
      } else if (setting.type === "segmented") {
        const row = document.createElement("div");
        row.className = "nyx-setting-row";

        const lbl = document.createElement("span");
        lbl.className = "nyx-setting-label";
        lbl.textContent = `${setting.label} :`;

        const valSpan = document.createElement("span");
        valSpan.className = "nyx-setting-val";
        valSpan.textContent = String(stateObj[setting.key]);

        row.appendChild(lbl);
        row.appendChild(valSpan);
        wrap.appendChild(row);

        const group = document.createElement("div");
        group.className = "nyx-seg-group";

        for (let i = 0; i < setting.options.length; i++) {
          const opt = setting.options[i];
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = `nyx-seg-btn${stateObj[setting.key] === opt ? " active" : ""}`;
          btn.textContent = opt;
          btn.addEventListener("click", (e) => {
            e.stopPropagation();
            if (stateObj[setting.key] === opt) return;
            stateObj[setting.key] = opt;
            this.mm.onSettingChanged(modId, setting.key, opt);
            saveConfig(this.config);
            this.renderGrid();
          });
          group.appendChild(btn);
        }

        wrap.appendChild(group);
      } else if (setting.type === "mode") {
        const row = document.createElement("div");
        row.className = "nyx-setting-row";

        const lbl = document.createElement("span");
        lbl.className = "nyx-setting-label";
        lbl.textContent = `${setting.label} :`;
        row.appendChild(lbl);
        wrap.appendChild(row);

        const pill = document.createElement("button");
        pill.type = "button";
        pill.className = "nyx-mode-pill";
        pill.textContent = String(stateObj[setting.key]);
        pill.addEventListener("click", (e) => {
          e.stopPropagation();
          const idx = setting.options.indexOf(stateObj[setting.key]);
          const next = setting.options[(idx + 1) % setting.options.length];
          stateObj[setting.key] = next;
          this.mm.onSettingChanged(modId, setting.key, next);
          saveConfig(this.config);
          this.renderGrid();
        });
        wrap.appendChild(pill);
      } else if (setting.type === "slider") {
        const decimals = setting.step < 0.1 ? 2 : setting.step < 1 ? 1 : 0;
        const curVal = Number(stateObj[setting.key]);

        const row = document.createElement("div");
        row.className = "nyx-setting-row";

        const lbl = document.createElement("span");
        lbl.className = "nyx-setting-label";
        lbl.textContent = `${setting.label} :`;

        const valSpan = document.createElement("span");
        valSpan.className = "nyx-setting-val";
        if (modId === "Reach" && (setting.key === "maxDistance" || setting.key === "distance") && curVal > stateObj.serverLimit + 1e-4) {
          valSpan.classList.add("warn");
        }
        valSpan.textContent = `${curVal.toFixed(decimals)}${setting.suffix || ""}`;

        row.appendChild(lbl);
        row.appendChild(valSpan);
        wrap.appendChild(row);

        const sliderWrap = document.createElement("div");
        sliderWrap.className = "nyx-slider-wrap";

        const track = document.createElement("div");
        track.className = "nyx-slider-track";

        const pct = Math.max(0, Math.min(100, ((curVal - setting.min) / (setting.max - setting.min)) * 100));
        const fill = document.createElement("div");
        fill.className = "nyx-slider-fill";
        fill.style.width = `${pct}%`;

        const thumb = document.createElement("div");
        thumb.className = "nyx-slider-thumb";
        thumb.style.left = `${pct}%`;

        track.appendChild(fill);
        track.appendChild(thumb);
        sliderWrap.appendChild(track);

        sliderWrap.addEventListener("mousedown", (e) => {
          if (e.button !== 0) return;
          e.preventDefault();
          e.stopPropagation();
          const ctx = {
            trackEl: track,
            fillEl: fill,
            thumbEl: thumb,
            valEl: valSpan,
            min: setting.min,
            max: setting.max,
            step: setting.step,
            suffix: setting.suffix,
            onChange: (newVal) => {
              stateObj[setting.key] = newVal;
              if (modId === "Triggerbot" || modId === "Autoclicker") {
                if (setting.key === "minCps" && newVal > stateObj.maxCps) {
                  stateObj.maxCps = newVal;
                } else if (setting.key === "maxCps" && newVal < stateObj.minCps) {
                  stateObj.minCps = newVal;
                }
              }
              if (modId === "WTap") {
                if (setting.key === "minTiming" && newVal > stateObj.maxTiming) {
                  stateObj.maxTiming = newVal;
                } else if (setting.key === "maxTiming" && newVal < stateObj.minTiming) {
                  stateObj.minTiming = newVal;
                }
              }
              if (modId === "Reach") {
                if (setting.key === "minDistance" && newVal > stateObj.maxDistance) {
                  stateObj.maxDistance = newVal;
                } else if (setting.key === "maxDistance" && newVal < stateObj.minDistance) {
                  stateObj.minDistance = newVal;
                }
                if (setting.key === "minDistance" || setting.key === "maxDistance") {
                  stateObj.distance = stateObj.maxDistance;
                }
                if (setting.key === "maxDistance" || setting.key === "distance") {
                  valSpan.classList.toggle("warn", newVal > stateObj.serverLimit + 1e-4);
                }
              }
            }
          };
          this._activeSlider = ctx;
          this._updateSliderFromClientX(ctx, e.clientX);
        });

        wrap.appendChild(sliderWrap);
      }

      if (this.config.gui.showDescriptions && setting.description) {
        const d = document.createElement("div");
        d.className = "nyx-setting-desc";
        d.textContent = setting.description;
        wrap.appendChild(d);
      }

      return wrap;
    }

    // Settings Category Cards
    _renderSettingsCards(cols, filterQuery = "") {
      const settingsCards = [
        {
          id: "ThemeSettings",
          title: "Client Theme",
          desc: "Customize Nyx Client accent colors, transparency, and corner styling.",
          items: [
            {
              label: "Color Theme",
              desc: "Switches the active highlight and toggle accent palette.",
              render: () => {
                const names = Object.keys(THEMES);
                const pill = document.createElement("button");
                pill.type = "button";
                pill.className = "nyx-mode-pill";
                pill.textContent = this.config.gui.theme;
                pill.addEventListener("click", (e) => {
                  e.stopPropagation();
                  const idx = names.indexOf(this.config.gui.theme);
                  this.config.gui.theme = names[(idx + 1) % names.length];
                  saveConfig(this.config);
                  this.applyThemeAndScale();
                  this.renderGrid();
                });
                return pill;
              }
            },
            {
              label: "Panel Opacity",
              desc: "Adjusts background darkness and transparency of the ClickGUI.",
              slider: {
                get: () => this.config.gui.opacity,
                set: (v) => {
                  this.config.gui.opacity = v;
                  this.applyThemeAndScale();
                },
                min: 0.72,
                max: 1.0,
                step: 0.02,
                suffix: ""
              }
            },
            {
              label: "Corner Radius",
              desc: "Adjusts outer panel rounding in pixels.",
              slider: {
                get: () => this.config.gui.cornerRadius,
                set: (v) => {
                  this.config.gui.cornerRadius = v;
                  this.applyThemeAndScale();
                },
                min: 8,
                max: 24,
                step: 1,
                suffix: "px"
              }
            },
            {
              label: "Accent Glow",
              desc: "Toggles soft lunar glow behind the moon emblem and active switches.",
              toggle: {
                get: () => this.config.gui.glowEffects,
                set: (v) => {
                  this.config.gui.glowEffects = v;
                  this.applyThemeAndScale();
                }
              }
            }
          ]
        },
        {
          id: "InterfaceSettings",
          title: "ClickGUI & Scale",
          desc: "Configure GUI scaling, animations, descriptions, and window placement.",
          items: [
            {
              label: "GUI Scale",
              desc: "Scales the ClickGUI panel size cleanly across screen resolutions.",
              slider: {
                get: () => this.config.gui.scale,
                set: (v) => {
                  this.config.gui.scale = v;
                  this.applyThemeAndScale();
                  this._applyPanelPosition();
                },
                min: 0.75,
                max: 1.3,
                step: 0.05,
                suffix: "x"
              }
            },
            {
              label: "Smooth Animations",
              desc: "Enables smooth open/close transitions and toggle knob motion.",
              toggle: {
                get: () => this.config.gui.animations,
                set: (v) => {
                  this.config.gui.animations = v;
                  this.applyThemeAndScale();
                }
              }
            },
            {
              label: "Setting Descriptions",
              desc: "Displays helpful explanations beneath modules and settings.",
              toggle: {
                get: () => this.config.gui.showDescriptions,
                set: (v) => {
                  this.config.gui.showDescriptions = v;
                }
              }
            },
            {
              label: "Window Position",
              desc: "Recenters the Nyx Client GUI on screen.",
              render: () => {
                const btn = document.createElement("button");
                btn.type = "button";
                btn.className = "nyx-mode-pill";
                btn.textContent = "Center Panel";
                btn.addEventListener("click", (e) => {
                  e.stopPropagation();
                  this.config.gui.x = null;
                  this.config.gui.y = null;
                  this._centerPanelIfNeeded();
                  saveConfig(this.config);
                });
                return btn;
              }
            }
          ]
        },
        {
          id: "HudSettings",
          title: "HUD & Profiles",
          desc: "Manage on-screen indicators and saved client configuration.",
          items: [
            {
              label: "Nyx Watermark",
              desc: "Displays the minimal Nyx Client moon badge in the top-left corner.",
              toggle: {
                get: () => this.config.hud.watermark,
                set: (v) => {
                  this.config.hud.watermark = v;
                  this.applyThemeAndScale();
                }
              }
            },
            {
              label: "Active Modules List",
              desc: "Displays enabled modules in the top-right corner during gameplay.",
              toggle: {
                get: () => Boolean(this.config.modules.HUD.enabled),
                set: (v) => {
                  this.config.modules.HUD.enabled = Boolean(v);
                  this.config.hud.arrayList = Boolean(v);
                  this.updateHUD();
                }
              }
            },
            {
              label: "Reach Distance HUD",
              desc: "Shows live target distance and server-limit warning badge.",
              toggle: {
                get: () => this.config.hud.reachIndicator,
                set: (v) => {
                  this.config.hud.reachIndicator = v;
                  this.updateHUD();
                }
              }
            },
            {
              label: "Backtrack Telemetry HUD",
              desc: "Displays tracked target position history and sample span during gameplay.",
              toggle: {
                get: () => this.config.hud.backtrackIndicator,
                set: (v) => {
                  this.config.hud.backtrackIndicator = v;
                  this.updateHUD();
                }
              }
            },
            {
              label: "Safewalk Edge HUD",
              desc: "Displays live block edge distance and crouch status during gameplay.",
              toggle: {
                get: () => this.config.hud.safewalkIndicator,
                set: (v) => {
                  this.config.hud.safewalkIndicator = v;
                  this.updateHUD();
                }
              }
            },
            {
              label: "Scaffold Block HUD",
              desc: "Displays remaining hotbar block count and live Scaffold bridging mode.",
              toggle: {
                get: () => this.config.hud.scaffoldIndicator,
                set: (v) => {
                  this.config.hud.scaffoldIndicator = v;
                  this.updateHUD();
                }
              }
            },
            {
              label: "FPS & Ping HUD",
              desc: "Displays live FPS and server ping telemetry in the top-left corner.",
              toggle: {
                get: () => Boolean(this.config.modules.PerfHUD && this.config.modules.PerfHUD.enabled),
                set: (v) => {
                  if (this.config.modules.PerfHUD) this.config.modules.PerfHUD.enabled = Boolean(v);
                  this.config.hud.perfIndicator = Boolean(v);
                  this.updateHUD();
                }
              }
            },
            {
              label: "Reset All Settings",
              desc: "Restores all Nyx Client modules, keybinds, and theme options to defaults.",
              render: () => {
                const btn = document.createElement("button");
                btn.type = "button";
                btn.className = "nyx-mode-pill";
                btn.textContent = "Reset Defaults";
                btn.addEventListener("click", (e) => {
                  e.stopPropagation();
                  this.listeningModuleId = null;
                  const fresh = deepClone(DEFAULT_CONFIG);
                  Object.assign(this.config.gui, fresh.gui);
                  Object.assign(this.config.hud, fresh.hud);
                  Object.assign(this.config.modules, fresh.modules);
                  Object.keys(this.config.modules).forEach((mId) => {
                    this.mm.onModuleToggle(mId, this.config.modules[mId].enabled);
                  });
                  saveConfig(this.config);
                  this.applyThemeAndScale();
                  this._centerPanelIfNeeded();
                  this.renderAll();
                });
                return btn;
              }
            }
          ]
        }
      ];

      settingsCards.forEach((sc, idx) => {
        if (filterQuery && !sc.title.toLowerCase().includes(filterQuery) && !sc.desc.toLowerCase().includes(filterQuery)) {
          return;
        }
        const expanded = this.config.expandedCards[sc.id] !== false;
        const card = document.createElement("div");
        card.className = `nyx-card${expanded ? " expanded" : ""}`;

        const header = document.createElement("div");
        header.className = "nyx-card-header";
        header.innerHTML = `
          <div class="nyx-card-title-wrap">
            <span class="nyx-card-title">${sc.title}</span>
            <span class="nyx-expand-chevron">▼</span>
          </div>
        `;
        header.addEventListener("click", () => {
          this.config.expandedCards[sc.id] = !expanded;
          saveConfig(this.config);
          this.renderGrid();
        });
        card.appendChild(header);

        if (this.config.gui.showDescriptions) {
          const desc = document.createElement("div");
          desc.className = "nyx-card-desc";
          desc.textContent = sc.desc;
          card.appendChild(desc);
        }

        if (expanded) {
          const divider = document.createElement("div");
          divider.className = "nyx-settings-divider";
          card.appendChild(divider);

          const list = document.createElement("div");
          list.className = "nyx-settings-list";

          for (const item of sc.items) {
            const itemWrap = document.createElement("div");
            itemWrap.className = "nyx-setting-item";

            if (item.toggle) {
              const row = document.createElement("div");
              row.className = "nyx-setting-row";
              const lbl = document.createElement("span");
              lbl.className = "nyx-setting-label";
              lbl.textContent = item.label;
              const dot = document.createElement("div");
              dot.className = `nyx-dot-toggle${item.toggle.get() ? " on" : ""}`;
              dot.addEventListener("click", (e) => {
                e.stopPropagation();
                item.toggle.set(!item.toggle.get());
                saveConfig(this.config);
                this.renderGrid();
              });
              row.appendChild(lbl);
              row.appendChild(dot);
              itemWrap.appendChild(row);
            } else if (item.slider) {
              const s = item.slider;
              const decimals = s.step < 0.1 ? 2 : s.step < 1 ? 1 : 0;
              const cur = Number(s.get());

              const row = document.createElement("div");
              row.className = "nyx-setting-row";
              const lbl = document.createElement("span");
              lbl.className = "nyx-setting-label";
              lbl.textContent = `${item.label} :`;
              const valSpan = document.createElement("span");
              valSpan.className = "nyx-setting-val";
              valSpan.textContent = `${cur.toFixed(decimals)}${s.suffix}`;
              row.appendChild(lbl);
              row.appendChild(valSpan);
              itemWrap.appendChild(row);

              const sw = document.createElement("div");
              sw.className = "nyx-slider-wrap";
              const tr = document.createElement("div");
              tr.className = "nyx-slider-track";
              const pct = ((cur - s.min) / (s.max - s.min)) * 100;
              const fl = document.createElement("div");
              fl.className = "nyx-slider-fill";
              fl.style.width = `${pct}%`;
              const th = document.createElement("div");
              th.className = "nyx-slider-thumb";
              th.style.left = `${pct}%`;
              tr.appendChild(fl);
              tr.appendChild(th);
              sw.appendChild(tr);

              sw.addEventListener("mousedown", (e) => {
                if (e.button !== 0) return;
                e.preventDefault();
                e.stopPropagation();
                const ctx = {
                  trackEl: tr,
                  fillEl: fl,
                  thumbEl: th,
                  valEl: valSpan,
                  min: s.min,
                  max: s.max,
                  step: s.step,
                  suffix: s.suffix,
                  onChange: (nv) => s.set(nv)
                };
                this._activeSlider = ctx;
                this._updateSliderFromClientX(ctx, e.clientX);
              });

              itemWrap.appendChild(sw);
            } else if (item.render) {
              const row = document.createElement("div");
              row.className = "nyx-setting-row";
              const lbl = document.createElement("span");
              lbl.className = "nyx-setting-label";
              lbl.textContent = `${item.label} :`;
              row.appendChild(lbl);
              itemWrap.appendChild(row);
              itemWrap.appendChild(item.render());
            }

            if (this.config.gui.showDescriptions && item.desc) {
              const d = document.createElement("div");
              d.className = "nyx-setting-desc";
              d.textContent = item.desc;
              itemWrap.appendChild(d);
            }
            list.appendChild(itemWrap);
          }

          card.appendChild(list);
        }

        cols[idx % 3].appendChild(card);
      });
    }

    // Theme-synced 3D-to-2D projected ESP glow renderer
    renderESP(partialTicks = 1.0) {
      const canvas = this._espCanvas;
      const ctx = this._espCtx;
      if (!canvas || !ctx) return;

      const espCfg = this.config.modules.ESP;
      const btCfg = this.config.modules.Backtrack;
      const btTel = this.mm.backtrackTelemetry;
      const showBtGhost = Boolean(
        btCfg &&
        btCfg.enabled &&
        btCfg.visualIndicator &&
        btTel &&
        btTel.active &&
        (btTel.activeSample || btTel.oldestPos)
      );
      const espEnabled = Boolean(espCfg && espCfg.enabled);
      const shouldRender = Boolean(
        (espEnabled || showBtGhost) &&
        this.bridge.isInWorld() &&
        !this.bridge.isScreenOpen()
      );

      if (!shouldRender) {
        if (this._espHadContent) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          this._espHadContent = false;
        }
        return;
      }

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const vw = window.innerWidth || 1280;
      const vh = window.innerHeight || 720;
      const targetW = Math.round(vw * dpr);
      const targetH = Math.round(vh * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, vw, vh);

      const cam = this.bridge.getRenderCameraState(partialTicks);
      const player = this.bridge.getPlayer();
      if (!cam || !player) {
        ctx.restore();
        this._espHadContent = false;
        return;
      }

      const maxRange = clampNumber(espCfg ? espCfg.maxRange : 48, 16, 96, 48);
      const entities = espEnabled ? this.bridge.getLoadedEntities(maxRange) : [];
      if ((!entities || entities.length === 0) && !showBtGhost) {
        ctx.restore();
        this._espHadContent = false;
        return;
      }

      const yawRad = (cam.yaw * Math.PI) / 180;
      const pitchRad = (cam.pitch * Math.PI) / 180;
      const cosPitch = Math.cos(pitchRad);

      let fx = -Math.sin(yawRad) * cosPitch;
      let fy = -Math.sin(pitchRad);
      let fz = Math.cos(yawRad) * cosPitch;

      let rx = -Math.cos(yawRad);
      let ry = 0;
      let rz = -Math.sin(yawRad);

      let camX = cam.x;
      let camY = cam.y;
      let camZ = cam.z;

      if (cam.thirdPersonView === 1) {
        camX -= fx * 4.0;
        camY -= fy * 4.0;
        camZ -= fz * 4.0;
      } else if (cam.thirdPersonView === 2) {
        camX += fx * 4.0;
        camY += fy * 4.0;
        camZ += fz * 4.0;
        fx = -fx;
        fy = -fy;
        fz = -fz;
        rx = -rx;
        rz = -rz;
      }

      // Orthonormal screen Up vector = R x F
      const ux = ry * fz - rz * fy;
      const uy = rz * fx - rx * fz;
      const uz = rx * fy - ry * fx;

      const effectiveFov = cam.sprinting ? cam.fov * 1.1 : cam.fov;
      const tanHalfFov = Math.tan(((effectiveFov * Math.PI) / 180) * 0.5);
      const aspect = vw / Math.max(1, vh);
      const invTanY = 1 / Math.max(1e-4, tanHalfFov);
      const invTanX = 1 / Math.max(1e-4, tanHalfFov * aspect);

      const projectPoint = (wx, wy, wz) => {
        const dx = wx - camX;
        const dy = wy - camY;
        const dz = wz - camZ;
        const zCam = dx * fx + dy * fy + dz * fz;
        if (zCam <= 0.08) return null;
        const xCam = dx * rx + dy * ry + dz * rz;
        const yCam = dx * ux + dy * uy + dz * uz;
        const ndcX = (xCam / zCam) * invTanX;
        const ndcY = (yCam / zCam) * invTanY;
        return {
          x: (ndcX * 0.5 + 0.5) * vw,
          y: (0.5 - ndcY * 0.5) * vh,
          z: zCam
        };
      };

      const theme = THEMES[this.config.gui.theme] || THEMES["Nyx Orchid"];
      const accent = theme.accent;
      const fpsBoostOn = Boolean(this.config.modules.FPSBoost && this.config.modules.FPSBoost.enabled);
      const lowFps = Number.isFinite(this.mm.perfTelemetry && this.mm.perfTelemetry.fps) && this.mm.perfTelemetry.fps < 50;
      const glowRadius = (this.config.gui.glowEffects && !fpsBoostOn && !lowFps)
        ? clampNumber(espCfg ? espCfg.glowIntensity : 12, 0, 24, 12)
        : 0;
      const style = (espCfg && espCfg.boxStyle) || "2D Box";
      const targetFilter = (espCfg && espCfg.targetEntities) || "All";
      const throughWalls = !espCfg || espCfg.throughWalls !== false;

      let drawnAny = false;

      for (let i = 0; i < entities.length; i++) {
        const ent = entities[i];
        if (!this.bridge.matchesEntityTargetFilter(ent, targetFilter)) continue;
        if (!throughWalls && !this.bridge.canSeeEntity(player, ent)) continue;

        const ePos = this.bridge.getInterpolatedEntityPos(ent, partialTicks, false);
        if (!ePos) continue;

        const halfW = this.bridge.num(ent, ["width"], 0.6, "entWidth") * 0.5 + 0.05;
        const height = this.bridge.num(ent, ["height"], 1.8, "entHeight") + 0.08;

        const x0 = ePos.x - halfW;
        const x1 = ePos.x + halfW;
        const y0 = ePos.y;
        const y1 = ePos.y + height;
        const z0 = ePos.z - halfW;
        const z1 = ePos.z + halfW;

        const corners = [
          projectPoint(x0, y0, z0),
          projectPoint(x1, y0, z0),
          projectPoint(x1, y0, z1),
          projectPoint(x0, y0, z1),
          projectPoint(x0, y1, z0),
          projectPoint(x1, y1, z0),
          projectPoint(x1, y1, z1),
          projectPoint(x0, y1, z1)
        ];

        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        let validCount = 0;
        let avgDepth = 0;

        for (let c = 0; c < 8; c++) {
          const pt2d = corners[c];
          if (!pt2d) continue;
          validCount++;
          avgDepth += pt2d.z;
          if (pt2d.x < minX) minX = pt2d.x;
          if (pt2d.y < minY) minY = pt2d.y;
          if (pt2d.x > maxX) maxX = pt2d.x;
          if (pt2d.y > maxY) maxY = pt2d.y;
        }

        if (validCount < 4) continue;
        if (maxX < -40 || minX > vw + 40 || maxY < -40 || minY > vh + 40) continue;

        const boxW = Math.max(4, maxX - minX);
        const boxH = Math.max(6, maxY - minY);
        if (boxW > vw * 1.6 || boxH > vh * 1.6) continue;

        drawnAny = true;
        avgDepth /= validCount;

        if (espCfg && espCfg.fillBox && style !== "3D Box") {
          ctx.save();
          ctx.shadowBlur = 0;
          ctx.fillStyle = theme.accentSoft;
          ctx.fillRect(minX, minY, boxW, boxH);
          ctx.restore();
        }

        const traceShape = () => {
          ctx.beginPath();
          if (style === "3D Box" && validCount === 8) {
            const edges = [
              [0, 1], [1, 2], [2, 3], [3, 0],
              [4, 5], [5, 6], [6, 7], [7, 4],
              [0, 4], [1, 5], [2, 6], [3, 7]
            ];
            for (let e = 0; e < edges.length; e++) {
              const a = corners[edges[e][0]];
              const b = corners[edges[e][1]];
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(b.x, b.y);
            }
          } else if (style === "Corners") {
            const cLenX = Math.min(boxW * 0.28, 14);
            const cLenY = Math.min(boxH * 0.24, 16);
            // Top-left
            ctx.moveTo(minX, minY + cLenY);
            ctx.lineTo(minX, minY);
            ctx.lineTo(minX + cLenX, minY);
            // Top-right
            ctx.moveTo(maxX - cLenX, minY);
            ctx.lineTo(maxX, minY);
            ctx.lineTo(maxX, minY + cLenY);
            // Bottom-right
            ctx.moveTo(maxX, maxY - cLenY);
            ctx.lineTo(maxX, maxY);
            ctx.lineTo(maxX - cLenX, maxY);
            // Bottom-left
            ctx.moveTo(minX + cLenX, maxY);
            ctx.lineTo(minX, maxY);
            ctx.lineTo(minX, maxY - cLenY);
          } else {
            ctx.rect(minX, minY, boxW, boxH);
          }
        };

        // 1. Dark contrast backing stroke for crisp visibility against bright terrain/sky
        ctx.save();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = "rgba(0, 0, 0, 0.78)";
        ctx.lineWidth = 3.0;
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        traceShape();
        ctx.stroke();
        ctx.restore();

        // 2. Fast GPU-friendly outer halo + crisp theme-synced outline stroke (avoids slow shadowBlur)
        ctx.save();
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        traceShape();
        if (glowRadius > 0) {
          ctx.globalAlpha = 0.26;
          ctx.strokeStyle = accent;
          ctx.lineWidth = 1.6 + glowRadius * 0.22;
          ctx.stroke();
          ctx.globalAlpha = 1.0;
        }
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();

        // 3. Optional left-edge health bar
        if (espCfg.showHealth) {
          const hp = this.bridge.num(ent, ["getHealth", "health"], NaN, "entHealth");
          const maxHp = this.bridge.num(ent, ["getMaxHealth", "maxHealth"], 20, "entMaxHealth");
          if (Number.isFinite(hp) && maxHp > 0) {
            const ratio = Math.max(0, Math.min(1, hp / maxHp));
            const barX = minX - 5;
            const barW = 2.5;
            ctx.save();
            ctx.shadowBlur = 0;
            ctx.fillStyle = "rgba(0, 0, 0, 0.72)";
            ctx.fillRect(barX - 0.5, minY - 0.5, barW + 1, boxH + 1);
            const barH = boxH * ratio;
            ctx.fillStyle = ratio > 0.5 ? "#34D399" : ratio > 0.25 ? "#FBBF24" : "#F87171";
            ctx.fillRect(barX, maxY - barH, barW, barH);
            ctx.restore();
          }
        }

        // 4. Optional name & distance label
        if (espCfg.showNames) {
          const name = this.bridge.getEntityDisplayName(ent);
          const label = `${name} [${avgDepth.toFixed(1)}m]`;
          ctx.save();
          ctx.font = '600 10.5px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
          ctx.textAlign = "center";
          ctx.textBaseline = "bottom";
          const cx = (minX + maxX) * 0.5;
          const ly = minY - 4;
          ctx.shadowBlur = 0;
          ctx.fillStyle = "rgba(0, 0, 0, 0.88)";
          ctx.fillText(label, cx + 1, ly + 1);
          ctx.fillStyle = "#F9FAFB";
          ctx.fillText(label, cx, ly);
          ctx.restore();
        }
      }

      // Render 3D Backtrack ghost hitbox when Backtrack Visual Indicator is active
      if (showBtGhost) {
        const ghost = btTel.activeSample || btTel.oldestPos;
        if (ghost && Number.isFinite(ghost.x) && Number.isFinite(ghost.y) && Number.isFinite(ghost.z)) {
          const gHalfW = (Number(ghost.width) || 0.6) * 0.5 + 0.08;
          const gHeight = (Number(ghost.height) || 1.8) + 0.08;
          const gx0 = ghost.x - gHalfW;
          const gx1 = ghost.x + gHalfW;
          const gy0 = ghost.y;
          const gy1 = ghost.y + gHeight;
          const gz0 = ghost.z - gHalfW;
          const gz1 = ghost.z + gHalfW;

          const gCorners = [
            projectPoint(gx0, gy0, gz0),
            projectPoint(gx1, gy0, gz0),
            projectPoint(gx1, gy0, gz1),
            projectPoint(gx0, gy0, gz1),
            projectPoint(gx0, gy1, gz0),
            projectPoint(gx1, gy1, gz0),
            projectPoint(gx1, gy1, gz1),
            projectPoint(gx0, gy1, gz1)
          ];

          if (gCorners.every(Boolean)) {
            drawnAny = true;
            const edges = [
              [0, 1], [1, 2], [2, 3], [3, 0],
              [4, 5], [5, 6], [6, 7], [7, 4],
              [0, 4], [1, 5], [2, 6], [3, 7]
            ];
            ctx.save();
            ctx.strokeStyle = accent;
            ctx.shadowBlur = 0;
            ctx.lineWidth = 1.5;
            ctx.setLineDash([4, 3]);
            ctx.beginPath();
            for (let e = 0; e < edges.length; e++) {
              const a = gCorners[edges[e][0]];
              const b = gCorners[edges[e][1]];
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(b.x, b.y);
            }
            ctx.stroke();

            if (btTel.latestPos) {
              const c1 = projectPoint(ghost.x, ghost.y + gHeight * 0.5, ghost.z);
              const c2 = projectPoint(btTel.latestPos.x, btTel.latestPos.y + gHeight * 0.5, btTel.latestPos.z);
              if (c1 && c2) {
                ctx.setLineDash([]);
                ctx.lineWidth = 1.2;
                ctx.globalAlpha = 0.65;
                ctx.beginPath();
                ctx.moveTo(c1.x, c1.y);
                ctx.lineTo(c2.x, c2.y);
                ctx.stroke();
              }
            }
            ctx.restore();
          }
        }
      }

      ctx.restore();
      this._espHadContent = drawnAny;
    }

    // Diff-cached HUD updater: zero DOM churn when unchanged, completely hidden when HUD is OFF
    updateHUD() {
      const arrayEl = this._arrayListEl;
      const hudEnabled = Boolean(this.config.modules.HUD && this.config.modules.HUD.enabled);

      if (arrayEl) {
        if (!hudEnabled) {
          if (this._lastArrayListSignature !== "OFF") {
            arrayEl.style.display = "none";
            arrayEl.innerHTML = "";
            this._lastArrayListSignature = "OFF";
          }
        } else {
          const seen = new Set();
          const enabledMods = [];
          for (let i = 0; i < MODULE_DEFINITIONS.length; i++) {
            const m = MODULE_DEFINITIONS[i];
            if (m.id === "HUD") continue;
            if (this.config.modules[m.id] && this.config.modules[m.id].enabled && !seen.has(m.name)) {
              seen.add(m.name);
              enabledMods.push(m.name);
            }
          }
          enabledMods.sort((a, b) => b.length - a.length);
          const signature = `ON:${enabledMods.join("|")}`;
          if (this._lastArrayListSignature !== signature) {
            this._lastArrayListSignature = signature;
            if (enabledMods.length === 0) {
              arrayEl.style.display = "none";
              arrayEl.innerHTML = "";
            } else {
              arrayEl.style.display = "flex";
              arrayEl.innerHTML = enabledMods
                .map((name) => `<div class="nyx-array-item">${name}</div>`)
                .join("");
            }
          }
        }
      }

      const reachEl = this._reachHudEl;
      const reachCfg = this.config.modules.Reach;
      if (reachEl) {
        const showReach = Boolean(
          reachCfg && reachCfg.enabled && reachCfg.showDistanceDisplay && this.config.hud.reachIndicator
        );
        if (!showReach) {
          if (this._lastReachSignature !== "OFF") {
            reachEl.style.display = "none";
            reachEl.textContent = "";
            this._lastReachSignature = "OFF";
          }
        } else {
          const tel = this.mm.reachTelemetry;
          const hoverStr =
            reachCfg.distanceIndicators && tel.hoverDistance !== null
              ? ` | Target: ${tel.hoverDistance.toFixed(2)}m`
              : tel.lastHitDistance !== null
              ? ` | Last Hit: ${tel.lastHitDistance.toFixed(2)}m`
              : "";
          const minR = Number(tel.minReach ?? tel.effectiveReach) || 3.0;
          const maxR = Number(tel.maxReach ?? tel.effectiveReach) || 3.0;
          const rangeText =
            tel.paused
              ? `3.00m [${tel.pauseReason || "PAUSED"}]`
              : Math.abs(maxR - minR) < 1e-4
              ? `${maxR.toFixed(2)}m`
              : `${minR.toFixed(2)}-${maxR.toFixed(2)}m`;
          const limitTag = !tel.paused && tel.exceedsLimit ? " [EXCEEDS LIMIT]" : "";
          const text = `Reach: ${rangeText}${hoverStr}${limitTag}`;
          const sig = `${text}|${tel.exceedsLimit ? 1 : 0}`;
          if (this._lastReachSignature !== sig) {
            this._lastReachSignature = sig;
            reachEl.textContent = text;
            reachEl.classList.toggle("exceeds", tel.exceedsLimit);
            reachEl.style.display = "block";
          }
        }
      }

      const btEl = this._backtrackHudEl;
      const btCfg = this.config.modules.Backtrack;
      if (btEl) {
        const showBt = Boolean(
          btCfg &&
          btCfg.enabled &&
          (btCfg.visualIndicator || btCfg.positionHistoryDisplay) &&
          this.config.hud.backtrackIndicator
        );
        if (!showBt) {
          if (this._lastBacktrackSignature !== "OFF") {
            btEl.style.display = "none";
            btEl.textContent = "";
            this._lastBacktrackSignature = "OFF";
          }
        } else {
          const tel = this.mm.backtrackTelemetry;
          let text = "Backtrack: Scanning...";
          if (tel.active) {
            const parts = [];
            if (btCfg.visualIndicator) {
              const pktSuffix = tel.queuedPackets > 0 ? ` | ${tel.queuedPackets} pkts` : "";
              parts.push(`Backtrack: ${tel.targetName} (${tel.distance.toFixed(2)}m | ${tel.sampleCount} pts / ${tel.spanMs}ms${pktSuffix})`);
            } else {
              parts.push(`Backtrack: ${tel.targetName}`);
            }
            if (btCfg.positionHistoryDisplay && tel.latestPos) {
              parts.push(
                `Pos: ${tel.latestPos.x.toFixed(1)}, ${tel.latestPos.y.toFixed(1)}, ${tel.latestPos.z.toFixed(1)} (Δ${tel.deltaDist.toFixed(2)}m)`
              );
            }
            if (tel.lastHitAt && performance.now() - tel.lastHitAt < 450) {
              parts.push(`HIT -${tel.lastHitAgeMs}ms`);
            }
            text = parts.join(" | ");
          }
          if (this._lastBacktrackSignature !== text) {
            this._lastBacktrackSignature = text;
            btEl.textContent = text;
            btEl.style.display = "block";
          }
        }
      }

      const swEl = this._safewalkHudEl;
      const swCfg = this.config.modules.Safewalk;
      if (swEl) {
        const showSw = Boolean(
          swCfg &&
          swCfg.enabled &&
          swCfg.sneakIndicator &&
          this.config.hud.safewalkIndicator
        );
        if (!showSw) {
          if (this._lastSafewalkSignature !== "OFF") {
            swEl.style.display = "none";
            swEl.textContent = "";
            this._lastSafewalkSignature = "OFF";
          }
        } else {
          const tel = this.mm.safewalkTelemetry;
          const edgeStr = tel.edgeDist !== null ? ` | Edge: ${tel.edgeDist.toFixed(2)}m` : "";
          const sneakStr = tel.sneaking ? " [CROUCH]" : "";
          const text = `Safewalk: ${tel.status}${edgeStr}${sneakStr}`;
          const sig = `${text}|${tel.sneaking ? 1 : 0}`;
          if (this._lastSafewalkSignature !== sig) {
            this._lastSafewalkSignature = sig;
            swEl.textContent = text;
            swEl.classList.toggle("sneaking", tel.sneaking);
            swEl.style.display = "block";
          }
        }
      }

      const scEl = this._scaffoldHudEl;
      const scCfg = this.config.modules.Scaffold;
      if (scEl) {
        const showSc = Boolean(
          scCfg &&
          scCfg.enabled &&
          scCfg.blockCounter &&
          this.config.hud.scaffoldIndicator
        );
        if (!showSc) {
          if (this._lastScaffoldSignature !== "OFF") {
            scEl.style.display = "none";
            scEl.textContent = "";
            this._lastScaffoldSignature = "OFF";
          }
        } else {
          const tel = this.mm.scaffoldTelemetry;
          const isEmpty = tel.blocks <= 0;
          const badge = tel.placing ? " [PLACE]" : tel.active ? ` [${tel.status.toUpperCase()}]` : "";
          const text = `Scaffold: ${tel.blocks} ${tel.blocks === 1 ? "Block" : "Blocks"} • ${tel.mode}${badge}`;
          const sig = `${text}|${tel.placing ? 1 : 0}|${isEmpty ? 1 : 0}`;
          if (this._lastScaffoldSignature !== sig) {
            this._lastScaffoldSignature = sig;
            scEl.textContent = text;
            scEl.classList.toggle("placing", Boolean(tel.placing || tel.active));
            scEl.classList.toggle("empty", isEmpty);
            scEl.style.display = "block";
          }
        }
      }

      const perfEl = this._perfHudEl;
      const perfCfg = this.config.modules.PerfHUD;
      if (perfEl) {
        const showPerf = Boolean(perfCfg && perfCfg.enabled);
        if (!showPerf) {
          if (this._lastPerfSignature !== "OFF") {
            perfEl.style.display = "none";
            perfEl.textContent = "";
            this._lastPerfSignature = "OFF";
          }
        } else {
          const tel = this.mm.perfTelemetry;
          const parts = [];
          const fpsVal = Math.max(1, Math.round(tel.fps || 60));
          const pingStr = tel.pingMs !== null && Number.isFinite(tel.pingMs) ? `${Math.round(tel.pingMs)}ms` : "--ms";
          if (perfCfg.showFps !== false) {
            parts.push(perfCfg.compactMode ? `${fpsVal} FPS` : `FPS: ${fpsVal}`);
          }
          if (perfCfg.showFrameTime) {
            const ftVal = Number.isFinite(tel.frameTimeMs) ? tel.frameTimeMs.toFixed(1) : "16.7";
            parts.push(perfCfg.compactMode ? `${ftVal}ms` : `Frame: ${ftVal}ms`);
          }
          if (perfCfg.showPing !== false) {
            parts.push(perfCfg.compactMode ? pingStr : `Ping: ${pingStr}`);
          }
          const text = parts.length > 0 ? parts.join(" | ") : `FPS: ${fpsVal} | Ping: ${pingStr}`;
          if (this._lastPerfSignature !== text) {
            this._lastPerfSignature = text;
            perfEl.textContent = text;
            perfEl.style.display = "block";
          }
        }
      }
    }

    destroy() {
      window.removeEventListener("keydown", this._onKeyDown, true);
      window.removeEventListener("keyup", this._onKeyUp, true);
      window.removeEventListener("blur", this._onWindowBlur);
      document.removeEventListener("visibilitychange", this._onVisibilityChange);
      document.removeEventListener("pointerlockchange", this._onPointerLockChange, true);
      window.removeEventListener("mousedown", this._onCanvasMouseDown, true);
      window.removeEventListener("mouseup", this._onGlobalMouseUp, true);
      window.removeEventListener("mousemove", this._onMouseMove, true);
      window.removeEventListener("resize", this._onResize);
      if (this._root && this._root.parentNode) this._root.parentNode.removeChild(this._root);
      if (this._styleEl && this._styleEl.parentNode) this._styleEl.parentNode.removeChild(this._styleEl);
    }
  }

  // ============================================================================
  // 7. CLIENT LIFECYCLE, TICK SCHEDULER & SMOOTH RENDER INTERPOLATOR
  // ============================================================================
  class NyxClient {
    constructor() {
      this.config = loadConfig(MODULE_DEFINITIONS);
      this.bridge = new EaglerBridge();
      this.mm = new ModuleManager(this.bridge, this.config, (target, dist) => {
        this.mm.notifyAttackHit(target, dist);
      });
      this.gui = new NyxClickGUI(this.bridge, this.mm, this.config);

      this._destroyed = false;
      this._tickTimer = null;
      this._rafId = null;
      this._tickInProgress = false;
      this._frameInProgress = false;
      this._lastFrameTime = performance.now();
      this._lastTickAt = performance.now();
      this._hudFrameCount = 0;
      this._startLoops();
    }

    _startLoops() {
      // 1. 20 TPS game-logic scheduler (drift-compensated, re-entrant safe)
      let expectedTickAt = performance.now() + 50;
      const runTickStep = () => {
        if (this._destroyed) return;
        const now = performance.now();
        if (!this._tickInProgress && !document.hidden) {
          this._tickInProgress = true;
          this._lastTickAt = now;
          try {
            if (!window.__NYX_MODAPI_KEY_BOUND__ && this.gui) {
              this.gui._ensureModApiKeyHook();
            }
            if (this.bridge && !this.bridge._collectionGuardInstalled) {
              this.bridge._installCollectionIsEmptyGuard();
            }
            if (this.gui.isOpen && now <= this.gui._suppressInGameMenuUntil) {
              this.gui.dismissAccidentalInGameMenu();
            }
            this.mm.onTick(this.gui.isOpen);
            this._hudFrameCount++;
            if (this._hudFrameCount % 3 === 0) {
              this.gui.updateHUD();
            }
          } catch (_) {
          } finally {
            this._tickInProgress = false;
          }
        }
        expectedTickAt += 50;
        if (expectedTickAt < now) expectedTickAt = now + 50;
        this._tickTimer = window.setTimeout(runTickStep, Math.max(42, expectedTickAt - now));
      };
      this._tickTimer = window.setTimeout(runTickStep, 50);

      // 2. Native-FPS animation loop for silky-smooth Aim Assist & sub-tick Autoclicker
      const runRenderStep = (ts) => {
        if (this._destroyed) return;
        const now = typeof ts === "number" ? ts : performance.now();
        const rawDt = (now - this._lastFrameTime) * 0.001;
        this._lastFrameTime = now;
        if (Number.isFinite(rawDt) && rawDt > 0.0005 && rawDt < 1.0) {
          this.mm.updatePerfMetrics(1 / rawDt, rawDt * 1000);
        }
        const dt = Math.max(0.001, Math.min(0.05, Number.isFinite(rawDt) && rawDt > 0 ? rawDt : 0.016));

        if (!this._frameInProgress && !document.hidden) {
          this._frameInProgress = true;
          const partialTicks = Math.max(0, Math.min(1, (now - this._lastTickAt) / 50));
          try {
            this.mm.onRenderFrame(dt, this.gui.isOpen);
            this.gui.renderESP(partialTicks);
          } catch (_) {
          } finally {
            this._frameInProgress = false;
          }
        }
        this._rafId = window.requestAnimationFrame(runRenderStep);
      };
      this._rafId = window.requestAnimationFrame(runRenderStep);
    }

    destroy() {
      this._destroyed = true;
      if (this._tickTimer !== null) {
        clearTimeout(this._tickTimer);
        this._tickTimer = null;
      }
      if (this._rafId !== null) {
        cancelAnimationFrame(this._rafId);
        this._rafId = null;
      }
      if (this.gui) this.gui.destroy();
      if (this.bridge) this.bridge.destroy();
    }
  }

  let bootScheduled = false;
  function boot() {
    if (window[INSTANCE_KEY] && !window[INSTANCE_KEY]._destroyed) {
      return;
    }
    if (!document.body) {
      if (!bootScheduled) {
        bootScheduled = true;
        window.addEventListener("DOMContentLoaded", boot, { once: true });
        document.addEventListener("readystatechange", boot);
        const pollBody = () => {
          if (window[INSTANCE_KEY] && !window[INSTANCE_KEY]._destroyed) return;
          if (document.body) {
            boot();
          } else {
            window.setTimeout(pollBody, 50);
          }
        };
        window.setTimeout(pollBody, 50);
      }
      return;
    }
    document.removeEventListener("readystatechange", boot);
    window[INSTANCE_KEY] = new NyxClient();
  }

  boot();
})();

(() => {
  const q = (s) => document.querySelector(s);
  const rect = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; };
  const cy = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return Math.round(r.y + r.height / 2); };
  const top = q('.tft-top-hud-shell');
  const kids = top ? Array.from(top.querySelectorAll(':scope > .top-hud-left > *, :scope > .top-hud-right > *, :scope > .tft-center-timer-arch')).map((el) => ({ cls: el.className.toString().slice(0, 46), cy: cy(el), h: Math.round(el.getBoundingClientRect().height) })) : [];
  const pill = q('.tft-player-pill');
  const cs = pill ? getComputedStyle(pill) : null;
  const pop = q('.tft-center-pop-projection');
  const orb = q('.orb-pickup-pill');
  const bat = q('.hud-battery');
  const batCs = bat ? getComputedStyle(bat) : null;
  const banner = q('.skill-banner');
  const ladder = q('.tft-hp-ladder');
  return {
    vw: window.innerWidth, vh: window.innerHeight,
    topBar: rect(top),
    topKids: kids,
    leftRail: rect(q('.tft-left-rail')),
    rightRail: rect(q('.tft-right-rail')),
    forge: rect(q('.tft-left-rail .tft-item-forge')),
    forgeDisplay: q('.tft-left-rail .tft-item-forge') ? getComputedStyle(q('.tft-left-rail .tft-item-forge')).display : 'none',
    pillBg: cs ? cs.backgroundColor : null,
    pillBgImage: cs ? cs.backgroundImage.slice(0, 50) : null,
    pillBorder: cs ? cs.borderTopColor : null,
    popRect: rect(pop),
    popZ: pop ? getComputedStyle(pop).zIndex : null,
    popTop: pop ? getComputedStyle(pop).top : null,
    orbRect: rect(orb),
    orbPos: orb ? getComputedStyle(orb).position : null,
    batRect: rect(bat),
    batDir: batCs ? batCs.flexDirection : null,
    batShell: rect(q('.hud-battery-shell')),
    bannerTop: banner ? getComputedStyle(banner).top : null,
    dualRect: rect(q('.top-hud-right .right-dual-pill')),
    menuRect: rect(q('.top-hud-menu-wrap')),
    pingRect: rect(q('.hud-top-ping')),
    popPill: q('.stat-pill.pop-pill') ? getComputedStyle(q('.stat-pill.pop-pill')).display : 'gone',
    trayPhase: q('.tft-shop-tray .tray-phase-pill') ? getComputedStyle(q('.tft-shop-tray .tray-phase-pill')).display : 'none',
    collapse: rect(q('.tray-collapse-shop-btn')),
    xpCaption: q('.orb-xp-caption') ? q('.orb-xp-caption').textContent : null,
    ladderBg: ladder ? getComputedStyle(ladder).backgroundColor : null,
    neekoPip: q('.forge-slot .remover-count-pip') ? Array.from(document.querySelectorAll('.forge-slot .remover-count-pip')).map(e => e.textContent) : null,
  };
})()

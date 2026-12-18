/* 网页只读取悬浮球显示所需的摘要和位置。赛事库、日程计算和学校政策留在扩展中。 */
(() => {
  const HOST_ID = 'baoyan-reminder-widget-host';
  if (window.top !== window || document.getElementById(HOST_ID)) return;

  const CSS = `
    :host { all: initial; direction: ltr; }
    [hidden] { display: none !important; }
    * { box-sizing: border-box; }
    button { border: none; color: inherit; padding: 0; background: transparent; cursor: pointer; font: inherit; }
    button:focus-visible { outline: 2px solid #5843ca; outline-offset: -3px; }
    svg { fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.9; width: 16px; height: 16px; }
    .wrap {
      position: fixed; right: 22px; bottom: 64px; z-index: 2147483647; width: 48px; height: 48px;
      font: 12px/1.5 "Segoe UI", "Microsoft YaHei", system-ui, sans-serif;
      color: #1c223b; text-align: left;
    }
    .ball {
      position: relative; display: grid; place-items: center; width: 100%; height: 100%;
      color: #fff; font-size: 22px; font-weight: 700; border: 2px solid #fff; border-radius: 50%;
      background: linear-gradient(140deg, #8270f1, #4931b8);
      box-shadow: 0 4px 13px #24185b38, inset 0 1px #ffffff4d; touch-action: none; user-select: none;
      cursor: grab;
    }
    .ball:active { cursor: grabbing; }
    .ball:focus-visible { outline-offset: 2px; }
    .count {
      position: absolute; top: -5px; right: -6px; min-width: 20px; padding: 0 3px;
      font: 700 11px/16px "Segoe UI", sans-serif; border: 2px solid white; border-radius: 12px;
      background: #c14320;
    }
    .panel {
      position: absolute; display: flex; flex-direction: column;
      width: min(304px, calc(100vw - 16px)); border: 1px solid #dfe1ef;
      background: white; border-radius: 16px; overflow: hidden;
      box-shadow: 0 10px 32px -10px #21214b38, 0 2px 6px #2024510b;
    }
    .list { overflow: auto; overscroll-behavior: contain; scrollbar-width: thin; }
    .list h3 { font-size: 12px; color: #5843ca; margin: 10px 14px 0; }
    .list p { margin: 6px 14px 13px; color: #626b82; }
    .hd {
      display: flex; align-items: center; gap: 6px; padding: 9px 10px 9px 14px;
      background: linear-gradient(110deg, #f4f3ff, #edebff); color: #312b60;
      flex: none; user-select: none;
    }
    .hd svg { color: #5843ca; width: 18px; height: 18px; }
    .hd b { flex: 1; font-size: 13px; }
    .hd button { width: 24px; height: 24px; color: #5b5c81; font-size: 18px; border-radius: 7px; line-height: 1; }
    .hd button:hover { color: #4335a3; background: #dedaff; }
    .item {
      --tone: #5843ca; --tint: #f0eeff;
      width: 100%; padding: 10px 13px; text-align: left; display: flex; gap: 11px; align-items: center;
    }
    .item.end { --tone: #126d62; --tint: #e6f6f2; }
    .item.urgent { --tone: #b93e22; --tint: #ffede8; }
    .item + .item { border-top: 1px solid #edf0f5; }
    .item:hover { background: #f7f8fe; }
    .date {
      display: grid; place-items: center; flex-shrink: 0; width: 39px; height: 43px; color: var(--tone);
      line-height: 1; border-radius: 10px; background: var(--tint); padding: 5px; font-size: 11px;
    }
    .date strong { font-size: 17px; }
    .info { flex: 1; min-width: 0; overflow-wrap: anywhere; }
    .nm { display: block; font-size: 14px; font-weight: 650; }
    .desc { color: #525b73; font-size: 12px; }
    .dd { font-weight: 650; white-space: nowrap; color: var(--tone); font-size: 13px; }
    @media (max-width: 640px), (max-height: 520px) {
      .wrap { width: 42px; height: 42px; }
      .hd { padding-block: 5px; }
      .item { padding-block: 7px; }
    }
    @media (prefers-reduced-motion: no-preference) {
      .panel { animation: appear .15s ease-out; }
      @keyframes appear { from { opacity: 0; transform: translateY(6px); } }
    }
  `;

  function build() {
    const host = document.createElement('div');
    host.id = HOST_ID;
    const shadow = host.attachShadow({ mode: 'closed' });
    const style = document.createElement('style');
    style.textContent = CSS;
    const wrap = document.createElement('aside');
    wrap.className = 'wrap';
    wrap.setAttribute('aria-label', '保研赛事提醒');
    wrap.innerHTML = `
      <button class="ball" aria-controls="events" aria-expanded="false">保<span class="count" hidden></span></button>
      <div class="panel" id="events" hidden>
      <div class="hd">
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="4"/><path d="M7 3v4m10-4v4M3 10h18m-13 5 3 3 5-5"/></svg>
        <b>保研赛事提醒</b>
        <button class="min" aria-label="收起赛事" title="收起赛事">−</button>
        <button class="x" aria-label="关闭所有网页上的悬浮球" title="关闭所有网页上的悬浮球，可在提醒设置中重新开启">×</button>
      </div>
      <div class="list"></div>
      </div>`;
    shadow.append(style, wrap);
    document.documentElement.appendChild(host);

    const list = wrap.querySelector('.list');
    const ball = wrap.querySelector('.ball');
    const panel = wrap.querySelector('.panel');
    const count = wrap.querySelector('.count');
    let pinned = false, drag = null, hideTimer, moved = false;

    function show(open) {
      clearTimeout(hideTimer);
      panel.hidden = !open;
      ball.setAttribute('aria-expanded', String(open));
      if (open) reposition();
    }
    function pin(value) {
      pinned = value;
      show(value);
    }
    function leave() {
      clearTimeout(hideTimer);
      hideTimer = setTimeout(() => {
        if (!pinned && !drag && !shadow.activeElement?.matches(':focus-visible')) show(false);
      }, 240);
    }
    wrap.addEventListener('pointerenter', e => {
      if (e.pointerType !== 'touch' && !drag) show(true);
    });
    wrap.addEventListener('pointerleave', leave);
    wrap.addEventListener('focusout', leave);
    ball.addEventListener('focus', () => { if (ball.matches(':focus-visible')) show(true); });
    ball.addEventListener('click', e => {
      if (moved && e.detail) return;
      pin(!pinned);
    });
    wrap.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        ball.focus({ preventScroll: true });
        pin(false);
      }
    });
    wrap.querySelector('.min').addEventListener('click', () => pin(false));
    const close = wrap.querySelector('.x');
    close.addEventListener('click', async () => {
      try {
        const result = await chrome.runtime.sendMessage({ type: 'hideWidget' });
        if (!result?.ok) close.title = '关闭失败，请重试';
      } catch {
        // 扩展重载后，旧标签页的脚本无法再通信。
        unmount();
      }
    });
    // 用相对位置记住拖动结果，窗口缩放或切换标签页时保持可见。
    const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
    function reposition() {
      const w = wrap.offsetWidth, h = wrap.offsetHeight;
      const dx = Math.max(1, innerWidth - w - 20), dy = Math.max(1, innerHeight - h - 20);
      const x = position ? 10 + dx * position.x : innerWidth - w - 22;
      const y = position ? 10 + dy * position.y : innerHeight - h - 64;
      wrap.style.left = clamp(x, 10, dx + 10) + 'px';
      wrap.style.top = clamp(y, 10, dy + 10) + 'px';
      if (panel.hidden) return;

      // 优先在球体左右展开；两侧空间不够时改为上方或下方。
      const left = wrap.offsetLeft, top = wrap.offsetTop, width = panel.offsetWidth;
      const side = left >= width + 16 || innerWidth - left - w >= width + 16;
      if (side) {
        panel.style.maxHeight = Math.min(520, innerHeight - 16) + 'px';
        panel.style.left = (left >= width + 16 ? -width - 8 : w + 8) + 'px';
        panel.style.top = clamp((h - panel.offsetHeight) / 2, 8 - top, innerHeight - top - panel.offsetHeight - 8) + 'px';
      } else {
        const below = innerHeight - top - h, above = top >= below;
        panel.style.maxHeight = Math.max(0, Math.min(520, Math.max(top, below) - 16)) + 'px';
        panel.style.left = clamp((w - width) / 2, 8 - left, innerWidth - left - width - 8) + 'px';
        panel.style.top = (above ? -panel.offsetHeight - 8 : h + 8) + 'px';
      }
    }
    ball.addEventListener('pointerdown', e => {
      if (e.button !== 0 || !e.isPrimary) return;
      moved = false;
      drag = { x: e.clientX, y: e.clientY, left: wrap.offsetLeft, top: wrap.offsetTop };
      ball.setPointerCapture(e.pointerId);
    });
    ball.addEventListener('pointermove', e => {
      if (!drag || !ball.hasPointerCapture(e.pointerId)) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!moved && Math.hypot(dx, dy) < 5) return;
      moved = true;
      show(false);
      position = {
        x: clamp((drag.left + dx - 10) / Math.max(1, innerWidth - wrap.offsetWidth - 20), 0, 1),
        y: clamp((drag.top + dy - 10) / Math.max(1, innerHeight - wrap.offsetHeight - 20), 0, 1),
      };
      reposition();
    });
    ball.addEventListener('lostpointercapture', () => {
      drag = null;
      if (!moved) return;
      show(pinned || ball.matches(':hover'));
      chrome.storage.local.set({ widgetPosition: position }).catch(() => {});
    });
    window.addEventListener('resize', reposition);
    return {
      list, count, ball, reposition, pin,
      destroy() {
        clearTimeout(hideTimer);
        window.removeEventListener('resize', reposition);
        host.remove();
      },
    };
  }

  let widget = null, items, position, autoPopup = false;
  function unmount() {
    widget?.destroy();
    widget = null;
  }

  function render(reset) {
    if (!Array.isArray(items)) return unmount();
    const fresh = !widget;
    widget ??= build();
    const active = items.filter(entry => ['open', 'submission'].includes(entry.status));
    const next = items.find(entry => entry.status === 'upcoming' || entry.status === 'pending');
    widget.count.hidden = !active.length;
    widget.count.textContent = String(active.length);
    widget.ball.setAttribute('aria-label', '保研赛事提醒，进行中 ' + active.length + ' 项，点击固定或收起');
    function button(entry) {
      const item = document.createElement('button');
      item.className = 'item';
      const [year, month, day] = entry.day ? entry.day.split('-').map(Number) : [];
      const label = entry.label === '报名开始' ? '开始报名' : entry.label;
      const action = (entry.status === 'submission' ? '待提交 · ' : '') + (entry.estimated ? '预计' : '') + label;
      const when = entry.days === 0 ? '今天' : entry.days === 1 ? '明天' : entry.days + ' 天后';
      item.title = '打开' + entry.name + '官网';
      item.setAttribute('aria-label', [entry.name, entry.date, action, when, '打开官网'].join('，'));
      if (label !== '开始报名') item.classList.add(entry.days <= 7 ? 'urgent' : 'end');
      item.innerHTML = `
        <span class="date"><span></span><strong></strong></span>
        <span class="info"><span class="nm"></span><span class="desc"></span></span>
        <span class="dd"></span>`;
      const stamp = item.querySelector('.date');
      if (day) {
        stamp.querySelector('span').textContent = month + '月';
        stamp.querySelector('strong').textContent = day;
      } else {
        stamp.remove(); // 首次更新时兼容上一版缓存
      }
      const prefix = !day ? entry.date + ' ' : year === new Date().getFullYear() ? '' : year + '年 · ';
      item.querySelector('.nm').textContent = entry.name;
      item.querySelector('.desc').textContent = prefix + action;
      item.querySelector('.dd').textContent = when;
      item.addEventListener('click', () => chrome.runtime.sendMessage({ type: 'open', id: entry.id }));
      return item;
    }
    function line(tag, text) {
      const el = document.createElement(tag);
      el.textContent = text;
      return el;
    }
    const children = [line('h3', '进行中 · ' + active.length), ...active.map(button)];
    if (!active.length) children.push(line('p', items.length ? '当前没有报名中或待提交的赛事' : '暂无关注赛事，请在日历里开启赛事铃铛。'));
    if (next) children.push(line('h3', next.status === 'pending' ? '最近报名截止 · 开始日待定' : '下一场报名'), button(next));
    widget.list.replaceChildren(...children);
    if (fresh || reset) widget.pin(autoPopup && items.length > 0);
    widget.reposition();
  }

  const keys = ['widgetState', 'widgetAutoPopup', 'widgetPosition'];
  function update(values) {
    const reset = 'widgetAutoPopup' in values && autoPopup !== !!values.widgetAutoPopup;
    if ('widgetAutoPopup' in values) autoPopup = !!values.widgetAutoPopup;
    if ('widgetPosition' in values) position = values.widgetPosition;
    if ('widgetState' in values) items = values.widgetState;
    if ('widgetState' in values || reset) render(reset);
    else widget?.reposition();
  }
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    const values = {};
    for (const key of keys) if (changes[key]) values[key] = changes[key].newValue;
    if (Object.keys(values).length) update(values);
  });
  chrome.storage.local.get(keys).then(update);
})();

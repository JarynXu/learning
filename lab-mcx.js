(() => {
  'use strict';

  const setup = ['SIP 注册', '获取业务授权', '申请组附着', '接收 NOTIFY', '已附着'];
  const names = { A: '小林', B: '小周' };
  const stages = ['准备', '建会', '入会', '争话', '交接', '结束'];
  const icons = {
    reset: '<path d="M4 11a8 8 0 1 1 2 6M4 4v7h7"/>',
    mic: '<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3"/>',
    audio: '<path d="M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4"/>',
    tower: '<path d="m8 22 4-13 4 13m-6-4h4M7 4a7 7 0 0 0 0 10M17 4a7 7 0 0 1 0 10M4 1a11 11 0 0 0 0 16M20 1a11 11 0 0 1 0 16"/><circle cx="12" cy="9" r="1.4"/>'
  };
  const icon = name => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;

  function device(id) {
    return `<section class="mc-device" data-id="${id}" aria-label="${id} ${names[id]}的手持机">
      <div class="mc-device-top"><b>${id}</b><strong>${names[id]}</strong><span></span></div>
      <div class="mc-checks">${['注册', '授权', '附着', '在会'].map(label => `<span>${label}</span>`).join('')}</div>
      <button type="button" data-act="${id}-prep"></button>
      <button type="button" data-act="${id}-ptt">${icon('mic')}<span></span></button>
      <button type="button" data-act="${id}-send">${icon('audio')}<span></span></button>
    </section>`;
  }

  const markup = `<section class="lab-mcx" aria-label="MCPTT 预安排组呼">
    <header class="mc-head">
      <div><strong>检修一组</strong><span>网内 · 预安排组呼</span></div>
      <button type="button" data-act="reset">${icon('reset')}重来</button>
    </header>
    <ol class="mc-steps">${stages.map(name => `<li>${name}</li>`).join('')}</ol>
    <p class="mc-guide" aria-live="polite"></p>
    <section class="mc-hub" aria-label="服务端">
      <div class="mc-hub-title">${icon('tower')}<strong>MCPTT 服务</strong><span></span></div>
      <button type="button" data-act="call"></button>
      <div class="mc-route" aria-label="媒体路径"></div>
    </section>
    <div class="mc-legs" aria-hidden="true"><i></i><i></i></div>
    <div class="mc-devices">${device('A')}${device('B')}</div>
    <div class="mc-result" role="status" aria-atomic="true"><strong></strong><p></p></div>
    <details>
      <summary>查看操作记录 <span class="mc-count"></span></summary>
      <ol class="mc-log" aria-label="最近 32 步，最新在前"></ol>
    </details>
    <details>
      <summary>实验假设与对应标准</summary>
      <div class="mc-refs">
        <p>MCPTT 是按键通话。两人都已完成用户认证，在检修一组的名单里。本次用 REGISTER 完成 SIP 注册，再用 PUBLISH 做业务授权。标准也支持注册时授权。组附着（affiliation）表示当前希望参与这个组。这里选显式附着，并先订阅状态。</p>
        <p>小林发起按需会话，值班台自动应答，所以小周未到场时也有听众。小周既可以在建会前附着，也可以在建会后附着，比较两种邀请。这里把 SIP 核心网和多个服务端角色合并显示。</p>
        <p>建会时隐式申请话权，服务端单独发送授予消息。若协商了另一种流程，带明确授予指示的 SIP 200 也可以传达授予。两人同优先级、单发言者、无排队、无抢占。话权用 RTCP APP 控制，语音走 RTP。</p>
        <p>按钮按关键事件推进，模拟器会暂停等待下一步，省略计时、部分应答和尾包。语音只显示流向，操作不会打开麦克风。到期按钮模拟服务端在话权空闲一段时间后释放组呼。</p>
        <a href="https://www.etsi.org/deliver/etsi_ts/124300_124399/124379/19.08.00_60/ts_124379v190800p.pdf#page=176" target="_blank" rel="noopener">TS 24.379 V19.8.0 · §§7.2、9.2.1、10.1.1.2 · 授权、附着与会话</a>
        <a href="https://www.etsi.org/deliver/etsi_ts/123300_123399/123379/19.11.00_60/ts_123379v191100p.pdf#page=52" target="_blank" rel="noopener">TS 23.379 V19.11.0 · §10.6.2.3.1.1 · 预安排组呼与迟入</a>
        <a href="https://www.etsi.org/deliver/etsi_ts/124300_124399/124380/19.01.00_60/ts_124380v190100p.pdf#page=270" target="_blank" rel="noopener">TS 24.380 V19.1.0 · §§6.2.1、6.2.4.4.2、附录 A.3.2–3 · 话权</a>
      </div>
    </details>
  </section>`;

  window.labs.mcx = function (root) {
    root.innerHTML = markup;
    const panel = root.firstElementChild;
    const find = selector => panel.querySelector(selector);
    const buttons = Object.fromEntries([...panel.querySelectorAll('[data-act]')].map(button => [button.dataset.act, button]));
    const result = find('.mc-result');
    const log = find('.mc-log');
    let state;

    function reset() {
      state = {
        // 本次先演示独立授权，再订阅、申请附着、读取结果。B 从已授权开始。
        setup: { A: 0, B: 2 },
        call: 'new', pending: false, late: false, joinedB: false,
        holder: '', speaking: false, competed: false, replied: false, count: 0
      };
      log.replaceChildren();
      render('小林发起通话，小周接班', '两人都是组成员。小周已注册并获业务授权。先让小林呼叫值班台，再让小周附着，观察他怎样加入正在进行的通话。', false);
    }

    function joined(id) {
      return state.call === 'live' && (id === 'A' || state.joinedB);
    }

    function prepare(id) {
      const name = names[id];
      switch (state.setup[id]) {
        case 0:
          state.setup[id] = 1;
          return show('REGISTER → 200 OK', 'SIP 核心网记住了小林的联系地址。现在能找到他的手持机，业务端还要判断他能否用 MCPTT。');
        case 1:
          state.setup[id] = 2;
          return show('PUBLISH · 业务授权 → 200 OK', 'MCPTT 服务端确认小林有权使用业务，并关联用户、客户端和 SIP 身份。他在组员名单里，但还没表达这次要参加哪个组。');
        case 2:
          state.setup[id] = 3;
          return show('SUBSCRIBE → PUBLISH · 申请附着', `${name}先订阅附着状态，再提交检修一组的附着申请。收到 PUBLISH 的 200 只说明发布成功，逐组结果要看状态通知。`);
        case 3:
          state.setup[id] = 4;
          if (id === 'B' && joined('A')) {
            state.late = true;
            return show('NOTIFY · 已附着 → 收到迟入邀请', '小周刚附着，组呼已经开始。服务端通过 SIP 核心网向他发送新的 INVITE，邀请他进入同一场通话。');
          }
          return show('NOTIFY · 已附着', `${name}确认了检修一组的附着结果。现在能收到这个组的呼叫邀请，入会还要完成会话协商。`);
        case 4:
          if (id !== 'B' || !joined('A') || state.joinedB) return;
          state.joinedB = true;
          return show(`${state.late ? '迟入' : '初始入会'} · INVITE → 200 OK → ACK`, `小周接受邀请，完成自己的会话协商。${state.holder === 'A' ? 'Floor Taken 告诉他小林正持有话权。' : '接听成功仍要单独取得话权。'}${state.speaking ? '他从此刻开始收到语音。' : ''}`);
      }
    }

    function call() {
      if (state.call === 'closed') return reset();
      if (state.call === 'new') {
        const missing = ['小林还没完成 SIP 注册。', '小林已经注册，这条流程还要单独获得业务授权。', '小林还没向检修一组申请附着。', '还要从 NOTIFY 确认小林在检修一组的附着结果。'];
        if (state.setup.A < 4) return show('暂不能建会', missing[state.setup.A], true);
        state.call = 'live';
        state.pending = true;
        return show('INVITE + SDP → 200 OK → ACK', `值班台已应答。${state.setup.B === 4 ? '小周也收到初始邀请。' : '小周还未确认附着。'}小林随建会隐式申请了话权。这次 200 没带授予指示，话权请求仍在等待。`);
      }
      if (state.pending || state.holder) return show('尚未进入空闲期', '本次演练按空闲超时结束。先处理话权申请，持有者松开 PTT 后才开始计算空闲时间。', true);
      state.call = 'closed';
      const complete = state.replied;
      show('服务端释放组呼 · BYE → 200 OK', `空闲期届满，服务端结束各条已建立的会话。话权与媒体资源已释放，组附着、业务授权和 SIP 注册仍然保留。${complete ? '你完成了本次交班。' : '再试一次，让小周在小林说话时申请话权，再换人发言。'}`);
      if (complete) root.dispatchEvent(new CustomEvent('lab-done', { bubbles: true, detail: 'mcx' }));
    }

    function press(id) {
      const name = names[id];
      if (!joined(id)) return show('先进入通话', `${name}还不在本次组呼里。话权只针对一场具体的通话，先完成${id === 'A' ? '建会' : '附着并接受邀请'}。`, true);
      if (state.pending && id === 'B') return show('请先处理建会时的申请', '演练暂停在服务端答复小林之前。先让小林接收授予，再试一次。', true);
      if (state.holder === id) {
        state.holder = '';
        state.speaking = false;
        return show('Floor Release → Floor Idle', `${name}松开 PTT，停止发送语音。服务端处理完尾包，向其他参与者通知空闲。组呼还在，下一位可以申请话权。`);
      }
      if (state.holder) {
        if (id === 'B' && state.speaking) state.competed = true;
        return show('Floor Request → Floor Deny', `${names[state.holder]}仍持有话权。两人同优先级，服务端没有启用排队。申请被拒后，${name}仍在会中，等对方松开后要重新申请。`, true);
      }
      const implicit = state.pending;
      state.pending = false;
      state.holder = id;
      return show(implicit ? '单独收到 Floor Granted' : 'Floor Request → Floor Granted', `${name}已取得话权。服务端向其他在会者发送 Floor Taken。演练暂停在获准时刻，点击发送语音，观察 RTP 实际发往哪里。`);
    }

    function send(id) {
      if (!joined(id)) return show('还没有媒体路径', '这台终端尚未入会。先通过 SIP 和 SDP 协商本次通话使用的媒体参数。', true);
      if (state.holder !== id) return show('尚未获准发送', state.pending ? '普通的 200 OK 确认了会话。本例需要等 Floor Granted 才能说话。' : '会话已经建立，发送语音还要先取得话权。用 PTT 按键提交申请。', true);
      state.speaking = true;
      if (id === 'B' && state.competed) state.replied = true;
      const message = id === 'A' ? '站台照明检查完成。' : '收到，准备记录结果。';
      const audience = state.joinedB ? (id === 'A' ? '小周和值班台' : '小林和值班台') : '值班台';
      show('RTP · ' + names[id] + '发言', `“${message}”媒体分发功能把语音转给${audience}。松开 PTT 才会结束这一轮发言。`);
    }

    function guide() {
      if (state.call === 'closed') {
        if (state.replied) return [6, 'reset', '交班成功。重来时，试试在建会前就让小周附着。'];
        const unfinished = state.competed ? 4 : state.joinedB ? 3 : 2;
        return [unfinished, 'reset', '通话已结束。重来一次，练习话权竞争和交接。'];
      }
      if (state.setup.A < 4) return [0, 'A-prep', ['先让 A 小林完成 SIP 注册。也可以先试试直接发起组呼。', 'A 已经能被找到。再让他申请 MCPTT 业务授权。', '让 A 申请组附着，表明他现在要参与检修一组。', '读取 A 收到的状态通知，确认检修一组的附着结果。'][state.setup.A]];
      if (state.call === 'new') return [1, 'call', '让小林发起组呼，看看 SIP 会话与话权分别处在哪一步。'];
      if (state.pending) return [1, 'A-ptt', '先试试 A 发送语音，再让他接收单独的授予消息。'];
      if (!state.joinedB) return [2, 'B-prep', state.setup.B < 4 ? '让 B 小周完成组附着，观察服务端什么时候邀请他。' : '让 B 接受邀请。观察他入会后有没有话权。'];
      if (state.replied) return state.holder ? [5, state.holder + '-ptt', '松开 PTT，只释放话权。看看两台手持机还在不在会里。'] : [5, 'call', '模拟一段无人说话的时间，让服务端结束组呼。'];
      const speaker = state.competed ? 'B' : 'A';
      const phase = state.competed ? 4 : 3;
      if (!state.holder) return [phase, speaker + '-ptt', `让 ${speaker} 按下 PTT，向服务端申请话权。`];
      if (state.holder !== speaker) return [phase, state.holder + '-ptt', `先让 ${state.holder} 松开 PTT，把话权空出来。`];
      if (!state.speaking) return [phase, speaker + '-send', `让 ${speaker} 发送语音，观察语音流向。`];
      return [3, 'B-ptt', '保持 A 在说话，让 B 同时按下 PTT，看看服务端怎样处理竞争。'];
    }

    function show(title, note, rejected = false) {
      const entry = document.createElement('li');
      entry.textContent = `${++state.count}. ${title}　${note}`;
      log.prepend(entry);
      if (log.children.length > 32) log.lastChild.remove();
      render(title, note, rejected);
    }

    function render(title, note, rejected) {
      result.classList.toggle('mc-warn', rejected);
      result.querySelector('strong').textContent = title;
      result.querySelector('p').textContent = note;
      find('.mc-count').textContent = state.count ? '最近 ' + log.children.length + ' 步' : '尚未操作';
      const [current, next, hint] = guide();
      panel.querySelectorAll('.mc-steps li').forEach((li, index) => {
        li.className = index < current ? 'mc-pass' : index === current ? 'mc-now' : '';
      });
      find('.mc-guide').textContent = hint;
      const live = state.call === 'live';
      const closed = state.call === 'closed';
      buttons.call.textContent = live ? '模拟空闲到期' : closed ? '重新演练' : 'A 发起组呼';
      find('.mc-hub-title span').textContent = live ? (state.pending ? 'A 等待授予' : state.holder ? state.holder + ' 持有话权' : '话权空闲') : closed ? '已结束' : '未建会';
      const route = find('.mc-route');
      const listeners = state.holder === 'B' ? 'A、值班台' : state.joinedB ? 'B、值班台' : '值班台';
      route.textContent = state.speaking ? `RTP　${state.holder} → 媒体分发 → ${listeners}` : live ? '值班台在会 · 当前无语音' : closed ? '媒体和话权资源已释放' : '值班台已附着 · 自动应答';
      route.classList.toggle('mc-on', state.speaking);
      for (const id of ['A', 'B']) {
        const card = find(`[data-id="${id}"]`);
        const talking = state.holder === id;
        const connected = joined(id);
        const invited = id === 'B' && live && state.setup.B === 4 && !state.joinedB;
        const prep = buttons[id + '-prep'];
        const label = connected ? (talking ? (state.speaking ? '发言中' : '已获权') : state.speaking ? '收听中' : '在会') : invited ? '待接听' : state.setup[id] === 3 ? '待确认' : '未入会';
        card.querySelector('.mc-device-top span').textContent = label;
        card.classList.toggle('mc-owner', talking);
        const leg = find('.mc-legs').children[id === 'A' ? 0 : 1];
        leg.className = !connected ? '' : !state.speaking ? 'mc-link' : talking ? 'mc-up' : 'mc-down';
        card.querySelectorAll('.mc-checks span').forEach((chip, index) => {
          const active = [state.setup[id] >= 1, state.setup[id] >= 2, state.setup[id] >= 4, connected][index];
          chip.classList.toggle('mc-active', active);
          chip.setAttribute('aria-label', chip.textContent + (active ? '已完成' : '未完成'));
        });
        prep.textContent = invited ? (state.late ? '接受迟入邀请' : '接受初始邀请') : setup[state.setup[id]];
        prep.disabled = closed || (state.setup[id] === 4 && !invited);
        const ptt = buttons[id + '-ptt'];
        ptt.querySelector('span').textContent = id === 'A' && state.pending ? '接收授予' : talking ? '松开 PTT' : '按下 PTT';
        ptt.disabled = closed;
        const rtp = buttons[id + '-send'];
        rtp.querySelector('span').textContent = talking && state.speaking ? '继续说话' : '发送语音';
        rtp.disabled = closed;
        for (const button of [prep, ptt, rtp]) button.setAttribute('aria-label', id + ' ' + button.textContent);
      }
      for (const [key, button] of Object.entries(buttons)) button.classList.toggle('mc-next', key === next);
    }

    panel.addEventListener('click', event => {
      const button = event.target.closest('button[data-act]');
      if (!button || button.disabled) return;
      const [id, action] = button.dataset.act.split('-');
      if (id === 'reset') reset();
      else if (id === 'call') call();
      else if (action === 'prep') prepare(id);
      else if (action === 'ptt') press(id);
      else if (action === 'send') send(id);
      if (button.disabled) find('.mc-next').focus({ preventScroll: true });
    });
    reset();
  };
})();

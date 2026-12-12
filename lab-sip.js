(() => {
  'use strict';

  // 固定双方的标识和网络地址，让两种结局能逐行对照。
  const a = '192.0.2.10', b = '192.0.2.20';
  const address = 'sip:bo@example.org', phone = `sip:bo@${b}`;
  const source = '<sip:an@example.org>;tag=a17c904e';
  const callee = `<${address}>`, tagged = `${callee};tag=b29f681d`;
  const call = 'metro-07@192.0.2.10';
  const via = n => `SIP/2.0/UDP ${a}:5060;branch=z9hG4bK-a${n}`;
  const bytes = value => new TextEncoder().encode(value.replace(/\n/g, '\r\n')).length;
  const sdp = (ip, id, port) => [
    'v=0', `o=- ${id} ${id} IN IP4 ${ip}`, 's=Metro', `c=IN IP4 ${ip}`,
    't=0 0', `m=audio ${port} RTP/AVP 0`, 'a=rtpmap:0 PCMU/8000', ''
  ].join('\n');

  function packet(label, method, options = {}) {
    const { status, target = address, branch = 1, number = 41, body = '', contact } = options;
    const to = status || method === 'ACK' || method === 'BYE' ? tagged : callee;
    const start = status ? `SIP/2.0 ${status}` : `${method} ${target} SIP/2.0`;
    const headers = { Via: via(branch) };
    if (!status) headers['Max-Forwards'] = '70';
    Object.assign(headers, { From: source, To: to, 'Call-ID': call, CSeq: `${number} ${method}` });
    if (contact) headers.Contact = `<${contact}>`;
    if (body) headers['Content-Type'] = 'application/sdp';
    headers['Content-Length'] = String(bytes(body));
    const text = [start, ...Object.entries(headers).map(([k, v]) => `${k}: ${v}`), '', body].join('\n');
    return { label, response: !!status, start, headers, body, text };
  }

  const invite = packet('INVITE', 'INVITE', { contact: `sip:an@${a}`, body: sdp(a, 711, 4000) });
  const ring = packet('180 Ringing', 'INVITE', { status: '180 Ringing', contact: phone });
  const cancel = packet('CANCEL', 'CANCEL');
  const cancelled = packet('200 · CANCEL', 'CANCEL', { status: '200 OK' });
  const endInvite = packet('487 · INVITE', 'INVITE', { status: '487 Request Terminated' });
  const ack487 = packet('ACK · 487', 'ACK');
  const answer = packet('200 · INVITE', 'INVITE', { status: '200 OK', contact: phone, body: sdp(b, 821, 6000) });
  const ack200 = packet('ACK · 200', 'ACK', { target: phone, branch: 2 });
  const bye = packet('BYE', 'BYE', { target: phone, branch: 3, number: 42 });
  const byeOK = packet('200 · BYE', 'BYE', { status: '200 OK', branch: 3, number: 42 });
  const onCancel = [invite, ring, cancel, cancelled, endInvite, ack487];
  const onAnswer = [invite, ring, answer, ack200, bye, byeOK];

  const tasks = [
    {
      name: '发起', title: '像读 HTTP 一样读 INVITE', path: onCancel, current: invite, ref: '8.1.1.5',
      prompt: '小安打给小博。请求行写了 INVITE，末尾还带了一段音频描述。点击字段名读懂每一行，修好序号行和正文长度。',
      draft: invite.text.replace('41 INVITE', '41 OPTIONS').replace(/Length: \d+/, 'Length: 0'),
      hint: '找到 CSeq，保留 41，方法照着第一行写。把编辑器下方的正文字节数填进 Content-Length。',
      reason: '请求行和 CSeq 的方法一致了。空行后面的 SDP 描述音频地址、端口和编码，正文长度要按字节算。'
    },
    {
      name: '振铃', title: '把 180 送回正确的事务', path: onCancel, current: ring, compare: invite, ref: '8.2.6.2',
      prompt: '小博的电话响了。他的回复抄错了 Via，还漏了自己分配的标签 b29f681d。对照 INVITE 修复。',
      draft: ring.text.replace(via(1), via(9)).replace(tagged, callee),
      hint: '从 INVITE 照抄 Via。在 To 的尖括号外紧接着补上 ;tag=b29f681d 。',
      reason: '小安按顶层 Via 的 branch 和 CSeq 的方法匹配响应。带 To 标签的 180 在本例建立早期对话，双方还没接通。'
    },
    {
      name: '取消', title: '振铃时取消这次邀请', path: onCancel, current: cancel, compare: invite, ref: '9.1',
      prompt: '小安已收到 180，决定取消。草稿误用了早期对话的标识。找出应从最初 INVITE 继承的三个值。',
      draft: cancel.text.replace(via(1), via(2)).replace(callee, tagged).replace('41 CANCEL', '42 CANCEL'),
      hint: '照抄最初 INVITE 的 Via 和 To。CSeq 数字也一样，方法写 CANCEL。它要发到原来的下一跳。',
      reason: 'CANCEL 和 INVITE 共用 branch，方法不同，所以各有自己的事务。接下来的 200 只回答 CANCEL，还要看 INVITE 的最终结果。'
    },
    {
      name: '确认 487', title: '给没接通的 INVITE 收尾', path: onCancel, current: ack487, compare: endInvite, ref: '17.1.1.3',
      prompt: '小博先对 CANCEL 回 200，再对 INVITE 回 487。小安要确认 487。对照原请求与 487，修好 ACK。',
      draft: ack487.text.replace(address, phone).replace(via(1), via(2)).replace('41 ACK', '41 INVITE'),
      hint: '第一行的地址和 Via 沿用 INVITE。To 照 487 抄，保留远端标签。CSeq 用原数字配 ACK。',
      reason: '这份 ACK 属于原 INVITE 事务，沿原路径逐跳确认失败响应。CANCEL 的 200 无需 ACK，这次也没有已接通的通话要用 BYE 挂断。'
    },
    {
      name: '确认 200', title: '倒带到振铃，这回接通了', path: onAnswer, current: ack200, compare: answer, ref: '13.2.2.4',
      prompt: '换个结局。小安没取消，小博回了 200。没有中间代理，按 Contact 给话机发 ACK，分配新分支 z9hG4bK-a2。',
      draft: ack200.text.replace(phone, address).replace(via(2), via(1)).replace('41 ACK', '42 ACK'),
      hint: '把 200 的 Contact 括号内地址放到请求行。Via 的分支改为 z9hG4bK-a2。ACK 的 CSeq 数字仍和 INVITE 相同。',
      reason: '200 确认了对话。小安按对话路由发端到端 ACK，使用新分支，无需等待 ACK 的响应。若同一个 200 重传，小安还要再发 ACK。'
    },
    {
      name: '挂断', title: '同一段对话里发起新事务', path: onAnswer, current: bye, compare: ack200, ref: '12.2.1.1',
      prompt: '通话结束，小安主动挂断。对照刚才的 ACK，恢复对话标识，给 BYE 分配 z9hG4bK-a3，并推进本地序号。',
      draft: bye.text.replace(via(3), via(2)).replace('metro-07', 'metro-08').replace('42 BYE', '41 BYE'),
      hint: 'Call-ID、From 和 To 与 ACK 保持一致。把 Via 分支改为 z9hG4bK-a3。小安的本地序号从 41 加到 42。',
      reason: '一次对话用 Call-ID 和双方的标签来识别，里面可以有多个事务。BYE 开启新事务，收到对应的 200 就收尾，无需再发 ACK。'
    }
  ];

  const guide = {
    '首行': '请求写方法、请求地址和协议版本。响应写版本、状态码和说明。请求地址和 To 可以不同。',
    Via: '记录这一跳的传输方式和回程地址。branch 用来匹配事务，响应要带回请求的 Via。',
    'Max-Forwards': '限制请求经过代理的次数。这里从 70 开始，代理每转发一跳就减一。',
    From: '发起方身份。这里始终由小安发请求，tag 是他给自己这一端分配的标签。',
    To: '请求发给谁。初始 INVITE 的 To 不带标签，小博在 180 里加上自己的标签。',
    'Call-ID': '这一通电话的共同标识。一次邀请可能分叉成多个对话，还要看双方的 tag。',
    CSeq: '序号加方法。响应原样带回，ACK 和 CANCEL 复用 INVITE 的数字，方法写它们自己。',
    Contact: '告诉对方后续请求可以发往哪个终端。本例没有 Record-Route，接通后的请求直接去这个地址。',
    'Content-Type': '标记正文格式。application/sdp 表示正文记录媒体协商参数。',
    'Content-Length': '从空行之后开始，按 UTF-8 字节计数。每个换行按回车加换行两个字节计入。',
    '空行': '空行隔开头域和正文。空行自身不计入正文长度。无正文时仍保留这个分隔。',
    SDP: 'v 是版本，o 是会话来源，s 是会话名，c 是连接地址，t 是时间，m 是媒体，a 描述属性。这里用 PCMU 音频。'
  };

  // 校验的是本次通话约定的字段值。头域名忽略大小写，重排不影响这份单跳样例。
  function inspect(text, expected) {
    const split = text.indexOf('\n\n');
    const head = (split < 0 ? text : text.slice(0, split)).split('\n');
    const body = split < 0 ? '' : text.slice(split + 2);
    const names = Object.keys(expected.headers);
    const found = new Set(), issues = [], labels = ['首行'];
    if (head[0].trim().replace(/[ \t]+/g, ' ') !== expected.start) {
      issues.push([0, '首行', expected.response ? '检查状态码和说明。' : '检查方法、目标地址和协议版本。']);
    }
    for (let i = 1; i < head.length; i++) {
      const colon = head[i].indexOf(':');
      const name = colon > 0 && names.find(k => k.toLowerCase() === head[i].slice(0, colon).trim().toLowerCase());
      if (!name) {
        labels.push('头域');
        issues.push([i, '头域', '检查字段名和英文冒号，删去样例以外的行。']);
        continue;
      }
      labels.push(name);
      if (found.has(name)) issues.push([i, name, '直连样例中这个字段只出现一次。']);
      found.add(name);
      const value = head[i].slice(colon + 1).trim();
      if (name === 'Content-Length') {
        if (!/^\d+$/.test(value) || Number(value) !== bytes(body)) issues.push([i, name, '长度和下方正文字节数不一致。']);
      } else if (value !== expected.headers[name]) issues.push([i, name, guide[name]]);
    }
    for (const name of names) {
      if (!found.has(name)) issues.push([head.length, name, '缺少这个字段，请在空行前补上。']);
    }
    if (split < 0) issues.push([head.length - 1, '空行', '需要连续两个换行把头域和正文隔开。']);
    else if (body !== expected.body) {
      issues.push([head.length + 1, '正文', expected.body ? '请保留本题 SDP，包括最后一个换行。' : '这条报文的空行后应当没有内容。']);
    }
    labels.push('空行');
    return { issues, labels, length: bytes(body) };
  }

  window.labs.sip = function (root) {
    const lab = document.createElement('div');
    lab.className = 'lab-sip';
    root.replaceChildren(lab);
    const drafts = tasks.map(t => t.draft), passed = new Set();
    let index = 0, completed = false;
    const at = selector => lab.querySelector(selector);
    const button = (title, action, parent) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.textContent = title;
      el.onclick = action;
      parent.append(el);
      return el;
    };

    function show(next, moveFocus = false) {
      index = next;
      const t = tasks[index], original = t.current;
      lab.innerHTML = `
        <div class="sp-steps" role="group" aria-label="选择报文练习"></div>
        <section class="sp-task">
          <div class="sp-title"><h3 tabindex="-1"></h3><a target="_blank" rel="noopener noreferrer"></a></div>
          <p></p>
        </section>
        <div class="sp-board">
          <div class="sp-side">
            <div class="sp-head"><strong>呼叫时序</strong><span></span></div>
            <div class="sp-trace">
              <div class="sp-peers"><b>小安</b><span>UDP 直连</span><b>小博</b></div>
              <div class="sp-arrows"></div>
            </div>
            <div class="sp-reference">
              <div class="sp-caption"><span></span><button type="button">字段导读</button></div>
              <div class="sp-fields"></div>
              <pre tabindex="0" aria-label="参考报文"></pre>
            </div>
          </div>
          <div class="sp-work">
            <div class="sp-editor">
              <div class="sp-head"><strong>修改报文</strong><button type="button" class="sp-reset">还原本题</button></div>
              <textarea aria-label="可编辑的 SIP 报文" autocorrect="off" autocapitalize="off" spellcheck="false" maxlength="4096"></textarea>
              <div class="sp-meta"><span class="sp-position"></span><span class="sp-size"></span></div>
            </div>
            <div class="sp-guide"><b></b><span></span></div>
            <div class="sp-actions">
              <button type="button" class="sp-run">校验报文</button>
              <button type="button" class="sp-hint" aria-expanded="false">看提示</button>
            </div>
            <p class="sp-tip" hidden></p>
            <div class="sp-result" role="status"></div>
            <details><summary>对照正确报文</summary><pre tabindex="0"></pre></details>
          </div>
        </div>
        <p class="sp-scope">本地练习只比对这通电话约定的报文，采用完整头域名、单行字段和固定示例值。两条路径分别演练，切换关卡保留本轮草稿。不会向网络发包。</p>`;
      tasks.forEach((task, i) => {
        const el = button(task.name, () => show(i, true), at('.sp-steps'));
        el.dataset.order = passed.has(i) ? '✓' : i + 1;
        if (i === next) el.setAttribute('aria-current', 'step');
        el.setAttribute('aria-label', `第 ${i + 1} 关 ${task.name}${passed.has(i) ? '，已通过' : ''}`);
      });
      at('h3').textContent = t.title;
      at('.sp-task p').textContent = t.prompt;
      at('a').textContent = 'RFC 3261 §' + t.ref;
      at('a').href = 'https://www.rfc-editor.org/rfc/rfc3261.html#section-' + t.ref;
      at('.sp-side .sp-head span').textContent = index < 2 ? '共同起点' : t.path === onCancel ? '结局一 · 取消' : '结局二 · 接通';
      const field = at('textarea');
      field.value = drafts[index];
      field.rows = Math.min(20, original.text.split('\n').length);
      at('details pre').textContent = original.text;
      at('.sp-tip').textContent = t.hint;

      let report = inspect(field.value, original);
      function selectPacket(item) {
        const draft = item === original;
        const pre = at('.sp-reference pre');
        const fields = at('.sp-fields');
        fields.hidden = !!item;
        pre.hidden = !item;
        at('.sp-caption button').hidden = !item;
        at('.sp-caption span').textContent = item ? (draft ? '当前草稿 · ' : '对照 · ') + item.label : '字段导读 · 点箭头查看报文';
        pre.textContent = item ? (draft ? field.value : item.text) : '';
        pre.scrollTop = 0;
        [...at('.sp-arrows').children].forEach((el, i) => el.setAttribute('aria-pressed', String(t.path[i] === item)));
        if (item) return;
        fields.replaceChildren();
        const entries = ['首行', ...Object.keys(original.headers), '空行'];
        if (original.body) entries.push('SDP');
        for (const name of entries) {
          button(name, () => {
            if (name === 'SDP') return locate(report.labels.length);
            const i = report.labels.indexOf(name);
            locate(i < 0 ? report.labels.length - 1 : i);
          }, fields);
        }
      }
      t.path.forEach(item => {
        const el = button(item.label, () => selectPacket(item), at('.sp-arrows'));
        el.className = (item.response ? 'sp-back' : 'sp-forward') + (item === original ? ' sp-active' : '');
        el.setAttribute('aria-label', `${item.response ? '小博给小安' : '小安给小博'} ${item.label}${item === original ? '，本题' : ''}`);
      });
      at('.sp-caption button').onclick = () => selectPacket();
      selectPacket(t.compare);

      function explain() {
        const row = field.value.slice(0, field.selectionStart).split('\n').length - 1;
        const name = report.labels[row] || (original.body ? 'SDP' : '空行');
        at('.sp-position').textContent = `第 ${row + 1} 行 · ${name}`;
        at('.sp-size').textContent = `正文 ${report.length} 字节 · CRLF`;
        at('.sp-guide b').textContent = name;
        at('.sp-guide span').textContent = guide[name] || '每行写一个头域，用英文冒号隔开字段名和值。';
      }

      function update() {
        drafts[index] = field.value;
        report = inspect(field.value, original);
        const selected = at('.sp-active[aria-pressed="true"]');
        if (selected) at('.sp-reference pre').textContent = field.value;
        at('.sp-run').textContent = '校验报文';
        at('.sp-result').replaceChildren();
        explain();
      }

      function locate(row) {
        const lines = field.value.split('\n');
        const i = Math.min(lines.length - 1, row);
        const start = lines.slice(0, i).reduce((sum, s) => sum + s.length + 1, 0);
        field.focus();
        field.setSelectionRange(start, start + lines[i].length);
        explain();
      }

      function check() {
        const result = at('.sp-result');
        result.replaceChildren();
        if (report.issues.length) {
          result.className = 'sp-result sp-errors';
          result.textContent = `有 ${report.issues.length} 处待修改，点下面的字段定位。`;
          for (const [row, name, why] of report.issues.slice(0, 5)) {
            button(`${name} · ${why}`, () => locate(row), result);
          }
          return;
        }
        passed.add(index);
        const step = at('[aria-current="step"]');
        step.dataset.order = '✓';
        step.setAttribute('aria-label', `第 ${index + 1} 关 ${t.name}，已通过`);
        result.className = 'sp-result sp-ok';
        result.textContent = `${passed.size === tasks.length ? '六关全部通过' : '本关通过'} · ${t.reason}`;
        const nextTask = tasks.findIndex((_, i) => i > index && !passed.has(i));
        const target = nextTask < 0 ? tasks.findIndex((_, i) => !passed.has(i)) : nextTask;
        if (target >= 0) button('下一关 · ' + tasks[target].name, () => show(target, true), result);
        else {
          button('从头再练', () => window.labs.sip(root), result);
          if (!completed) {
            completed = true;
            root.dispatchEvent(new CustomEvent('lab-done', { bubbles: true, detail: 'sip' }));
          }
        }
      }

      field.oninput = update;
      field.onselect = field.onclick = field.onkeyup = explain;
      at('.sp-run').onclick = check;
      at('.sp-reset').onclick = () => {
        field.value = t.draft;
        field.setSelectionRange(0, 0);
        field.scrollTop = 0;
        at('details').open = false;
        update();
        field.focus();
      };
      at('.sp-hint').onclick = event => {
        const tip = at('.sp-tip');
        tip.hidden = !tip.hidden;
        event.currentTarget.setAttribute('aria-expanded', String(!tip.hidden));
        event.currentTarget.textContent = tip.hidden ? '看提示' : '收起提示';
      };
      field.setSelectionRange(0, 0);
      explain();
      if (passed.has(index) && !report.issues.length) check();
      if (moveFocus) {
        at('h3').focus({ preventScroll: true });
        lab.scrollIntoView({ block: 'start' });
      }
    }
    show(0);
  };
})();

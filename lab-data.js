(() => {
  'use strict';

  const body = '二号门检查完毕';
  const jobs = [
    { name: '发文字', start: 'text', title: '“' + body + '”', size: new TextEncoder().encode(body).length + ' 字节 · UTF-8' },
    { name: '发照片', start: 'photo', title: '二号门检修记录.jpg', size: '2 MiB · 可选下载' }
  ];

  // 每一步的三个状态分别记录发送端能证明的事、服务侧动作和接收端实况。
  // 第三个状态不会自动复制给发送端，必须有对应的通知事件。
  const steps = {
    text: {
      state: ['待发送', '等待请求', '未收到'],
      event: '小林想让小周看到一句工单进展，还需要送达与已读回执。',
      question: '怎么发送这段短文字？',
      detail: '两人已在同一个 MCData 系统完成注册和授权。短数据服务叫 SDS，文件分发叫 FD。本例 SDS 信令面上限是 512 字节。',
      choices: [
        ['SDS · SIP MESSAGE', 'sip'],
        ['SDS · 媒体面', null, '本题只发一条独立短消息，内容不超过 512 字节，按配置走信令面。'],
        ['FD · 上传文件', null, '小林希望直接显示一句话。文件分发还要处理上传、通知和下载，适合下一张工单。']
      ]
    },
    sip: {
      state: ['待业务回执', '转发 MESSAGE', '已回 SIP 200'],
      event: '小周的终端向服务端回复 SIP 200 OK。此时还没收到显示指示。',
      question: '这条响应能证明什么？',
      detail: '这里观察的是小周终端发回的信令。小林另行请求了 DELIVERY AND READ，也就是送达和已读两类业务通知。',
      choices: [
        ['小周看过文字了', null, '此刻只能确定终端成功响应了 MESSAGE。终端可以在显示文字之前回复 SIP 200。'],
        ['终端接受了这条请求', 'clock']
      ]
    },
    clock: {
      state: ['待业务回执', '等待通知', '计时中'],
      event: '小周的客户端处理短消息，启动回执定时器 TDU1。',
      question: '选一个显示时机，看看回执发几次。',
      detail: 'TDU1 给客户端留出一小段合并回执的时间。这里取默认值 120 毫秒。按钮推进模拟时钟，无需真的等待。',
      choices: [
        ['60 毫秒时显示', 'combined'],
        ['到 120 毫秒仍没显示', 'delivered']
      ]
    },
    combined: {
      state: ['待业务回执', '合并回执在途', '已显示'],
      event: 'TDU1 尚未到期。客户端停表，把送达和已读合成一条 DELIVERED AND READ 通知。',
      question: '让这条通知到达小林。',
      detail: '小周那边已经显示，通知还在路上。先看两台终端现在各自知道什么。',
      choices: [['送达合并回执', 'read']]
    },
    delivered: {
      state: ['已送达', '转交 DELIVERED', '还未显示'],
      event: 'TDU1 到期，小周的客户端先发一条送达通知，小林已收到。',
      question: '这时工单能标记成已读吗？',
      detail: '系统只能凭到手的证据更新状态。未收到 READ 时，小林看不到小周屏幕上的实际情况。',
      choices: [
        ['直接标已读', null, '定时器到期只触发送达通知。还要等终端显示消息，再等已读通知回来。'],
        ['让小周打开消息', 'opening']
      ]
    },
    opening: {
      state: ['已送达', 'READ 在途', '已显示'],
      event: '终端收到显示指示，单独发送 READ 通知。',
      question: '回执晚到时，小林看到的状态有什么变化？',
      detail: '注意左边仍然是已送达。这段延迟可以是真实网络中消息在传输或排队。',
      choices: [['让 READ 到达小林', 'read']]
    },
    read: {
      state: ['已读回执到达', '已转交通知', '已显示'],
      event: '这条消息有了已显示的证据。它不能证明小周理解了文字或完成了复核。',
      question: '如果改发 800 字节的独立 SDS，应该走哪条路？',
      detail: '本例 SDS 总上限设为 4 KiB，信令面上限设为 512 字节。数据仍属于短消息业务，其他传输控制条件都满足。',
      choices: [
        ['仍用 SIP MESSAGE 装正文', null, '800 超过信令面的 512 字节限制，不能继续把这段独立 SDS 的正文放在信令面。'],
        ['自动改成文件分发', null, '超出信令面上限只改变本例 SDS 的传输方式，业务仍是 SDS。'],
        ['INVITE 协商 MSRP 传输', 'textEnd']
      ]
    },
    textEnd: {
      state: ['已读回执到达', '已转交通知', '已显示'],
      event: '原工单完成。刚才的 800 字节假设会改用媒体面，通过 MSRP 传递短消息正文。',
      question: '已分清信令响应和业务回执',
      detail: '回放时换一种显示时机，比较一次合并回执和两次分开发送。两条路径都以显示指示作为已读依据。',
      end: true
    },
    photo: {
      state: ['待发送', '等待请求', '未收到'],
      event: '小林要发送一张照片，让小周自行决定是否下载，还希望收到下载完成报告。',
      question: '该选哪种业务？',
      detail: '同样是网内一对一。本例 SDS 总上限为 4 KiB，FD 文件上限为 10 MiB。本次文件分发采用 HTTP。',
      choices: [
        ['FD · HTTP 上传照片', 'uploaded'],
        ['SDS · 媒体面发照片', null, '照片大小已经超过本例 SDS 的业务上限。小周还需要自行决定何时下载，适合用文件分发。'],
        ['SIP MESSAGE 直接装照片', null, '这张照片超过本例短消息限制。采用 HTTP 文件分发时，信令消息只需传递文件地址等信息。']
      ]
    },
    uploaded: {
      state: ['取得文件地址', '已存照片', '尚未通知'],
      event: '小林用 HTTP POST 上传照片。内容服务器回 201 Created，在 Location 中给出文件地址。',
      question: '怎样让小周知道有照片？',
      detail: '目前只有服务器保存了文件。小林在本次 FD 请求里要求下载完成报告，允许小周自己决定是否下载。',
      choices: [
        ['按 201 标为已下载', null, '201 对应小林的上传。小周连文件地址都还没有收到。'],
        ['用 SIP MESSAGE 发 FD 请求', 'offered']
      ]
    },
    offered: {
      state: ['待对方决定', '转发文件地址', '收到下载邀请'],
      event: '小周终端回 SIP 200，提示有可下载的照片，启动定时器 TDU2。',
      question: '你扮演小周，现在如何处理？',
      detail: '本次采用非强制下载。TDU2 默认 60 秒，控制是否还能通知对方“稍后处理”。照片仍在内容服务器上。',
      choices: [
        ['马上接受', 'accepted'],
        ['计时内选稍后', 'deferred'],
        ['拒绝下载', 'rejected'],
        ['等 60 秒不操作', 'elapsed']
      ]
    },
    deferred: {
      state: ['已收到延期通知', '转交延期通知', '决定稍后处理'],
      event: '小周在 TDU2 到期前选择稍后。客户端停止计时，向小林报告延期。',
      question: '过了一会儿，小周再作决定。',
      detail: '延期和拒绝含义不同。小林已经知道小周打算稍后处理，还没有下载完成的证据。',
      choices: [['现在接受', 'accepted'], ['改为拒绝', 'rejected']]
    },
    elapsed: {
      state: ['待对方决定', '没有新通知', 'TDU2 到期'],
      event: 'TDU2 到期本身不触发任何动作。小林没收到延期通知，也没收到拒绝通知。',
      question: '现在还能做什么？',
      detail: '这条下载邀请仍可接受或拒绝。',
      choices: [
        ['现在接受', 'accepted'],
        ['现在拒绝', 'rejected'],
        ['再选稍后', null, 'TDU2 已经到期，此时点稍后不会触发延期通知。']
      ]
    },
    accepted: {
      state: ['已收到接受通知', '处理 HTTP GET', '请求下载'],
      event: '小周发出接受通知，随后客户端向内容服务器发送 HTTP GET。小林已得知小周同意下载。',
      question: '让内容服务器返回一种结果。',
      detail: '文件数据走 HTTP。此时即使接受通知已到，下载也可能因接收策略而失败。',
      choices: [['200 和完整文件', 'downloaded'], ['策略拒绝 · 403', 'blocked']]
    },
    rejected: {
      state: ['已收到拒绝通知', '转交拒绝通知', '不下载'],
      event: '小周明确拒绝。客户端发出拒绝通知，这次不再向内容服务器请求文件。',
      question: '这条分支到此结束',
      detail: '小林可以把这次请求标为对方拒绝。回放同一份邀请，观察选择接受后会多出哪两步。',
      choices: [['回到收到邀请时', 'offered']]
    },
    blocked: {
      state: ['只有接受通知', 'HTTP 403', '下载失败'],
      event: '内容服务器按接收策略拒绝了小周的 GET。本次没有完整文件，也没有下载完成通知。',
      question: '小林能从“接受”推断成功吗？',
      detail: '小周能直接看到 403。小林只有早先的接受通知，不能从缺少完成报告反推出具体失败原因。回放成功路径做对照。',
      choices: [['回到 GET 前再选结果', 'accepted']]
    },
    downloaded: {
      state: ['只有接受通知', '完成报告在途', '已下载'],
      event: '小周收到 HTTP 200 和完整照片。因为小林请求了报告，客户端另发下载完成通知。',
      question: '小林依据什么把工单标为已下载？',
      detail: 'GET 的 HTTP 响应发给小周。小林这边的通知要经过 MCData 服务转交。',
      choices: [
        ['收到对应的 FD 完成通知', 'fileEnd'],
        ['早先的 SIP 200', null, '那条响应确认的是文件分发请求。即便后来拒绝下载，当时的 SIP 200 也一样存在。'],
        ['看到照片上传成功', null, '上传和下载是两次不同的 HTTP 操作。第一次完成时，小周甚至没有收到邀请。']
      ]
    },
    fileEnd: {
      state: ['已确认下载', '已转交完成报告', '已下载'],
      event: '小林收到与本次文件分发匹配的下载完成报告。小周已取得文件，是否查看照片还需另外确认。',
      question: '已区分上传、通知、接受和下载',
      detail: '回放时试试拒绝、超时或 HTTP 403。即使每次发送邀请都收到了 SIP 200，工单的最后状态仍会不同。',
      end: true
    }
  };

  const people = [
    ['小林', '发送端记录', '<path d="M3 4h18v13H3zM3 4l9 7 9-7M9 21h6"/>'],
    ['服务侧', '当前动作', '<rect x="3" y="3" width="18" height="7" rx="2"/><rect x="3" y="14" width="18" height="7" rx="2"/><path d="M7 7h2m-2 10h2"/>'],
    ['小周', '接收端实况', '<rect x="5" y="2" width="14" height="20" rx="3"/><path d="M10 18h4M9 5h6"/>']
  ];

  window.labs.data = function (root) {
    const lab = document.createElement('section');
    lab.className = 'lab-data';
    lab.setAttribute('aria-label', 'MCData 检修工单');
    root.replaceChildren(lab);
    lab.innerHTML = `
      <div class="fd-nav" role="group" aria-label="切换工单"></div>
      <div class="fd-frame">
        <div class="fd-bar"><h3></h3><span></span><button type="button">重置本题</button></div>
        <div class="fd-people">${people.map(([who, view, icon]) => `
          <div>
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${icon}</svg>
            <b>${who}</b><small>${view}</small><strong></strong>
          </div>`).join('')}</div>
        <div class="fd-event" role="status"></div>
      </div>
      <div class="fd-turn">
        <h4 tabindex="-1"></h4>
        <p class="fd-detail"></p>
        <div class="fd-choices"></div>
        <p class="fd-feedback" role="status"></p>
      </div>
      <details class="fd-log"><summary></summary><ol></ol></details>
      <details>
        <summary>实验配置与标准原文</summary>
        <p>地铁检修一组的两个人单独通信。文字面向用户显示，照片采用可选下载。模拟器把 SIP 核心网、MCData 业务和内容存储合并在中间一列，按关键事件推进。点按钮不会发送真实请求。</p>
        <p>容量是本题设置的示例值。传输控制先检查业务上限，再为独立 SDS 选择传输方式。TDU1、TDU2 采用标准默认值，实际可配置。</p>
        <p>Release 19 的业务流程见 <a target="_blank" rel="noopener noreferrer" href="https://www.etsi.org/deliver/etsi_ts/123200_123299/123282/19.10.00_60/ts_123282v191000p.pdf">TS 23.282 V19.10.0</a> §7.4.2.2、§7.5.2.4。终端行为见 <a target="_blank" rel="noopener noreferrer" href="https://www.etsi.org/deliver/etsi_ts/124200_124299/124282/19.08.00_60/ts_124282v190800p.pdf">TS 24.282 V19.8.0</a> §9.2.1、§9.2.2.2.2、§10.2.1–4、§11.1、§12.2.1.1 和表 F.2.3-1。</p>
      </details>`;

    const at = selector => lab.querySelector(selector);
    const path = jobs.map(job => [job.start]);
    const done = new Set();
    let index = 0;

    function addButton(parent, label, action) {
      const el = document.createElement('button');
      el.type = 'button';
      el.textContent = label;
      el.onclick = action;
      parent.append(el);
      return el;
    }

    const tabs = jobs.map((job, i) => addButton(at('.fd-nav'), job.name, () => {
      index = i;
      draw();
    }));

    function draw() {
      const log = path[index];
      const key = log[log.length - 1];
      const step = steps[key];
      const job = jobs[index];
      tabs.forEach((el, i) => {
        el.textContent = `${done.has(i) ? '✓' : '0' + (i + 1)}  ${jobs[i].name}`;
        el.setAttribute('aria-pressed', String(i === index));
      });
      at('h3').textContent = job.title;
      at('.fd-bar span').textContent = job.size;
      lab.querySelectorAll('.fd-people strong').forEach((el, i) => el.textContent = step.state[i]);
      lab.dataset.mode = step.end ? 'done' : ['blocked', 'rejected'].includes(key) ? 'stop' : 'running';
      at('.fd-event').textContent = step.event;
      at('h4').textContent = step.question;
      at('.fd-detail').textContent = step.detail;
      at('.fd-feedback').textContent = '';
      at('.fd-log summary').textContent = `回看本题经过 · ${log.length} 步`;
      at('ol').replaceChildren(...log.map(name => {
        const row = document.createElement('li');
        row.textContent = steps[name].event;
        return row;
      }));
      const panel = at('.fd-choices');
      panel.replaceChildren();
      if (step.end) {
        if (done.size === jobs.length) {
          addButton(panel, '两题已通过 · 从头再练', () => window.labs.data(root));
        } else {
          addButton(panel, '去做另一题 · ' + jobs[1 - index].name, () => tabs[1 - index].click());
        }
        addButton(panel, '换个分支重试', reset);
        return;
      }
      for (const [label, target, message] of step.choices) {
        addButton(panel, label, () => {
          if (!target) {
            at('.fd-feedback').textContent = message;
            return;
          }
          // 回放时撤销失败分支，让过程记录只对应当前这一次假设。
          const back = log.indexOf(target);
          if (back >= 0) log.splice(back + 1);
          else log.push(target);
          const first = steps[target].end && !done.has(index);
          if (first) done.add(index);
          draw();
          at('h4').focus({ preventScroll: true });
          if (first && done.size === jobs.length) {
            root.dispatchEvent(new CustomEvent('lab-done', { bubbles: true, detail: 'data' }));
          }
        });
      }
    }

    function reset() {
      path[index] = [jobs[index].start];
      draw();
    }

    at('.fd-bar button').onclick = reset;
    draw();
  };
})();

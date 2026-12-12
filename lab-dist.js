(() => {
  "use strict";

  const paths = {
    phone: '<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M10 5h4M11 19h2"/>',
    gateway: '<rect x="3" y="9" width="18" height="6" rx="2"/><path d="M8 9V4m-3 2 3-3 3 3m5 9v5m-3-2 3 3 3-3M7 12h1m3 0h1"/>',
    pod: '<rect x="3" y="3" width="18" height="7" rx="2"/><rect x="3" y="14" width="18" height="7" rx="2"/><path d="M7 6.5h.5m3 0h.5M7 17.5h.5m3 0h.5"/>',
    table: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0"/>',
    reset: '<path d="M4 10a8 8 0 1 1 .8 6M4 4v6h6"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.5"/>',
    good: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    warn: '<path d="M10.3 4a2 2 0 0 1 3.4 0l8 14a2 2 0 0 1-1.7 3H4a2 2 0 0 1-1.7-3zM12 9v4m0 4v.1"/>',
    next: '<path d="M4 12h16m-6-6 6 6-6 6"/>'
  };

  function icon(name) {
    return `<svg class="ds-icon" aria-hidden="true" viewBox="0 0 24 24">${paths[name]}</svg>`;
  }

  // 每个实验独立保存进度. 对照操作总从同一个现场回放, 上一轮的结果不带进下一轮.
  const experiments = [
    {
      name: "扩容与重传",
      goal: "同一份 INVITE，扩容后会再响一次吗？",
      run: expansion,
      basis: `<p>本例用最高随机权重哈希（HRW）给每个候选节点打分，分高者胜。下面是独立的选路练习。勾选 C，再取消 A，看看两通电话的结果有何不同。</p>
        <div class="ds-picker" role="group" aria-label="可接新呼叫的节点">
          <label><input type="checkbox" value="A" checked>Pod A</label>
          <label><input type="checkbox" value="B" checked>Pod B</label>
          <label><input type="checkbox" value="C">Pod C</label>
        </div>
        <table><thead><tr><th>Call-ID</th><th>A</th><th>B</th><th>C</th><th>选中</th></tr></thead>
          <tbody aria-live="polite"></tbody></table>
        <p>先算 Call-ID 的 SHA-256，再把摘要和节点名拼接，计算一次 SHA-256。表中两组样本只看首字节就能分出高低。未参与的节点用横线表示。</p>
        <p>Call-ID 用来选节点。收到带标准分支号的 INVITE 时，实例还要核对顶层 Via 的 branch、sent-by 和方法来匹配事务。对照中换入口且没有共享选路记录，是特意构造的失误。</p>
        <p>进一步阅读 RFC 3261 §16.11、§17.2。</p>`
    },
    {
      name: "排空与缩容",
      goal: "让 A 下线，同时保住正在通话的 C102。",
      run: draining,
      basis: `<p>这里模拟集群协调器先把 A 从新呼叫候选里摘掉，同时保留到 A 的专用地址。原型的 gRPC 精确路由允许直达还在服务的原进程。只靠普通 Service 摘除端点，无法同时保证这两件事。</p>
        <p>实验假设只有图中的通话，且没有未完成的其他工作。实际要等 <code>WaitDrained</code> 完成再删 Pod。如果给宿主的关闭预算只有 30 秒，超时仍会关闭，长通话需要提前开始排空。</p>
        <p>下载课程仓库后可运行 <code>go run -mod=readonly ./sip/examples/distributed</code> 查看同类演示。</p>`
    },
    {
      name: "同名重启",
      goal: "同一个节点名，能接着操作上一通电话吗？",
      run: restart,
      basis: `<p>集群内部的 gRPC 对话 Contact 带节点标识和进程代次。图中的“第 1 代”和“第 2 代”是两个不同进程标识的简称。旧代次不匹配时，框架返回 gRPC 的 <code>FailedPrecondition</code>，请求不会进入新进程的业务处理器。</p>
        <p>CallKey 只能在原运行时找回呼叫。接管还涉及两端序号、路由集、通话状态和在途动作。这里观察的是信令控制，媒体是否继续取决于独立的媒体路径。</p>
        <p>进一步阅读 RFC 3261 §12.2.2，或运行本课程的同名重启测试。</p>`
    },
    {
      name: "接入中断",
      goal: "连接断了和整台接入机宕了，结果一样吗？",
      run: flows,
      basis: `<p>同一个终端 8001 支持 SIP Outbound，用相同的 +sip.instance 和不同的 reg-id 注册两次。代理查询共享位置表，按优先级先选一条 Path，接入机再用其中的令牌找到自己持有的连接（Flow）。</p>
        <p>本案例把同一终端的其他 Flow 列作 430 后的串行备用。节点完全失联时，传输错误或超时需要另行处理。这个实验演示新来电投递，已接通电话不会因此自动迁移。</p>
        <p>进一步阅读 RFC 5626 §5.3.1 和 §7，区分连接失效与备用目标选择。</p>`
    }
  ];

  window.labs ||= {};
  window.labs.dist = function (root) {
    const lab = document.createElement("div");
    lab.className = "lab-dist";
    lab.innerHTML = `
      <div class="ds-nav" role="group" aria-label="选择故障实验"></div>
      <div class="ds-experiment">
        <div class="ds-top">
          <div class="ds-progress"></div>
          <button type="button" data-ds="reset" class="ds-reset">${icon("reset")}重置本关</button>
          <strong class="ds-goal"></strong>
        </div>
        <div class="ds-map" role="group" aria-label="当前集群和信令路径"></div>
        <div class="ds-feedback" role="status" aria-atomic="true"></div>
        <div class="ds-actions"></div>
        <details><summary>查看原理和设计依据</summary><div class="ds-basis"></div></details>
      </div>`;
    root.replaceChildren(lab);

    const get = selector => lab.querySelector(selector);
    const sessions = experiments.map(freshSession);
    let index = 0;
    let notified = false;

    function freshSession() {
      return { step: 0, seen: new Set(), last: "", done: false };
    }

    function render(focusKey) {
      const session = sessions[index];
      const exercise = experiments[index];
      const scene = exercise.run(session);
      session.done ||= scene.done === true;
      const count = sessions.filter(item => item.done).length;
      const allDone = count === experiments.length;
      get(".ds-nav").innerHTML = experiments.map(({ name }, i) =>
        `<button type="button" data-ds="tab-${i}" aria-pressed="${index === i}">
          ${sessions[i].done ? `<span aria-label="已完成">${icon("good")}</span>` : `<span>${i + 1}</span>`}${name}
        </button>`).join("");
      get(".ds-progress").textContent = `离线推演 · 已完成 ${count} / ${experiments.length} 关`;
      get(".ds-goal").textContent = exercise.goal;
      get(".ds-map").innerHTML = topology(scene);

      const feedback = get(".ds-feedback");
      feedback.dataset.tone = scene.tone;
      feedback.innerHTML = `${icon(scene.tone)}<div><strong>${scene.title}</strong><p>${scene.explain}</p></div>`;
      const actions = scene.actions.map(([id, label]) => {
        const seen = session.seen.has(id);
        return `<button type="button" data-ds="${id}" class="${seen ? "ds-tested" : ""}">
          ${seen ? icon("good") : ""}${label}</button>`;
      });
      if (session.done) {
        if (allDone) actions.push(`<span class="ds-finish">${icon("good")}四关都已完成</span>`);
        else actions.push(`<button type="button" data-ds="next">下一关${icon("next")}</button>`);
      }
      get(".ds-actions").innerHTML = actions.join("");
      const basis = get(".ds-basis");
      if (basis.dataset.experiment !== exercise.name || focusKey === "reset") {
        basis.parentElement.open = false;
        basis.dataset.experiment = exercise.name;
        basis.innerHTML = exercise.basis;
        if (index === 0) {
          get("summary").textContent = "动手试算节点分数，查看设计依据";
          get(".ds-picker").onchange = () => scoreTable(basis);
          scoreTable(basis);
        } else get("summary").textContent = "查看原理和设计依据";
      }
      if (focusKey) {
        const focus = get(`[data-ds="${focusKey}"]`) || get(".ds-actions button") || get(".ds-reset");
        focus.focus({ preventScroll: true });
      }
      if (allDone && !notified) {
        notified = true;
        root.dispatchEvent(new CustomEvent("lab-done", { bubbles: true, detail: "dist" }));
      }
    }

    lab.addEventListener("click", event => {
      const button = event.target.closest("button[data-ds]");
      if (!button) return;
      const key = button.dataset.ds;
      const session = sessions[index];
      if (key.startsWith("tab-")) index = Number(key.slice(4));
      else if (key === "reset") sessions[index] = freshSession();
      else if (key === "next") {
        do { index = (index + 1) % sessions.length; } while (sessions[index].done);
      } else if (key === "advance") session.step++;
      else {
        session.last = key;
        session.seen.add(key);
      }
      render(key === "next" ? `tab-${index}` : key);
      if (key === "next") get(".ds-nav").scrollIntoView({ block: "nearest" });
    });
    render();
  };

  // 取 SHA256(SHA256(Call-ID) || 节点名) 首字节.
  function scoreTable(basis) {
    const rows = { C102: [187, 84, 212], C101: [196, 15, 121] };
    const candidates = [...basis.querySelectorAll("input")];
    basis.querySelector("tbody").innerHTML = Object.entries(rows).map(([id, scores]) => {
      const visible = scores.map((value, i) => candidates[i].checked ? value : -1);
      const best = Math.max(...visible);
      const winner = best < 0 ? "无可用" : candidates[visible.indexOf(best)].value;
      const cells = visible.map(value => `<td>${value < 0 ? "—" : value}</td>`).join("");
      return `<tr><th scope="row">${id}</th>${cells}<td><strong>${winner}</strong></td></tr>`;
    }).join("");
  }

  // 右上角始终是向下游发信令的入口. 目录只返回地址, 不转发 SIP 消息.
  function topology(scene) {
    const { origin, ingress, nodes, active, tone, via, link } = scene;
    const source = (name, note, image) => `<div class="ds-point">${icon(image)}
      <div><strong>${name}</strong><span>${note}</span></div></div>`;
    const head = `<div class="ds-head">${source(...origin)}
      <div class="ds-hop ${scene.reply ? "ds-reply" : ""}">${via}<i></i></div>${source(...ingress)}</div>`;
    const wires = nodes.map((_, i) => {
      const end = (i + 0.5) * 100 / nodes.length;
      const bend = Math.sign(end - 76) * Math.min(3, Math.abs(end - 76) / 2);
      const d = `M76 0 V6 Q76 16 ${76 + bend} 16 H${end - bend} Q${end} 16 ${end} 26 V39`;
      return `<path d="${d}" class="${i === active ? "ds-current" : ""}"/>`;
    });
    if (active >= 0) wires.push(wires.splice(active, 1)[0]);
    const cards = nodes.map(([name, status, detail, kind], i) =>
      `<div class="ds-pod ${i === active ? "ds-target" : ""}" data-state="${kind || "on"}">
        <strong>${icon("pod")}${name}</strong><span>${status}</span><small>${detail}</small></div>`).join("");
    return `${head}<div class="ds-branches" data-tone="${tone}">
      <svg class="ds-wires" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">${wires.join("")}</svg>
      <div class="ds-nodes">${cards}</div>
      <div class="ds-caption">${link}</div>
    </div>`;
  }

  function expansion({ step, last, seen }) {
    const sent = step > 0;
    const expanded = step > 1;
    const alternative = last === "rehash";
    const scene = {
      origin: ["小林", last === "pinned" ? "已收到 180" : sent ? "等待响应" : "待呼叫", "phone"], via: "UDP",
      ingress: alternative ? ["入口 E2", "没有原事务", "gateway"] : ["入口 E1", sent ? "已记住 A" : "等待请求", "gateway"],
      nodes: [
        ["Pod A", sent ? "正在振铃" : "可接新呼叫", sent ? "C102" : "空闲"],
        ["Pod B", "可接新呼叫", "空闲"],
        ["Pod C", expanded ? (alternative ? "可能再响" : "可接新呼叫") : "尚未扩容", expanded ? (alternative ? "C102" : "空闲") : "待加入", expanded ? "" : "off"]
      ],
      active: alternative ? 2 : sent && !last ? 0 : -1,
      tone: "info", link: expanded ? "按当前名单重算 C102 → C" : "可选节点 A、B",
      title: "从两台后端开始",
      explain: "小林用 UDP 拨打客服电话。入口会按这通电话的编号（Call-ID）选择一台后端。先发出编号为 C102 的请求。",
      actions: [["advance", "发送 INVITE"]]
    };
    if (!sent) return scene;
    if (!expanded) return { ...scene,
      title: "A 已振铃，主叫还没听到回音",
      explain: "假设入口 E1 发给主叫的临时响应都丢了，包括 180 Ringing。主叫准备重传同一份 INVITE。趁它还没发出，先加一台后端。",
      actions: [["advance", "扩容，加入 Pod C"]]
    };
    scene.actions = [["pinned", "回原入口重传"], ["rehash", "换入口重新选"]];
    scene.done = seen.has("pinned") && seen.has("rehash");
    if (!last) return { ...scene,
      title: "名单变了，旧事务还在 E1",
      explain: "假如现在重新算一次，C102 的赢家会变成 C。试试下面两条路径，每次都从同一时刻回放。"
    };
    if (alternative) return { ...scene, tone: "warn",
      title: "换入口重算，可能重复振铃",
      explain: "E2 没见过这份请求，按新名单把它交给 C。C 查不到 A 内存里的记录，可能又发起一次呼叫。单靠 Call-ID 哈希无法消除这次重复。"
    };
    return { ...scene, tone: "good", reply: true, link: "E1 重发 180 → 小林 · 后端没有新增请求",
      title: "原入口认出了重传",
      explain: "有状态入口 E1 匹配到原来的事务，直接重发缓存的 180。A 继续振铃，C 没收到这通电话。"
    };
  }

  function draining({ step, last }) {
    const removed = step === 5;
    const ended = step >= 4;
    const preview = last === "force" && !ended;
    const advance = ["让 A 排空", "拨出新呼叫 C101", "在 C102 中发 INFO", "发 BYE 挂断 C102", "缩容，移除 A"];
    const actions = removed ? [] : [["advance", advance[step]]];
    if (!ended) actions.push(["force", "预演直接删除 A"]);
    const scene = {
      origin: ["服务目录", step === 0 && !preview ? "新呼叫选 A、B" : "新呼叫只选 B", "table"], via: "地址",
      ingress: ["呼叫入口", preview ? "强删预演" : step === 2 ? "新呼叫 C101" : ended ? "C102 已结束" : "原通话 C102", "gateway"],
      nodes: [
        ["Pod A", preview || removed ? "已移除" : step === 0 ? "服务中" : "排空中", preview ? "C102 失联" : removed ? "已缩容" : ended ? "已空闲" : "C102 通话中", preview || removed ? "off" : step ? "drain" : ""],
        ["Pod B", "服务中", step >= 2 ? "C101 通话中" : "空闲"]
      ],
      active: preview ? 0 : [0, -1, 1, 0, 0, -1][step],
      tone: "info", link: ended ? "A 已无活跃通话" : "C102 的对话地址 → A · 第 1 代",
      title: "入口已把 C102 接到 A",
      explain: "把 A 从两台后端中撤掉。你可以先预演直接删除的后果，或先停止给它分配新呼叫。",
      actions, done: removed
    };
    if (preview) return { ...scene, tone: "warn", title: "A 带着 C102 的控制状态一起消失了",
      explain: "移除 Pod 会销毁进程内存。B 仍能接新电话，却找不到 C102 的对话。回到删除前，先让 A 处理完旧通话。",
      actions: [["undo", "回到删除前"]]
    };
    if (step === 0) return scene;
    if (step === 1) return { ...scene,
      title: "A 停接新电话，旧地址仍然可达",
      explain: "排空意味着把两件事分开。入口给新呼叫选后端时跳过 A，按已有对话地址找 A 时仍能连上。现在拨一通新电话。"
    };
    if (step === 2) return { ...scene,
      title: "新呼叫去了 B，C102 还在 A",
      explain: "假设新呼叫已经接通。现在用旧通话发一条 INFO 消息，看看它会不会也跟着去 B。"
    };
    if (step === 3) return { ...scene, tone: "good",
      title: "A 收到 INFO，返回 200 OK",
      explain: "这条消息属于已有对话，沿对话地址精确回到原进程。现在结束 C102，让 A 把最后一通电话处理完。"
    };
    if (!removed) return { ...scene, tone: "good",
      title: "BYE 已完成，A 排空了",
      explain: "A 已响应挂断，图中也没有其他待办。协调器等到排空完成，现在可以删掉 A。"
    };
    return { ...scene, tone: "good", title: "集群从两台缩到一台",
      explain: "C102 正常结束，C101 仍在 B。要保住长通话，就得在删除 Pod 前预留排空时间。"
    };
  }

  function restart({ step, last, seen }) {
    const down = step === 1;
    const restarted = step === 2;
    const current = last === "new";
    const scene = {
      origin: ["实例目录", down ? "A 已失联" : restarted ? "A · 第 2 代" : "A · 第 1 代", "table"], via: "代次",
      ingress: ["呼叫入口", current ? "新呼叫 C101" : "原通话 C102", "gateway"],
      nodes: [
        ["Pod A", down ? "进程退出" : restarted ? "第 2 代" : "第 1 代", !step ? "C102 通话中" : down ? "内存已丢失" : current ? "C101 通话中" : "无 C102", down ? "off" : ""],
        ["Pod B", "第 1 代", "空闲"]
      ],
      active: step === 0 || current ? 0 : -1, tone: "info",
      link: current ? "C101 新建对话 → A · 第 2 代" : "C102 保存的地址 → A · 第 1 代",
      title: "C102 刚在 A 接通",
      explain: "对话地址记着节点名 A 和当前进程的身份。试一次意外宕机，跳过上一关的排空步骤。",
      actions: [["advance", "让 A 宕机"]]
    };
    if (!step) return scene;
    if (down) return { ...scene, tone: "warn", title: "C102 的原进程已经消失",
      explain: "A 内存里的对话、序号和定时器都丢了。让新进程继续使用节点名 A，再试着操作这通电话。",
      actions: [["advance", "用原名重启 A"]]
    };
    scene.actions = [["old", "给 C102 发 INFO"], ["new", "新呼叫 C101"]];
    scene.done = seen.has("old") && seen.has("new");
    if (!last) return { ...scene, title: "A 又上线了，进程代次已经改变",
      explain: "从这个重启后的时刻分别回放两种请求，比较旧对话地址和新呼叫各自找的是谁。"
    };
    if (!current) return { ...scene, tone: "warn", title: "旧通话被拒绝 · FailedPrecondition",
      explain: "原地址指定第 1 代，目录里已经是第 2 代。框架在投递前发现不匹配，避免让新进程误接旧命令。"
    };
    return { ...scene, tone: "good", title: "新呼叫正常接通",
      explain: "C101 可以选择当前的 A。它建立了自己的对话，旧通话 C102 的控制状态仍然丢失。"
    };
  }

  function flows({ step, last, seen }) {
    const registered = step > 0;
    const down = last === "edge";
    const fallback = last === "backup";
    const scene = {
      origin: ["共享位置表", registered ? "8001 · 2 条登记" : "尚未登记", "table"], via: "路径",
      ingress: ["呼叫代理", last ? "呼叫 8001" : "等待来电", "gateway"],
      nodes: [
        ["接入 E1", down ? "节点宕机" : last ? "F1 已断开" : registered ? "F1 已连接" : "等待连接", "首选路径", down || last ? "off" : ""],
        ["接入 E2", registered ? "F2 已连接" : "等待连接", fallback ? "8001 振铃" : "备用路径"]
      ],
      active: fallback ? 1 : last ? 0 : -1, tone: "info",
      link: registered ? "Path 1 → E1 · Path 2 → E2" : "同一部终端 8001 · 支持 SIP Outbound",
      title: "让一部手机同时连两台接入机",
      explain: "位置表记录去哪里找手机。真正能给手机发消息的连接叫 Flow，由接入机自己持有。先建立两条连接并注册。",
      actions: [["advance", "注册两条 Flow"]]
    };
    if (!registered) return scene;
    scene.done = seen.has("edge") && seen.has("backup");
    scene.actions = [["link", "只断 F1 再呼叫"], ["edge", "关掉 E1 再呼叫"]];
    if (!last) return { ...scene, title: "两条登记都在有效期内",
      explain: "两种故障都从这个时刻单独回放。代理先按位置表找 E1，观察它能不能明确回复失败原因。"
    };
    if (down) return { ...scene, tone: "warn", title: "整台 E1 宕机，没人能回 430",
      explain: "位置表仍有两条登记。此时可能遇到连接失败或超时，不能指望只匹配 430 的备用策略自动触发。"
    };
    if (!fallback) return { ...scene, tone: "warn", title: "E1 还活着，回复 430 Flow Failed",
      explain: "E1 收到请求，确认本机已找不到 F1。代理拿到明确的 430，可以改试同一部手机的另一条登记。",
      actions: [["backup", "继续，改走 E2"]]
    };
    return { ...scene, tone: "good", title: "E2 用 F2 把电话送到了手机",
      explain: "同一个终端先试一条路径，出现 430 后再试另一条。共享的是登记信息，F2 一直由 E2 持有。"
    };
  }
})();

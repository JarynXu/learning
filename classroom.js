'use strict';

const $ = (selector, el = document) => el.querySelector(selector);
const $$ = (selector, el = document) => [...el.querySelectorAll(selector)];
const esc = text => String(text).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad = n => String(n).padStart(2,'0');
const clock = sec => Math.floor(sec/60)+':'+pad(Math.floor(sec%60));
const groups = {
  sip: ['SIP 入门','从拨号到挂断','沿着一通电话读报文，分清事务、对话和语音，看看手机换网后怎样接到来电。','phone'],
  dist: ['分布式 SIP','从单机到集群','给集群扩容，排空旧节点，再让接入进程重启。哪些状态能共享，哪些得留在原地？','nodes'],
  mcx: ['MCX 基础','Release 19 架构','跟着地铁检修一组上班，依次弄懂身份、注册、业务授权和组附着。','radio'],
  flow: ['MCX 实战','从组呼到业务落地','试一次按键对讲，跟踪话权、视频和文件传输，最后把组呼接到分布式架构上。','mic']
};
const labInfo = {
  sip:['报文实验台','phone','改写一通电话的 SIP 报文，比较振铃时取消和接通后挂断。','sip-03'],
  dist:['集群故障沙盘','nodes','给系统扩容、排空或断开连接。试着让旧通话回到正确的进程。','dist-02'],
  mcx:['MCPTT 对讲','mic','扮演检修一组的两名同事。让小周迟到入会，再和小林轮流发言。','flow-02'],
  data:['MCData 工单','file','用一条文字和一张检修照片，判断对方收到、读过和下载完成的区别。','flow-05']
};
const icons = {
  home:'M3 10 12 3l9 7v10H3Z M9 20v-7h6v7',
  lab:'M9 3h6M10 3v7L4 19q-1 2 2 2h12q3 0 2-2L14 10V3M8 14h8M10 17h.3M14 18h.3',
  book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1V20',
  record:'M4 20v-6m6 6V9m6 11v-8m5 8V4',
  phone:'M5 3h4l1 5-2 2q1 4 6 6l2-2 5 1v4q0 2-3 2Q5 19 3 6q0-3 2-3Z',
  nodes:'M9 3h6v5H9ZM3 16h6v5H3Zm12 0h6v5h-6ZM12 8v4M6 16v-4h12v4',
  mic:'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0ZM5 11a7 7 0 0 0 14 0m-7 7v4m-4 0h8',
  radio:'M12 9h.01M12 11 8 21l8-4H8l8 4-4-10M8 6q-3 3 0 6m8-6q3 3 0 6M5 3q-6 6 0 12m14-12q6 6 0 12',
  file:'M5 2h9l5 6v14H5Zm8 0v7h6M9 13h6m-6 4h5',
  arrow:'M4 12h16m-6-6 6 6-6 6',
  next:'m9 6 6 6-6 6', back:'m15 6-6 6 6 6',
  check:'m4 12 5 5L20 6',
  play:'M7 4 20 12 7 20Z',
  time:'M12 3a9 9 0 1 0 .01 0M12 7v5l4 2',
  box:'M20 13v7H4V4h7m4 0h5v5m0-5-9 9',
  search:'M10 3a7 7 0 1 0 .01 0M15 15l6 6',
  close:'m6 6 12 12M6 18 18 6', reset:'M3 4v6h6M4 9a9 9 0 1 1 0 7',
  flag:'M5 21V4q3-2 7 0t7 0v10q-3 2-7 0t-7 0',
  list:'M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11',
  edit:'m4 16 13-13 4 4L8 20l-5 1Zm10-10 4 4',
  link:'M11 8l3-3a4 4 0 1 1 6 6l-3 3M13 16l-3 3a4 4 0 1 1-6-6l3-3m1 6 8-8'
};
const icon = (name,size=19) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${name==='play'?'currentColor':'none'}" class="ico" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[name]}"/></svg>`;
const main = $('#main'), modal = $('#pop');
const lessons = Object.values(window.courses).flat();
const byId = Object.fromEntries(lessons.map(l=>[l.id,l]));
const groupOf = l => l.id.split('-')[0];
const labFor = l => l.id==='flow-05'?'data':l.id.startsWith('flow')?'mcx':groupOf(l);
const duration = l => videos[l.id].duration;
const minutes = list => Math.round(list.reduce((n,l)=>n+duration(l),0)/60);
const storageKey='signal-lab-v1';
function readProgress(){
  try {return JSON.parse(localStorage.getItem(storageKey)) || {}}
  catch {return {}}
}
let state=readProgress();
const result = l => l.quiz.filter((q,i)=>state.answers?.[l.id]?.[i]===q.answer).length;
const passed = l => result(l)===l.quiz.length;
const count = list => list.filter(passed).length;
const flags = id => state.labs?.[id]===true;
function persist(){
  try {localStorage.setItem(storageKey,JSON.stringify(state))}
  catch {$('#saved').textContent='浏览器未开放本地存储。当前学习记录仅在本页保留。'}
}
let noticeTimer;
function notice(msg){
  const n=$('#notice');
  n.textContent=msg;
  n.hidden=false;
  clearTimeout(noticeTimer);
  noticeTimer=setTimeout(()=>n.hidden=true,2800);
}
function meter(value,total){
  return `<span class="meter" aria-hidden="true"><i style="width:${value/total*100}%"></i></span>`;
}
function refreshHead(){
  const done=count(lessons);
  $('#total').innerHTML=`<span>学习进度 <b>${done} / ${lessons.length}</b></span>${meter(done,lessons.length)}`;
}
function showDialog(title,html){
  modal.innerHTML=`<div class="popTitle"><h2 id="popTitle">${esc(title)}</h2><button class="symbol" aria-label="关闭" id="quit">${icon('close',23)}</button></div>${html}`;
  $('#quit').onclick=()=>modal.close();
  modal.showModal();
}
function bookMark(id){
  const l=byId[id];
  const a=lessons.indexOf(l);
  return `第 ${a+1} 课 · ${esc(l.title)}`;
}
function home(group){
  group=groups[group]?group:'sip';
  const latest=byId[state.last];
  const current=latest&&!passed(latest)?latest:lessons.find(l=>!passed(l))||lessons[0];
  const progress=count(lessons);
  main.innerHTML=`
    <section class="hero">
      <div class="welcome">
        <span class="eyebrow">${icon('time',16)} ${lessons.length} 节视频 &nbsp;·&nbsp; ${minutes(lessons)} 分钟 &nbsp;·&nbsp; 4 个实验</span>
        <h1>从 HTTP 到 SIP</h1>
        <p>从第一通电话开始，学会设计分布式 SIP 集群，<br class="wide">再动手搭一套 MCX Release 19 业务流程。</p>
        <div class="actions"><a class="btn" href="#lesson/${current.id}">${icon('play',17)} ${progress===lessons.length?'重温课程':latest?'继续学习':'开始第一课'}</a>
          <button class="plain" id="guide">怎么学 ${icon('next',17)}</button>
          <button class="plain" id="mobile">${icon('phone',17)} 手机扫码</button>
        </div>
        ${latest?`<small class="resume">${bookMark(current.id)}</small>`:''}
      </div>
      <img class="drawing" src="call.svg" alt="示意通话的一种路径。SIP 邀请和应答经过代理，语音在两端之间直达。">
    </section>
    <div class="sectionTitle"><h2>学习路径</h2><p>按顺序学，也可以直接选一篇</p></div>
    <div class="cards">
      ${Object.entries(groups).map(([key,[name,tag,desc,sym]],i)=>{
        const ls=courses[key],n=count(ls);
        return `<button class="topic ${key===group?'selected':''}" aria-pressed="${key===group}" data-group="${key}">
        <span class="cardTop"><span class="tileIcon shade${i}">${icon(sym,26)}</span><small>第 ${'一二三四'[i]} 篇</small></span>
        <strong>${name}</strong><span class="subline">${tag}</span>
        <span class="desc">${desc}</span>
        <span class="cardFoot">${ls.length} 课 &nbsp;·&nbsp; ${minutes(ls)} 分钟 <b>${n}/${ls.length} 完成</b></span>${meter(n,ls.length)}
        <span class="choose">查看课程 ${icon('arrow',18)}</span>
        </button>`;
      }).join('')}
    </div>
    <section id="curriculum" class="panel"></section>`;
  const select=k=>{
    const title=groups[k][0];
    const ls=courses[k];
    $('#curriculum').innerHTML=`<div class="rowHead"><h2>${title} <small>${ls.length} 课</small></h2>
    <a class="plain" href="#lab/${labFor(ls[0])}">${icon('lab',18)} 配套实验</a></div>${ls.map(l=>lessonRow(l)).join('')}`;
    for(const b of $$('.topic')){
      b.classList.toggle('selected',b.dataset.group===k);
      b.setAttribute('aria-pressed',String(b.dataset.group===k));
    }
  };
  select(group);
  $$('.topic').forEach(el=>el.onclick=()=>{
    const tab=el.dataset.group;
    history.replaceState(null,'',`#home/${tab}`);
    select(tab);
    $('#curriculum').scrollIntoView({block:'start'});
  });
  $('#guide').onclick=guide;
  $('#mobile').onclick=()=>showDialog('扫码打开课程',`<div class="scan">
    <a href="mobile.png" target="_blank" rel="noopener"><img src="mobile.png" alt="信令实验室课程首页二维码" width="287" height="287"></a>
    <a class="plain" href="https://jarynxu.github.io/learning/">https://jarynxu.github.io/learning/</a>
    <p class="muted">扫码打开课程首页。想把当前进度也带到手机上，请先在「学习进度」中导出记录，再到手机上导入。</p></div>`);
  if(location.hash.startsWith('#home/')) $('#curriculum').scrollIntoView({block:'start'});
}
function lessonRow(l){
  const n=lessons.indexOf(l)+1;
  return `<a class="lessonRow" href="#lesson/${l.id}"><span class="num ${passed(l)?'pass':''}">${passed(l)?icon('check'):pad(n)}</span>
    <span><strong>${esc(l.title)}</strong><small>${esc(l.goal)}</small></span>
    <span class="dur">${icon('play',14)}${clock(duration(l))}</span>${icon('next',17)}</a>`;
}
function guide(){
  const plan=[
    ['sip-01','第一次只跟一通电话','看前两课。先记住谁在邀请，谁在振铃，谁接听，谁挂断。遇到不懂的缩写，点开术语表。'],
    ['sip-03','第二次故意弄错一行','用报文实验台把两种 ACK 的分支号交换，观察校验结果。然后再补对话、媒体和注册。'],
    ['dist-01','第三次让一台机器消失','在集群沙盘中扩容，再排空原节点。先预测旧电话归谁，再看真实路径。'],
    ['mcx-01','带着一张工单读标准','先把“能登录、能进组、能说话”分开。每课最后都有带问题的标准入口。'],
    ['flow-01','用两台终端验收应用','从对讲、视频学到文字和照片，最后用结业项目验证部署设计。']
  ];
  showDialog('第一次来，按这五步走',`<div class="plan">${plan.map(([id,title,body],i)=>`<a href="#lesson/${id}"><span class="num">${i+1}</span><span><b>${title}</b><small>${body}</small></span>${icon('next')}</a>`).join('')}</div><p class="muted">每课三道题全部答对就记为完成。进度页可以重做错题、回看笔记和备份记录。下载完整课程后可离线观看和练习。官方标准和 GitHub 链接需联网。</p>`);
}

const pageTitles = {video:'视频课',read:'图文讲义',trace:'逐步推演',quiz:'随堂练习',sources:'原文与源码'};
function lesson(l,view='video'){
  state.last=l.id;
  persist();
  const group=groupOf(l), index=lessons.indexOf(l), lab=labFor(l);
  view=Object.hasOwn(pageTitles,view)?view:'video';
  const lessonUrl=`#lesson/${l.id}/`;
  const next=lessons[index+1],prev=lessons[index-1];
  const selected=Object.keys(pageTitles).indexOf(view);
  main.innerHTML=`<section class="study">
    <div class="crumb"><a href="#home/${group}">${icon('back',16)} ${groups[group][0]}目录</a>
      <div class="actions"><button class="plain" id="gloss">${icon('book',17)} 查词</button><button class="plain" id="note">${icon('edit',16)} 记笔记</button></div></div>
    <div class="heading"><h1>${bookMark(l.id)}</h1><span class="completion" id="mark"></span></div>
    <p class="lede">${esc(l.goal)}</p>
    <nav class="tabs" aria-label="课程内容">${Object.entries(pageTitles).map(([id,name])=>`<a href="${lessonUrl+id}" ${id===view?'aria-current="page"':''}>${name}</a>`).join('')}</nav>
    <div id="stage"></div>
    <div class="footActions">
      ${prev?`<a class="plain" href="#lesson/${prev.id}">${icon('back',17)} 上一课</a>`:'<a class="plain" href="#home">返回首页</a>'}
      <div class="actions">
      <a class="quiet" href="#lab/${lab}">${icon('lab')} ${labInfo[lab][0]}</a>
      ${selected<3?`<a class="btn" href="${lessonUrl+Object.keys(pageTitles)[selected+1]}">${Object.values(pageTitles)[selected+1]} ${icon('arrow')}</a>`:
      next?`<a class="btn" href="#lesson/${next.id}">下一课 ${icon('arrow')}</a>`:`<a class="btn" href="#progress">学习进度 ${icon('arrow')}</a>`}
      </div>
    </div>
    <details class="panel moreLessons"><summary>${icon('list')} ${groups[group][0]} · 切换课程</summary>${courses[group].map(lessonRow).join('')}</details>
  </section>`;
  const mark=()=>{
    $('#mark').innerHTML=passed(l)?`${icon('check',15)} 已完成`:`答对 ${result(l)} / ${l.quiz.length}`;
  };
  mark();
  $('#gloss').onclick=lookup;
  $('#note').onclick=()=>{
    showDialog('我的笔记',`<p class="muted">${bookMark(l.id)}</p><textarea maxlength="8000" class="notes" id="notes" aria-label="本课笔记" placeholder="记下你的预测、错题原因和还没搞懂的标准条款。">${esc(state.notes?.[l.id]||'')}</textarea><p class="muted">输入时自动保存。所有笔记可以在学习进度里一起查看。</p>`);
    $('#notes').oninput=e=>{(state.notes??={})[l.id]=e.target.value;persist()};
    $('#notes').focus();
  };
  const target=$('#stage');
  if(view==='video') watchLesson(l,target);
  if((group==='dist'||l.id==='flow-06')&&view==='video'){
    target.insertAdjacentHTML('beforeend','<p class="lessonTip">视频以一个 SIP 框架原型为例。手机上可直接用 <a class="plain" href="#lab/dist">集群故障沙盘</a> 动手验证。课程仓库另附独立 Go 示例，演示相同的排空和重启场景。</p>');
  }
  if(view==='read'){
    target.innerHTML=`<article class="panel article"><p class="callout">${esc(l.intro)}</p>${l.sections.map((s,i)=>`<section><h2><span>${pad(i+1)}</span>${esc(s.title)}</h2><p>${esc(s.body)}</p><pre tabindex="0">${esc(s.code)}</pre></section>`).join('')}</article>`;
  }
  if(view==='trace') traceView(l,target);
  if(view==='quiz') quizView(l,target,mark);
  if(view==='sources'){
    target.innerHTML=`<section class="panel sources"><h2>带着问题读原文</h2><p class="muted">标准链接指向官方原文。官方全文和 GitHub 示例需联网，课堂实验在本页运行。</p>${l.refs.map(r=>sourceRow(r)).join('')}</section>`;
  }
}
function watchLesson(l,target){
  const film=videos[l.id];
  const resume=state.seek?.[l.id]||0;
  const startAt=resume>3 && resume<film.duration-3 ? resume : 0;
  target.innerHTML=`<div class="screen">
    <div class="player">
      <video controls preload="metadata" playsinline aria-label="${esc(l.title)}，中文配音和内嵌字幕" poster="media/${l.id}.webp" src="media/${l.id}.mp4"></video>
      <p class="liveLine" aria-hidden="true"></p>
      <div class="underVideo"><span>中文合成配音 · 内嵌字幕</span><span>
      <label>倍速 <select id="speed" aria-label="播放倍速">${[0.75,1,1.25,1.5,1.75,2].map(v=>`<option ${v===(state.speed||1)?'selected':''}>${v}</option>`).join('')}</select></label>
      <a href="media/${l.id}.mp4" target="_blank" rel="noopener">单独打开 ${icon('box',14)}</a></span></div>
      <div class="playerError" hidden>浏览器没有读到视频，请用本机播放器打开上方的 MP4 文件。</div>
    </div>
    <aside class="panel chapters"><div class="rowHead"><h2>章节</h2><span>${clock(film.duration)}</span></div>
    ${film.chapters.map(([title,t],i)=>`<button data-sec="${t}" type="button"><span>${pad(i+1)}</span><b>${esc(title)}</b><time>${clock(t)}</time></button>`).join('')}
    ${startAt?`<button class="restart" data-sec="0">${icon('reset',17)} 从头看</button>`:''}</aside>
  </div>
  <details class="panel transcript"><summary>${icon('list')} 逐句字幕 <small>点击句子跳转</small></summary>
    <div class="lines">${film.cues.map(([t,text])=>`<button data-sec="${t}"><time>${clock(t)}</time> ${esc(text)}</button>`).join('')}</div>
  </details>`;
  const video=$('video',target);
  const ch=$$('.chapters button:not(.restart)',target),lines=$$('.lines button',target);
  const activate=(nodes,j)=>{
    nodes.forEach((node,i)=>node.classList.toggle('on',i===j));
  };
  let lastLine=-1;
  const update=()=>{
    const t=video.currentTime;
    const index=film.cues.findLastIndex(([s])=>s<=t+0.05);
    if(index!==lastLine){
      activate(ch,film.chapters.findLastIndex(([,s])=>s<=t+0.05));
      activate(lines,index);
      $('.liveLine',target).textContent=film.cues[index]?.[1]||'';
      if($('.transcript',target).open && lines[index]){
        const box=$('.lines',target);
        const delta=lines[index].getBoundingClientRect().top-box.getBoundingClientRect().top;
        if(delta<0 || delta>box.clientHeight-58)box.scrollTop+=delta-box.clientHeight/3;
      }
      lastLine=index;
    }
    if(Math.floor(t)!==state.seek?.[l.id]){
      (state.seek??={})[l.id]=Math.floor(t);
      persist();
    }
  };
  const init=()=>{
    video.playbackRate=state.speed||1;
    if(startAt)video.currentTime=startAt;
    update();
  };
  if(video.readyState>=1) init();else video.onloadedmetadata=init;
  video.onerror=()=>{$('.playerError',target).hidden=false};
  video.ontimeupdate=update;
  $('#speed').onchange=e=>{video.playbackRate=state.speed=Number(e.target.value);persist()};
  $$('button[data-sec]',target).forEach(b=>b.onclick=()=>{
    video.currentTime=Number(b.dataset.sec);
    update();
    if(video.getBoundingClientRect().bottom<130) video.scrollIntoView({block:'center'});
    video.play().catch(()=>notice('请点击播放器上的播放键'));
  });
}
function traceView(l,target){
  const actors=[...new Set(l.trace.flatMap(r=>r.slice(0,2)))];
  let pos=0;
  const point=a=>100*(actors.indexOf(a)+.5)/actors.length;
  const step=(r,i)=>{
    const a=point(r[0]),b=point(r[1]);
    return `<button class="traceRow ${i===0?'active':''}" data-step="${i}" aria-label="${esc(`${i+1}. ${r[0]} 到 ${r[1]}，${r[2]}`)}">
      <span class="track" style="left:${Math.min(a,b)}%;width:${Math.abs(a-b)}%"><i class="${a<b?'forward':a>b?'reverse':'self'}"></i></span>
      <span class="message" style="left:${(a+b)/2}%">${esc(r[2])}</span>
    </button>`;
  };
  target.innerHTML=`<section class="panel sequence">
    <div class="rowHead"><h2>先猜下一步，再看为什么</h2><button class="plain" id="again">${icon('reset',16)} 重新推演</button></div>
    <div class="sequenceLayout"><div class="swipe"><div class="lanes" style="--people:${actors.length}">
      <div class="actors">${actors.map(a=>`<b>${esc(a)}</b>`).join('')}</div>
      <div class="tracks">${actors.map(a=>`<span class="lane" style="left:${point(a)}%"></span>`).join('')}${l.trace.map(step).join('')}</div>
    </div></div>
    <aside class="explain"><div id="why" aria-live="polite"></div>
      <div class="actions"><button class="quiet" id="before">上一步</button><button class="btn" id="after">下一步</button></div>
      <small>点任意消息可跳转，横滑可看完整路径。部分业务动作已合并。</small>
    </aside></div></section>`;
  const rows=$$('.traceRow',target);
  const draw=i=>{
    pos=i;
    rows.forEach((r,j)=>{
      r.classList.toggle('active',j===i);
      r.classList.toggle('past',j<i);
      r.setAttribute('aria-pressed',String(j===i));
    });
    const [from,to,msg,why]=l.trace[i];
    const last=i===rows.length-1;
    $('#why').innerHTML=`<span>第 ${i+1} / ${rows.length} 步</span>${meter(i+1,rows.length)}<h3>${esc(msg)}</h3>
      <b>${esc(from)} ${from===to?'内部处理':'→ '+esc(to)}</b><p>${esc(why)}</p>`;
    $('#before').disabled=i===0;
    $('#after').textContent=last?'做练习':'下一步';
    const box=$('.swipe',target), msgEl=$('.message',rows[i]);
    box.scrollLeft=msgEl.offsetLeft-box.clientWidth/2;
  };
  rows.forEach((row,i)=>row.onclick=()=>draw(i));
  $('#before').onclick=()=>draw(pos-1);
  $('#after').onclick=()=>pos===rows.length-1?location.hash=`lesson/${l.id}/quiz`:draw(pos+1);
  $('#again').onclick=()=>draw(0);
  draw(0);
}
function quizView(l,target,mark){
  const answers=((state.answers??={})[l.id]??={});
  target.innerHTML=`<div class="rowHead"><p class="muted">选完立即看解析，可以修改答案。三题都对就完成这节课。</p><button class="plain" id="retry">${icon('reset',16)} 重做</button></div>
    <section class="questions">${l.quiz.map((q,i)=>`<div class="panel question" id="q${i}"><h2>${i+1}. ${esc(q.q)}</h2>${q.options.map((opt,j)=>`<button data-option="${j}"><span>${'ABC'[j]}</span>${esc(opt)}</button>`).join('')}<p role="status" hidden></p></div>`).join('')}</section>
    <div id="quizEnd" aria-live="polite"></div>`;
  const update=()=>{
    l.quiz.forEach((q,i)=>{
      const card=$('#q'+i),msg=$('p',card);
      const choice=answers[i], ok=choice===q.answer;
      $$('button',card).forEach((b,j)=>{
        b.className=j===choice?(ok?'yes':'no'):'';
        b.setAttribute('aria-pressed',String(j===choice));
      });
      msg.hidden=choice===undefined;
      msg.className=ok?'yes':'no';
      msg.textContent=(ok?'选对了。':'再想一想。')+q.why;
    });
    $('#quizEnd').innerHTML=passed(l)?`<div class="passed">${icon('check')} 三题全部答对，已完成本课。</div>`:'';
    mark();refreshHead();persist();
  };
  l.quiz.forEach((q,i)=>$$('#q'+i+' button').forEach((btn,j)=>btn.onclick=()=>{
    if(j!==q.answer) ((state.missed??={})[l.id]??={})[i]=true;
    answers[i]=j;
    update();
  }));
  $('#retry').onclick=()=>{
    for(const key of Object.keys(answers)) delete answers[key];
    update();
  };
  update();
}
function lab(id){
  const [name,symbol,desc,lessonId]=labInfo[id];
  main.innerHTML=`<div class="workbench"><div class="sectionTitle"><h1>模拟实验</h1><p>离线练习 · 每次进入从头开始</p></div>
    <nav class="labTabs" aria-label="实验选择">${Object.entries(labInfo).map(([k,r])=>`<a href="#lab/${k}" ${id===k?'aria-current="page"':''}>${icon(r[1])} ${r[0]}${flags(k)?icon('check',15):''}</a>`).join('')}</nav>
    <div class="labLead"><p>${desc}</p><a class="plain" href="#lesson/${lessonId}">${icon('book',16)} 相关课程</a></div>
    <div id="experiment"></div>
    <div class="footActions"><a class="plain" href="#home">${icon('back')} 学习路径</a><a class="quiet" href="#progress" id="labMark">${flags(id)?'已通关 · ':''}查看学习进度 ${icon('arrow')}</a></div></div>`;
  const root=$('#experiment');
  root.addEventListener('lab-done',e=>{
    if(e.detail!==id || flags(id))return;
    (state.labs??={})[id]=true;
    persist();
    $('#labMark').innerHTML='已通关 · 查看学习进度 '+icon('arrow');
    $('.labTabs [aria-current]').insertAdjacentHTML('beforeend',icon('check',15));
    notice(`${name}已通关`);
  });
  window.labs[id](root);
}

function pairLink(target,label,sym='box'){
  if(target.startsWith("#"))return `<a class="plain" href="${esc(target)}">${esc(label)} ${icon("next",15)}</a>`;
  return `<a href="${esc(target)}" target="_blank" rel="noopener noreferrer" class="plain">${esc(label)} ${icon(sym,15)}</a>`;
}
function sourceRow([label,url,note],l=null){
  return `<div class="sourceRow"><div>${pairLink(url,label)}<p>${esc(note)}</p></div>
    <div class="sourceExtra">
    ${l?`<a class="pill" href="#lesson/${l.id}/sources">第 ${lessons.indexOf(l)+1} 课 ${icon('next',13)}</a>`:''}</div></div>`;
}
const byWord=(list,query)=>{
  const norm=s=>s.toLowerCase().replace(/[\s._\-/·]/g,'');
  const needle=norm(query);
  return list.filter(row=>norm(row.join(' ')).includes(needle));
};
function dictionary(rows){
  return rows.map(([name,cn,text,cat])=>`<div class="term"><h3>${esc(name)} <small>${esc(cn)}</small></h3><p>${esc(text)}</p><span>${cat}</span></div>`).join('');
}
function lookup(){
  showDialog('随手查词',`<label class="search">${icon('search')}<input id="termFilter" type="search" autocomplete="off" aria-label="搜索术语" placeholder="输入缩写或中文，例如 ACK、话权"></label><div id="terms"></div>`);
  const field=$('#termFilter');
  const search=()=>{
    const all=byWord(reference.glossary,field.value);
    $('#terms').innerHTML=all.length?dictionary(all):'<p class="muted">试试更短的缩写，或到标准页查相关条款。</p>';
  };
  field.oninput=search;search();field.focus();
}
const specNames={
  '22.280':'通用业务需求','23.280':'公共功能架构','23.281':'MCVideo 架构','23.282':'MCData 架构','23.379':'MCPTT 架构',
  '24.281':'MCVideo 呼叫控制','24.282':'MCData 信令控制','24.379':'MCPTT 呼叫控制','24.380':'MCPTT 媒体面控制',
  '24.481':'组管理','24.482':'身份管理','24.484':'配置管理','24.581':'MCVideo 媒体面控制'
};
function library(id){
  const ts=lessons.flatMap(l=>l.refs.filter(r=>r[0].startsWith('TS ')).map(r=>[r,l]));
  const external=lessons.flatMap(l=>l.refs.filter(r=>!r[0].startsWith('TS ')&&!r[0].startsWith('RFC ')).map(r=>[r,l]));
  const names={rfc:'RFC 导读',ts:'MCX · Rel-19',terms:'术语表',repo:'部署与源码'};
  const summaries={
    rfc:`${reference.standards.length} 篇分主题导读。入门先读 3665 的例子和 3261 的第一通电话，再按问题查条款。`,
    ts:'从业务需求读到架构，再对照协议流程。每条都标明所用的 Release 19 小版本和课程出处。',
    terms:`${reference.glossary.length} 个常用术语，支持中英文和缩写。学习途中可以用课内的“查词”随时打开。`,
    repo:'对照 Kubernetes 文档和独立的 Go 教学示例。视频里的框架原型用于说明设计取舍，手机上可以直接进入集群沙盘。'
  };
  if(!Object.hasOwn(names,id))id='rfc';
  const items = id==='rfc'?reference.standards.map(r=>[r[3],['RFC '+r[0],...r],r])
    :id==='terms'?reference.glossary.map(r=>[r[3],r,r])
    :id==='ts'?ts.map(([r,l])=>{
      const code=r[0].split(' ')[1];
      return [code+' '+(specNames[code]||''),[r[0],r[2],l.title,specNames[code]||'',l.id],[r,l]];
    }):external.map(([r,l])=>[r[0].split(' · ')[0],[r[0],r[1],r[2],l.title],[r,l]]);
  const categories=[...new Set(items.map(v=>v[0]))];
  if(id==='ts') categories.sort();
  main.innerHTML=`<section class="library">
    <div class="sectionTitle"><h1>标准与术语</h1></div>
    <nav class="tabs" aria-label="参考资料">${Object.entries(names).map(([k,v])=>`<a href="#library/${k}" ${id===k?'aria-current="page"':''}>${v}</a>`).join('')}</nav>
    <div class="panel catalog">
      <p class="muted">${summaries[id]}</p>
      <div class="filter"><label class="search">${icon('search')}<input type="search" aria-label="搜索参考资料" placeholder="${{rfc:'试试 RFC 3261、重传、注册',terms:'输入术语或关键词',ts:'试试 24.380、话权、文件',repo:'试试 Kubernetes、排空、Go 文件名'}[id]}" id="query"></label>
      <select id="category" aria-label="选择主题"><option value="">全部主题</option>${categories.map(c=>`<option>${esc(c)}</option>`).join('')}</select></div>
      <div class="countLine" role="status" id="hits"></div>
      <div id="matches"></div>
    </div></section>`;
  const field=$('#query'), select=$('#category');
  const filter=()=>{
    const rows=items.filter(([cat,index])=>(!select.value||select.value===cat)&&byWord([[cat,...index]],field.value).length);
    $('#hits').textContent='找到 '+rows.length+' 条';
    $('#matches').innerHTML=rows.length?rows.map(([cat,idx,r])=>{
      if(id==='terms')return dictionary([r]);
      if(id!=='rfc')return sourceRow(...r);
      const [num,title,body,type,section]=r;
      const link=`https://www.rfc-editor.org/rfc/rfc${num}.html#section-${section}`;
      return `<div class="rfc"><div><span class="pill">${esc(type)}</span><h3>RFC ${num} &nbsp; ${esc(title)}</h3><p>${esc(body)}</p></div>
        <div class="sourceExtra">${pairLink(link,'原文 §'+section)}</div></div>`;
    }).join(''):`<div class="empty">这个筛选范围内没有结果。<button class="plain" id="clear">清除筛选</button></div>`;
    if($('#clear')) $('#clear').onclick=()=>{field.value='';select.value='';filter();field.focus()};
  };
  field.oninput=filter;
  select.onchange=filter;
  filter();
}
function progress(){
  const attended=lessons.filter(l=>state.notes?.[l.id]?.trim());
  const errors=lessons.flatMap(l=>l.quiz.flatMap((q,i)=>state.missed?.[l.id]?.[i]?[[l,q,i]]:[]));
  const n=count(lessons);
  main.innerHTML=`<section class="logbook"><div class="sectionTitle"><h1>我的学习进度</h1><p>每节课答对三题即完成</p></div>
    <div class="numbers">
      ${[[n+' / '+lessons.length,'完成课程'],[lessons.reduce((sum,l)=>sum+result(l),0)+' / '+lessons.length*3,'已答对'],[Object.keys(labInfo).filter(flags).length+' / 4','实验通关'],[attended.length,'课程笔记']].map(([v,n])=>`<div class="panel"><strong>${v}</strong>${n}</div>`).join('')}
    </div>
    <div class="panel">
      <div class="rowHead"><h2>课程与实验</h2><button class="plain" id="how">学习指南 ${icon('next')}</button></div>
      ${Object.entries(courses).map(([k,ls])=>`<div class="groupLine"><b>${groups[k][0]}</b><div>${ls.map(l=>`<a class="unit ${passed(l)?'finished':state.seek?.[l.id]||result(l)?'started':''}" href="#lesson/${l.id}" aria-label="${bookMark(l.id)}" title="${esc(l.title)}">${pad(lessons.indexOf(l)+1)}${passed(l)?icon('check',14):''}</a>`).join('')}</div>${count(ls)}/${ls.length}</div>`).join('')}
      <div class="actions labLinks">${Object.entries(labInfo).map(([id,r])=>`<a class="quiet" href="#lab/${id}">${flags(id)?icon('check'):icon(r[1])}${r[0]}</a>`).join('')}</div>
    </div>
    <div class="panel"><h2>错题回看</h2>
      ${errors.map(([l,q,i])=>`<a class="review" href="#lesson/${l.id}/quiz"><span>${esc(q.q)}<small>${bookMark(l.id)}</small></span><span class="pill">${state.answers?.[l.id]?.[i]===q.answer?'已订正':'重做'}</span></a>`).join('')||'<p class="muted">答错过的题会留在这里，订正后也能回顾。</p>'}
    </div>
    <div class="panel"><h2>我的笔记</h2>${attended.map(l=>`<div class="memo"><a class="plain" href="#lesson/${l.id}">${bookMark(l.id)} ${icon('next')}</a><p>${esc(state.notes[l.id])}</p></div>`).join('')||'<p class="muted">在课程右上角点“记笔记”，随手记下你的想法。</p>'}</div>
    <div class="panel"><h2>保存学习记录</h2><p class="muted">进度仅保存在当前浏览器。换设备、换浏览器或从离线版转到网页版时，可以导出记录再导入。</p>
    <div class="actions"><button class="btn" id="download">导出记录</button><button class="quiet" id="restore">导入记录</button><input type="file" accept=".json" id="record" hidden></div></div>
    </section>`;
  $('#how').onclick=guide;
  $('#download').onclick=()=>{
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify({type:storageKey,state},null,2)],{type:'application/json'}));
    a.download='信令实验室-学习记录.json';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  };
  $('#restore').onclick=()=>$('#record').click();
  $('#record').onchange=async e=>{
    const file=e.target.files[0];
    if(!file)return;
    e.target.value='';
    try {
      if(file.size>2e6) throw Error();
      const loaded=JSON.parse(await file.text());
      if(loaded.type!==storageKey||!loaded.state||typeof loaded.state!=='object')throw Error();
      const data=loaded.state;
      const next={answers:{},labs:{},notes:{},missed:{},seek:{}};
      if(Object.hasOwn(byId,data.last))next.last=data.last;
      if([0.75,1,1.25,1.5,1.75,2].includes(data.speed))next.speed=data.speed;
      for(const id of Object.keys(labInfo)) if(data.labs?.[id]===true)next.labs[id]=true;
      for(const l of lessons){
        const id=l.id;
        if(typeof data.notes?.[id]==='string')next.notes[id]=data.notes[id].slice(0,8000);
        if(Number.isFinite(data.seek?.[id]))next.seek[id]=Math.max(0,Math.min(duration(l),data.seek[id]));
        l.quiz.forEach((q,i)=>{
          const n=data.answers?.[id]?.[i];
          if(Number.isInteger(n)&&n>=0&&n<q.options.length)(next.answers[id]??={})[i]=n;
          if(data.missed?.[id]?.[i]===true)(next.missed[id]??={})[i]=true;
        });
      }
      showDialog('导入学习记录',`<p>导入会覆盖当前浏览器中的学习进度、笔记和错题。是否继续？</p><button class="btn" id="accept">确认导入</button>`);
      $('#accept').onclick=()=>{state=next;persist();modal.close();render();notice('已导入学习记录')};
    } catch {notice('无法读取记录，请选择从本课程导出的 JSON 文件')}
  };
}
function render(){
  if(modal.open)modal.close();
  const [route,code,view]=location.hash.slice(1).split('/');
  const sections=[['home','学习路径','home'],['lab','模拟实验','lab'],['library','标准与术语','book']];
  const current=(route==='lesson'||!route)?'home':route;
  $('#nav').innerHTML=sections.map(([id,name,i])=>`<a href="#${id}" ${current===id?'aria-current="page"':''}>${icon(i,20)}${name}</a>`).join('');
  refreshHead();
  $('#total').classList.toggle('here',route==='progress');
  window.scrollTo(0,0);
  main.focus({preventScroll:true});
  if(route==='lesson'&&Object.hasOwn(byId,code))lesson(byId[code],view);
  else if(route==='lab')lab(Object.hasOwn(labInfo,code)?code:'sip');
  else if(route==='library')library(code);
  else if(route==='progress')progress();
  else home(Object.hasOwn(groups,code)?code:'sip');
  document.title=($('h1',main)?.textContent||'课程')+' · 信令实验室';
}
$('#jump').onclick=e=>{e.preventDefault();main.focus()};
modal.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!e.isComposing){
    e.preventDefault();
    modal.close();
  }
});
modal.addEventListener('click',e=>{
  const box=modal.getBoundingClientRect();
  const outside=e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom;
  if(e.target.closest('a')||(e.target===modal&&outside))modal.close();
});
window.addEventListener('hashchange',render);
render();

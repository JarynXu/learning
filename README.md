# 信令实验室 · 从 HTTP 到 SIP

[**开始学习**](https://jarynxu.github.io/learning/) · [第一通电话](https://jarynxu.github.io/learning/#lesson/sip-01) · [集群故障沙盘](https://jarynxu.github.io/learning/#lab/dist) · [MCPTT 对讲](https://jarynxu.github.io/learning/#lab/mcx)

一套给 HTTP 开发者的中文互动课程。第一课从小安拨给小博的一通电话开始，结业时你要给地铁检修一组设计一套能滚动升级的组呼服务。

<a href="https://jarynxu.github.io/learning/"><img src="./mobile.png" alt="用手机扫码打开信令实验室" width="164"></a>

用手机扫码，或直接打开 [jarynxu.github.io/learning](https://jarynxu.github.io/learning/)。

手机浏览器直接打开课程即可。首页按需加载视频，24 节中文合成配音视频合计约 95 分钟，附 192 步交互推演、72 道带解析的练习和 4 个模拟实验。

| 学习路径 | 课数 | 建议先试一次 |
| --- | ---: | --- |
| [SIP 入门](https://jarynxu.github.io/learning/#home/sip) | 7 | 在[报文实验台](https://jarynxu.github.io/learning/#lab/sip)比较振铃时取消和接听后挂断 |
| [分布式 SIP](https://jarynxu.github.io/learning/#home/dist) | 6 | 在通话中途扩容、排空、重启节点，预测下一条消息会交给谁 |
| [MCX Release 19 基础](https://jarynxu.github.io/learning/#home/mcx) | 5 | 从[规范索引](https://jarynxu.github.io/learning/#library/ts)查出注册、授权和组附着的不同证据 |
| [MCX 业务实战](https://jarynxu.github.io/learning/#home/flow) | 6 | 争取话权、推演视频发送，再跟踪[检修照片](https://jarynxu.github.io/learning/#lab/data)的送达与下载 |

[参考资料](https://jarynxu.github.io/learning/#library/rfc)整理了 162 篇 RFC 导读、13 份 3GPP Release 19 规范的精读入口和 97 个常用术语。每节课都附有对应条款。

## 在手机、电脑之间接着学

答题、笔记和播放位置保存在当前浏览器。更换设备或从离线版切到网页版时，在原来的「学习进度」页导出记录，再在新设备的同一页面导入。记录文件包含个人笔记，请自行保管。

要离线使用，可以下载并解压整个仓库，打开根目录的 `index.html`。课程、视频和模拟实验均在本地运行，标准及 GitHub 链接需要联网。

## 在电脑上复现排空

手机上可直接完成集群沙盘的第二、三关。电脑上使用 Go 1.25 或更新版本，在仓库根目录执行以下命令。

```sh
go run -mod=readonly ./sip/examples/distributed
go test -mod=readonly -v -count=1 -run TestGRPCPeer ./sip/integration
```

第一通电话落到 A。开始排空 A 后，新呼叫转到 B，原通话的 INFO 和 BYE 仍由 A 处理。再读[重启测试](sip/integration/peer_test.go)，想想为什么同名新进程不能接手旧对话。

视频中讨论了一个完整 SIP 框架的设计。公开课程附带的[独立 Go 示例](sip/peer.go)用本机两个 gRPC 健康服务演示新旧呼叫的准入条件，用内存状态表示信令事件。它不连接真实电话、Kubernetes 或 MCX 网络。

## 使用与署名

- 网站及实验程序、Go 示例与测试采用 [MIT](LICENSE) 许可。
- 原创视频、封面、插图、讲义、题目、字幕、术语及实验中的教学文字采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.zh-hans) 许可。转载或改编请署名 **JarynXu**，附课程与许可链接，并说明所做修改。
- 建议署名为《[信令实验室](https://github.com/JarynXu/learning)》，JarynXu，CC BY 4.0。
- 外部 RFC、3GPP、ETSI 和 Kubernetes 文档由各自发布方提供，保留原有权利及许可。

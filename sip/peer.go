// Package sip 演示排空期间的新旧呼叫选路。每个节点在本机启动独立的 gRPC 健康服务。
// 信令操作只推进教学状态机，不解析 SIP 报文。由调用方按顺序推进实验。
package sip

import (
	"context"
	"errors"
	"fmt"
	"net"

	"google.golang.org/grpc"
	"google.golang.org/grpc/credentials/insecure"
	"google.golang.org/grpc/health"
	pb "google.golang.org/grpc/health/grpc_health_v1"
)

// ErrOldProcess 表示对话属于已经离开的进程。
var ErrOldProcess = errors.New("该对话的原进程已离开")

// 两个名称只用于演示两种准入条件，不属于 SIP 标准。
const (
	admit = "new-call"
	serve = "in-dialog"
)

// Peer 表示一个后端进程。一次启动对应一个独立的对话集合。
type Peer struct {
	name   string
	calls  map[*Dialog]struct{}
	health *health.Server
	server *grpc.Server
	conn   *grpc.ClientConn
	done   chan struct{}
}

// Dialog 在创建时绑定原节点。指针身份在本进程内代表一次具体的启动。
type Dialog struct {
	owner *Peer
}

// Start 在回环地址运行 gRPC 健康服务。成功后须调用一次 Close。
func Start(name string) (*Peer, error) {
	listener, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		return nil, err
	}
	conn, err := grpc.NewClient("passthrough:///"+listener.Addr().String(), grpc.WithTransportCredentials(insecure.NewCredentials()))
	if err != nil {
		listener.Close()
		return nil, err
	}
	p := &Peer{
		name:   name,
		calls:  make(map[*Dialog]struct{}),
		health: health.NewServer(),
		server: grpc.NewServer(),
		conn:   conn,
		done:   make(chan struct{}),
	}
	p.health.SetServingStatus(admit, pb.HealthCheckResponse_SERVING)
	p.health.SetServingStatus(serve, pb.HealthCheckResponse_SERVING)
	pb.RegisterHealthServer(p.server, p.health)
	go func() {
		defer close(p.done)
		p.server.Serve(listener)
	}()
	return p, nil
}

// Close 释放客户端和监听器，等服务退出后返回。
func (p *Peer) Close() {
	p.conn.Close()
	p.server.Stop()
	<-p.done
}

// Invite 用固定的候选顺序让选路结果可重复。真实系统可在可接新呼叫的节点间进一步均衡。
func Invite(ctx context.Context, peers ...*Peer) (*Dialog, error) {
	for _, p := range peers {
		ready, err := p.check(ctx, admit)
		if err != nil {
			return nil, err
		}
		if ready {
			d := &Dialog{owner: p}
			p.calls[d] = struct{}{}
			return d, nil
		}
	}
	return nil, errors.New("没有可接新呼叫的节点")
}

// Name 返回这通电话第一次选中的后端名称。
func (d *Dialog) Name() string { return d.owner.name }

// Drain 只关闭新呼叫准入，保留旧对话的投递路径。
func (p *Peer) Drain() {
	p.health.SetServingStatus(admit, pb.HealthCheckResponse_NOT_SERVING)
}

// Drained 报告排空是否已经结束。教学模型只统计在途对话。
func (p *Peer) Drained(ctx context.Context) (bool, error) {
	ready, err := p.check(ctx, admit)
	if err != nil {
		return false, err
	}
	return !ready && len(p.calls) == 0, nil
}

// Info 核对路由和对话，再通过实际的 gRPC 查询验证原节点仍能服务。
func (p *Peer) Info(ctx context.Context, d *Dialog) error {
	if d.owner != p {
		return ErrOldProcess
	}
	if _, ok := p.calls[d]; !ok {
		return errors.New("对话已结束")
	}
	ok, err := p.check(ctx, serve)
	if err != nil {
		return err
	}
	if !ok {
		return fmt.Errorf("%s 已停止服务", p.name)
	}
	return nil
}

// Bye 只在旧路径可达且对话仍存在时结束通话。
func (p *Peer) Bye(ctx context.Context, d *Dialog) error {
	if err := p.Info(ctx, d); err != nil {
		return err
	}
	delete(p.calls, d)
	return nil
}

func (p *Peer) check(ctx context.Context, service string) (bool, error) {
	reply, err := pb.NewHealthClient(p.conn).Check(ctx, &pb.HealthCheckRequest{Service: service})
	if err != nil {
		return false, fmt.Errorf("%s 查询失败, %w", p.name, err)
	}
	return reply.Status == pb.HealthCheckResponse_SERVING, nil
}

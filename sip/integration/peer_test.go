package integration

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/JarynXu/learning/sip"
)

func TestGRPCPeer_Draining(t *testing.T) {
	ctx, cancel := context.WithTimeout(t.Context(), 5*time.Second)
	defer cancel()
	a, b := start(t, "A"), start(t, "B")
	first, err := sip.Invite(ctx, a, b)
	if err != nil || first.Name() != "A" {
		t.Fatalf("第一通应由 A 接听, %v", err)
	}

	a.Drain()
	next, err := sip.Invite(ctx, a, b)
	if err != nil || next.Name() != "B" {
		t.Fatalf("新邀请应到 B, %v", err)
	}
	if done, err := a.Drained(ctx); err != nil || done {
		t.Fatalf("A 仍有通话, %v", err)
	}
	if err := a.Info(ctx, first); err != nil {
		t.Fatal(err)
	}
	if err := a.Bye(ctx, first); err != nil {
		t.Fatal(err)
	}
	if done, err := a.Drained(ctx); err != nil || !done {
		t.Fatalf("A 应已排空, %v", err)
	}
	if err := a.Info(ctx, first); err == nil {
		t.Fatal("已结束的对话仍可控制")
	}

	b.Drain()
	if _, err := sip.Invite(ctx, a, b); err == nil {
		t.Fatal("两端都在排空却还接了新电话")
	}
	if err := b.Bye(ctx, next); err != nil {
		t.Fatal(err)
	}
}

func TestGRPCPeer_Restart(t *testing.T) {
	ctx, cancel := context.WithTimeout(t.Context(), 5*time.Second)
	defer cancel()
	old, err := sip.Start("A")
	if err != nil {
		t.Fatal(err)
	}
	call, err := sip.Invite(ctx, old)
	old.Close()
	if err != nil {
		t.Fatal(err)
	}

	replacement := start(t, "A")
	if err := replacement.Info(ctx, call); !errors.Is(err, sip.ErrOldProcess) {
		t.Fatalf("同名新进程应拒绝旧对话, %v", err)
	}
	fresh, err := sip.Invite(ctx, replacement)
	if err != nil {
		t.Fatal(err)
	}
	if err := replacement.Bye(ctx, fresh); err != nil {
		t.Fatal(err)
	}
}

func start(t testing.TB, name string) *sip.Peer {
	t.Helper()
	p, err := sip.Start(name)
	if err != nil {
		t.Fatalf("启动 %s 失败, %v", name, err)
	}
	t.Cleanup(p.Close)
	return p
}

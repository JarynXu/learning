// 依次拨两通电话，在中间插入一次排空，观察新旧呼叫的去向。
package main

import (
	"context"
	"fmt"
	"log"
	"time"

	"github.com/JarynXu/learning/sip"
)

func main() {
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := run(ctx); err != nil {
		log.Fatal(err)
	}
}

func run(ctx context.Context) error {
	a, err := sip.Start("A")
	if err != nil {
		return err
	}
	defer a.Close()
	b, err := sip.Start("B")
	if err != nil {
		return err
	}
	defer b.Close()

	old, err := sip.Invite(ctx, a, b)
	if err != nil {
		return err
	}
	fmt.Println("INVITE", old.Name())
	a.Drain()
	fmt.Println("BEGIN_DRAIN", old.Name())

	next, err := sip.Invite(ctx, a, b)
	if err != nil {
		return err
	}
	fmt.Println("NEW_INVITE", next.Name())
	if err := a.Info(ctx, old); err != nil {
		return err
	}
	fmt.Println("INFO=200", old.Name())
	if err := a.Bye(ctx, old); err != nil {
		return err
	}
	fmt.Println("BYE", old.Name())

	done, err := a.Drained(ctx)
	if err != nil {
		return err
	}
	fmt.Printf("WAIT_DRAINED complete=%t\n", done)
	return b.Bye(ctx, next)
}

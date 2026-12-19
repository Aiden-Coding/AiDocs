use std::future::Future;
use std::pin::Pin;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::task::{Context, Poll, Wake, Waker};

/// 最小化 `Future` 实现：首次 poll 返回 `Pending` 并记录唤醒器，就绪后返回输出值
pub struct CountdownFuture {
    remaining_polls: usize,
    value: Option<i32>,
}

impl CountdownFuture {
    pub fn new(remaining_polls: usize, value: i32) -> Self {
        Self {
            remaining_polls,
            value: Some(value),
        }
    }
}

impl Future for CountdownFuture {
    type Output = i32;

    fn poll(mut self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<Self::Output> {
        if self.remaining_polls == 0 {
            let value = self.value.take().expect("future polled after completion");
            Poll::Ready(value)
        } else {
            self.remaining_polls -= 1;
            // 通知执行器再次轮询本任务
            cx.waker().wake_by_ref();
            Poll::Pending
        }
    }
}

struct FlagWaker {
    woken: AtomicBool,
}

impl Wake for FlagWaker {
    fn wake(self: Arc<Self>) {
        self.woken.store(true, Ordering::Release);
    }

    fn wake_by_ref(self: &Arc<Self>) {
        self.woken.store(true, Ordering::Release);
    }
}

/// 纯 `std` 极简轮询执行器，仅用于演示 `Future` 与 `Waker` 协议
pub fn block_on<F: Future>(mut future: F) -> (F::Output, usize) {
    // SAFETY: future 在栈上被固定，且本函数返回前不会被移动
    let mut future = unsafe { Pin::new_unchecked(&mut future) };
    let flag = Arc::new(FlagWaker {
        woken: AtomicBool::new(true),
    });
    let waker = Waker::from(Arc::clone(&flag));
    let mut cx = Context::from_waker(&waker);
    let mut polls = 0usize;

    loop {
        if flag.woken.swap(false, Ordering::AcqRel) {
            polls += 1;
            if let Poll::Ready(output) = future.as_mut().poll(&mut cx) {
                return (output, polls);
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn countdown_future_completes_after_expected_polls() {
        let (result, polls) = block_on(CountdownFuture::new(3, 42));
        assert_eq!(result, 42);
        assert_eq!(polls, 4);
    }

    #[test]
    fn async_block_runs_via_minimal_executor() {
        let (sum, polls) = block_on(async {
            let a = CountdownFuture::new(1, 10).await;
            let b = CountdownFuture::new(1, 32).await;
            a + b
        });
        assert_eq!(sum, 42);
        assert_eq!(polls, 3);
    }
}
